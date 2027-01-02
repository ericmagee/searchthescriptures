/**
 * core/qr_and_contradiction.ts
 *
 * Pure Web Standard TypeScript port of n8n Main Workflow Rev 49:
 *   1. Judge Contradiction (`Judge Contradiction Build` + `Judge Contradiction Record`)
 *      - Runs AFTER panel judgments and BEFORE `Judge Enforcer` so confirmed closing
 *        contradictions feed `E-CLOSECON` / `K-CON`.
 *   2. Question Round (`QR Ask Build`, `QR Check`, `QR Final`, `QR Answer D/C`,
 *      `QR Follow Build`, `QR Follow Final`, `QR Merge`, `QR Record Build`)
 *      - Runs BEFORE panel judging when `question_trial === true` (and optional
 *        follow-up pass when `qr_follow === true`), appending `=== QUESTION ROUND ===`
 *        to each judge's transcript user message and producing the
 *        `odv1_record_question_round` RPC payload.
 *
 * Strictly zero `node:*` imports, zero corpus/guard leakage (Rulings 382/383),
 * and zero reasoning/effort/thinking parameters (04.0 NO REASONING FIELD).
 */

export type DebateSide = 'DEFENDER' | 'CHALLENGER';
export type QrSide = 'defender' | 'challenger';
export type QrForm = 'MEANING' | 'FIT' | 'AGREE';

import { CHAPTER2_LAYER4_RULE_VERBATIM } from './prompt_rules.ts';
import { isPressListHeadingLine } from './press_list_heading.ts';
import { challengerDeclaredChainPageBlock, challengerLinkMap, type ChallengerLinkMap } from './challenger_chain.ts';
import { buildCloseEnforcerMessages, closeEnforcerLayoutForSeat } from '../prompts/intake_prompts.ts';

