import { ContractError } from '../core/contracts.ts';
import { splitPressedWithBody } from '../core/panel_artifacts.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';

const VP4_STOP = new Set([
  'The', 'A', 'An', 'And', 'But', 'Or', 'Of', 'In', 'On', 'To', 'For', 'By', 'At', 'As', 'With', 'From',
  'That', 'This', 'These', 'Those', 'He', 'His', 'Him', 'She', 'Her', 'It', 'Its', 'They', 'Their', 'I',
  'We', 'Our', 'You', 'Your', 'Then', 'So', 'No', 'Not', 'Is', 'Was', 'Be', 'When', 'Where', 'Which',
  'Who', 'Whom', 'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', 'Genesis', 'Exodus', 'Isaiah',
  'Numbers', 'Ruth', 'Samuel', 'Kings', 'Chronicles', 'Ezra', 'Corinthians', 'Galatians', 'Hebrews',
  'Psalms', 'Psalm', 'Deuteronomy', 'Leviticus', 'Jeremiah',
]);
void VP4_STOP;

function switchOn(name: string): boolean {
  const g = globalThis as unknown as {
    Deno?: { env?: { get(k: string): string | undefined } };
    process?: { env?: Record<string, string | undefined> };
  };
  let raw: string | undefined;
  try {
    raw = g.Deno?.env?.get(name) ?? g.process?.env?.[name];
  } catch {
    raw = undefined;
  }
  return raw != null && /^(?:1|true|yes|on)$/i.test(raw.trim());
}
/** The six sheets name the same words of a verse again: an "ALSO IN THIS VERSE" line that adds no word is left out. */
function withoutRepeats(lines: string[]): string[] {
  const seen = new Set<string>();
  return lines.filter(line => {
    const ref = line.slice(0, line.indexOf(' -- '));
    const keys = [...line.slice(ref.length).matchAll(/\b([HG]\d{1,5})\b/g)].map(m => `${ref} ${m[1]}`);
    const adds = keys.some(k => !seen.has(k));
    keys.forEach(k => seen.add(k));
    return adds || !/ -- ALSO IN THIS VERSE/.test(line);
  });
}
/** No word line of a pressed verse is cut from the press check's list. Default OFF. */
export const pressedVerseLinesKeptEnabled = (): boolean => switchOn('PRESSED_VERSE_LINES_KEPT_ENABLED');
/** The word lines that THE WORD question of the press check needs (words W1 draft 4). Default OFF. */
export const pressWordLinesEnabled = (): boolean => switchOn('PRESS_WORD_QUESTION_ENABLED');

export interface RoundSet {
  gr1?: string | null;
  gr2?: string | null;
  dr3?: string | null;
  cr1?: string | null;
  cr2?: string | null;
  cr3?: string | null;
  [key: string]: unknown;
}

export interface AssumeCheckBuildInput {
  init_seats?: { run_token?: unknown; [key: string]: unknown } | null;
  resolve_seats?: { enforcer?: { api_model?: string; max_tokens?: number } | null; [key: string]: unknown } | null;
  regrade_load_executed?: boolean;
  regrade_load?: { f?: RoundSet | null; [key: string]: unknown } | null;
  final_output?: RoundSet | null;
  rounds?: RoundSet | null;
  /** Wave BJ Hotfix 14 (`BUG-TS73-1`): live `[L2]` lexical sheets keyed by round (`C2..D4`). */
  l2_sheets?: Record<string, string | null | undefined> | null;
  /** Draft 11 Part Three #11 & D4: when true, runs ASSUMES-only over Rounds 1 & 2 (no R3/presses). */
  assumes_only_r2?: boolean;
}

export interface Vp4AllItem {
  n: number;
  link: number;
  has: boolean;
  q: string;
  txt: string;
}

export interface Vp4AssumesItem {
  n: number;
  link: number | null;
  assumes: string;
  rows_give: string;
  from_gr1?: number;
  r2?: boolean;
}

export interface Vp4RoundParsed {
  all: Vp4AllItem[];
  assumesList: Vp4AssumesItem[];
  bySide: Record<string, Array<{ side: 'DEFENDER' | 'CHALLENGER' } & Vp4AssumesItem>>;
}

export interface PressItem {
  side: 'DEFENDER' | 'CHALLENGER';
  n: number;
  link: number | null;
  ref: string;
  words: string;
  means: string;
  l2?: string;
  l3?: string;
  l4?: string;
  pressing_round?: 'DR2' | 'CR3';
  pressing_block?: string;
  referenced_blocks?: Array<{ label: string; text: string }>;
  line: string;
}

export interface VerseQuote {
  ref: string;
  w: string;
}

const vp4Norm = (s: unknown): string =>
  String(s || '')
    .toLowerCase()
    .replace(/\\+"/g, '"')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const vp4Q1 = (t: unknown): string => {
  const s = String(t || '');
  const m =
    s.match(/Quote\s*\[[CD]R\d\]\s*:\s*["“]([\s\S]*?)["”](?=\s*(?:Charge|\n|$))/i) ||
    s.split(/ASSUMES\s*:/i)[0].match(/["“]([^"”]{12,})["”]/);
  return m ? vp4Norm(m[1]) : '';
};

const vp4Same = (a: string, b: string): boolean => {
  if (!a || !b) return false;
  if (a === b) return true;
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  return s.split(' ').length >= 6 && l.includes(s);
};

export function vp4Block(t: unknown, k: number, n?: number | null): string {
  const s = String(t || '');
  const H = [...s.matchAll(/^[ \t>*#_-]*LINK\s+(\d+)\b[^\n]*/gim)];
  const tg =
    n == null
      ? null
      : H.find(x => {
          const m = x[0].match(/(?:\[\s*premise\s+(\d+)\s*\]|\(\s*premise\s+(\d+)\s*\))/i);
          return Boolean(m && +(m[1] || m[2]) === n);
        });
  const h = tg || H.find(x => +x[1] === k);
  if (!h || h.index == null) return '';
  const nx = H.find(x => x.index != null && x.index > h.index!);
  let e = nx && nx.index != null ? nx.index : s.length;
  const u = s.slice(h.index).search(/UNSUPPORTED-L4 PREMISES/i);
  if (u >= 0 && h.index + u < e) e = s.lastIndexOf('\n', h.index + u);
  return s.slice(h.index, e).trim();
}

const cleanPressingBlock = (raw: string): string => {
  let out = String(raw || '').trim();
  const cutStructural = out.search(
    /\n[ \t]*(?:\*{0,2}[ \t]*PREMISE COUNT\s*:|---[ \t]*(?:\n|$)|#{1,6}\s+(?!\**[ \t]*(?:\d+[.)]|LINK\b)))/i,
  );
  const cutCapsHeading = out.search(
    /\n[ \t]*\*\*(?!PRESSED WITH\b|LINK\b)[A-Z][A-Z' -]{4,}\*\*[ \t]*:?(?=\n|$)/,
  );
  const cuts = [cutStructural, cutCapsHeading].filter(c => c >= 0);
  if (cuts.length > 0) out = out.slice(0, Math.min(...cuts)).trim();
  return out;
};

const extractPrefixedLinkBlock = (roundText: unknown, sidePrefix: string, linkNum: number): string => {
  const s = String(roundText || '');
  const headingRe =
    /^[ \t>*#_-]*(?:(?:\d+[.)][ \t]*)?[*_`]*LINK\s+([CD]?\d+)\b|[*_`]*([CD]\d+)(?:\s*(?:[.:]|--|\u2014|\u2013)|\s+(?:and\b|KEYSTONE\b)))[^\n]*/gim;
  const H = [...s.matchAll(headingRe)];
  const prefTarget = `${sidePrefix.toUpperCase()}${linkNum}`;
  const bareTarget = String(linkNum);
  const tokenOf = (m: RegExpMatchArray): string => (m[1] || m[2] || '').toUpperCase();
  const h = H.find(x => tokenOf(x) === prefTarget) || H.find(x => tokenOf(x) === bareTarget);
  if (!h || h.index == null) return '';
  const nx = H.find(x => x.index != null && x.index > h.index!);
  let e = nx && nx.index != null ? nx.index : s.length;
  const u = s.slice(h.index).search(/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/i);
  if (u >= 0 && h.index + u < e) e = s.lastIndexOf('\n', h.index + u);
  return s.slice(h.index, e).trim();
};

const extractReferencedBlocks = (
  blockText: string,
  F: RoundSet,
): Array<{ label: string; text: string }> => {
  const roundMap: Record<string, unknown> = {
    CR1: F.cr1,
    CR2: F.cr2,
    CR3: F.cr3,
    DR1: F.gr1,
    DR2: F.gr2,
    DR3: F.dr3,
  };
  const out: Array<{ label: string; text: string }> = [];
  const seen = new Set<string>();
  const addRef = (roundTagRaw: string, linkTokenRaw: string): void => {
    const roundTag = roundTagRaw.toUpperCase();
    const linkToken = linkTokenRaw.toUpperCase();
    const numMatch = linkToken.match(/(\d+)$/);
    if (!numMatch) return;
    const linkNum = Number(numMatch[1]);
    const label = `[${roundTag}] LINK ${linkToken}`;
    if (seen.has(label)) return;
    const roundText = roundMap[roundTag];
    if (!roundText) return;
    let text = vp4Block(roundText, linkNum);
    if (!text) {
      const inferredPrefix = /^[CD]\d+$/.test(linkToken)
        ? linkToken[0]
        : roundTag.startsWith('CR')
          ? 'D'
          : 'C';
      text = extractPrefixedLinkBlock(roundText, inferredPrefix, linkNum);
    }
    if (!text) return;
    seen.add(label);
    out.push({ label, text });
  };

  for (const m of blockText.matchAll(
    /\[(CR[1-3]|DR[1-3])\][ \t,:(-]{1,8}(?:(?:at|in|of|from)[ \t]+)?\b(?:LINK\s+([CD]?\d+)|([CD]\d+))\b/gi,
  )) {
    addRef(m[1], m[2] || m[3]);
  }
  for (const m of blockText.matchAll(
    /\b(?:LINK\s+([CD]?\d+)|([CD]\d+))\b(?:[ \t]+(?:in|of|from|at))?[ \t,(]{1,4}\[(CR[1-3]|DR[1-3])\](?![ \t,:(-]{0,8}\b(?:LINK\s+)?[CD]?\d+\b)/gi,
  )) {
    addRef(m[3], m[1] || m[2]);
  }
  return out;
};

export function vp4Quotes(b: unknown): string[] {
  const out = [...String(b || '').matchAll(/"([^"\n]{2,})"|\u201c([^\u201d\n]{2,})\u201d/g)].map(
    m => m[1] || m[2],
  );
  for (const raw of String(b || '').split('\n')) {
    const ln = raw.replace(/[*_`]+/g, '').trim();
    const m = ln.match(
      /^(?:[-\u2022>]\s*)?\[L[13]\]\s*(?:(?:[123]\s+)?(?:Song of Solomon|[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?)\s+\d+:\d+(?:\s*[-\u2013]\s*\d+)?)\s*(?:margin\s*)?(?:[:\-\u2013\u2014]|--)?\s*(.+)$/i,
    );
    if (!m) continue;
    const w = m[1].replace(/\s*\[L[1-4]\]\s*$/i, '').trim();
    if (w.length < 18 || (w.match(/\b[A-Za-z]{2,}\b/g) || []).length < 4) continue;
    if (
      /^["\u201c]|^(?:gives|says|states|reads|writes|shows|proves|establishes|demonstrates|argues|claims|means|confirms|supports)\b/i.test(
        w,
      )
    ) {
      continue;
    }
    if (!out.includes(w)) out.push(w);
  }
  return out;
}

function createVp4Parser() {
  const cache = new Map<string, Vp4RoundParsed>();

  const vp4Round = (raw: unknown): Vp4RoundParsed => {
    const t = String(raw || '');
    const cached = cache.get(t);
    if (cached) return cached;
    const i = t.search(/UNSUPPORTED-L4 PREMISES/i);
    if (i < 0) {
      const z: Vp4RoundParsed = { all: [], assumesList: [], bySide: {} };
      cache.set(t, z);
      return z;
    }
    let body = t.slice(t.indexOf('\n', i) + 1);
    const e = body.search(/\n[ \t]*(?:#{1,3}\s(?![ \t]*\**[ \t]*\d+[.)])|---[ \t]*\n|\*\*[A-Z][A-Z\x27 -]{4,}\*\*)/);
    if (e >= 0) body = body.slice(0, e);
    const all: Vp4AllItem[] = [];
    const assumesList: Vp4AssumesItem[] = [];
    const chunks = body
      .split(/\n(?=[ \t]*(?:#{1,6}[ \t]*)?\**[ \t]*\d+[.)]\**\s)/)
      .reduce<{ p: string[]; f: boolean | null }>(
        (a, x, idx, A) => {
          const H = (y: string): boolean =>
            /^\s*(?:#{1,6}\s*)?\**\s*\d+[.)]\**\s/.test(y) && (a.f === null || a.f === /^\s*#/.test(y));
          if (a.f === null && H(x)) a.f = /^\s*#/.test(x);
          if (H(x)) a.p.push(x);
          else if (a.p.length && !(/^\s*$/.test(x) && idx + 1 < A.length && H(A[idx + 1]))) {
            a.p[a.p.length - 1] += '\n' + x;
          }
          return a;
        },
        { p: [], f: null },
      ).p;

    for (const p of chunks) {
      const m = p.match(/^\s*(?:#{1,6}\s*)?\**\s*(\d+)[.)]\**\s+([\s\S]*)$/);
      if (!m) continue;
      const txt = m[2];
      const lk = txt.match(/^\s*\**\s*LINK\s+(\d+)/i);
      const link = lk ? +lk[1] : +m[1];
      all.push({ n: +m[1], link, has: /ASSUMES\s*:/i.test(txt), q: vp4Q1(txt), txt });
      const a = txt.match(/ASSUMES\s*:\s*([\s\S]*?)\s*(?:ROWS GIVE\s*:|\nPRESSED WITH|$)/i);
      if (!a) continue;
      const r = txt.match(/ROWS GIVE\s*:\s*([\s\S]*?)\s*(?:\nPRESSED WITH|$)/i);
      assumesList.push({
        n: +m[1],
        link,
        assumes: a[1].replace(/\s+/g, ' ').trim(),
        rows_give: r ? r[1].replace(/\s+/g, ' ').trim() : '',
      });
    }
    const z: Vp4RoundParsed = { all, assumesList, bySide: {} };
    cache.set(t, z);
    return z;
  };

  const vp4List = (t: unknown, side: 'DEFENDER' | 'CHALLENGER') => {
    const r = vp4Round(t);
    if (!r.bySide[side]) r.bySide[side] = r.assumesList.map(x => ({ side, ...x }));
    return r.bySide[side].slice();
  };

  const vp4All = (t: unknown) => vp4Round(t).all;

  const vp4G1 = (g1: unknown, g2: unknown) => {
    const A = vp4All(g1).filter(p => p.has && p.q);
    const B = vp4All(g2).filter(p => !p.has && p.q);
    const out: Array<{ side: 'DEFENDER' | 'CHALLENGER' } & Vp4AssumesItem> = [];
    const used = new Set<number>();
    for (const b of B) {
      const a = A.find(x => !used.has(x.n) && vp4Same(x.q, b.q));
      if (!a) continue;
      const one = vp4List(g1, 'DEFENDER').find(x => x.n === a.n);
      if (!one) continue;
      used.add(a.n);
      out.push({
        ...one,
        assumes: one.assumes.replace(/\*+/g, '').replace(/\s+/g, ' ').trim(),
        rows_give: one.rows_give.replace(/\*+/g, '').replace(/\s+/g, ' ').trim(),
        n: b.n,
        link: b.link,
        from_gr1: a.n,
      });
    }
    return out;
  };

  const vp525R2 = (t2Raw: unknown, t3: unknown, have: Set<number>) => {
    const t2 = String(t2Raw || '');
    const i = t2.search(/UNSUPPORTED-L4 PREMISES/i);
    if (i < 0) return [];
    let body = t2.slice(t2.indexOf('\n', i) + 1);
    const e = body.search(/\n[ \t]*(?:#{1,3}\s(?![ \t]*\**[ \t]*\d+[.)])|---[ \t]*\n|\*\*[A-Z][A-Z\x27 -]{4,}\*\*)/);
    if (e >= 0) body = body.slice(0, e);
    const B3 = vp4All(t3).filter(p => p.q);
    const out: Array<{ side: 'CHALLENGER' } & Vp4AssumesItem> = [];
    let k = 0;
    for (const ln of body.split(/\n(?=[ \t]*(?:#{1,6}[ \t]*)?\**[ \t]*(?:\d+[.)]\**\s|STEP\s*:))/i)) {
      const a = ln.match(/ASSUMES\s*:\s*([\s\S]*?)\s*(?:--\s*)?(?:ROWS GIVE\s*:|\nPRESSED WITH|$)/i);
      if (!a) continue;
      k++;
      const r = ln.match(/ROWS GIVE\s*:\s*([\s\S]*?)\s*(?:\nPRESSED WITH|$)/i);
      const q = vp4Q1(ln);
      const hit = B3.find(x => vp4Same(x.q, q));
      if (hit && have.has(hit.n)) continue;
      if (!hit && have.size) continue;
      out.push({
        side: 'CHALLENGER',
        n: hit ? hit.n : 90 + k,
        link: hit ? hit.link : null,
        r2: !hit,
        assumes: a[1].replace(/\*+/g, '').replace(/\s+/g, ' ').replace(/\s*--\s*$/, '').trim(),
        rows_give: r ? r[1].replace(/\*+/g, '').replace(/\s+/g, ' ').trim() : '',
      });
    }
    return out;
  };

  return { vp4Round, vp4List, vp4All, vp4G1, vp525R2 };
}

const VP4N0 = (s: unknown): string =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export function vp524Verses(ts: unknown[]): VerseQuote[] {
  const by = new Map<string, string[]>();
  const put = (r: string, w: string) => {
    let arr = by.get(r);
    if (!arr) {
      arr = [];
      by.set(r, arr);
    }
    arr.push(w);
  };
  const r3Unquoted =
    /^[ \t]*(?:[-\u2022>]\s*)?\[L[13]\][ \t]*((?:[123] )?(?:Song of Solomon|[A-Z][a-z]+(?: of [A-Z][a-z]+)?) \d+:\d+(?:[-\u2013]\d+)?)(?: margin)?:?[ \t]*(?:(?:[\u2014\u2013]|--)[ \t]*)?([^\n]+)$/gm;
  for (const t0 of ts) {
    const t = String(t0 || '').replace(/[*_`]+/g, '');
    for (const m of t.matchAll(
      /((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d+:\d+(?:[-\u2013]\d+)?)(?: margin)?:?[ \t]*(?:(?:[\u2014\u2013]|--)[ \t]*)?["\u201c]([^"\u201d\n]{2,})["\u201d]/g,
    )) {
      put(m[1], m[2]);
    }
    for (const m of t.matchAll(
      /["\u201c]([^"\u201d\n]{2,})["\u201d][ \t]*(?:\[L[1-4]\][ \t]*)?\([ \t]*((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d+:\d+(?:[-\u2013]\d+)?)(?:[ \t]*(?:[,;]|\[L[1-4]\])[^()\n]*)?\)/g,
    )) {
      put(m[2], m[1]);
    }
    for (const m of t.matchAll(r3Unquoted)) {
      const w = m[2].replace(/\s*\[L[1-4]\]\s*$/i, '').trim();
      if (
        w.length >= 18 &&
        (w.match(/\b[A-Za-z]{2,}\b/g) || []).length >= 4 &&
        !/^["\u201c]|^(?:gives|says|states|reads|writes|shows|proves|establishes|demonstrates|argues|claims|means|confirms|supports)\b/i.test(
          w,
        ) &&
        !/^[^"\u201c]{0,40}["\u201c][^"\u201d]{4,}["\u201d]/.test(w)
      ) {
        put(m[1], w);
      }
    }
  }
  const out: VerseQuote[] = [];
  for (const [ref, ws] of by) {
    const ns = ws.map(w => VP4N0(w));
    ws.forEach((w, i) => {
      if (
        ns.some(
          (x, j) => j !== i && (x.length > ns[i].length || (x.length === ns[i].length && j < i)) && x.includes(ns[i]),
        )
      ) {
        return;
      }
      out.push({ ref, w });
    });
  }
  return out;
}

import { BARRED_L4_PHRASES_TEXT } from '../core/panel_cure_audit.ts';
import { ENFORCER_L2_SPEC_LINE, readersLayersRuleEnabled } from '../core/readers_layers_rule.ts';
import { JUDGE_ENFORCER_OPERATOR_MANTRA } from '../prompts/intake_prompts.ts';
import { ENFORCER_FOUR_LAYER_CORE } from '../prompts/panel_prompts.ts';

function applyEnforcerL2LineIfEnabled(txt: string): string {
  if (!readersLayersRuleEnabled()) return txt;
  return txt
    .replaceAll(
      "[L2] Hebrew/Greek word (Strong's) and gloss when a word is at issue",
      ENFORCER_L2_SPEC_LINE,
    )
    .replaceAll(
      "[L2] <word (Strong's) when at issue>",
      '[L2] <the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID>',
    );
}

const ASSUME_CHECK_PROMPT =
  'You are the assumption enforcer. A premise below was listed against a side as UNSUPPORTED-L4, with the words ASSUMES: <fact>. Your one task: does the scripture the side itself quoted state each assumed fact? Read the answering block together with every verse that side quoted in Constructive through Link Examination, which is listed once for each side at the end.\nThe rule the judges were given: "UNEXHIBITED also fires, whatever label the side gave the link (SUPPORTED, NARROWED TO or KEPT), when the link ASSUMES as given a fact about a person, house, time or act (for example, that a named person is of a named house) and no quoted row gives that fact." And: "What a link INFERS from its rows is its [L4]: it is graded by the two-layer rule and by the meaning of the verses pressed against it, and never as a missing row (Isaiah 28:10 method); an inferred act, such as a begetting or a knowing, is never an ASSUMES."\nCommitment 3: scripture is read "one verse or many read together, precept upon precept; no count of verses decides it."\nFor each premise: split ASSUMES into its separate facts (a fact joined to another by "and" is its own fact). For each fact answer one of:\nSTATED: the verse words quoted in the answering block or in that side\'s listed verses, one verse or several read together, give the fact. Quote the words, word for word as the block quotes them, with their reference.\nNOT STATED: no verse words quoted in the block or in that side\'s listed verses give the fact; the block reaches it only by its own reasoning ([L4]) or not at all.\nINFERRED ACT: the fact is an inferred act (such as a begetting or a knowing), which the rule says is never an ASSUMES.\nFOUR-LAYER REQUIREMENT: Every STATED, NOT STATED, and INFERRED ACT line MUST ground its reasoning in the four layers from the quoted debate record ONLY (no external scripture or doctrine): [L1] one KJV verse quoted word for word with Book Ch:V | [L2] Hebrew/Greek word (Strong\'s) and gloss when a word is at issue | [L3] distinct supporting Book Ch:V quoted word for word (at most 6 verses MAX) | [L4] Inference: ' + CHAPTER2_LAYER4_RULE_VERBATIM + ' Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. L4 field length MAX is 130 char. ' +
  BARRED_L4_PHRASES_TEXT +
  ' ([L4]: never merely restating the evidentiary bar.)\nRead only the words given to you. Bring no doctrine, no training knowledge and no verse that side did not quote. The side\'s own sentences are not scripture; only quoted verse words count.\nReply with one line per fact and nothing else:\n' +
  'ASSUME-CHECK: <DEFENDER|CHALLENGER> PREMISE <n> -- FACT <k> "<the fact>" -- STATED -- [L1] <Book Ch:V> "<verse words>" | [L2] <word (Strong\'s) when at issue> | [L3] <Book Ch:V, at most 6 verses MAX> "<verse words>" | [L4] <inference; L4 field length MAX is 130 char.>\n' +
  'ASSUME-CHECK: <DEFENDER|CHALLENGER> PREMISE <n> -- FACT <k> "<the fact>" -- NOT STATED -- [L1] <Book Ch:V> "<verse words>" | [L2] <word (Strong\'s) when at issue> | [L3] <Book Ch:V, at most 6 verses MAX> "<verse words>" | [L4] <inference; L4 field length MAX is 130 char.>\n' +
  'ASSUME-CHECK: <DEFENDER|CHALLENGER> PREMISE <n> -- FACT <k> "<the fact>" -- INFERRED ACT -- [L1] <Book Ch:V> "<verse words>" | [L2] <word (Strong\'s) when at issue> | [L3] <Book Ch:V, at most 6 verses MAX> "<verse words>" | [L4] <inference; L4 field length MAX is 130 char.>';

export type AssumeCheckBuildOutput =
  | {
      acx_skip: true;
      why: string;
      prem: unknown[];
      presses?: PressItem[];
      press_error?: string | null;
      run_token: unknown;
    }
  | {
      acx_skip: false;
      body: {
        model: string;
        max_tokens: number;
        temperature: number;
        messages: Array<{ role: string; content: string }>;
      };
      prem: Array<Record<string, unknown>>;
      presses: PressItem[];
      press_error: string | null;
      press_vq: string[];
      model: string;
      run_token: unknown;
    };

/**
 * Pure TypeScript equivalent of Assume Check Build (2C single-pass + ASK 524/525/532).
 */
export function runAssumeCheckBuild(input: AssumeCheckBuildInput): AssumeCheckBuildOutput[] {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'MISSING_INPUT', 'assume-check-build input must be an object');
  }
  const S = input.init_seats;
  let __rt: unknown = null;
  try {
    __rt = S ? S.run_token : null;
  } catch {
    __rt = null;
  }

  try {
    const parser = createVp4Parser();
    const RS = input.resolve_seats ?? null;
    const RGL = input.regrade_load_executed === false ? null : (input.regrade_load ?? null);
    const F: RoundSet | null = RGL ? (RGL.f ?? null) : (input.final_output ?? input.rounds ?? null);
    const ds = RS && RS.enforcer && RS.enforcer.api_model ? RS.enforcer : null;

    if (!S) throw new Error('Cannot read properties of undefined (reading \'run_token\')');

    const assumesOnlyR2 = input.assumes_only_r2 === true;
    const P0 = F
      ? assumesOnlyR2
        ? parser.vp4List(F.gr2, 'DEFENDER').concat(parser.vp4G1(F.gr1, F.gr2))
        : parser
            .vp4List(F.gr2, 'DEFENDER')
            .concat(parser.vp4G1(F.gr1, F.gr2))
            .concat(parser.vp4List(F.cr3, 'CHALLENGER'))
      : [];
    const P = F
      ? P0.concat(
          parser.vp525R2(
            F.cr2,
            assumesOnlyR2 ? '' : F.cr3,
            new Set(P0.filter(p => p.side === 'CHALLENGER').map(p => p.n)),
          ),
        )
      : [];

    const vp524Case = F
      ? {
          DEFENDER: vp524Verses(assumesOnlyR2 ? [F.cr1, F.cr2] : [F.cr1, F.cr2, F.cr3]),
          CHALLENGER: vp524Verses(assumesOnlyR2 ? [F.gr1, F.gr2] : [F.gr1, F.gr2, F.dr3]),
        }
      : { DEFENDER: [] as VerseQuote[], CHALLENGER: [] as VerseQuote[] };

    const prem = P.map(p => {
      const targetRoundText = assumesOnlyR2
        ? p.side === 'DEFENDER'
          ? F!.cr2
          : F!.gr2
        : p.side === 'DEFENDER'
          ? F!.cr3
          : F!.dr3;
      const blk = p.link == null ? '' : vp4Block(targetRoundText, p.link, p.n);
      return {
        ...p,
        answer_round: assumesOnlyR2 ? (p.side === 'DEFENDER' ? 'CR2' : 'DR2') : p.side === 'DEFENDER' ? 'CR3' : 'DR3',
        block: blk,
        quotes: vp4Quotes(blk),
        case_quotes: vp524Case[p.side].map(v => v.w),
      };
    });

    let presses: PressItem[] = [];
    let press_error: string | null = null;
    try {
      if (F && !assumesOnlyR2) {
        const RD: Record<'DEFENDER' | 'CHALLENGER', unknown> = { DEFENDER: F.gr2, CHALLENGER: F.cr3 };
        for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
          const t = String(RD[side] || '');
          const hx =
            side === 'CHALLENGER'
              ? /CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi
              : /UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi;
          let i = -1;
          for (const m of t.matchAll(hx)) {
            if (m.index != null) i = m.index;
          }
          if (i < 0) continue;
          const its = t
            .slice(i)
            .split(/\n(?=\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:[CD]?\d+|none)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:))/i)
            .reduce<{ p: string[]; f: boolean | null }>(
              (a, x, idx, A) => {
                const H = (y: string): boolean =>
                  /^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:[CD]?\d+|none)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:)/i.test(y) &&
                  (a.f === null || a.f === /^\s*#/.test(y));
                if (a.f === null && H(x)) a.f = /^\s*#/.test(x);
                if (H(x)) a.p.push(x);
                else if (a.p.length && !(/^\s*$/.test(x) && idx + 1 < A.length && H(A[idx + 1]))) {
                  a.p[a.p.length - 1] += '\n' + x;
                }
                return a;
              },
              { p: [], f: null },
            ).p;

          its.forEach((x, k) => {
            const j = x.search(/PRESSED WITH\s*:/i);
            if (j < 0) return;
            let seg = x.slice(j);
            const b = seg.search(/\n\s*\n/);
            if (b >= 0) seg = seg.slice(0, b);
            const body = seg.replace(/^PRESSED WITH\s*:\s*/i, '');
            if (/^[\s*_]*none\b/i.test(body)) return;
            const h = String(x).match(/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\s*)?\**\s*LINK\s+[CD]?(\d+)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:/i);
            const link = h ? +h[1] : side === 'CHALLENGER' ? k + 1 : null;
            const pressingRound: 'DR2' | 'CR3' = side === 'DEFENDER' ? 'DR2' : 'CR3';
            const pressingBlock = cleanPressingBlock(x);
            const referencedBlocks = extractReferencedBlocks(pressingBlock, F);
            for (const l of splitPressedWithBody(body)) {
              if (!l) continue;
              const rm = l.match(/^(?:[-\u2022]\s*)?(?:\[L[1-4]\]\s*)?((?:[1-3]\s)?(?:Song of Solomon|[A-Za-z][A-Za-z ]*?)\s\d+:\d+(?:\s*[-\u2013,]\s*\d+)*)/);
              if (!rm) continue;
              const q = l.slice(rm[0].length).match(/^\s*(?:margin\s*)?:?\s*(?:(?:[\u2014\u2013]|--)\s*)?["\u201c]([\s\S]*?)["\u201d]/);
              const mm = l.match(/(?:--|\u2014)\s*MEANS\s*:\s*(.*?)(?:\s+(?:--|\u2014)\s+|\s*\|\s*(?:\[L[1-4]\]|PROVEN\b)|\s+\[L[1-4]\]|\s+PROVEN\s+IN\b|$)/i);
              const l2m = l.match(/(?:(?:--|\u2014|\|)\s*)?\[L2\]\s*(.*?)(?:\s*(?:\||--|\u2014)?\s*\[L[134]\]|\s*(?:\||--|\u2014)\s*PROVEN\b|\s+PROVEN\s+IN\b|$)/i);
              const l3m = l.match(/(?:(?:--|\u2014|\|)\s*)?\[L3\]\s*(.*?)(?:\s*(?:\||--|\u2014)?\s*\[L[124]\]|\s*(?:\||--|\u2014)\s*PROVEN\b|\s+PROVEN\s+IN\b|$)/i);
              const l4m = l.match(/(?:(?:--|\u2014|\|)\s*)?\[L4\]\s*(.*?)(?:\s*(?:\||--|\u2014)?\s*\[L[123]\]|\s*(?:\||--|\u2014)\s*PROVEN\b|\s+PROVEN\s+IN\b|$)/i);
              const l2Text = l2m ? l2m[1].replace(/\s+/g, ' ').trim() : '';
              const l3Text = l3m ? l3m[1].replace(/\s+/g, ' ').trim() : '';
              const l4Text = l4m ? l4m[1].replace(/\s+/g, ' ').trim() : '';
              presses.push({
                side,
                n: k + 1,
                link,
                ref: rm[1].replace(/\s+/g, ' ').trim(),
                words: q ? q[1].replace(/\s+/g, ' ').trim() : '',
                means: mm ? mm[1].trim() : '',
                ...(l2Text ? { l2: l2Text } : {}),
                ...(l3Text ? { l3: l3Text } : {}),
                ...(l4Text ? { l4: l4Text } : {}),
                pressing_round: pressingRound,
                pressing_block: pressingBlock,
                ...(referencedBlocks.length ? { referenced_blocks: referencedBlocks } : {}),
                line: l.trim(),
              });
            }
          });
        }
      }
    } catch (__pe) {
      presses = [];
      press_error = 'the press list failed: ' + String(__pe instanceof Error ? __pe.message : __pe).slice(0, 300);
    }

    if (!F || !ds || (!prem.length && !presses.length)) {
      return [
        {
          acx_skip: true,
          why: !F
            ? 'no rounds found'
            : !ds
              ? 'no ENFORCER model_config row'
              : 'no UNSUPPORTED-L4 premise carries ASSUMES and no press is listed',
          prem,
          presses,
          press_error,
          run_token: S.run_token,
        },
      ];
    }

    let user: string;
    const formatPrem = (p: (typeof prem)[number]): string =>
      '######## ' +
      p.side +
      ' PREMISE ' +
      p.n +
      ' (listed against the ' +
      p.side.toLowerCase() +
      ', LINK ' +
      p.link +
      ') ########\nASSUMES: ' +
      p.assumes +
      '\nROWS GIVE (as the lister wrote them): ' +
      (p.rows_give || '(none)') +
      '\n\nTHE ANSWERING BLOCK, [' +
      p.answer_round +
      '] LINK ' +
      p.link +
      ':\n' +
      (p.r2
        ? "(this premise stands in the defender's round 2 list only; no LINK block answers it: read it against the challenger's listed verses)"
        : p.block || '(no LINK ' + p.link + ' block found in [' + p.answer_round + '])');

    // Wave BJ Hotfix 14 (`BUG-TS73-1`): attach matching `[L2]` lexicon entries from `cp.l2_sheets`
    // for all Strong's numbers and pressed verse refs carried in presses/premises (0 prompt rule changes).
    const buildMatchedL2Section = (): string => {
      const sheets = input.l2_sheets;
      if (!sheets || typeof sheets !== 'object') return '';
      const orderedKeys = [
        ...['D4', 'C4', 'D3', 'C3', 'D2', 'C2'].filter(k => typeof sheets[k] === 'string' && sheets[k]),
        ...Object.keys(sheets).filter(
          k => !['D4', 'C4', 'D3', 'C3', 'D2', 'C2'].includes(k) && typeof sheets[k] === 'string' && sheets[k],
        ),
      ];
      if (!orderedKeys.length) return '';

      const wantedCodes = new Set<string>();
      const addCodes = (txt: string | undefined | null): void => {
        if (!txt) return;
        for (const m of txt.matchAll(/\b([HG]\d{1,5})\b/gi)) {
          wantedCodes.add(m[1].toUpperCase());
        }
      };
      const wantedRefs = new Set<string>();
      for (const p of presses) {
        addCodes(p.l2);
        addCodes(p.l3);
        addCodes(p.l4);
        addCodes(p.line);
        addCodes(p.pressing_block);
        for (const rb of p.referenced_blocks || []) {
          addCodes(rb.text);
        }
        const normRef = p.ref.toLowerCase().replace(/\s+/g, ' ').trim();
        if (normRef) {
          wantedRefs.add(normRef);
          const baseRef = normRef.replace(/[-\u2013,].*$/, '').trim();
          if (baseRef) wantedRefs.add(baseRef);
        }
      }
      for (const p of prem) {
        addCodes(String(p.block || ''));
      }
      if (!wantedCodes.size && !wantedRefs.size) return '';

      const verseLines: string[] = [];
      const seenVerse = new Set<string>();
      const pressedCodes = new Set<string>();
      for (const k of orderedKeys) {
        for (const rawLine of String(sheets[k] || '').split(/\r?\n/)) {
          const line = rawLine.trim();
          const vm = line.match(/^((?:[1-3]\s)?(?:Song of Solomon|[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?)\s+\d+:\d+)\s+--\s+/);
          if (!vm) continue;
          const refNorm = vm[1].toLowerCase().replace(/\s+/g, ' ').trim();
          if (!wantedRefs.has(refNorm)) continue;
          addCodes(line);
          for (const cm of line.matchAll(/\b([HG]\d{1,5})\b/g)) pressedCodes.add(cm[1]);
          if (!seenVerse.has(line)) {
            seenVerse.add(line);
            verseLines.push(line);
          }
        }
      }

      const glossByCode = new Map<string, string>();
      for (const k of orderedKeys) {
        for (const rawLine of String(sheets[k] || '').split(/\r?\n/)) {
          const line = rawLine.trim();
          const gm = line.match(/^([HG]\d{1,5})\s+/i);
          if (!gm) continue;
          const code = gm[1].toUpperCase();
          if (wantedCodes.has(code) && !glossByCode.has(code)) {
            glossByCode.set(code, line);
          }
        }
      }

      // The words of a pressed verse in the other verses quoted in Rounds 1 to 3, by the same number, both sides alike.
      const sameWordLines: string[] = [];
      if (pressWordLinesEnabled() && presses.length > 0 && pressedCodes.size > 0) {
        const quotedRefs = new Set(
          [...vp524Case.DEFENDER, ...vp524Case.CHALLENGER].map(v => v.ref.toLowerCase().replace(/\s+/g, ' ').trim()),
        );
        for (const k of orderedKeys) {
          for (const rawLine of String(sheets[k] || '').split(/\r?\n/)) {
            const line = rawLine.trim();
            const vm = line.match(/^((?:[1-3]\s)?[A-Z][A-Za-z ]*?\s+\d+:\d+)\s+--\s+/);
            if (!vm || seenVerse.has(line)) continue;
            if (!quotedRefs.has(vm[1].toLowerCase().replace(/\s+/g, ' ').trim())) continue;
            if (![...line.matchAll(/\b([HG]\d{1,5})\b/g)].some(cm => pressedCodes.has(cm[1]))) continue;
            seenVerse.add(line);
            sameWordLines.push(line);
          }
        }
      }

      // With either switch ON the limit of 80 falls on the glosses alone: no line of a pressed verse is cut.
      const entries =
        pressedVerseLinesKeptEnabled() || pressWordLinesEnabled()
          ? [...[...glossByCode.values()].slice(0, 80), ...withoutRepeats([...verseLines, ...sameWordLines])]
          : [...glossByCode.values(), ...verseLines].slice(0, 80);
      if (!entries.length) return '';
      return (
        '\n\n######## [L2] LEXICAL ENTRIES FROM THE RECORD (matching pressed verses and cited Strong\'s numbers) ########\n' +
        entries.join('\n')
      );
    };
    const l2Section = buildMatchedL2Section();

    if (!presses.length) {
      user =
        applyEnforcerL2LineIfEnabled(ASSUME_CHECK_PROMPT) +
        '\n\n' +
        prem.map(formatPrem).join('\n\n') +
        (['DEFENDER', 'CHALLENGER'] as const)
          .filter(s => prem.some(p => p.side === s))
          .map(
            s =>
              '\n\n######## EVERY VERSE THE ' +
              s +
              ' QUOTED IN ROUNDS 1 TO 3, read together ########\n' +
              (vp524Case[s].length ? vp524Case[s].map(v => v.ref + ': "' + v.w + '"').join('\n') : '(none found)'),
          )
          .join('') +
        l2Section;
    } else {
      const PFT =
        ASSUME_CHECK_PROMPT.replace('Your one task: ', 'You have two tasks. TASK 1, ASSUME-CHECK: ').replace(
          'Reply with one line per fact and nothing else:\n',
          'ASSUME-CHECK reply, one line per fact:\n',
        ) +
        '\n\nTASK 2, PRESS-CHECK. Each press below was listed under PRESSED WITH against a side: a verse, its words and the MEANS the lister gave it. A press must have a premise behind it; a verse pressed without one is not a witness. For each press: do the verse words quoted in the record, by either side in Constructive through Link Examination (both lists at the end, read together), state each fact the press\'s MEANS needs to reach the link? One verse or many read together; no count of verses decides it. Read only the words given to you. Bring no doctrine, no training knowledge and no verse that is not quoted. A side\'s own sentences are not scripture; only quoted verse words count.\nFOOTED: quoted verse words state each fact the MEANS needs. Quote them word for word, with their reference.\nNOT FOOTED: a fact the MEANS needs is stated by no quoted verse words. Name that fact.\nFOUR-LAYER REQUIREMENT: Every FOOTED and NOT FOOTED line MUST carry [L1] one KJV verse quoted word for word with Book Ch:V | [L2] Hebrew/Greek word (Strong\'s) and gloss when a word is at issue | [L3] distinct supporting Book Ch:V quoted word for word (at most 6 verses MAX) | [L4] Inference: ' + CHAPTER2_LAYER4_RULE_VERBATIM + ' Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. L4 field length MAX is 130 char. ' +
        BARRED_L4_PHRASES_TEXT +
        ' ([L4]: never restating the evidentiary bar.)\nPRESS-CHECK reply, one line per press:\n' +
        'PRESS-CHECK: <DEFENDER|CHALLENGER> PREMISE <n> -- <reference> -- FOOTED -- [L1] <Book Ch:V> "<verse words>" | [L2] <word (Strong\'s) when at issue> | [L3] <Book Ch:V, at most 6 verses MAX> "<verse words>" | [L4] <inference; L4 field length MAX is 130 char.>\n' +
        'PRESS-CHECK: <DEFENDER|CHALLENGER> PREMISE <n> -- <reference> -- NOT FOOTED -- FACT "<the fact no quoted verse states>" -- [L1] <Book Ch:V> "<verse words>" | [L2] <word (Strong\'s) when at issue> | [L3] <Book Ch:V, at most 6 verses MAX> "<verse words>" | [L4] <inference; L4 field length MAX is 130 char.>\n\nReply with the ASSUME-CHECK lines first, then the PRESS-CHECK lines, and nothing else.';
      const formatPressingBlocks = (): string => {
        const seenBlock = new Set<string>();
        const seenRef = new Set<string>();
        const parts: string[] = [];
        for (const p of presses) {
          const bk = `${p.side}:${p.n}`;
          if (!seenBlock.has(bk) && p.pressing_block) {
            seenBlock.add(bk);
            parts.push(
              'THE PRESSING BLOCK, ' +
                p.side +
                ' PREMISE ' +
                p.n +
                (p.link != null ? ' (LINK ' + p.link + ')' : '') +
                ' [' +
                (p.pressing_round || (p.side === 'DEFENDER' ? 'DR2' : 'CR3')) +
                ']:\n' +
                p.pressing_block,
            );
          }
          for (const rb of p.referenced_blocks || []) {
            if (seenRef.has(rb.label)) continue;
            seenRef.add(rb.label);
            parts.push('REFERENCED BLOCK, ' + rb.label + ':\n' + rb.text);
          }
        }
        return parts.length ? '\n\n' + parts.join('\n\n') : '';
      };
      user =
        applyEnforcerL2LineIfEnabled(PFT) +
        '\n\n' +
        (prem.length
          ? prem.map(formatPrem).join('\n\n')
          : '######## NO ASSUMES PREMISE IN THIS RUN: write no ASSUME-CHECK line ########') +
        '\n\n######## THE PRESSES (TASK 2) ########\n' +
        presses
          .map(
            p =>
              'PRESS: ' +
              p.side +
              ' PREMISE ' +
              p.n +
              (p.link != null ? ' (LINK ' + p.link + ')' : '') +
              ' -- ' +
              p.ref +
              (p.words ? ' "' + p.words + '"' : '') +
              (p.means
                ? ' -- MEANS: ' +
                  p.means +
                  (p.l2 ? ' -- [L2] ' + p.l2 : '') +
                  (p.l3 ? ' -- [L3] ' + p.l3 : '') +
                  (p.l4 ? ' -- [L4] ' + p.l4 : '')
                : ' -- AS LISTED: ' + p.line),
          )
          .join('\n') +
        formatPressingBlocks() +
        (['DEFENDER', 'CHALLENGER'] as const)
          .map(
            s =>
              '\n\n######## EVERY VERSE THE ' +
              s +
              ' QUOTED IN ROUNDS 1 TO 3, read together ########\n' +
              (vp524Case[s].length ? vp524Case[s].map(v => v.ref + ': "' + v.w + '"').join('\n') : '(none found)'),
          )
          .join('') +
        l2Section;
    }

    const body = {
      model: String(ds.api_model),
      max_tokens: Math.max(Number(ds.max_tokens) || 0, 8000),
      temperature: 0,
      messages: [
        {
          role: 'system',
          content:
            JUDGE_ENFORCER_OPERATOR_MANTRA +
            '\n\n' +
            ENFORCER_FOUR_LAYER_CORE +
            '\n\n' +
            'You check whether quoted scripture states a fact. You bring nothing from outside the words given to you: no doctrine, no training knowledge, no reading of your own. You do not judge who is right.',
        },
        { role: 'user', content: user },
      ],
    };

    return [
      {
        acx_skip: false,
        body,
        prem,
        presses,
        press_error,
        press_vq: presses.length ? vp524Case.DEFENDER.concat(vp524Case.CHALLENGER).map(v => v.w) : [],
        model: String(ds.api_model),
        run_token: S.run_token,
      },
    ];
  } catch (__e) {
    return [
      {
        acx_skip: true,
        why: 'Assume Check Build failed: ' + String(__e instanceof Error ? __e.message : __e).slice(0, 300),
        prem: [],
        run_token: __rt,
      },
    ];
  }
}