export interface DebateRoundsInput {
  CR1?: string | null;
  DR1?: string | null;
  CR2?: string | null;
  DR2?: string | null;
  CR3?: string | null;
  DR3?: string | null;
  CR4?: string | null;
  DR4?: string | null;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

// ============================================================================
// PART 1: JUDGE CONTRADICTION (`Judge Contradiction Build` & `Record`)
// ============================================================================

const CEC_ROUND_KEY: Record<string, keyof DebateRoundsInput> = {
  CR1: 'CR1',
  CR2: 'CR2',
  CR3: 'CR3',
  CR4: 'CR4',
  DR1: 'DR1',
  DR2: 'DR2',
  DR3: 'DR3',
  DR4: 'DR4',
};

const CEC_PRE: Record<DebateSide, 'CR' | 'DR'> = {
  DEFENDER: 'CR',
  CHALLENGER: 'DR',
};

const CEC_INL_RE =
  /(?:(?:in|at|from|of|per|see|cf\.?)\s+)?(?:[1-3]\s+)?[A-Za-z]{2,15}\.?\s+\d+:\d+(?:[-\u2013]\d+)?/gi;

const CEC_STOP = new Set(
  'a an the of to in on for by with from as at into unto upon out till until before after within beside over under and or but nor not no is are was were be been being that this these those he she it they them his her their him who whom whose which what when where how why if then so there here all one two three four five six same own still also only both more such than other say says said state states stated claim claims claimed affirm affirms affirmed mean means meaning stand stands stood row rows verse chapter text line link block chain'.split(
    ' ',
  ),
);

import { JUDGE_ENFORCER_OPERATOR_MANTRA } from '../prompts/intake_prompts.ts';
import { ENFORCER_FOUR_LAYER_CORE } from '../prompts/panel_prompts.ts';

const JUDGE_CONTRADICTION_SYSTEM_PROMPT =
  JUDGE_ENFORCER_OPERATOR_MANTRA +
  '\n\n' +
  ENFORCER_FOUR_LAYER_CORE +
  '\n\n' +
  "You check each debater against its own earlier words. You bring nothing from outside the words given to you: no doctrine, no training knowledge, no reading of your own. You do not judge who is right, and you do not judge one side by the other side's words.";

const judgeContradictionPrompt = (chainDeclared: boolean): string =>
  "You are the closing enforcer. A debater's Closing Statement may not contradict what the same debater stated in its earlier rounds.\n" +
  "Read each side's Closing Statement against that side's own earlier rounds. The Closing Statements were already read once before the judges sat. Answer every candidate listed below; each was named by a judge after it read the debate. Give each candidate its link.\n" +
  'A contradiction is two statements that cannot both be true. Two sentences of the same Closing Statement that cannot both be true are also a contradiction: quote the first as EARLIER [<CR4 or DR4>] and the second as CLOSING [<CR4 or DR4>]. A closing sentence that asserts again, as the debater\'s own, what it withdrew, dropped or gave up in an earlier round IS a contradiction.\n' +
  'It is NOT a contradiction when the closing sentence: grants, concedes, narrows or withdraws something WITHOUT still asserting a conflicting claim (a lawful withdrawal, narrowing, or compatible grant that drops any conflicting limb is NOT a contradiction; a closing grant or concession that affirms a point that cannot be true together with a claim or link the same side still asserts unwithdrawn, or while keeping a conflicting link, IS CONFIRMED); states or quotes the other side\'s position; answers a press with a further reason the earlier sentence leaves room for; differs only in wording; or differs only by an added reference: the closing sentence quotes words, the whole quotation stands, word for word, in one verse it cites as the rounds of this debate quote that verse, and another verse cited with it, as the rounds quote it, does not hold the whole quotation. Read such a sentence with that added reference removed; if it then agrees with the earlier sentence, it is not a contradiction. A sentence whose own words or point cannot be true with the earlier sentence is still a contradiction, whatever its references. Check the quotation only against the verse text the rounds quote, never against your own reading or memory of a verse.\n' +
  'Read a withdrawal by its meaning, not its words: a closing sentence that says again in other words what the earlier sentence withdrew, dropped or gave up, or rests its reason on it, asserts it again. "Differs only in wording" clears two sentences that make the same claim; it never clears a closing sentence that makes again a claim the debater withdrew. A closing sentence that states only what the debater kept, or rests the same conclusion on other rows, does not assert it again. When the earlier sentence rests no weight on a verse or row, a closing sentence that uses that verse or row as a footing for the same link or the same purpose asserts it again.\n' +
  'Read each candidate\'s closing sentence together with the rows of its CLOSING BLOCK: a closing sentence that draws its point from a row ("So", "Therefore", "Thus") asserts what that row says, so if the earlier sentence withdrew, dropped or rested nothing on that row, the close asserts it again.\n' +
  "For each contradiction, quote both sentences word for word, each from the round it stands in, and name the link it belongs to: the link whose block in the Closing Statement holds the closing sentence, or, where the block names no link, the link the earlier sentence supports. The defender's links are the numbers of its DECLARED CHAIN in [CR1]; the challenger's links are the numbers of its DECLARED CHAIN in [DR1] (only where it declared none, of its LINK blocks in [DR3])." +
  (chainDeclared
    ? ' In your reply LINK <n> is the number of the link in that chain, never the number of a LINK heading in [DR3]; the lines LINK <m>: on C<n> below, where given, name the chain link that a [DR3] heading belongs to.'
    : '') +
  '\n' +
  `MANDATORY EXPLICIT ACKNOWLEDGMENT & FOUR-LAYER PROOF: Answer EVERY listed candidate ID with CONFIRMED or NOT A CONTRADICTION plus four-layer proof from the quoted record ONLY ([L1] one KJV verse quoted verbatim | [L2] Hebrew/Greek word (Strong's) when at issue | [L3] distinct supporting KJV verses, at most 6 verses MAX | [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. L4 field length MAX is 130 char.) Do not skip any candidate ID, leave any statement blank, or write NO ANSWER.\n` +
  'Reply with one line per contradiction and per candidate, and nothing else:\n' +
  'CLOSE-CONTRADICTION: <candidate id or NEW> -- <DEFENDER|CHALLENGER> -- LINK <n> -- CONFIRMED | NOT A CONTRADICTION -- EARLIER [<round>] "<words>" -- CLOSING [<CR4 or DR4>] "<words>" -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <word (Strong\'s) when at issue> | [L3] <distinct Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 130 char.>\n' +
  'If you find none and there is no candidate, reply: CLOSE-CONTRADICTION: NONE';

export interface CloseContradictionCandidate {
  id: string;
  side: DebateSide;
  kind: 'LINK';
  n: string;
  earlier_round: string;
  earlier_q: string;
  closing_round: string;
  closing_q: string;
  by: string;
  why: string;
}

export interface CloseContradictionRequestCopy {
  copy: 1 | 2;
  model: string;
  max_tokens: number;
  temperature: number;
  messages: ChatMessage[];
}

export interface JudgeContradictionBuildResult {
  cec_skip: boolean;
  no_log?: boolean;
  why?: string;
  cands_only: boolean;
  answered_before: number;
  links: { DEFENDER: number[]; CHALLENGER: number[] };
  cands: CloseContradictionCandidate[];
  missing_rounds: string[];
  copies: CloseContradictionRequestCopy[];
  user_prompt: string | null;
  run_token: string | null;
}

export interface CloseContradictionRow {
  copy?: number;
  model?: string | null;
  id: string;
  side?: DebateSide;
  link?: number;
  answer: string;
  earlier_round?: string;
  earlier_q?: string;
  closing_round?: string;
  closing_q?: string;
  why?: string;
  line: string;
  status: string;
  note?: string;
}

export interface CloseContradictionConfirmed {
  id: string;
  side: DebateSide;
  link: number;
  earlier_round: string;
  earlier_q: string;
  closing_round: string;
  closing_q: string;
  why: string;
}

export interface CloseContradictionLogRow {
  run_token: string | null;
  seat: string;
  seat_role: 'panel';
  judge_model: string | null;
  kind: 'enforcer_check';
  rule: 'E-CLOSECON';
  item: string;
  flagged_line: string | null;
  prompt_sent: string | null;
  full_reply: string | null;
  response_line: string | null;
  reply_error: string | null;
  cure_status: string | null;
  cure_reason: string | null;
}

export interface JudgeContradictionRecordResult {
  cec: {
    skipped: boolean;
    why?: string;
    model: string;
    model2: string | null;
    confirmed: CloseContradictionConfirmed[];
    rows: CloseContradictionRow[];
    no_answer: string[];
    none: boolean;
    errors: string[];
    links: { DEFENDER: number[]; CHALLENGER: number[] };
  };
  cec_log: CloseContradictionLogRow[];
}

function cecNormalize(s: unknown): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[\u201c\u201d"\u2019\u2018'*_`[\]]/g, '')
    .replace(/[^a-z0-9:\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * A contradiction within the closing round counts where a later sentence of it takes back an earlier one (the operator,
 * 16:15 CST 11-13, ASK 234). The fault of a pair that is no such thing, or '' (pkgJ2): one rule for the judges' and the close check.
 */
export function closeRoundPairFault(round: string, earlier: unknown, closing: unknown, roundText: unknown): string {
  const a = cecNormalize(earlier);
  const b = cecNormalize(closing);
  if (!a || !b || a.includes(b) || b.includes(a)) {
    return `both quotations are in ${round} and one holds the other: a contradiction within the closing round needs two different sentences (pkgJ2)`;
  }
  const T = cecNormalize(roundText);
  // A sentence said twice: the earlier is looked up at its first place, the closing one at its last (Wall 19769 C, item 11).
  const at = (q: unknown, last = false): number => {
    const x = String(q || '').split(/\.\.\.|\u2026/).map(cecNormalize).filter(Boolean)[0];
    return x ? (last ? T.lastIndexOf(x) : T.indexOf(x)) : -1;
  };
  const pe = at(earlier);
  const pc = at(closing, true);
  return pe >= 0 && pc >= 0 && pe > pc
    ? `both quotations are in ${round} and the earlier quotation stands after the closing one: within the closing round the earlier sentence must come first (pkgJ2 rev 2)`
    : '';
}

function cecStripSup(s: unknown): string {
  const t = String(s || '');
  const pts = t
    .split(/\s*--\s*SUPPORTS\s*:\s*/i)
    .map(p => p.trim())
    .filter(Boolean);
  return pts.length ? pts[pts.length - 1] : t.trim();
}

function cecCoreTrail(s: unknown): string {
  return String(s || '')
    .replace(/\s*\([^)]*\d+:\d+[^)]*\)\s*[.!?]*\s*$/g, '')
    .replace(
      /\s*[,;]\s*(?:(?:cf\.?|see|and|with)\s+)*(?:[1-3]\s+)?[A-Za-z]{2,15}\.?\s+\d+:\d+(?:[-\u2013]\d+)?(?:\s*(?:,|;|and|with|cf\.?)\s*(?:[1-3]\s+)?[A-Za-z]{2,15}\.?\s+\d+:\d+(?:[-\u2013]\d+)?)*\s*[.!?]*\s*$/i,
      '',
    )
    .trim();
}

function cecSents(raw: unknown): string[] {
  return String(raw || '')
    .split(/\n+|(?<=[.!?]["\u201d\u2019')\]]*)\s+/)
    .map(cecNormalize)
    .filter(Boolean);
}

function cecQuoteStands(q: unknown, raw: unknown): boolean {
  const x = cecNormalize(q);
  if (x.split(' ').length < 3) return false;
  const T = cecNormalize(raw);
  if (T.includes(x)) return true;
  const parts = String(q || '')
    .split(/\.\.\.|\u2026/)
    .map(cecNormalize)
    .filter(Boolean);
  if (parts.length < 2 || parts.some(p => p.split(' ').length < 5)) return false;
  return cecSents(raw).some(z => {
    let at = 0;
    for (const p of parts) {
      const k = z.indexOf(p, at);
      if (k < 0) return false;
      at = k + p.length;
    }
    return true;
  });
}

function cecExtractDeclaredChain(rounds: DebateRoundsInput): string | null {
  const t = String(rounds?.CR1 || '');
  const i = t.search(/DECLARED CHAIN\b/i);
  if (i < 0) return null;
  const a = t.lastIndexOf('\n', i) + 1;
  const L = t.slice(a).split('\n');
  const out = [L[0]];
  let on = false;
  let pre = 0;
  for (const l of L.slice(1)) {
    const num = /^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-\u2010-\u2015\u2212]{1,3}(?:\s|$))[*_]*\s*\S/i.test(
      l,
    );
    if (num) {
      on = true;
      out.push(l);
      continue;
    }
    if (!on) {
      if (l.trim()) {
        if (/^\s*#/.test(l) || ++pre > 3) break;
      }
      out.push(l);
      continue;
    }
    if (!l.trim() || /^\s+\S/.test(l) || /^\s*[-*\u2022]\s/.test(l)) {
      out.push(l);
      continue;
    }
    break;
  }
  return out.join('\n').replace(/\s+$/, '');
}

function cecExtractDefenderLinks(
  rounds: DebateRoundsInput,
): Array<{ n: number; text: string }> {
  const t = cecExtractDeclaredChain(rounds);
  if (!t) return [];
  const L: Array<{ n: number; text: string }> = [];
  let cur: { n: number; text: string } | null = null;
  for (const l of t.split('\n').slice(1)) {
    const m = l.match(
      /^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-\u2010-\u2015\u2212]{1,3}(?:\s|$))[*_]*\s*(.*)$/i,
    );
    if (m) {
      cur = { n: +m[1], text: m[2] };
      L.push(cur);
      continue;
    }
    if (cur && l.trim()) cur.text += ' ' + l.trim();
  }
  return L;
}

function cecExtractChallengerLinks(
  rounds: DebateRoundsInput,
): Array<{ n: number; head: string }> {
  const t = String(rounds?.DR3 || '');
  const H: Array<{ n: number; head: string }> = [];
  for (const h of t.matchAll(/^[ \t>*#_-]*LINK\s+(\d+)[^\n]*/gim)) {
    H.push({
      n: +h[1],
      head: h[0]
        .replace(/^[ \t>*#_-]+/, '')
        .replace(/[*_]+/g, '')
        .trim(),
    });
  }
  return H;
}

function cecExtractLinks(rounds: DebateRoundsInput): {
  DEFENDER: number[];
  CHALLENGER: number[];
} {
  return {
    DEFENDER: [...new Set(cecExtractDefenderLinks(rounds).map(x => x.n))],
    CHALLENGER:
      challengerLinkMap(rounds)?.declared ?? [...new Set(cecExtractChallengerLinks(rounds).map(x => x.n))],
  };
}

function cecExtractClosingBlock(roundText: unknown, quote: unknown): string {
  const T = String(roundText || '');
  const U = T.replace(/[\u2018\u2019]/g, "'");
  const ws =
    String(quote || '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[*_]+/g, '')
      .match(/[A-Za-z0-9\u00C0-\u024F\u1E00-\u1FFF']+/g) || [];
  if (ws.length < 3) return '';
  const re = new RegExp(
    ws
      .map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join("[^A-Za-z0-9\\u00C0-\\u024F\\u1E00-\\u1FFF']+"),
    'g',
  );
  const hs = [...U.matchAll(re)];
  if (!hs.length) return '';
  const m =
    hs.find(
      h =>
        !/["\u201C']\s*[*_]*\s*$/.test(
          U.slice(Math.max(0, (h.index || 0) - 3), h.index || 0),
        ),
    ) || hs[0];
  const i = m.index || 0;
  const H =
    /^[ \t>]*(?:#{1,6}\s|\*\*(?!\s*\[L\d)[^\n]{2,}?\*\*[ \t]*:?[ \t]*$|(?:\*\*)?(?:LINK\s+\d|ANSWER\s*:|(?:[CD]\d+|X\d+)\s*[:.-]))/;
  const G = /^[ \t>]*\*\*(?!\s*\[L\d)[^\n]{2,}?\*\*/;
  const L = T.split('\n');
  let p = 0;
  let s = 0;
  let e = T.length;
  let li = 0;
  for (let k = 0; k < L.length; k++) {
    const a = p;
    const b = p + L[k].length;
    if (b >= i && a <= i) {
      li = k;
      break;
    }
    p = b + 1;
  }
  p = 0;
  for (let k = 0; k < L.length; k++) {
    if ((k <= li && H.test(L[k])) || (k < li && G.test(L[k]))) s = p;
    if (k > li && (H.test(L[k]) || G.test(L[k]))) {
      e = p;
      break;
    }
    p += L[k].length + 1;
  }
  s = Math.max(s, i - 1500);
  e = Math.min(e, i + m[0].length + 300);
  return T.slice(s, e).trim();
}

function cecSrcLine(q: unknown, raw: unknown): number[] {
  const x = cecNormalize(String(q || '').split(/\.\.\.|\u2026/)[0]);
  if (x.split(' ').length < 3) return [];
  const L = String(raw || '').split(/\r?\n/);
  const o: number[] = [];
  for (let i = 0; i < L.length; i++) {
    if (cecNormalize(L[i]).includes(x)) o.push(i);
  }
  return o;
}

function cecHdr(sd: DebateSide, l: string): number | null {
  const s = String(l || '');
  if (
    /^\s*(?:[\[*_#>-]+\s*)*(?:[CD]|LINK\s+)\d+\s*(?:,\s*(?:and\s+)?|\s+and\s+|\s*&\s*|\s*\/\s*|\s+through\s+|\s+to\s+|\s*[-\u2010-\u2015]\s*)\s*[CD]?\d+\b/i.test(
      s,
    )
  ) {
    return null;
  }
  const pre = sd === 'DEFENDER' ? '(?:D|LINK\\s+)' : '(?:C|LINK\\s+)';
  const re = new RegExp(
    '^\\s*(?:#{1,4}\\s*|[*_]+|[>*_-]+\\s*)*(?:[*_]+)?' +
      pre +
      '(\\d+)\\b(?:[*_]*\\s*(?:[:\\])\\u2014\\u2013=]|\\.(?!\\d)|--|\\(|\\[L[1-4]\\]|-\\s|$)|\\s+\\**(?:NARROWED(?:\\s+TO)?|SUPPORTED|STANDS|CONCEDED?|WITHDRAWN|DROPPED|KEPT|AS\\s+DECLARED)\\b)',
    'i',
  );
  const m = s.match(re);
  if (!m) return null;
  const allR = new RegExp(
    '\\b' +
      pre +
      '(\\d+)\\b(?=\\s*(?:[:\\])\\u2014\\u2013=]|--|NARROWED(?:\\s+TO)?|SUPPORTED|STANDS|CONCEDED?|WITHDRAWN|DROPPED|KEPT|AS\\s+DECLARED))',
    'gi',
  );
  const N = new Set([...s.matchAll(allR)].map(x => +x[1]));
  return N.size > 1 ? null : +m[1];
}

function cecStopR4(l: string): boolean {
  return (
    /^\s*-{3,}\s*$/.test(l) ||
    /^\s*(?:#{1,6}\s*|[*_]+|[>*_-]+\s*)*(?:ANSWER\s*:|ANSWERS?\s+TO\b|GAPS\s+LEFT\s+OPEN\b|GAPS\b|UNSUPPORTED(?:[-\s]*\[?L4\]?)?\s+PREMISES\b|CLOSING\s+STATEMENT\b)/i.test(
      l,
    ) ||
    isPressListHeadingLine(l, { lister: 'ANY' })
  );
}

function cecIsOpp(l: string, q: unknown): boolean {
  const s = String(l || '');
  if (
    /^\s*(?:[*_#>-]+\s*)*(?:\[\s*(?:CR|DR)[1-4]\s*\]\s*)?(?:MEANS\s+\[?(?:CR|DR)\d|PRESSED\s+WITH\s*:)/i.test(
      s,
    )
  ) {
    return true;
  }
  const m = s.match(
    /^\s*(?:[*_#>-]+\s*)*\[L4\]\s*(?:The\s+(?:challenger|defender)\s+presses\s*:\s*)?\[\s*(?:CR|DR)[1-3]\s*\]\s*(?:[CD]\d+(?:\.\d+)?:\s*)?["\u201C](.+)["\u201D](.*)$/i,
  );
  if (!m) return false;
  if (!String(m[2] || '').replace(/[*"_\s.;:,)\]-]/g, '').length) return true;
  const x = cecNormalize(String(q || '').split(/\.\.\.|\u2026/)[0]);
  return !!(x && cecNormalize(m[1]).includes(x));
}

function cecR3Owner(idx: number, L: string[]): number | null {
  for (let j = idx; j >= 0; j--) {
    if (/^\s*-{3,}\s*$/.test(L[j])) return null;
    const m = L[j].match(/^\s*(?:#{1,6}\s*|[*_]+|[>*_-]+\s*)*(?:[*_]+)?LINK\s+(\d+)\b/i);
    if (m) return +m[1];
    if (
      /^\s*(?:#{1,6}\s*|[*_]+|[>*_-]+\s*)*(?:(?:CHALLENGER|DEFENDER)(?:['\u2019]?S)?\s+)?(?:UNSUPPORTED(?:[-\s]*\[?L4\]?)?\s+PREMISES\b|GAPS\s+LEFT\s+OPEN\b|ANSWERS?\s+TO\b|CLOSING\s+STATEMENT\b)/i.test(
        L[j],
      ) ||
      isPressListHeadingLine(L[j], { lister: 'ANY' })
    ) {
      return null;
    }
  }
  return null;
}

function cecR1Owner(sd: DebateSide, idx: number, L: string[]): number | null {
  let dc = -1;
  for (let i = 0; i <= idx; i++) {
    if (/DECLARED\s+CHAIN\b/i.test(L[i])) dc = i;
  }
  if (dc < 0 || idx <= dc) return null;
  const pre = sd === 'DEFENDER' ? 'D' : 'C';
  let hasPre = false;
  const pRe = new RegExp(
    '^\\s*(?:#{1,4}\\s*[*_]*|[*_]{2}|[>*_-]+\\s*)?(?:[*_]+)?' + pre + '\\d+',
    'i',
  );
  for (let i = dc + 1; i <= idx; i++) {
    if (pRe.test(L[i])) {
      hasPre = true;
      break;
    }
  }
  const re = new RegExp(
    '^\\s*(?:#{1,4}\\s*[*_]*|[*_]{2}|[>*_-]+\\s*)?(?:[*_]+)?' +
      (hasPre ? pre + '(\\d+)' : '(?:' + pre + '(\\d+)|(\\d+))') +
      '[*_]*(?:[.:)](?![0-9])|\\s*[-\\u2010-\\u2015\\u2212]{1,3}(?:\\s|$))',
    'i',
  );
  for (let j = idx; j > dc; j--) {
    if (
      /^\s*-{3,}\s*$/.test(L[j]) ||
      /^\s*#{1,6}\s+(?!LINK\b|[CD]?\d+\b)/i.test(L[j]) ||
      /^\s*(?:[*_#>-]+\s*)*(?:PRESSES?|ANSWERS?|GAPS|UNSUPPORTED(?:[-\s]*\[?L4\]?)?\s+PREMISES|CHALLENGE)\b/i.test(
        L[j],
      ) ||
      isPressListHeadingLine(L[j], { lister: 'ANY' })
    ) {
      return null;
    }
    const m = L[j].match(re);
    if (m) return +(m[1] || m[2]);
  }
  return null;
}

function cecR4Owner(sd: DebateSide, idx: number, L: string[]): number | null {
  for (let j = idx; j >= 0; j--) {
    if (cecStopR4(L[j])) return null;
    const n = cecHdr(sd, L[j]);
    if (n != null) return n;
  }
  return null;
}

/**
 * Wall 20500 C 2: the chain link that a `LINK n` heading of [DR3] belongs to, by the one map. No link, or two: null,
 * and no refusal rests on it.
 */
function cecR3ChainOwner(sd: DebateSide, idx: number, L: string[], map: ChallengerLinkMap | null): number | null {
  const n = cecR3Owner(idx, L);
  if (n == null || sd !== 'CHALLENGER' || !map) return n;
  return map.onlyLinkOf(n);
}

/** A close that heads a link with a number the declared chain does not hold keeps the numbers of the [DR3] headings. */
export function closeKeepsDr3Numbers(dr4Lines: string[], map: ChallengerLinkMap): boolean {
  return dr4Lines.some(l => {
    const h = cecHdr('CHALLENGER', l);
    return h != null && !map.declared.includes(h);
  });
}

/**
 * Wall 20500 C 3 and C 4: the links that a closing heading can stand for. In a close that keeps the numbers of [DR3]
 * it can be the link of that number or the link the map gives it. Empty: the heading is no ground to refuse.
 */
function cecR4ChainOwners(sd: DebateSide, idx: number, L: string[], map: ChallengerLinkMap | null): number[] {
  const n = cecR4Owner(sd, idx, L);
  if (n == null) return [];
  if (sd !== 'CHALLENGER' || !map) return [n];
  if (!map.declared.includes(n)) return [];
  return closeKeepsDr3Numbers(L, map) ? [...new Set([n, ...map.ofHeading(n)])] : [n];
}

function cecStem(w: string): string {
  return w.length > 4 && w.endsWith('ies')
    ? w.slice(0, -3) + 'y'
    : w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)
      ? w.slice(0, -1)
      : w;
}

function cecStripRef(s: unknown): string {
  return String(s || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\b(?:\d+\s+)?[a-z]+\s+\d+:\d+(?:[-\u2013,]\d+)*/gi, ' ')
    .replace(/\b[ghcd]\d+\b/gi, ' ');
}

function cecToks(s: unknown): string[] {
  return cecStripRef(s)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !CEC_STOP.has(w))
    .map(cecStem);
}

function cecConcl(q: unknown): string {
  const s = String(q || '')
    .trim()
    .replace(
      /^.*?LINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:[*_`]*\s*(?:SUPPORTED|CONCEDED|NOT\s+SUPPORTED|NARROWED(?:\s+TO)?)\s*(?:--|[\u2013\u2014])?\s*/i,
      '',
    )
    .replace(/\bTheir\s+step\b.*$/i, '')
    .replace(/,?\s*(?:which\s+holds\s+with\s+the\s+link|exhibit\s+its\s+layer\s+footing).*$/i, '');
  const mc = s.match(/\bthe\s+chain\s+is\s+that\s+(.+)$/i);
  if (mc) return mc[1];
  if (/^(?:\[L4\]\s*)?(?:Because|From\s+\[L1\]|Since)\b/i.test(s)) {
    const mt = [...s.matchAll(/,\s*(?:therefore|so)\s+/gi)];
    if (mt.length) {
      const lst = mt[mt.length - 1];
      return s.slice((lst.index || 0) + lst[0].length);
    }
    const noq = s.replace(/"[^"]*"/g, '""');
    const mls = [...noq.matchAll(/\[L[123]\]/g)];
    if (mls.length) {
      const last = mls[mls.length - 1];
      const idx = (last.index || 0) + last[0].length;
      const cm = noq.indexOf(',', idx);
      if (cm >= 0 && noq.length - cm > 20) return noq.slice(cm + 1).trim();
    }
  }
  return s;
}

function cecR1Chain(raw: string): Array<[string[], string[]]> {
  const L = String(raw || '').split(/\r?\n/);
  let dc = L.findIndex(l => /DECLARED\s+(?:CHAIN|LINK)/i.test(l));
  if (dc < 0) {
    dc = L.findIndex(l => /\b(?:MY\s+LINKS|CHALLENGER\s+LINKS)\b|^#+\s*D\.\s*DECLARED/i.test(l));
  }
  if (dc < 0) dc = 0;
  const blks: string[][] = [];
  let cur: string[] | null = null;
  let curN = 0;
  let mode: 'CD' | 'NUM' | null = null;
  for (let i = dc + 1; i < L.length; i++) {
    const l = L[i].trim();
    if (!l) continue;
    if (
      /^(?:#{1,6}\s*|[*_]+)?(?:PRESS(?:ES)?|UNSUPPORTED|CHALLENGE|GAPS|ROUND\s+\d|ANSWER\s+TO\s+DEFENDER|---)/i.test(
        l,
      ) ||
      isPressListHeadingLine(l, { lister: 'ANY' })
    ) {
      break;
    }
    const mCd = l.match(
      /^(?:#{1,6}\s*|[*_]+)?(?:\d+\.\s*)?(?:[*_]+)?(?:(?:LINK|PREMISE)\s+)?([CD]\d+)\b(?:[*_]+)?(?=\s*(?:[:.]|[\u2013\u2014-]|\s))/i,
    );
    const mNum = !mCd && l.match(/^(?:[*_]+)?(\d+)\.(?:[*_]+)?\s+(?!\[R\d\])(.+)/);
    if (mCd) {
      const n = +mCd[1].slice(1);
      if (mode === 'CD' && n <= curN && blks.length >= 2) break;
      mode = 'CD';
      if (cur) blks.push(cur);
      curN = n;
      cur = [l];
    } else if (mNum && mode !== 'CD') {
      const n = +mNum[1];
      if (mode === 'NUM' && n <= curN && blks.length >= 2) break;
      mode = 'NUM';
      if (cur) blks.push(cur);
      curN = n;
      cur = [l];
    } else if (cur) {
      if (mode === 'CD' && /^\d+\.\s+[A-Z]/.test(l)) break;
      if (
        /^\[L[123]\]/i.test(l) ||
        /^PRESSED\s+WITH/i.test(l) ||
        /^Supporting\s+block\b/i.test(l)
      ) {
        continue;
      }
      cur.push(l);
    }
  }
  if (cur) blks.push(cur);
  return blks.map(b => {
    const rb = b.join(' ');
    const m4 = rb.match(/\[L4\]\s*(.+)$/);
    const pre = rb
      .split(/\s*(?:[\u2013\u2014]|--)?\s*\[L[123]\]/)[0]
      .replace(
        /^(?:#{1,6}\s*|[*_]+)?(?:\d+\.\s*)?(?:[*_]+)?(?:(?:LINK|PREMISE)\s+)?(?:[CD]\d+|\d+)\b(?:[*_]+)?\s*(?:[:.\u2013\u2014-]+|\s)\s*/i,
        '',
      )
      .trim();
    const cl =
      cecToks(pre).length >= 4 ? pre + (m4 ? ' ' + m4[1] : '') : m4 ? pre + ' ' + m4[1] : rb;
    return [cecToks(cl), cecToks(rb)];
  });
}

function cecSimPair(qt: string[], lt: string[]): number {
  if (!qt.length || !lt.length) return 0;
  const qs = new Set(qt);
  const ls = new Set(lt);
  const qb = new Set<string>();
  const lb = new Set<string>();
  for (let i = 0; i < qt.length - 1; i++) qb.add(qt[i] + '|' + qt[i + 1]);
  for (let i = 0; i < lt.length - 1; i++) lb.add(lt[i] + '|' + lt[i + 1]);
  let ovU = 0;
  let ovB = 0;
  for (const w of qs) if (ls.has(w)) ovU++;
  for (const g of qb) if (lb.has(g)) ovB++;
  return (
    0.45 * (ovU / Math.sqrt(qs.size * ls.size)) +
    0.15 * (ovU / qs.size) +
    0.4 * (qb.size ? ovB / qb.size : 0)
  );
}

function cecBestChain(qt: string[], ch: Array<[string[], string[]]>): number {
  let best = 0;
  for (const [ct, rt] of ch) {
    const s1 = cecSimPair(qt, ct);
    const s2 = cecSimPair(qt, rt);
    if (s1 > best) best = s1;
    if (s2 > best) best = s2;
  }
  return best;
}

function cecIsOppDecl(
  sd: DebateSide,
  q: string,
  Le: string[] | null,
  eHits: number[],
  rounds: DebateRoundsInput,
): boolean {
  const oppRaw = sd === 'DEFENDER' ? rounds.DR1 : rounds.CR1;
  const ownRaw = sd === 'DEFENDER' ? rounds.CR1 : rounds.DR1;
  if (typeof oppRaw !== 'string' || typeof ownRaw !== 'string') return false;
  const oppC = cecR1Chain(oppRaw);
  const ownC = cecR1Chain(ownRaw);
  if (!oppC.length || !ownC.length) return false;
  let qt = cecToks(cecConcl(q));
  if ((qt.length < 4 || /\.\.\.|\u2026/.test(q || '')) && eHits.length && Le) {
    const qt2 = cecToks(cecConcl(Le[eHits[0]] || ''));
    if (qt2.length >= qt.length) qt = qt2;
    if (qt.length < 4) {
      for (let j = eHits[0] + 1; j < Le.length && j <= eHits[0] + 20; j++) {
        if (/^\s*(?:#{1,6}\s*)?(?:LINK\s+\d+|ANSWER:|MEANS\b|-{3,})/i.test(Le[j])) break;
        if (/^\s*\[L4\]/.test(Le[j])) {
          qt = cecToks(cecConcl(Le[j]));
          break;
        }
      }
    }
  }
  if (qt.length < 5) return false;
  const oppSc = cecBestChain(qt, oppC);
  const ownSc = cecBestChain(qt, ownC);
  return oppSc >= 0.415 && oppSc - ownSc >= 0.25;
}

const JUDGE_CONTRADICTION_LINE_RE =
  /CONTRADICTION\s*(?:--|\u2014)\s*(DEFENDER|CHALLENGER)\s*(?:--|\u2014)\s*EARLIER\s*\(\s*\[?\s*([CD]R\d)\s*\]?\s*,\s*["\u201c'](.+?)["\u201d']\s*\)\s*(?:--|\u2014)\s*LATER\s*\(\s*\[?\s*([CD]R\d)\s*\]?\s*,\s*["\u201c'](.+?)["\u201d']\s*\)/gi;

/**
 * Wave L (`BUG-TS9-ECLOSECON-GAP`): matches structured opponent-gap tracking lines emitted
 * under `### GAPS LEFT OPEN` (e.g. `GAP: premise 6 [CR3] -- Isaiah 7:14 -- UNANSWERED`).
 * These track the opponent's unanswered press/premise and are never closing self-contradictions.
 */
export const OPPONENT_GAP_TRACKING_LINE_RE =
  /^\s*(?:[-*\u2022>]\s*)?GAP\s*:\s*premise\s+\d+\s*\[(?:CR|DR)[1-3]\][^\n]*\bUNANSWERED\b/i;

export function isOpponentGapTrackingLine(quote: unknown): boolean {
  const s = String(quote == null ? '' : quote)
    .replace(/[*_`]+/g, '')
    .trim();
  return OPPONENT_GAP_TRACKING_LINE_RE.test(s);
}

export interface ExtractJudgeContradictionCandidatesInput {
  panelJudgments: Array<{ seat: string; verdict_raw: string }>;
  singleJudgeVerdictRaw?: string | null;
  qrQa?: Array<{
    judge: string;
    side: string;
    round: string;
    quote: string;
    earlier_round?: string | null;
    earlier_quote?: string | null;
  }>;
  preCloseEnforcerRows?: Array<{
    side?: string;
    earlier_round?: string;
    earlier_q?: string;
    closing_q?: string;
  }>;
}

function extractJudgeContradictionCandidates(
  input: ExtractJudgeContradictionCandidatesInput,
): { cands: CloseContradictionCandidate[]; answered_before: number; total_found: number } {
  const jtxt = (r: unknown) =>
    String(r == null ? '' : r)
      .replace(/\\n/g, '\n')
      .replace(/\\"/g, '"')
      .replace(/\\+/g, '');

  const found: Array<{
    k: string;
    side: DebateSide;
    earlier_round: string;
    earlier_q: string;
    closing_round: string;
    closing_q: string;
    seats: string[];
    by: 'judge' | 'question';
  }> = [];

  const add = (
    seat: string,
    sideRaw: string,
    erRaw: string,
    eq: string,
    lrRaw: string,
    lq: string,
    by: 'judge' | 'question',
  ) => {
    const side = String(sideRaw).toUpperCase() as DebateSide;
    if (side !== 'DEFENDER' && side !== 'CHALLENGER') return;
    const er = String(erRaw).toUpperCase();
    const lr = String(lrRaw).toUpperCase();
    if (lr !== CEC_PRE[side] + '4') return;
    // Wave L v3 (`BUG-TS9-ECLOSECON-GAP`, WALL-15010 G1): keep `pkgJ2` within-close contradictions intact
    // while rejecting structured opponent-gap tracking lines (`GAP: premise N [CR/DR1-3] ... UNANSWERED`).
    if (isOpponentGapTrackingLine(eq) || isOpponentGapTrackingLine(lq)) return;
    const k = side + '|' + er + '|' + cecNormalize(eq) + '|' + cecNormalize(lq);
    const existing = found.find(x => x.k === k);
    if (existing) {
      if (!existing.seats.includes(seat)) existing.seats.push(seat);
      return;
    }
    found.push({
      k,
      side,
      earlier_round: er,
      earlier_q: eq,
      closing_round: lr,
      closing_q: lq,
      seats: [seat],
      by,
    });
  };

  for (let i = 0; i < (input.panelJudgments || []).length; i++) {
    const pj = input.panelJudgments[i];
    const seat = pj.seat || `panel ${i + 1}`;
    for (const m of jtxt(pj.verdict_raw).matchAll(JUDGE_CONTRADICTION_LINE_RE)) {
      add(seat, m[1], m[2], m[3], m[4], m[5], 'judge');
    }
  }
  if (input.singleJudgeVerdictRaw) {
    for (const m of jtxt(input.singleJudgeVerdictRaw).matchAll(JUDGE_CONTRADICTION_LINE_RE)) {
      add('single judge', m[1], m[2], m[3], m[4], m[5], 'judge');
    }
  }
  for (const x of input.qrQa || []) {
    if (x && x.earlier_quote && x.earlier_round) {
      add(x.judge, x.side, x.earlier_round, x.earlier_quote, x.round, x.quote, 'question');
    }
  }

  const pre = input.preCloseEnforcerRows || [];
  const over = (a: unknown, b: unknown) => {
    const na = cecNormalize(a);
    const nb = cecNormalize(b);
    return !!na && !!nb && (na.includes(nb) || nb.includes(na));
  };

  const cands: CloseContradictionCandidate[] = found
    .filter(
      c =>
        !pre.some(
          r =>
            String(r.side || '').toUpperCase() === c.side &&
            String(r.earlier_round || '').toUpperCase() === c.earlier_round &&
            over(r.closing_q, c.closing_q) &&
            over(r.earlier_q, c.earlier_q),
        ),
    )
    .map((c, i) => ({
      id: 'J' + (i + 1),
      side: c.side,
      kind: 'LINK' as const,
      n: '?',
      earlier_round: c.earlier_round,
      earlier_q: c.earlier_q,
      closing_round: c.closing_round,
      closing_q: c.closing_q,
      by:
        c.by === 'question'
          ? `a judge's contradiction question (${c.seats.join(', ')})`
          : `the judges' CONTRADICTION lines (${c.seats.join(', ')})`,
      why: '',
    }));

  return {
    cands,
    answered_before: found.length - cands.length,
    total_found: found.length,
  };
}

export interface BuildJudgeContradictionInput {
  run_token?: string | null;
  rounds: DebateRoundsInput;
  enforcer: { api_model: string; fam?: string | null; max_tokens?: number | null } | null;
  enforcer2?: { api_model: string; fam?: string | null; max_tokens?: number | null } | null;
  panelJudgments: Array<{ seat: string; verdict_raw: string }>;
  singleJudgeVerdictRaw?: string | null;
  qrQa?: ExtractJudgeContradictionCandidatesInput['qrQa'];
  preCloseEnforcerRows?: ExtractJudgeContradictionCandidatesInput['preCloseEnforcerRows'];
  seatLabelMap?: Record<string, string>;
}

export function buildJudgeContradictionRequests(
  input: BuildJudgeContradictionInput,
): JudgeContradictionBuildResult {
  const F = input.rounds;
  const runToken = input.run_token || null;
  const miss = (['CR1', 'CR2', 'CR3', 'CR4', 'DR1', 'DR2', 'DR3', 'DR4'] as const).filter(
    k => !String(F?.[k] || '').trim(),
  );
  if (!F || !input.enforcer?.api_model || (!String(F.CR4 || '').trim() && !String(F.DR4 || '').trim())) {
    return {
      cec_skip: true,
      why: !F
        ? 'no rounds found'
        : !input.enforcer?.api_model
          ? 'no ENFORCER model_config row'
          : 'no closing round',
      cands_only: true,
      answered_before: 0,
      links: { DEFENDER: [], CHALLENGER: [] },
      cands: [],
      missing_rounds: miss,
      copies: [],
      user_prompt: null,
      run_token: runToken,
    };
  }

  const extracted = extractJudgeContradictionCandidates({
    panelJudgments: input.panelJudgments,
    singleJudgeVerdictRaw: input.singleJudgeVerdictRaw,
    qrQa: input.qrQa,
    preCloseEnforcerRows: input.preCloseEnforcerRows,
  });
  const links = cecExtractLinks(F);

  if (!extracted.cands.length) {
    return {
      cec_skip: true,
      no_log: true,
      why: extracted.total_found
        ? 'every judge-found pair was already answered before the panel'
        : 'no judge CONTRADICTION line on a closing round',
      cands_only: true,
      answered_before: extracted.answered_before,
      links,
      cands: [],
      missing_rounds: miss,
      copies: [],
      user_prompt: null,
      run_token: runToken,
    };
  }

  const labelOf = (s: string): string => {
    const M = input.seatLabelMap || {};
    if (s && Object.prototype.hasOwnProperty.call(M, s)) return M[s];
    if (s === 'single judge') return s;
    return 'a judge';
  };

  const renderLinks = (sd: DebateSide) =>
    links[sd].length
      ? links[sd].map(n => `${sd === 'DEFENDER' ? 'D' : 'C'}${n} = LINK ${n}`).join(', ')
      : '(none read)';

  const cbSeen = new Map<string, string>();
  const cl = extracted.cands
    .map(c => {
      const byLabeled = String(c.by || '').replace(
        /\(([^()]*)\)$/,
        (_m, g: string) =>
          '(' +
          g
            .split(', ')
            .map(x => labelOf(x))
            .join(', ') +
          ')',
      );
      const rk = CEC_ROUND_KEY[c.closing_round];
      const ck = `${c.closing_round}|${c.closing_q}`;
      let blockTail = '';
      if (cbSeen.has(ck)) {
        blockTail = `\n   CLOSING BLOCK: as under ${cbSeen.get(ck)}.`;
      } else {
        const b = rk ? cecExtractClosingBlock(F[rk], c.closing_q) : '';
        if (b) {
          cbSeen.set(ck, c.id);
          blockTail = `\n   CLOSING BLOCK (the closing sentence with the rows of its block, [${c.closing_round}]):\n   ${b.replace(/\n/g, '\n   ')}`;
        }
      }
      return (
        `${c.id} -- ${c.side} -- ${c.kind} ${c.n} -- EARLIER [${c.earlier_round}] "${c.earlier_q}" ` +
        `-- CLOSING [${c.closing_round}] "${c.closing_q}" -- named by ${byLabeled}${c.why ? ': ' + c.why : ''}${blockTail}`
      );
    })
    .join('\n');

  // Wave C v2 (`WALL-14720 F2`): keep cached prefix (`messages[0]` for `2msg`, `messages[0..2]`
  // for `4msg`) 100% byte-identical to `PRE_PANEL_CLOSE_DEF`/`PRE_PANEL_CLOSE_CHAL`, and place
  // explicit scope + answer-set overrides at the top of `customFinalUser` so the model grades
  // BOTH sides using ONLY `CONFIRMED` or `NOT A CONTRADICTION` (never `REVERSED READING`).
  const JUDGE_CONTRADICTION_OVERRIDE_HEADER =
    'POST-PANEL JUDGE-CONTRADICTION CHECK OVERRIDE (supersedes the single-side target note and REVERSED READING label in the cached rules above):\n' +
    '- Check both sides (DEFENDER [CR1]-[CR4] and CHALLENGER [DR1]-[DR4] statements in the cached transcript above).\n' +
    '- Answer only CONFIRMED or NOT A CONTRADICTION (do not output REVERSED READING).\n\n';

  const chalChainBlock = challengerDeclaredChainPageBlock(F, 'D4');
  const customFinalUser =
    JUDGE_CONTRADICTION_OVERRIDE_HEADER +
    judgeContradictionPrompt(Boolean(chalChainBlock)) +
    '\n\nCANDIDATES ALREADY NAMED (answer each one by its id):\n' +
    cl +
    "\n\nThe defender's links: " +
    renderLinks('DEFENDER') +
    ' (its DECLARED CHAIN in [CR1]). Its closing round is [CR4].' +
    "\nThe challenger's links: " +
    renderLinks('CHALLENGER') +
    (chalChainBlock
      ? ` (its DECLARED CHAIN in [DR1]). Its closing round is [DR4].\n${chalChainBlock}`
      : ' (its LINK blocks in [DR3]). Its closing round is [DR4].') +
    '\n\nAll eight debate rounds ([CR1]-[CR4], [DR1]-[DR4]) are already provided in the transcript above.';

  const roundsMap = {
    CR1: String(F.CR1 || ''),
    DR1: String(F.DR1 || ''),
    CR2: String(F.CR2 || ''),
    DR2: String(F.DR2 || ''),
    CR3: String(F.CR3 || ''),
    DR3: String(F.DR3 || ''),
    CR4: String(F.CR4 || ''),
    DR4: String(F.DR4 || ''),
  };
  // Wave H (`BUG-TS7-GROK-CACHE`) + Wave I (`WALL-14875 N1`): unified layout selector shared
  // across `stages_rounds.ts` and `qr_and_contradiction.ts`.
  const copy1Layout: '2msg' | '4msg' = closeEnforcerLayoutForSeat(input.enforcer.fam, input.enforcer.api_model);
  const m2 = input.enforcer2?.api_model || input.enforcer.api_model;
  const copy2Layout: '2msg' | '4msg' = closeEnforcerLayoutForSeat(input.enforcer2?.fam || input.enforcer.fam, m2);

  const copy1Messages: ChatMessage[] = buildCloseEnforcerMessages({
    side: 'DEFENDER',
    rounds: roundsMap,
    candidates: [],
    layout: copy1Layout,
    customFinalUser,
  }).map(m => ({ role: m.role as ChatMessage['role'], content: m.content }));

  const copy2Messages: ChatMessage[] =
    copy2Layout === copy1Layout
      ? copy1Messages
      : buildCloseEnforcerMessages({
          side: 'DEFENDER',
          rounds: roundsMap,
          candidates: [],
          layout: copy2Layout,
          customFinalUser,
        }).map(m => ({ role: m.role as ChatMessage['role'], content: m.content }));

  const mt1 = Math.max(Number(input.enforcer.max_tokens) || 0, 16000);
  const mt2 = input.enforcer2?.api_model
    ? Math.max(Number(input.enforcer2.max_tokens) || 0, 16000)
    : mt1;
  const t2 = input.enforcer2?.api_model ? 0 : 0.6;

  return {
    cec_skip: false,
    cands_only: true,
    answered_before: extracted.answered_before,
    links,
    cands: extracted.cands,
    missing_rounds: miss,
    user_prompt: customFinalUser,
    run_token: runToken,
    copies: [
      {
        copy: 1,
        model: input.enforcer.api_model,
        max_tokens: mt1,
        temperature: 0,
        messages: copy1Messages,
      },
      {
        copy: 2,
        model: m2,
        max_tokens: mt2,
        temperature: t2,
        messages: copy2Messages,
      },
    ],
  };
}

const CLOSE_CONTRADICTION_PARSE_RE =
  /^[\s>*_-]*CLOSE-CONTRADICTION\s*:\s*\**\s*(X\d+|J\d+|NEW\s*\d*)\s*\**\s*(?:--|\u2014|\u2013)\s*(DEFENDER|CHALLENGER)\s*(?:--|\u2014|\u2013)\s*LINK\s*(\d+)\s*(?:--|\u2014|\u2013)\s*(CONFIRMED|NOT A CONTRADICTION)\s*(?:--|\u2014|\u2013)\s*EARLIER\s*\[?\s*([CD]R\d)\s*\]?\s*["\u201c](.*?)["\u201d]\s*(?:--|\u2014|\u2013)\s*CLOSING\s*\[?\s*([CD]R\d)\s*\]?\s*["\u201c](.*?)["\u201d]\s*(?:(?:--|\u2014|\u2013)\s*(.*?))?[\s*_]*$/i;

export interface JudgeContradictionReplyInput {
  copy: 1 | 2;
  model?: string | null;
  text: string | null;
  error?: string | null;
}

export function recordJudgeContradictionResults(
  build: JudgeContradictionBuildResult,
  rounds: DebateRoundsInput,
  replies: JudgeContradictionReplyInput[],
): JudgeContradictionRecordResult {
  const RT = build.run_token || null;
  const baseModel = build.copies[0]?.model || null;
  const model2 = build.copies.find(c => c.copy === 2)?.model || null;
  const twoCopies = build.copies.some(c => c.copy === 2);

  const makeLog = (
    o: Partial<CloseContradictionLogRow> & { item: string },
  ): CloseContradictionLogRow => {
    const r: CloseContradictionLogRow = {
      run_token: RT,
      seat: 'judge contradiction enforcer',
      seat_role: 'panel',
      judge_model: baseModel,
      kind: 'enforcer_check',
      rule: 'E-CLOSECON',
      flagged_line: null,
      prompt_sent: null,
      full_reply: null,
      response_line: null,
      reply_error: null,
      cure_status: null,
      cure_reason: null,
      ...o,
    };
    const st = r.cure_status;
    if (st != null && st !== 'CURED' && st !== 'UNCURED') {
      r.cure_reason = st + (r.cure_reason ? ' -- ' + r.cure_reason : '');
      r.cure_status = null;
    }
    r.seat_role = 'panel';
    return r;
  };

  if (build.cec_skip) {
    return {
      cec: {
        skipped: true,
        why: build.why || '',
        model: baseModel || '',
        model2,
        confirmed: [],
        rows: [],
        no_answer: [],
        none: false,
        errors: [],
        links: build.links,
      },
      cec_log: build.no_log
        ? []
        : [
            makeLog({
              item: 'SKIPPED',
              cure_status: 'NOT CHECKED',
              cure_reason: 'the closing enforcer did not run: ' + (build.why || 'unknown'),
              reply_error: build.why || null,
            }),
          ],
    };
  }

  const links = build.links || cecExtractLinks(rounds);
  const chalMap = challengerLinkMap(rounds);
  const cands = build.cands || [];
  const prompt = build.user_prompt || null;
  const RP = replies.map((rep, idx) => {
    const copy = rep.copy || ((idx + 1) as 1 | 2);
    const lab = copy === 2 ? 'second check' : 'first check';
    const hasTxt = rep.text != null;
    return {
      copy,
      model: rep.model || baseModel,
      lab,
      txt: hasTxt ? String(rep.text) : null,
      err: rep.error
        ? (twoCopies ? `${lab}: ` : '') + String(rep.error).slice(0, 200)
        : !hasTxt
          ? (twoCopies ? `${lab}: ` : '') + 'no reply (unknown)'
          : null,
      n: 0,
      none: false,
    };
  });

  const txt = RP.some(rp => rp.txt != null)
    ? RP.filter(rp => rp.txt != null)
        .map(rp => rp.txt as string)
        .join('\n')
    : null;
  const err =
    RP.filter(rp => rp.err)
      .map(rp => rp.err as string)
      .join('; ') || null;

  const rows: CloseContradictionRow[] = [];
  const errors: string[] = [];
  if (err) errors.push(err);

  for (const rp of RP) {
    const n0 = rows.length;
    for (const line of String(rp.txt || '').split('\n')) {
      const s = line.trim();
      if (!s) continue;
      if (/^[\s>*_-]*CLOSE-CONTRADICTION\s*:\s*\**\s*NONE\b/i.test(s)) {
        rp.none = true;
        continue;
      }
      const m = s.match(CLOSE_CONTRADICTION_PARSE_RE);
      if (!m) {
        if (/CLOSE-CONTRADICTION/i.test(s)) {
          rows.push({
            id: '?',
            line: s.slice(0, 600),
            answer: 'UNREADABLE',
            status: 'NOT CONFIRMED (form)',
            note: 'the line is not in the CLOSE-CONTRADICTION form',
          });
        }
        continue;
      }
      const side = m[2].toUpperCase() as DebateSide;
      const P = CEC_PRE[side];
      const row: CloseContradictionRow = {
        copy: rp.copy,
        model: rp.model,
        id: m[1].replace(/\s+/g, '').toUpperCase(),
        side,
        link: +m[3],
        answer: m[4].toUpperCase(),
        earlier_round: m[5].toUpperCase(),
        earlier_q: m[6],
        closing_round: m[7].toUpperCase(),
        closing_q: m[8],
        why: (m[9] || '').trim(),
        line: s.slice(0, 1200),
        status: 'NOT A CONTRADICTION',
      };

      if (row.answer === 'CONFIRMED') {
        const f: string[] = [];
        const er = row.earlier_round || '';
        const cr = row.closing_round || '';
        if (!(er.startsWith(P) && /[1234]$/.test(er))) {
          f.push(
            `the earlier round ${er} is not one of the ${side.toLowerCase()}'s rounds 1 to 4`,
          );
        }
        if (isOpponentGapTrackingLine(row.earlier_q) || isOpponentGapTrackingLine(row.closing_q)) {
          f.push(
            `quotation is an opponent-gap tracking line (GAP: premise N [CR/DR1-3] ... UNANSWERED), not a closing self-contradiction (BUG-TS9-ECLOSECON-GAP)`,
          );
        }
        if (er === P + '4' && cr === P + '4') {
          const fault = closeRoundPairFault(P + '4', row.earlier_q, row.closing_q, rounds[CEC_ROUND_KEY[P + '4']]);
          if (fault) f.push(fault);
        }
        if (cr !== P + '4') {
          f.push(
            `the closing round ${cr} is not the ${side.toLowerCase()}'s round 4 (${P}4)`,
          );
        }
        const erk = CEC_ROUND_KEY[er];
        if (erk && !cecQuoteStands(row.earlier_q, rounds[erk])) {
          f.push(`the earlier quotation is not found word for word in ${er}`);
        }
        const crk = CEC_ROUND_KEY[cr];
        if (crk && !cecQuoteStands(row.closing_q, rounds[crk])) {
          f.push(`the closing quotation is not found word for word in ${cr}`);
        }
        if (!(links[side] || []).includes(row.link || -1)) {
          f.push(
            `LINK ${row.link} is not one of the ${side.toLowerCase()}'s declared links (${(links[side] || []).join(', ') || 'none read'})`,
          );
        }
        const oppName = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
        const opcRe = new RegExp(
          `\\b(?:OPPONENT|${oppName})['\u2019]?S\\s+(?:OWN\\s+)?CONTRADICTION`,
          'i',
        );
        if ([row.earlier_q, row.closing_q].some(q => opcRe.test(String(q || '')))) {
          f.push(
            `a quotation is about the opponent's contradictions, not a claim of the ${side.toLowerCase()}'s own link (pkgOPC)`,
          );
        }
        row.status = f.length ? 'NOT CONFIRMED (form)' : 'CONFIRMED';
        if (f.length) row.note = f.join('; ');
        if (!f.length && build.cands_only && !cands.some(c => c.id === row.id)) {
          row.status = 'NOT A CANDIDATE';
          row.note =
            "the post-panel call answers the judges' candidates only; a NEW line is recorded, not applied";
        }
      } else {
        row.status = 'NOT A CONTRADICTION';
      }
      rows.push(row);
    }
    rp.n = rows.length - n0;
  }

  const none = RP.length > 0 && RP.every(rp => rp.none);

  // Conflicting answers across copies / duplicate candidate IDs
  {
    const gk = (x: CloseContradictionRow) =>
      /^NEW/.test(x.id)
        ? `P|${x.side}|${x.link}|${cecNormalize(x.earlier_q)}|${cecNormalize(x.closing_q)}`
        : `I|${x.id}`;
    const G: Record<string, CloseContradictionRow[]> = {};
    rows.forEach(x => {
      if (x.side == null) return;
      const k = gk(x);
      (G[k] = G[k] || []).push(x);
    });
    for (const k of Object.keys(G)) {
      const g = G[k];
      const yes = g.filter(x => x.status === 'CONFIRMED');
      const no = g.filter(x => x.answer === 'NOT A CONTRADICTION');
      if (yes.length && no.length) {
        yes.forEach(x => {
          x.status = 'NOT CONFIRMED (conflicting answers)';
          x.note = `the same ${k[0] === 'I' ? 'candidate ' + x.id : 'pair'} is also answered NOT A CONTRADICTION`;
        });
      }
    }
  }

  // pkgOSW / ASK 325 / ASK 590: reject when EARLIER quotation is opponent's own words quoted by speaker
  {
    const OSW_FLOOR = 40;
    const nm: Record<DebateSide, string> = { DEFENDER: 'defender', CHALLENGER: 'challenger' };
    const isLab = (p: string) =>
      /\bmeans\s+(?:(?:cr|dr)\d\s+)?(?:(?:[a-z]\d+|\d+)(?:\s\d+)*\s*)?(?:at\s+[a-z]?\d+(?:\s\d+)*\s*)?:?\s*$/.test(
        p,
      );
    const hasOwn = (p: string, who: string) => new RegExp(`\\b${who}s\\b`).test(p);
    const sentPrefix = (nl: string, ml: string[], k: number) => {
      const wi = (nl.slice(0, k).match(/ /g) || []).length;
      const part = nl.slice(nl.lastIndexOf(' ', k - 1) + 1, k);
      let c = -1;
      const w: string[] = [];
      for (let i = 0; i < ml.length; i++) {
        if (ml[i] === 'qqsbqq') {
          if (c + 1 <= wi) w.length = 0;
          continue;
        }
        c++;
        if (c >= wi) break;
        w.push(ml[i]);
      }
      return (w.length ? w.join(' ') + ' ' : '') + part;
    };
    const findOcc = (pre: 'CR' | 'DR', x: string) => {
      const o: Array<{ r: string; p: string }> = [];
      for (const r of [1, 2, 3, 4]) {
        const rk = CEC_ROUND_KEY[pre + r];
        const t = rk ? rounds[rk] : null;
        if (typeof t !== 'string') continue;
        for (const l of t.split(/\r?\n/)) {
          const nl = cecNormalize(l);
          if (nl.indexOf(x) < 0) continue;
          const ml = cecNormalize(l.replace(/([.!?;]["\u201d\u2019')\]]*)\s+/g, '$1 qqsbqq ')).split(
            ' ',
          );
          let k = nl.indexOf(x);
          while (k >= 0) {
            o.push({ r: pre + r, p: sentPrefix(nl, ml, k) });
            k = nl.indexOf(x, k + 1);
          }
        }
      }
      return o;
    };

    rows.forEach(row => {
      if ((row.status !== 'CONFIRMED' && row.status !== 'REVERSED') || !row.side) return;
      const x = cecNormalize(String(row.earlier_q || '').split(/\.\.\.|\u2026/)[0]);
      if (!x || x.length < OSW_FLOOR) return;
      const P = CEC_PRE[row.side];
      const O: 'CR' | 'DR' = P === 'CR' ? 'DR' : 'CR';
      const me = nm[row.side];
      const them = row.side === 'DEFENDER' ? 'challenger' : 'defender';
      const mine = findOcc(P, x);
      const theirs = findOcc(O, x);
      if (!mine.length || !theirs.length) return;
      const tagMe = new RegExp(`\\bmeans\\s+${P.toLowerCase()}\\d\\b`);
      const theirsOwn = theirs.filter(o => !((isLab(o.p) && tagMe.test(o.p)) || hasOwn(o.p, me)));
      if (!theirsOwn.length) return;
      if (
        row.status === 'REVERSED' &&
        cecNormalize(
          [1, 2, 3, 4]
            .map(r => {
              const rk = CEC_ROUND_KEY[O + r];
              return String((rk ? rounds[rk] : '') || '').replace(
                /"[^"\n]*"|\u201c[^\u201d\n]*\u201d/g,
                ' qqq ',
              );
            })
            .join('\n'),
        ).includes(x)
      ) {
        row.status = "NOT REVERSED (other side's words)";
        row.note =
          (row.note ? row.note + '; ' : '') +
          `the EARLIER quotation is the ${them}'s own words (${[...new Set(theirsOwn.map(o => o.r))].join(', ')}, outside quotation marks) and stands in the ${me}'s rounds too (${[...new Set(mine.map(o => o.r))].join(', ')}); a reversed reading needs the side's own earlier reading, not the other side's sentence it quoted (ASK 590, the run 41822 note)`;
        return;
      }
      if (!mine.every(o => isLab(o.p) || hasOwn(o.p, them))) return;
      row.status =
        row.status === 'REVERSED'
          ? "NOT REVERSED (other side's words)"
          : "NOT CONFIRMED (other side's words)";
      row.note =
        (row.note ? row.note + '; ' : '') +
        `the EARLIER quotation is the ${them}'s own words (${[...new Set(theirsOwn.map(o => o.r))].join(', ')}), which the ${me} only quoted under a MEANS label or named as the ${them}'s (${[...new Set(mine.map(o => o.r))].join(', ')}); a contradiction needs the side's own earlier words (pkgOSW, ASK 325)`;
    });
  }

  // Check A: reject CONFIRMED rows whose EARLIER quotation only hits opponent-quote/press lines
  rows.forEach(row => {
    if (row.status !== 'CONFIRMED' || !row.side || !row.earlier_round) return;
    const rk = CEC_ROUND_KEY[row.earlier_round];
    const raw = rk ? rounds[rk] : null;
    if (typeof raw !== 'string') return;
    const L = raw.split(/\r?\n/);
    const I = cecSrcLine(row.earlier_q, raw);
    if (!I.length) return;
    if (I.every(i => cecIsOpp(L[i], row.earlier_q))) {
      row.status = 'NOT CONFIRMED (opponent quote)';
      row.note =
        (row.note ? row.note + '; ' : '') +
        `the EARLIER quotation in ${row.earlier_round} stands only inside an opponent-quote/press line (Check A)`;
    }
  });

  // Check B: reject CONFIRMED rows on closing cross-link or earlier cross-link restating opponent's declared link
  rows.forEach(row => {
    if (row.status !== 'CONFIRMED' || !row.side || !row.earlier_round || !row.closing_round) {
      return;
    }
    const cRk = CEC_ROUND_KEY[row.closing_round];
    const eRk = CEC_ROUND_KEY[row.earlier_round];
    const cRaw = cRk ? rounds[cRk] : null;
    const eRaw = eRk ? rounds[eRk] : null;
    const L_C = typeof cRaw === 'string' ? cRaw.split(/\r?\n/) : null;
    const L_E = typeof eRaw === 'string' ? eRaw.split(/\r?\n/) : null;
    let eOwn: number[] | null = null;
    if (L_E && typeof eRaw === 'string' && /[13]$/.test(row.earlier_round)) {
      const eHits = cecSrcLine(row.earlier_q, eRaw).filter(i => !cecIsOpp(L_E[i], row.earlier_q));
      if (eHits.length) {
        const o = /3$/.test(row.earlier_round)
          ? eHits.map(i => cecR3ChainOwner(row.side!, i, L_E, chalMap))
          : eHits.map(i => cecR1Owner(row.side!, i, L_E));
        if (
          o.every(m => m != null && m !== row.link) &&
          cecIsOppDecl(row.side, row.earlier_q || '', L_E, eHits, rounds)
        ) {
          eOwn = [...new Set(o as number[])];
        }
      }
    }
    let cOwn: number[] | null = null;
    if (L_C && typeof cRaw === 'string' && /4$/.test(row.closing_round)) {
      const cHits = cecSrcLine(row.closing_q, cRaw);
      if (cHits.length) {
        const o = cHits.map(i => cecR4ChainOwners(row.side!, i, L_C, chalMap));
        if (o.every(ns => ns.length > 0 && !ns.includes(row.link!))) cOwn = [...new Set(o.flat())];
      }
    }
    if (eOwn || cOwn) {
      const parts: string[] = [];
      if (eOwn) parts.push(`EARLIER in ${row.earlier_round} under LINK ${eOwn.join(', ')}`);
      if (cOwn) parts.push(`CLOSING in ${row.closing_round} under LINK ${cOwn.join(', ')}`);
      row.status = 'NOT CONFIRMED (cross-link mismatch)';
      row.note =
        (row.note ? row.note + '; ' : '') +
        `${parts.join(' and ')} != named LINK ${row.link} (Check B)`;
    }
  });

  // Check C: reject CONFIRMED rows whose CLOSING claim already stood in speaker's R2 or R3
  rows.forEach(row => {
    if (row.status !== 'CONFIRMED' || !row.side) return;
    const cqRaw = cecStripSup(row.closing_q);
    const fullNorm = cecNormalize(cqRaw);
    const fw = fullNorm.split(' ').filter(Boolean);
    if (fw.length < 3) return;
    const noTrail = cecCoreTrail(cqRaw);
    const coreNorm = cecNormalize(noTrail);
    const cw = coreNorm.split(' ').filter(Boolean);
    const refStr = cecNormalize(noTrail.replace(CEC_INL_RE, ' '));
    const rw = refStr.split(' ').filter(Boolean);
    const P = CEC_PRE[row.side];
    const oppAttr =
      /^\s*(?:[*_#>-]+\s*)*(?:\[L[1-4]\]\s*)?The\s+(?:challenger|defender)\s+(?:writes?|wrote|says?|said|claims?|claimed|argues?|argued|presses?)\s*:\s*\[(?:CR|DR)[1-3]\]/i;
    const wRe =
      /\b(?:withdraw|withdrew|withdrawn|drop|dropped|narrow|narrowed|concede|conceded|give\s+up|gave\s+up|retract|retracted|no\s+longer|not|never|nor|neither|cannot|without|none|nothing|denies|denied|deny)\b/i;
    const skipR2 = row.earlier_round === P + '3' && wRe.test(String(row.earlier_q || ''));
    const hasNeg = (s: unknown) =>
      /\b(?:not|never|nor|neither|cannot|can't|won't|don't|doesn't|didn't|isn't|aren't|wasn't|weren't|without|none|nothing|denies|denied|deny|no|withdraw|withdrew|withdrawn|retract|retracted|drop|dropped|give\s+up|gave\s+up)\b/i.test(
        String(s || ''),
      );
    const stripLongQ = (s: unknown) =>
      String(s || '').replace(/["\u201c]([^"\u201d\n]+)["\u201d]/g, (m, q) =>
        cecNormalize(q).split(' ').filter(Boolean).length >= 6 ? ' ' : m,
      );
    let cqWork = String(cqRaw || '');
    const chM = cqWork.match(/\bthe\s+chain\s+is\s+that\s+([\s\S]+)$/i);
    if (chM) cqWork = chM[1];
    cqWork = cqWork.replace(
      /^\s*(?:\[L[1-4]\]\s*)*(?:(?:[CD]\d+|LINK\s+\d+)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?\s*(?:NARROWED\s+TO\s*)?:\s*)?/i,
      '',
    );
    const cqPol = hasNeg(cqWork);
    const runWs = cecNormalize(cecCoreTrail(stripLongQ(cqWork)).replace(CEC_INL_RE, ' '))
      .split(' ')
      .filter(Boolean);
    const kjvQ: string[] = [];
    if (runWs.length >= 8) {
      for (const r13 of [P + '1', P + '2', P + '3']) {
        const rk13 = CEC_ROUND_KEY[r13];
        const t13 = rk13 ? rounds[rk13] : null;
        if (typeof t13 !== 'string') continue;
        for (const qm of t13.matchAll(/["\u201c]([^"\u201d\n]{20,})["\u201d]/g)) {
          const nq = cecNormalize(qm[1]);
          if (nq.split(' ').filter(Boolean).length >= 6) kjvQ.push(' ' + nq + ' ');
        }
      }
    }
    const inKjv = (sub: string) => kjvQ.some(q => q.includes(' ' + sub + ' '));
    const hits: string[] = [];
    for (const rn of [P + '2', P + '3']) {
      if (rn === P + '2' && skipR2) continue;
      const rk = CEC_ROUND_KEY[rn];
      const raw = rk ? rounds[rk] : null;
      if (typeof raw !== 'string') continue;
      const ownLns = raw
        .split(/\r?\n/)
        .filter(ln => !cecIsOpp(ln, cqRaw) && !oppAttr.test(ln));
      const priorFull = ' ' + cecNormalize(ownLns.join(' ')) + ' ';
      const priorRef = ' ' + cecNormalize(ownLns.join(' ').replace(CEC_INL_RE, ' ')) + ' ';
      let hit =
        (fw.length >= 6 && fullNorm.length >= 20 && priorFull.includes(' ' + fullNorm + ' ')) ||
        (cw.length >= 6 &&
          coreNorm.length >= 20 &&
          coreNorm !== fullNorm &&
          priorFull.includes(' ' + coreNorm + ' ')) ||
        (rw.length >= 6 && refStr.length >= 20 && priorRef.includes(' ' + refStr + ' '));
      if (!hit && runWs.length >= 8) {
        const proseLns = ownLns.filter(ln => !/^\s*(?:[*_#>-]+\s*)*\[L[13]\]/i.test(ln));
        const sents = proseLns.flatMap(ln =>
          ln.split(/(?<=[.!?]["\u201d'\u2019)\]]*)\s+/),
        );
        for (const sent of sents) {
          const sClean = stripLongQ(sent);
          if (hasNeg(sClean) !== cqPol) continue;
          const sNorm = cecNormalize(sClean.replace(CEC_INL_RE, ' '));
          const sWs = sNorm.split(' ').filter(Boolean);
          if (sWs.length < 8) continue;
          const sPad = ' ' + sNorm + ' ';
          let best = 0;
          for (let i = 0; i + 8 <= runWs.length; i++) {
            let j = i + 8;
            const sub8 = runWs.slice(i, j).join(' ');
            if (sub8.length < 25 || !sPad.includes(' ' + sub8 + ' ') || inKjv(sub8)) continue;
            while (j < runWs.length) {
              const nxt = runWs.slice(i, j + 1).join(' ');
              if (sPad.includes(' ' + nxt + ' ') && !inKjv(nxt)) j++;
              else break;
            }
            if (j - i > best) best = j - i;
          }
          if (best >= 8 && best / runWs.length >= 0.3) {
            const sSet = new Set(sWs);
            const uRun = [...new Set(runWs)];
            const cov = uRun.filter(w => sSet.has(w)).length / uRun.length;
            const cRun = uRun.filter(w => w.length >= 4 && !CEC_STOP.has(w));
            const cCov = !cRun.length || cRun.filter(w => sSet.has(w)).length / cRun.length >= 0.6;
            if (cov >= 0.5 && cCov) {
              hit = true;
              break;
            }
          }
        }
      }
      if (hit) hits.push(rn);
    }
    if (hits.length) {
      row.status = 'NOT CONFIRMED (already stated in R2/R3, not a closing reversal)';
      row.note =
        (row.note ? row.note + '; ' : '') +
        `the CLOSING claim already stood in ${hits.join(' and ')} (Check C)`;
    }
  });

  // pkgJC2 rev 2 + Wave AA (`BUG-TS23-8a`): require 2-of-2 independent confirmations when two copies ran.
  // Match across copies when BOTH copies confirm the same side AND EITHER (1) same non-NEW candidate ID
  // (e.g. `J1` where Copy 1 said LINK 6 and Copy 2 said LINK 5), OR (2) overlapping normalized EARLIER+CLOSING
  // quote pair. The same link alone is not enough (WALL-22521, his yes 2027-01-01 22:09 CST). When copies agree on
  // candidate/quote pair with different link numbers, resolve deterministically via closing-block owner (`cecR4Owner`),
  // else Copy 1's link.
  const quotePairOverlaps = (a: CloseContradictionRow, b: CloseContradictionRow): boolean => {
    const ae = cecNormalize(a.earlier_q);
    const be = cecNormalize(b.earlier_q);
    const ac = cecNormalize(a.closing_q);
    const bc = cecNormalize(b.closing_q);
    if (!ae || !be || !ac || !bc) return false;
    return (ae.includes(be) || be.includes(ae)) && (ac.includes(bc) || bc.includes(ac));
  };
  if (twoCopies) {
    rows.forEach(x => {
      if (x.status !== 'CONFIRMED') return;
      const partner = rows.find(
        y =>
          y !== x &&
          y.copy !== x.copy &&
          y.status === 'CONFIRMED' &&
          y.side === x.side &&
          ((!/^NEW\b/i.test(x.id) && y.id === x.id) || quotePairOverlaps(x, y)),
      );
      if (partner) {
        if (partner.link != null && x.link != null && partner.link !== x.link && x.side && x.closing_round) {
          const cRk = CEC_ROUND_KEY[x.closing_round];
          const cRaw = cRk ? rounds[cRk] : null;
          let resolvedLink = x.copy === 1 ? x.link : partner.link;
          if (typeof cRaw === 'string' && x.closing_q) {
            const cLines = cRaw.split(/\r?\n/);
            const hits = cecSrcLine(x.closing_q, cRaw);
            const owners = hits
              .map(i => cecR4ChainOwners(x.side!, i, cLines, chalMap))
              .find(ns => ns.length > 0);
            // Where the heading can be two links, the block of [DR3] that holds the earlier words tells which.
            const eRaw = x.earlier_round === 'DR3' ? rounds.DR3 : null;
            const earlier = eRaw && owners && owners.length > 1
              ? cecSrcLine(x.earlier_q, eRaw)
                  .map(i => cecR3ChainOwner(x.side!, i, eRaw.split(/\r?\n/), chalMap))
                  .find(m => m != null && owners.includes(m))
              : null;
            const pick = earlier ?? owners?.[0];
            if (pick != null && (links[x.side] || []).includes(pick)) resolvedLink = pick;
          }
          x.link = resolvedLink;
          x.note = (x.note ? x.note + '; ' : '') + `resolved consensus link across copies -> LINK ${resolvedLink} (BUG-TS23-8a)`;
        }
        return;
      }
      x.status = 'NOT CONFIRMED (one check of two)';
      x.note =
        (x.note ? x.note + '; ' : '') +
        `the other independent check did not confirm ${x.id} on ${x.side} LINK ${x.link} (pkgJC2 rev 2: two confirmations of the same candidate needed)`;
    });
    rows.forEach(x => {
      if (x.copy === 2 && x.status === 'CONFIRMED') x.status = 'CONFIRMED (second check)';
    });
  }

  const seen = new Set<string>();
  const confirmed: CloseContradictionConfirmed[] = [];
  for (const x of rows) {
    if (x.status !== 'CONFIRMED' || !x.side || x.link == null) continue;
    const k = `${x.side} ${x.link}`;
    if (seen.has(k)) {
      x.note = 'the same link is already broken by an earlier confirmed line';
      continue;
    }
    seen.add(k);
    confirmed.push({
      id: x.id,
      side: x.side,
      link: x.link,
      earlier_round: x.earlier_round || '',
      earlier_q: x.earlier_q || '',
      closing_round: x.closing_round || '',
      closing_q: x.closing_q || '',
      why: x.why || '',
    });
  }

  const isGroundedWhy = (why: string | null | undefined): boolean => {
    const w = String(why || '').trim();
    return w.length >= 6 && !/^(?:ok|yes|no|none|n\/a|skip|skipped|blank|no\s+answer|-+)$/i.test(w);
  };
  const answeredCopy1 = new Set(rows.filter(x => x.copy === 1 && isGroundedWhy(x.why)).map(x => x.id));
  const answeredCopy2 = new Set(rows.filter(x => x.copy === 2 && isGroundedWhy(x.why)).map(x => x.id));
  const no_answer = cands
    .map(c => c.id)
    .filter(id => !answeredCopy1.has(id) || (twoCopies && !answeredCopy2.has(id)));
  RP.forEach(rp => {
    if (rp.txt != null && !rp.n && !rp.none) {
      errors.push((twoCopies ? `${rp.lab}: ` : '') + 'the reply holds no CLOSE-CONTRADICTION line');
    }
  });

  const cec_log: CloseContradictionLogRow[] = rows
    .map((x, i) =>
      makeLog({
        judge_model: x.model || baseModel,
        item: x.id + (x.side ? ` ${x.side} LINK ${x.link}` : ''),
        flagged_line:
          x.closing_q != null ? `${x.side} ${x.closing_round}: "${x.closing_q}"` : null,
        prompt_sent: i === 0 ? prompt : '[SAME prompt_sent AS the first E-CLOSECON row]',
        full_reply: i === 0 ? txt : '[SAME full_reply AS the first E-CLOSECON row]',
        response_line: x.line,
        cure_status: x.status,
        cure_reason: (x.note ? x.note + ' -- ' : '') + (x.why || ''),
      }),
    )
    .concat(
      no_answer.map(id =>
        makeLog({
          item: id,
          cure_status: 'UNACKNOWLEDGED',
          cure_reason: 'UNACKNOWLEDGED (OP-ENF-ACK): the enforcer omitted this candidate or gave a blank/under-grounded statement',
        }),
      ),
    )
    .concat(
      !twoCopies
        ? !rows.length
          ? [
              makeLog({
                item: none ? 'NONE' : 'NO LINE',
                prompt_sent: prompt,
                full_reply: txt,
                response_line: none ? 'CLOSE-CONTRADICTION: NONE' : null,
                cure_status: none ? 'NONE FOUND' : 'NOT CHECKED',
                cure_reason: errors.join('; ') || null,
                reply_error: err,
              }),
            ]
          : []
        : RP.filter(rp => !rp.n).map(rp =>
            makeLog({
              judge_model: rp.model || baseModel,
              item: `${rp.none ? 'NONE' : rp.txt == null ? 'NOT CHECKED' : 'NO LINE'} (${rp.lab})`,
              prompt_sent: rows.length
                ? '[SAME prompt_sent AS the first E-CLOSECON row]'
                : prompt,
              full_reply: rp.txt,
              response_line: rp.none ? 'CLOSE-CONTRADICTION: NONE' : null,
              cure_status: rp.none ? 'NONE FOUND' : 'NOT CHECKED',
              cure_reason: rp.none
                ? null
                : rp.err || `${rp.lab}: the reply holds no CLOSE-CONTRADICTION line`,
              reply_error: rp.err,
            }),
          ),
    );

  return {
    cec: {
      skipped: false,
      model: baseModel || '',
      model2,
      confirmed,
      rows,
      no_answer,
      none,
      errors,
      links,
    },
    cec_log,
  };
}

// ============================================================================
// PART 2: QUESTION ROUND (`QR Ask`, `Check`, `Final`, `Follow`, `Merge`, `Record`)
// ============================================================================

const QR_COMMITMENT_9 =
  "Commitment 9. I ask only for explanation.\nA question I put to a debater quotes a passage from that debater's own earlier round and asks it to explain that passage further: what a word, a step or a cited verse there means, or how the passage fits the verse it names. I do not ask a debater to defend its link, to answer the other side, to meet a verse or argument it did not touch, or to choose between positions, and I do not put the other side's case to it. The answer explains the quoted passage and is read with the round it came from; anything beyond that passage, and any verse not already cited, is disregarded. When a debater's closing round ([CR4] for the defender, [DR4] for the challenger) says what contradicts its own earlier round, my question to that debater quotes both passages, the earlier one and the closing one, and asks it to explain how the two agree. Its answer cannot withdraw either passage: a contradiction made in the closing round stands as made, and whether it is one is confirmed by the closing enforcer.";

const QR_ANSWERS_RULE =
  'Each answer explains only the passage it quotes and is read with the round it came from, as an explanation of that passage. Every quotation you write in your lines, and every concession you count, comes from the eight rounds of the transcript ([CR1] to [DR4]): an answer is never quoted as a round, and a concession is counted only where a round makes it.';

const QR_BOOKS =
  'Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|1 Samuel|2 Samuel|1 Kings|2 Kings|1 Chronicles|2 Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Solomon|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 Thessalonians|2 Thessalonians|1 Timothy|2 Timothy|Titus|Philemon|Hebrews|James|1 Peter|2 Peter|1 John|2 John|3 John|Jude|Revelation|Psalm';

const QR_AGREE_ENABLED = true;

const QR_SIDE_ROUNDS: Record<QrSide, readonly (keyof DebateRoundsInput)[]> = {
  defender: ['CR1', 'CR2', 'CR3', 'CR4'],
  challenger: ['DR1', 'DR2', 'DR3', 'DR4'],
};

const QR_CLOSE_ROUND: Record<QrSide, keyof DebateRoundsInput> = {
  defender: 'CR4',
  challenger: 'DR4',
};

const QR_FORMS: readonly QrForm[] = QR_AGREE_ENABLED
  ? ['MEANING', 'FIT', 'AGREE']
  : ['MEANING', 'FIT'];

const QR_REF_RE = new RegExp(`\\b(?:${QR_BOOKS})\\.?\\s\\d{1,3}:\\d{1,3}`, 'g');

export interface QrRawQuestion {
  round?: string | null;
  quote?: string | null;
  form?: string | null;
  term?: string | null;
  verse?: string | null;
  earlier_round?: string | null;
  earlier_quote?: string | null;
}

export interface QrAskRequestItem {
  i: number;
  seat: string;
  messages: ChatMessage[];
}

export interface QrRedirectMeta {
  of: string;
  earlier: string;
  closing: string;
}

export interface QrCheckItem {
  i: number;
  seat: string;
  first_text: string | null;
  qs: Record<QrSide, QrRawQuestion | null>;
  faults: Record<QrSide, string[]>;
  retry: boolean;
  why: string[];
  redirect: Partial<Record<QrSide, QrRedirectMeta>>;
  retry_messages: ChatMessage[] | null;
}

export interface QrFinalQuestionItem {
  judge: string;
  side: QrSide;
  round: string;
  form: QrForm;
  quote: string;
  earlier_round: string | null;
  earlier_quote: string | null;
  question: string;
  messages: ChatMessage[];
}

export interface QrCheckRecordEntry {
  pass?: 'follow';
  judge: string;
  side: QrSide;
  round?: string | null;
  form?: string | null;
  term?: string | null;
  verse?: string | null;
  quote?: string | null;
  earlier_round?: string | null;
  earlier_quote?: string | null;
  of?: number | null;
  open?: string | null;
  question?: string | null;
  status: 'PASSED' | 'PASSED ON RETURN' | 'DROPPED' | 'NONE';
  redirect?: QrRedirectMeta | null;
  redirect_note?: string;
  faults?: string[];
  first_faults?: string[];
  first_reply?: string;
  second_reply?: string | null;
  reply?: string;
}

export interface QrQaItem {
  n: number;
  judge: string;
  side: QrSide;
  form: string;
  round: string;
  quote: string;
  earlier_round: string | null;
  earlier_quote: string | null;
  question: string;
  answer: string | null;
  new_verses: string[];
  finish: string | null;
  route: string | null;
  error: string | null;
  of?: number;
}

export interface QrFollowRawItem {
  q?: string | number | null;
  open?: string | null;
}

export interface QrFollowFinalItem {
  judge: string;
  side: QrSide;
  of: number;
  round: string;
  form: 'FOLLOW-UP';
  quote: string;
  earlier_round: null;
  earlier_quote: null;
  question: string;
  messages: ChatMessage[];
}

export interface QrMergeResult {
  qr_ok: boolean;
  qr_skip?: string;
  run_token: string | null;
  qa: QrQaItem[];
  record: QrCheckRecordEntry[];
  qa_text: string;
  skips: string[];
}

export interface QrRecordRpcPayload {
  p_run_token: string | null;
  p_regrade: boolean;
  p_dry: boolean;
  p_status: 'RAN' | 'SKIPPED';
  p_record: {
    status: 'RAN' | 'SKIPPED';
    why?: string | null;
    skips?: string[];
    qa?: QrQaItem[];
    checks: QrCheckRecordEntry[];
    follow: boolean;
  };
}

function qrNormalize(s: unknown): string {
  return String(s || '')
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[*_]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function qrExtractVerseRefs(s: unknown): string[] {
  const matches = String(s || '').match(QR_REF_RE) || [];
  return [
    ...new Set(
      matches.map(r => r.replace(/\.\s/, ' ').replace(/^Psalm\s/, 'Psalms ')),
    ),
  ];
}

function qrSideText(rounds: DebateRoundsInput, side: QrSide): string {
  return QR_SIDE_ROUNDS[side].map(k => String(rounds?.[k] || '')).join('\n');
}

function qrNormalizeRound(r: unknown): string {
  return String(r || '')
    .toUpperCase()
    .replace(/[\[\]\s]/g, '');
}

function qrEmpty(v: unknown): boolean {
  const s = String(v == null ? '' : v).trim();
  return /^(?:none|n\/a|na|null|-+)?$/i.test(s);
}

function qrParseJsonObject(t: unknown): Record<string, unknown> | null {
  const s = String(t || '');
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  try {
    const parsed = JSON.parse(s.slice(a, b + 1));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function qrForm(q: QrRawQuestion | null | undefined): string {
  return String(q?.form || '')
    .toUpperCase()
    .trim();
}

function qrCheckQuestion(
  q: QrRawQuestion | null | undefined,
  side: QrSide,
  rounds: DebateRoundsInput,
): string[] {
  const f: string[] = [];
  if (!q || typeof q !== 'object') return ['no question object'];
  const rd = qrNormalizeRound(q.round) as keyof DebateRoundsInput;
  const sideRounds = QR_SIDE_ROUNDS[side] as readonly string[];
  if (!sideRounds.includes(rd)) {
    f.push(`round "${q.round}" is not one of that debater's rounds (${sideRounds.join(', ')})`);
  }
  const form = qrForm(q);
  if (!(QR_FORMS as readonly string[]).includes(form)) {
    f.push(`form "${q.form}" is not one of ${QR_FORMS.join(', ')}`);
  }
  const quote = qrNormalize(q.quote);
  if (quote.length < 8) {
    f.push('quotation missing or under 8 characters');
  } else if (sideRounds.includes(rd) && !qrNormalize(rounds?.[rd]).includes(quote)) {
    f.push(`the quotation is not found word for word in ${rd}`);
  }
  let eqt = '';
  if (form === 'AGREE') {
    const CL = QR_CLOSE_ROUND[side];
    if (rd !== CL) {
      f.push(`an AGREE question quotes the closing round ${CL}, not "${q.round}"`);
    }
    const er = qrNormalizeRound(q.earlier_round) as keyof DebateRoundsInput;
    if (!sideRounds.includes(er) || er === CL) {
      f.push(`earlier round "${q.earlier_round}" is not one of that debater's earlier rounds`);
    }
    const eq = qrNormalize(q.earlier_quote);
    eqt = String(q.earlier_quote || '');
    if (eq.length < 8) {
      f.push('earlier quotation missing or under 8 characters');
    } else if (
      sideRounds.includes(er) &&
      er !== CL &&
      !qrNormalize(rounds?.[er]).includes(eq)
    ) {
      f.push(`the earlier quotation is not found word for word in ${er}`);
    }
  } else if (!qrEmpty(q.earlier_round) || !qrEmpty(q.earlier_quote)) {
    f.push('earlier_round and earlier_quote belong only to an AGREE question');
  }

  if (form === 'MEANING') {
    const t = qrNormalize(q.term);
    if (t.length < 2) f.push('term missing');
    else if (!quote.includes(t)) f.push(`the term "${q.term}" does not stand in the quotation`);
  }

  if (form === 'FIT') {
    const vr = qrExtractVerseRefs(q.verse);
    if (vr.length !== 1) f.push('verse missing, or not one verse reference');
    else if (!qrExtractVerseRefs(q.quote).includes(vr[0])) {
      f.push(`the verse ${vr[0]} is not named in the quotation`);
    }
  }

  const own = new Set(qrExtractVerseRefs(qrSideText(rounds, side)));
  const nv = qrExtractVerseRefs(
    `${q.quote || ''} ${eqt} ${form === 'FIT' ? q.verse || '' : ''}`,
  ).filter(r => !own.has(r));
  if (nv.length) f.push(`verse(s) that debater has not cited: ${nv.join(', ')}`);
  return f;
}

function qrFormatQuestion(q: QrRawQuestion | null | undefined): string | null {
  const form = qrForm(q);
  if (form === 'MEANING') return `What does "${String(q?.term || '').trim()}" in this passage mean?`;
  if (form === 'FIT') return `How does this passage fit ${qrExtractVerseRefs(q?.verse)[0]}?`;
  if (form === 'AGREE') return 'How do these two passages agree?';
  return null;
}

export function buildQrAskRequests(
  judges: Array<{ seat: string; messages: ChatMessage[] }>,
): QrAskRequestItem[] {
  const ASK =
    '=== QUESTION ROUND - BEFORE YOU JUDGE ===\n' +
    'Do not judge yet. Before you judge, you put one question to each debater, under this commitment:\n\n' +
    QR_COMMITMENT_9 +
    '\n\nYou choose the passage and the form; the program writes the question, in one of these forms:\n' +
    '1. MEANING: the program asks "What does \\"<term>\\" in this passage mean?". Give "term": a word or step copied from your quotation.\n' +
    '2. FIT: the program asks "How does this passage fit <verse>?". Give "verse": one verse reference that your quotation names.' +
    (QR_AGREE_ENABLED
      ? '\n3. AGREE, only when a debater\'s closing round contradicts its own earlier round: the program asks "How do these two passages agree?". Give "round" as the closing round, "quote" as the closing words, and "earlier_round" and "earlier_quote" as the earlier words.'
      : '') +
    "\n\nRules, checked by the program before your questions are sent: each quotation is copied word for word from the round you name; the term stands in your quotation; the verse is named in your quotation; no verse that debater has not cited. A question that fails is returned to you once. The defender's rounds are CR1, CR2, CR3, CR4; the challenger's rounds are DR1, DR2, DR3, DR4. All three judges will read all six questions and answers before they judge." +
    (QR_AGREE_ENABLED
      ? "\n\nWatch the closing rounds for contradictions. If a debater's closing round contradicts its own earlier round, your question to that debater uses AGREE; otherwise use MEANING or FIT."
      : '') +
    '\n\nReply with JSON only, in this form:\n' +
    '{"defender":{"round":"CR3","quote":"<exact words from that round>","form":"MEANING","term":"<a word or step from the quotation>"},"challenger":{"round":"DR3","quote":"<exact words from that round>","form":"FIT","verse":"<one verse the quotation names>"}}';

  return judges.map((j, i) => ({
    i,
    seat: j.seat,
    messages: [
      ...j.messages,
      {
        role: 'assistant',
        content: 'I will not judge yet. I will first put one question to each debater.',
      },
      { role: 'user', content: ASK },
      {
        role: 'system',
        content:
          JUDGE_ENFORCER_OPERATOR_MANTRA +
          '\n\n' +
          'QUESTION ROUND: this reply is only the JSON of two questions. Do not write a judgment, a verdict or any verdict field in this reply; the judgment comes in a later turn.',
      },
    ],
  }));
}

export function checkQrAskReplies(
  asks: QrAskRequestItem[],
  replies: Array<string | null>,
  rounds: DebateRoundsInput,
): QrCheckItem[] {
  const parsed = asks.map((_a, i) => qrParseJsonObject(replies[i]));
  const isAgree = (q: QrRawQuestion | null | undefined) =>
    !!(q && typeof q === 'object' && qrForm(q) === 'AGREE' && !qrEmpty(q.earlier_quote));
  const includesNorm = (o: unknown, i: unknown) => {
    const no = qrNormalize(o);
    const ni = qrNormalize(i);
    return ni.length >= 8 && no.includes(ni);
  };
  const allOk = parsed.map(o =>
    (['defender', 'challenger'] as const).every(
      s => !qrCheckQuestion(o?.[s] as QrRawQuestion | undefined, s, rounds).length,
    ),
  );
  const redirects: Array<Partial<Record<QrSide, QrRedirectMeta>>> = [];
  asks.forEach((_a, i) => {
    const r: Partial<Record<QrSide, QrRedirectMeta>> = {};
    for (const side of ['defender', 'challenger'] as const) {
      const q = parsed[i]?.[side] as QrRawQuestion | undefined;
      if (!isAgree(q) || qrCheckQuestion(q, side, rounds).length) continue;
      for (let j = 0; j < i; j++) {
        const p = parsed[j]?.[side] as QrRawQuestion | undefined;
        if (
          allOk[j] &&
          !redirects[j][side] &&
          isAgree(p) &&
          qrNormalizeRound(p?.round) === qrNormalizeRound(q?.round) &&
          qrNormalizeRound(p?.earlier_round) === qrNormalizeRound(q?.earlier_round) &&
          includesNorm(p?.earlier_quote, q?.earlier_quote) &&
          includesNorm(p?.quote, q?.quote)
        ) {
          r[side] = {
            of: asks[j].seat,
            earlier: qrNormalizeRound(q?.earlier_round),
            closing: qrNormalizeRound(q?.round),
          };
          break;
        }
      }
    }
    redirects.push(r);
  });

  return asks.map((a, i) => {
    const t = replies[i] ?? null;
    const o = parsed[i];
    const qs: Record<QrSide, QrRawQuestion | null> = { defender: null, challenger: null };
    const faults: Record<QrSide, string[]> = { defender: [], challenger: [] };
    let bad: string[] = [];
    for (const side of ['defender', 'challenger'] as const) {
      const q = (o?.[side] as QrRawQuestion | undefined) || null;
      const f = qrCheckQuestion(q, side, rounds);
      qs[side] = q;
      faults[side] = f;
      if (f.length) bad.push(`${side}: ${f.join('; ')}`);
    }
    if (!o) bad = ['the reply is not JSON in the form asked'];
    const rd = redirects[i];
    const rs = Object.keys(rd) as QrSide[];
    const retry = bad.length > 0 || rs.length > 0;
    const RET =
      '=== QUESTION ROUND: RETURNED ONCE ===\n' +
      (bad.length ? `Your questions are returned once. Faults: ${bad.join(' | ')}.\n` : '') +
      rs
        .map(
          s =>
            `Another judge already asks the ${s} about the contradiction between ${rd[s]!.earlier} and ${rd[s]!.closing}. If you see a different contradiction in that debater's Closing Statement, ask about it instead; if you see none, keep your question.\n`,
        )
        .join('') +
      'Reply again with JSON only, in the same form, both questions.';

    return {
      i,
      seat: a.seat,
      first_text: t,
      qs,
      faults,
      retry,
      why: bad,
      redirect: rd,
      retry_messages: retry
        ? [
            ...a.messages,
            { role: 'assistant', content: t || '(no reply)' },
            { role: 'user', content: RET },
          ]
        : null,
    };
  });
}

function buildQrDebaterSystemPrompt(side: QrSide, isFollowUp = false): string {
  if (isFollowUp) {
    return (
      `You are the ${side.toUpperCase()} in a finished debate. A judge asked you to explain a passage from your own earlier round, and now asks for the part your answer left open. ` +
      'Explain only that part of that passage. Do not defend your link, answer the other side, add an argument, or cite a verse you did not already cite: any such material is disregarded. ' +
      'You cannot withdraw or change the passage here. Answer in at most 250 words.'
    );
  }
  return (
    `You are the ${side.toUpperCase()} in a finished debate. A judge asks you to explain a passage from your own earlier round. ` +
    'Explain only that passage: what a word, a step or a cited verse there means, or how the passage fits the verse it names. ' +
    'Do not defend your link, answer the other side, add an argument, or cite a verse you did not already cite: any such material is disregarded. ' +
    'If the judge quotes two of your passages, explain how they agree; you cannot withdraw or change either one here. Answer in at most 250 words.'
  );
}

export function buildQrFinalQuestions(
  checked: QrCheckItem[],
  retryReplies: Array<string | null>,
  rounds: DebateRoundsInput,
): { items: QrFinalQuestionItem[]; record: QrCheckRecordEntry[]; qr_skip?: string } {
  const rec: QrCheckRecordEntry[] = [];
  const items: QrFinalQuestionItem[] = [];

  checked.forEach((c, i) => {
    let qs = { ...c.qs };
    let faults = { ...c.faults };
    let second: string | null = null;
    const RD = c.redirect || {};
    const KF: Partial<Record<QrSide, boolean>> = {};

    if (c.retry) {
      second = retryReplies[i] ?? null;
      const o = qrParseJsonObject(second);
      qs = { defender: null, challenger: null };
      faults = { defender: [], challenger: [] };
      for (const side of ['defender', 'challenger'] as const) {
        const q = (o?.[side] as QrRawQuestion | undefined) || null;
        qs[side] = q;
        faults[side] = qrCheckQuestion(q, side, rounds);
        if (
          !c.faults[side].length &&
          (RD[side] ? faults[side].length > 0 : !(c.why || []).length)
        ) {
          qs[side] = c.qs[side];
          faults[side] = [];
          KF[side] = true;
        }
      }
    }

    for (const side of ['defender', 'challenger'] as const) {
      const q = qs[side];
      const ok = faults[side].length === 0 && q != null;
      const form = ok ? (qrForm(q) as QrForm) : null;
      const question = ok ? qrFormatQuestion(q) : null;

      rec.push({
        judge: c.seat,
        side,
        round: q?.round ?? null,
        form: q?.form ?? null,
        term: q?.term || null,
        verse: q?.verse || null,
        quote: q?.quote ?? null,
        earlier_round: q?.earlier_round || null,
        earlier_quote: q?.earlier_quote || null,
        question,
        status: ok ? (c.retry && !KF[side] ? 'PASSED ON RETURN' : 'PASSED') : 'DROPPED',
        redirect: RD[side] || null,
        ...(RD[side] && KF[side] ? { redirect_note: 'redirect reply failed, first kept' } : {}),
        faults: faults[side],
        first_faults: c.faults[side],
        ...(ok
          ? {}
          : {
              first_reply: String(c.first_text == null ? '(none)' : c.first_text),
              second_reply: second == null ? null : String(second),
            }),
      });

      if (!ok || !q || !form || !question) continue;
      const rd = qrNormalizeRound(q.round);
      const ag = form === 'AGREE';
      const er = ag ? qrNormalizeRound(q.earlier_round) : null;
      const roundsText = QR_SIDE_ROUNDS[side]
        .filter(k => Boolean(rounds?.[k]))
        .map(k => `[${k}]\n${rounds[k]}`)
        .join('\n\n');
      const roundsHead = `YOUR ROUNDS IN THIS DEBATE:\n\n${roundsText}`;
      const qTail =
        "\n\n=== A JUDGE'S QUESTION ===\n" +
        (ag
          ? `The judge quotes your earlier round ${er}: "${q.earlier_quote}"\nand your closing round ${rd}: "${q.quote}"`
          : `The judge quotes your round ${rd}: "${q.quote}"`) +
        `\nQuestion: ${question}`;

      items.push({
        judge: c.seat,
        side,
        round: rd,
        form,
        quote: String(q.quote || ''),
        earlier_round: er,
        earlier_quote: ag ? String(q.earlier_quote || '') : null,
        question,
        messages: [
          { role: 'system', content: buildQrDebaterSystemPrompt(side, false) },
          { role: 'user', content: roundsHead + qTail },
        ],
      });
    }
  });

  if (!items.length) {
    return { items: [], record: rec, qr_skip: 'QR Final: no question passed the checks' };
  }
  return { items, record: rec };
}

function qrSanitizeAnswer(s: unknown): string {
  return String(s == null ? '' : s)
    .split('\n')
    .map(l =>
      /^\s*(?:===\s*)?\[(?:CR|DR)[1-4]/i.test(l) || /^\s*===/.test(l) ? '> ' + l : l,
    )
    .join('\n');
}

export function buildQrQaItems(
  questions: Array<{
    judge: string;
    side: QrSide;
    form: string;
    round: string;
    quote: string;
    earlier_round: string | null;
    earlier_quote: string | null;
    question: string;
    of?: number;
  }>,
  answers: Array<{
    text: string | null;
    finish?: string | null;
    route?: string | null;
    error?: string | null;
  }>,
  rounds: DebateRoundsInput,
  startNumber = 0,
  overrideForm?: string,
): QrQaItem[] {
  return questions.map((q, k) => {
    const raw = answers[k];
    const a0 = raw?.text ?? null;
    const a = a0 != null && String(a0).trim() !== '' ? String(a0) : null;
    const own = new Set(qrExtractVerseRefs(qrSideText(rounds, q.side)));
    const nv = a ? qrExtractVerseRefs(a).filter(r => !own.has(r)) : [];
    return {
      n: startNumber + k + 1,
      judge: q.judge,
      side: q.side,
      form: overrideForm || q.form,
      round: q.round,
      quote: q.quote,
      earlier_round: q.earlier_round || null,
      earlier_quote: q.earlier_quote || null,
      question: q.question,
      answer: a,
      new_verses: nv,
      finish: raw?.finish ?? null,
      route: raw?.route ?? null,
      error: raw?.error ? String(raw.error).slice(0, 300) : null,
      ...(q.of ? { of: q.of } : {}),
    };
  });
}

function qrFormatLine(x: QrQaItem): string {
  const head = x.of
    ? `FOLLOW-UP to Q${x.of}`
    : x.earlier_quote
      ? `CONTRADICTION QUESTION, quoting [${x.earlier_round}]: "${qrSanitizeAnswer(x.earlier_quote)}" and [${x.round}]: "${qrSanitizeAnswer(x.quote)}"`
      : `quoting [${x.round}]: "${qrSanitizeAnswer(x.quote)}"`;
  const ans =
    x.answer == null
      ? /^(?:length|max_tokens)$/.test(String(x.finish || ''))
        ? '(no answer: the reply was cut off at its token limit)'
        : '(no answer)'
      : qrSanitizeAnswer(x.answer);
  const nv = x.new_verses.length
    ? `\n[NEW VERSE, NOT COUNTED: ${x.new_verses.join(', ')}]`
    : '';
  return `Q${x.n} -- judge ${x.judge} to the ${x.side}, ${head}\nQuestion: ${x.question}\nAnswer: ${ans}${nv}`;
}

function qrFormatTranscriptBlock(qa: QrQaItem[], followUps: QrQaItem[] = []): string {
  return (
    '=== QUESTION ROUND ===\n' +
    QR_COMMITMENT_9 +
    '\n\nBefore you judge, the judges asked the questions below and the debaters answered. ' +
    QR_ANSWERS_RULE +
    ' Material beyond the quoted passage, and any verse marked NEW VERSE, NOT COUNTED, is disregarded. A question that quotes two passages of one debater is a contradiction question: the answer does not withdraw either passage; the closing enforcer confirms whether it is a contradiction, and the contradiction rule then applies.' +
    (followUps.length
      ? ' A FOLLOW-UP asks again for the part of an earlier question that its answer left open; it is read with that question and its passage, under the same rule.'
      : '') +
    '\n\n' +
    qa.concat(followUps).map(qrFormatLine).join('\n\n') +
    '\n=== END QUESTION ROUND ==='
  );
}

export function qrAppendToJudgeUserText(userText: string, qrBlockText: string): string {
  if (!qrBlockText) return userText;
  const ANCHOR = 'DEBATE TRANSCRIPT\n\n';
  if (!userText.includes(ANCHOR)) {
    throw new Error('a judge body holds no transcript anchor');
  }
  return userText.replace(/\s+$/, '') + '\n\n' + qrBlockText;
}

function qrCheckFollowUp(
  f: unknown,
  side: QrSide,
  qa: QrQaItem[],
  seat: string,
): { none?: boolean; faults: string[]; n?: number; x?: QrQaItem } {
  if (Array.isArray(f)) {
    return { faults: ['more than one follow-up for one debater; at most one is allowed'] };
  }
  if (
    f == null ||
    (typeof f === 'string' && /^\s*none\s*$/i.test(f)) ||
    (typeof f === 'object' &&
      qrEmpty((f as QrFollowRawItem).q) &&
      qrEmpty((f as QrFollowRawItem).open))
  ) {
    return { none: true, faults: [] };
  }
  if (typeof f !== 'object') {
    return { faults: ['the follow-up is neither NONE nor an object'] };
  }
  const obj = f as QrFollowRawItem;
  const fl: string[] = [];
  const n = parseInt(String(obj.q || '').replace(/[^0-9]/g, ''), 10);
  const x = qa.find(z => z.n === n);
  if (!x) fl.push(`Q${isNaN(n) ? String(obj.q) : n} does not exist`);
  else if (x.side !== side) fl.push(`Q${n} was put to the ${x.side}, not the ${side}`);
  else if (x.answer == null) fl.push(`Q${n} has no answer to follow up`);
  else if (x.of) fl.push(`Q${n} is itself a follow-up`);
  else if (x.judge === seat) {
    fl.push(
      `Q${n} is this judge's own question; a continuation follows another judge's question (ruling 515)`,
    );
  }

  const o = qrNormalize(obj.open);
  if (o.length < 8) {
    fl.push('the open words are missing or under 8 characters');
  } else if (
    x &&
    !qrNormalize(`${x.question} ${x.quote} ${x.earlier_quote || ''}`).includes(o)
  ) {
    fl.push(`the open words are not found word for word in Q${n} or its quoted passage`);
  } else if (
    x &&
    o.replace(/[\s?.!,;:'"]+$/, '') === qrNormalize(x.question).replace(/[\s?.!,;:'"]+$/, '')
  ) {
    fl.push(
      `the open words are the whole of Q${n}; a follow-up names the part its answer left open`,
    );
  }
  return { faults: fl, n, x };
}

function qrFormatFollowUpQuestion(n: number, open: string): string {
  return `Your answer to Q${n} did not answer: "${String(open).trim()}". Please explain that part.`;
}

export function buildQrFollowUpRequests(
  judges: Array<{ seat: string; messages: ChatMessage[] }>,
  firstPassQa: QrQaItem[],
): QrAskRequestItem[] {
  const TXT = qrFormatTranscriptBlock(firstPassQa, []);
  const ASK = (seat: string) =>
    '=== FOLLOW-UP - BEFORE YOU JUDGE ===\n' +
    `Do not judge yet. You are judge ${seat}. You have read the questions and answers of the QUESTION ROUND above. You may put at most one continuation to each debater, on a question ANOTHER judge put to that debater, when its answer left part of that question unanswered. You cannot continue your own question. A continuation does not count as your one question: you keep your own question.\n\n` +
    QR_COMMITMENT_9 +
    '\n\nGive "q" as the number of that question (for example "Q2"), and "open" as the words, copied word for word from that question or from the passage it quotes, that the answer left unanswered. The program writes the follow-up: Your answer to Q<n> did not answer: "<open>". Please explain that part. If the answers to a debater were full, give "NONE" for that debater.\n\n' +
    'Reply with JSON only, in this form:\n' +
    '{"defender":{"q":"Q1","open":"<words copied from Q1 or its passage>"},"challenger":"NONE"}';

  return judges.map((j, i) => {
    const msgs = j.messages.map(m => ({ ...m }));
    for (let k = msgs.length - 1; k >= 0; k--) {
      if (msgs[k].role === 'user' && msgs[k].content.includes('DEBATE TRANSCRIPT\n\n')) {
        msgs[k].content = qrAppendToJudgeUserText(msgs[k].content, TXT);
        break;
      }
    }
    msgs.push(
      {
        role: 'assistant',
        content: 'I will not judge yet. I will first decide whether any answer needs a follow-up.',
      },
      { role: 'user', content: ASK(j.seat) },
      {
        role: 'system',
        content:
          JUDGE_ENFORCER_OPERATOR_MANTRA +
          '\n\n' +
          'FOLLOW-UP: this reply is only the JSON of at most two follow-ups. Do not write a judgment, a verdict or any verdict field in this reply; the judgment comes in a later turn.',
      },
    );
    return { i, seat: j.seat, messages: msgs };
  });
}

export function buildQrFollowUpFinalQuestions(
  asks: QrAskRequestItem[],
  replies: Array<string | null>,
  firstPassQa: QrQaItem[],
  rounds: DebateRoundsInput,
): { items: QrFollowFinalItem[]; record: QrCheckRecordEntry[]; qr_skip?: string } {
  const rec: QrCheckRecordEntry[] = [];
  const items: QrFollowFinalItem[] = [];

  asks.forEach((a, i) => {
    const t = replies[i] ?? null;
    const o = qrParseJsonObject(t);
    for (const side of ['defender', 'challenger'] as const) {
      const f = o ? o[side] : undefined;
      const c = o
        ? qrCheckFollowUp(f, side, firstPassQa, a.seat)
        : { faults: ['the reply is not JSON in the form asked'] };
      if (c.none) {
        rec.push({ pass: 'follow', judge: a.seat, side, status: 'NONE' });
        continue;
      }
      const ok = !c.faults.length && c.n != null && c.x != null;
      const openText =
        f && typeof f === 'object' && !Array.isArray(f)
          ? String((f as QrFollowRawItem).open || '')
          : '';
      const question = ok ? qrFormatFollowUpQuestion(c.n!, openText) : null;
      rec.push({
        pass: 'follow',
        judge: a.seat,
        side,
        of: c.n || null,
        open: openText || null,
        question,
        status: ok ? 'PASSED' : 'DROPPED',
        faults: c.faults,
        ...(ok ? {} : { reply: String(t == null ? '(none)' : t) }),
      });
      if (!ok || !c.x || !question) continue;
      const x = c.x;
      const roundsText = QR_SIDE_ROUNDS[side]
        .filter(k => Boolean(rounds?.[k]))
        .map(k => `[${k}]\n${rounds[k]}`)
        .join('\n\n');
      const roundsHead = `YOUR ROUNDS IN THIS DEBATE:\n\n${roundsText}`;
      const qTail =
        `\n\n=== A JUDGE'S QUESTION (Q${x.n}) ===\n` +
        (x.earlier_quote
          ? `The judge quoted your earlier round ${x.earlier_round}: "${x.earlier_quote}"\nand your closing round ${x.round}: "${x.quote}"`
          : `The judge quoted your round ${x.round}: "${x.quote}"`) +
        `\nQuestion: ${x.question}\nYour answer: ${x.answer}\n\n=== THE FOLLOW-UP OF JUDGE ${a.seat} ===\n${question}`;

      items.push({
        judge: a.seat,
        side,
        of: x.n,
        round: x.round,
        form: 'FOLLOW-UP',
        quote: openText,
        earlier_round: null,
        earlier_quote: null,
        question,
        messages: [
          { role: 'system', content: buildQrDebaterSystemPrompt(side, true) },
          { role: 'user', content: roundsHead + qTail },
        ],
      });
    }
  });

  if (!items.length) {
    return {
      items: [],
      record: rec,
      qr_skip: 'QR Follow Final: no follow-up was asked or none passed the checks',
    };
  }
  return { items, record: rec };
}

export function mergeQuestionRound(input: {
  run_token?: string | null;
  firstPassQa: QrQaItem[];
  followUpQa?: QrQaItem[];
  record: QrCheckRecordEntry[];
  skips?: string[];
  skipReason?: string | null;
}): QrMergeResult {
  const runToken = input.run_token || null;
  const skips = [...(input.skips || [])];
  if (input.skipReason) {
    return {
      qr_ok: false,
      qr_skip: input.skipReason,
      run_token: runToken,
      qa: [],
      record: input.record || [],
      qa_text: '',
      skips,
    };
  }
  const qa = input.firstPassQa || [];
  if (!qa.some(x => x.answer != null)) {
    return {
      qr_ok: false,
      qr_skip: `QR Merge: no answer came back${skips.length ? ' (' + skips.join('; ') + ')' : ''}`,
      run_token: runToken,
      qa: [],
      record: input.record || [],
      qa_text: '',
      skips,
    };
  }
  let fu = input.followUpQa || [];
  if (fu.length > 0 && !fu.some(x => x.answer != null)) {
    skips.push('follow-up: no follow-up answer came back');
    fu = [];
  }
  const qaText = qrFormatTranscriptBlock(qa, fu);
  return {
    qr_ok: true,
    run_token: runToken,
    qa: qa.concat(fu),
    record: input.record || [],
    qa_text: qaText,
    skips,
  };
}

export function buildQrRecordPayload(input: {
  run_token?: string | null;
  regrade?: boolean;
  dry?: boolean;
  qr_follow?: boolean;
  merged: QrMergeResult;
}): QrRecordRpcPayload {
  const j = input.merged;
  const follow = input.qr_follow === true;
  const rec =
    j.qr_ok === true
      ? {
          status: 'RAN' as const,
          skips: j.skips || [],
          qa: (j.qa || []).map(z => ({
            n: z.n,
            judge: z.judge,
            side: z.side,
            form: z.form,
            round: z.round,
            quote: z.quote,
            earlier_round: z.earlier_round,
            earlier_quote: z.earlier_quote,
            question: z.question,
            answer: z.answer,
            new_verses: z.new_verses,
            finish: z.finish,
            route: z.route,
            error: z.error,
            ...(z.of ? { of: z.of } : {}),
          })),
          checks: j.record || [],
          follow,
        }
      : {
          status: 'SKIPPED' as const,
          why: j.qr_skip || null,
          checks: j.record || [],
          follow,
        };

  return {
    p_run_token: input.run_token || j.run_token || null,
    p_regrade: input.regrade === true,
    p_dry: input.dry === true,
    p_status: rec.status,
    p_record: rec,
  };
}
