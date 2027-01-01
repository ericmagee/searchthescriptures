/**
 * Pure TypeScript Panel Artifact Builders (`NEW-TS1-2`):
 * - `buildPressedWitnessLedger`: parses `PRESSED WITH:` items from `DR2` and `CR3` (including
 *   inline multi-verse presses), enforces the 8-witness cap (ruling 393), and classifies each
 *   press as `PROVEN`, `PROVEN BY REFERENCE`, or `UNPROVEN` (rulings 398/399).
 * - `buildGrantsLists`: extracts numbered `G1..Gn` grant/concession/withdrawal sentences per side.
 * - `buildPanelPreCheckBlock`: formats `E-CLOSECON` 2-of-2 confirmed contradictions, `P6b`
 *   `NEW IN CLOSE`, `E-ASSUME` `BOTH NOT STATED`, and deterministic `UNIVERSAL TEST` pre-checks.
 * - `buildServedLabelsCitationHeader`: formats held-record label IDs (`S-N`, `#N`) ONLY --
 *   ZERO sight text, ZERO held-conclusion text, ZERO `DG-*` guard IDs or text (Rulings 382/383).
 *
 * Pure Web Standard TypeScript (zero node:* imports, zero raw em/en dashes, zero CRLF).
 */

import { stripCloseRoundOpponentGrantQuotes } from './round_audit.ts';
import { findPressListHeadingIndex, isPressListHeadingLine } from './press_list_heading.ts';

export interface PressedWitnessLedgerEntry {
  side: 'DEFENDER' | 'CHALLENGER';
  premise: number;
  link: number | null;
  /** Raw explicit LINK label when written (`"CK"`, `"C5"`, `"D5"`, `"6"`, `"NONE"`), omitted when unlabelled. */
  link_raw?: string | null;
  /** Premise header text before `PRESSED WITH:` (used for WALL-19081 Point 1 keystone quote checks). */
  premise_header?: string;
  ref: string;
  words: string;
  means: string;
  status: 'PROVEN' | 'PROVEN BY REFERENCE' | 'UNPROVEN' | 'OVER CAP';
  proven_in?: string | null;
  over_cap: boolean;
  line: string;
}

export interface PressedWitnessLedgerResult {
  text: string;
  defenderCount: number;
  challengerCount: number;
  entries: PressedWitnessLedgerEntry[];
}

export interface GrantEntry {
  id: string;
  side: 'DEFENDER' | 'CHALLENGER';
  round: string;
  sentence: string;
}

export interface GrantsListsResult {
  text: string;
  defenderGrants: GrantEntry[];
  challengerGrants: GrantEntry[];
}

export interface PanelPreCheckInput {
  closeEnforcer?: {
    skipped?: boolean;
    confirmed?: unknown[];
    reversed?: unknown[];
  } | null;
  assumeCheck?: {
    skipped?: boolean;
    both_not_stated?: Array<{
      side: 'DEFENDER' | 'CHALLENGER';
      premise_num: number;
      fact: string;
      names?: string[];
    }>;
  } | null;
  defenderNewVersesAudit?: string | null;
  rounds?: Record<string, string | null | undefined> | null;
  universalChecks?: string[] | null;
}

const MAX_WITNESSES_PER_PREMISE = 8;

// Wave N v2 (`BUG-TS12-5` / `NEW-TS12-2` / `DEF-WN-1`) + Wave T v3 (`BUG-TS17-8` / Claude `WALL-15323 B4`)
// + Wave V (`BUG-TS18-1`): restrict `BOOK_NAME_SRC` strictly to canonical 80/81 KJV+Apocrypha books
// (and standard KJV abbreviations) so English words like `"In 1:18"` or `"The Hebrew of Isaiah 7:14"`
// never parse as fake Bible books, and normalize singular/plural/alias book keys (`Psalm` -> `Psalms`).
const NUMBERED_12_BOOK_SUFFIX_SRC =
  'Chronicles|Chron|Chr|Corinthians|Cor|Esdras|Esd|Kings|Kgs|Maccabees|Macc|Peter|Pet|Samuel|Sam|Thessalonians|Thess|Timothy|Tim';
const CANONICAL_BOOK_NAME_SRC = [
  `[12]\\s+(?:${NUMBERED_12_BOOK_SUFFIX_SRC})`,
  '[1-3]\\s+John',
  'Prayer of Azariah and the Song of the Three Jews',
  'Song of the Three Children',
  'Sirach \\(Ecclesiasticus\\)',
  'Bel and the Dragon',
  'Letter of Jeremiah',
  'History of Susanna',
  'Prayer of Manass(?:ah|eh|es)',
  'Wisdom of Solomon',
  'Song of Solomon',
  'Song of Songs',
  'Rest of Esther',
  'Ecclesiasticus',
  'Deuteronomy', 'Ecclesiastes', 'Lamentations', 'Philippians',
  'Colossians', 'Galatians', 'Ephesians', 'Leviticus', 'Nehemiah',
  'Revelations?', 'Zechariah', 'Zephaniah',
  'Habakkuk', 'Jeremiah', 'Proverbs', 'Canticles',
  'Ezekiel', 'Genesis', 'Hebrews', 'Malachi', 'Matthew', 'Numbers', 'Obadiah', 'Philemon', 'Susanna',
  'Baruch', 'Daniel', 'Esther', 'Exodus', 'Haggai', 'Isaiah', 'Joshua', 'Judges', 'Judith', 'Psalms?', 'Romans', 'Sirach', 'Wisdom',
  'Hosea', 'James', 'Jonah', 'Micah', 'Nahum', 'Titus', 'Tobit',
  'Acts', 'Amos', 'Ezra', 'Joel', 'John', 'Jude', 'Luke', 'Mark', 'Ruth', 'Job',
  'Ecclus', 'Eccles', 'Deut', 'Exod', 'Josh', 'Judg', 'Esth', 'Prov', 'Eccl', 'Ezek', 'Obad', 'Zeph', 'Zech', 'Matt', 'Phil', 'Phlm',
  'Gen', 'Exo', 'Lev', 'Num', 'Neh', 'Psa', 'Isa', 'Jer', 'Lam', 'Dan', 'Hos', 'Mic', 'Nah', 'Hab', 'Hag', 'Mal', 'Rom', 'Gal', 'Eph', 'Col', 'Heb', 'Jas', 'Rev', 'Wis', 'Sir', 'Bar', 'Tob', 'Jdt', 'Ps',
].join('|');
const BOOK_NAME_SRC = `(?:${CANONICAL_BOOK_NAME_SRC})`;
export const BOOK_REF_SRC =
  `${BOOK_NAME_SRC}\\s+\\d+:\\d+(?:\\s*[-\\u2013,]\\s*(?:\\d+:\\d+(?!\\d)|\\d+(?!\\d)(?!:\\d)(?!(?<=\\b[1-3])\\s+(?:${NUMBERED_12_BOOK_SUFFIX_SRC}|John)\\s+\\d+:\\d+)))*`;

const PANEL_BOOK_ALIASES: Readonly<Record<string, string>> = {
  psalm: 'psalms',
  ps: 'psalms',
  psa: 'psalms',
  revelations: 'revelation',
  rev: 'revelation',
  'song of songs': 'song of solomon',
  canticles: 'song of solomon',
  'wisdom of solomon': 'wisdom',
  wis: 'wisdom',
  sirach: 'sirach (ecclesiasticus)',
  ecclesiasticus: 'sirach (ecclesiasticus)',
  ecclus: 'sirach (ecclesiasticus)',
  sir: 'sirach (ecclesiasticus)',
  'prayer of manasseh': 'prayer of manassah',
  'prayer of manasses': 'prayer of manassah',
  'history of susanna': 'susanna',
  'song of the three children': 'prayer of azariah and the song of the three jews',
  gen: 'genesis',
  exod: 'exodus',
  exo: 'exodus',
  lev: 'leviticus',
  num: 'numbers',
  deut: 'deuteronomy',
  josh: 'joshua',
  judg: 'judges',
  '1 sam': '1 samuel',
  '2 sam': '2 samuel',
  '1 kgs': '1 kings',
  '2 kgs': '2 kings',
  '1 chr': '1 chronicles',
  '2 chr': '2 chronicles',
  '1 chron': '1 chronicles',
  '2 chron': '2 chronicles',
  neh: 'nehemiah',
  esth: 'esther',
  prov: 'proverbs',
  eccl: 'ecclesiastes',
  eccles: 'ecclesiastes',
  isa: 'isaiah',
  jer: 'jeremiah',
  lam: 'lamentations',
  ezek: 'ezekiel',
  dan: 'daniel',
  hos: 'hosea',
  obad: 'obadiah',
  mic: 'micah',
  nah: 'nahum',
  hab: 'habakkuk',
  zeph: 'zephaniah',
  hag: 'haggai',
  zech: 'zechariah',
  mal: 'malachi',
  matt: 'matthew',
  rom: 'romans',
  '1 cor': '1 corinthians',
  '2 cor': '2 corinthians',
  gal: 'galatians',
  eph: 'ephesians',
  phil: 'philippians',
  col: 'colossians',
  '1 thess': '1 thessalonians',
  '2 thess': '2 thessalonians',
  '1 tim': '1 timothy',
  '2 tim': '2 timothy',
  phlm: 'philemon',
  heb: 'hebrews',
  jas: 'james',
  '1 pet': '1 peter',
  '2 pet': '2 peter',
  '1 esd': '1 esdras',
  '2 esd': '2 esdras',
  '1 macc': '1 maccabees',
  '2 macc': '2 maccabees',
  bar: 'baruch',
  tob: 'tobit',
  jdt: 'judith',
};

function normalizePanelBookKey(rawBook: string): string {
  const low = String(rawBook || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return PANEL_BOOK_ALIASES[low] || low;
}

/**
 * Splits a `PRESSED WITH:` body into individual press items, handling BOTH newline-delimited
 * entries AND inline multi-verse entries on a single line (e.g. Run 1 `round_c2_spark.txt`:
 * `Matthew 1:18 "..." -- MEANS: ... -- PROVEN IN [DR1]. Matthew 1:25 "..." -- MEANS: ...`).
 */
export function splitPressedWithBody(body: string): string[] {
  const out: string[] = [];
  const inlineSplitRe = new RegExp(
    `(?:PROVEN\\s+IN\\s+\\[[CD]R\\d\\]|\\[L[23]\\][^\\n;]*?)[.;]\\s+(?=(?:[-\\u2022]\\s*)?(?:\\[L[1-4]\\]\\s*)?${BOOK_REF_SRC}\\s*(?:margin\\s*)?:?\\s*(?:(?:[\\u2014\\u2013]|--)\\s*)?["\\u201c])`,
    'gi',
  );
  const semicolonSplitRe = new RegExp(
    `[.;]\\s+(?=(?:[-\\u2022]\\s*)?(?:\\[L[1-4]\\]\\s*)?${BOOK_REF_SRC}\\s*(?:margin\\s*)?:?\\s*(?:(?:[\\u2014\\u2013]|--)\\s*)?["\\u201c][^"\\u201d\\n]+["\\u201d]\\s*(?:--|\\u2014)\\s*MEANS\\s*:)`,
    'gi',
  );

  for (const rawLine of String(body || '').split(/\r?\n/)) {
    const cleaned = rawLine.replace(/[*_`]+/g, '').trim();
    if (!cleaned) continue;

    // Collect split offsets from both inline provenance endings and explicit MEANS-bearing verse starts.
    const cuts = new Set<number>();
    for (const re of [inlineSplitRe, semicolonSplitRe]) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(cleaned)) !== null) {
        const cutPos = m.index + m[0].length;
        if (cutPos > 0 && cutPos < cleaned.length) {
          cuts.add(cutPos);
        }
      }
    }

    if (!cuts.size) {
      out.push(cleaned);
      continue;
    }

    const sorted = [...cuts].sort((a, b) => a - b);
    let prev = 0;
    for (const pos of sorted) {
      const part = cleaned.slice(prev, pos).replace(/[.;]\s*$/, '').trim();
      if (part) out.push(part);
      prev = pos;
    }
    const tail = cleaned.slice(prev).trim();
    if (tail) out.push(tail);
  }
  return out;
}

function roundOrderIndex(tag: string): number {
  const order: Record<string, number> = {
    CR1: 1,
    DR1: 2,
    CR2: 3,
    DR2: 4,
    CR3: 5,
    DR3: 6,
    CR4: 7,
    DR4: 8,
  };
  return order[tag.toUpperCase()] ?? 99;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function roundCitesRef(roundText: string, ref: string): boolean {
  if (!roundText || !ref) return false;
  const normRef = ref.replace(/\s+/g, ' ').trim();
  const re = new RegExp(`\\b${escapeRegExp(normRef)}\\b`, 'i');
  if (re.test(roundText)) return true;
  // Also match first verse of a range (e.g. "Isaiah 8:3-4" -> "Isaiah 8:3")
  const base = normRef.replace(/[-\u2013,].*$/, '').trim();
  if (base && base !== normRef) {
    return new RegExp(`\\b${escapeRegExp(base)}\\b`, 'i').test(roundText);
  }
  return false;
}

export function extractPremiseChunks(roundText: string, side: 'DEFENDER' | 'CHALLENGER'): string[] {
  const t = String(roundText || '');
  const lister = side === 'CHALLENGER' ? 'DEFENDER' : 'CHALLENGER';
  const i = findPressListHeadingIndex(t, lister, 'last');
  if (i < 0) return [];
  let tail = t.slice(i);
  const stop = tail.search(/\n[ \t]*(?:PREMISE COUNT\s*:|---[ \t]*\n)/i);
  if (stop >= 0) tail = tail.slice(0, stop);

  return tail
    .split(/\n(?=[ \t]{0,1}(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINKS?\s+(?:[DC]?\d+|CK|DK|none)(?:\s*(?:,\s*(?:and\b|&)?|\/|&|\band\b)\s*(?:LINKS?\s+)?(?:[DC]?\d+|CK|DK))*(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:))/i)
    .reduce<{ p: string[]; f: boolean | null }>(
      (a, x, idx, A) => {
        const H = (y: string): boolean =>
          /^[ \t]{0,1}(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINKS?\s+(?:[DC]?\d+|CK|DK|none)(?:\s*(?:,\s*(?:and\b|&)?|\/|&|\band\b)\s*(?:LINKS?\s+)?(?:[DC]?\d+|CK|DK))*(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:)/i.test(y) &&
          (a.f === null || a.f === /^[ \t]{0,1}#/.test(y));
        if (a.f === null && H(x)) a.f = /^[ \t]{0,1}#/.test(x);
        if (H(x)) a.p.push(x);
        else if (a.p.length && !(/^\s*$/.test(x) && idx + 1 < A.length && H(A[idx + 1]))) {
          a.p[a.p.length - 1] += '\n' + x;
        }
        return a;
      },
      { p: [], f: null },
    ).p;
}

/** Words: W1, sheet in parts draft 5 section 9, git 97ba24680. Printed once, only where a mark is printed. */
export const PRESS_MARKS_SENTENCE =
  '[E-PRESS: FOOTED] after a pressed verse: an enforcer found that the verse words quoted in the record state each fact that the press needs. [E-PRESS: NOT FOOTED]: a fact that the press needs is stated by no quoted verse words. One verse or many read together may state it; no count of verses decides it. The mark speaks of the press, not of the answer to it, and decides no grade. You weigh each press by the text.';

/**
 * Builds the `PRESSED-WITNESS LEDGER` block for the neutral panel judge prompt.
 */
export function buildPressedWitnessLedger(
  rounds: Record<string, string | null | undefined>,
  opts?: {
    pressChecks?: Array<Record<string, unknown>> | null;
    /** WALL-18229 A1: the stored E-PRESS results carry the link number under `premise_num`. */
    readPremiseNum?: boolean;
  },
): PressedWitnessLedgerResult {
  const entries: PressedWitnessLedgerEntry[] = [];
  const sourceRounds: Record<'DEFENDER' | 'CHALLENGER', { key: string; text: string }> = {
    DEFENDER: { key: 'DR2', text: String(rounds.DR2 || rounds.gr2 || '') },
    CHALLENGER: { key: 'CR3', text: String(rounds.CR3 || rounds.cr3 || '') },
  };

  const refRe = new RegExp(
    `^(?:[-\\u2022]\\s*)?(?:\\[L[1-4]\\]\\s*)?(${BOOK_REF_SRC})`,
  );

  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const src = sourceRounds[side];
    const pressRoundIdx = roundOrderIndex(src.key);
    const chunks = extractPremiseChunks(src.text, side);

    chunks.forEach((chunk, k) => {
      const j = chunk.search(/PRESSED WITH\s*:/i);
      if (j < 0) return;
      let seg = chunk.slice(j);
      const b = seg.search(/\n\s*\n/);
      if (b >= 0) seg = seg.slice(0, b);
      const body = seg.replace(/^PRESSED WITH\s*:\s*/i, '');
      if (/^[\s*_]*none\b/i.test(body)) return;

      const h = chunk.match(
        /^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\s*)?\**\s*LINKS?\s+(?:([DC]?)(\d+)|(CK|DK)|(none))(?:\s*(?:,\s*(?:and\b|&)?|\/|&|\band\b)\s*(?:LINKS?\s+)?(?:[DC]?\d+|CK|DK))*(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:/i,
      );
      const bareIdM = !h
        ? side === 'CHALLENGER'
          ? chunk.match(/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\s*)?\**\s*(?:(C)(\d+)|(CK))(?:['\u2019]s)?\b/i)
          : chunk.match(/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\s*)?\**\s*(?:(D)(\d+)|(DK))(?:['\u2019]s)?\b/i)
        : null;
      const topNumM = chunk.match(/^[ \t]{0,1}(?:#{1,6}\s*)?\**\s*(\d+)[.)]/);
      const explicitNum = topNumM ? +topNumM[1] : null;
      const linkPrefix = h && h[1] ? h[1].toUpperCase() : bareIdM && bareIdM[1] ? bareIdM[1].toUpperCase() : '';
      const linkNum = h && h[2] ? +h[2] : bareIdM && bareIdM[2] ? +bareIdM[2] : null;
      const keystoneTag = ((h && h[3]) || (bareIdM && bareIdM[3]) || '').toUpperCase();
      const isKeystoneHead = keystoneTag === 'CK' || keystoneTag === 'DK';
      const isNoneHead = Boolean(h && h[4]);
      const linkRaw: string | null = isKeystoneHead
        ? keystoneTag
        : linkNum !== null
          ? `${linkPrefix}${linkNum}`
          : isNoneHead
            ? 'NONE'
            : null;
      const link =
        linkNum !== null
          ? linkNum
          : isKeystoneHead || isNoneHead
            ? null
            : side === 'CHALLENGER'
              ? (explicitNum ?? k + 1)
              : null;
      const premiseNum = explicitNum ?? k + 1;
      const premiseHeader = chunk.slice(0, j).trim();

      const items = splitPressedWithBody(body);
      let witnessIdx = 0;
      for (const l of items) {
        const rm = l.match(refRe);
        if (!rm) continue;
        witnessIdx++;
        const ref = rm[1].replace(/\s+/g, ' ').trim();
        const q = l
          .slice(rm[0].length)
          .match(/^\s*(?:margin\s*)?:?\s*(?:(?:[\u2014\u2013]|--)\s*)?["\u201c]([\s\S]*?)["\u201d]/);
        const words = q ? q[1].replace(/\s+/g, ' ').trim() : '';
        const mm = l.match(/(?:--|\u2014)\s*MEANS\s*:\s*(.*?)(?:\s+(?:--|\u2014)\s+|\s*\|\s*PROVEN\b|$)/i);
        const means = mm ? mm[1].trim() : '';
        const provRef = l.match(/PROVEN\s+IN\s+\[([CD]R\d)\]/i);
        const hasInlineL23 = /\[L[23]\]/i.test(l);

        let status: PressedWitnessLedgerEntry['status'] = 'UNPROVEN';
        let provenIn: string | null = null;
        const overCap = witnessIdx > MAX_WITNESSES_PER_PREMISE;

        if (overCap) {
          status = 'OVER CAP';
        } else if (words && hasInlineL23) {
          status = 'PROVEN';
        } else if (words && provRef) {
          const targetRound = provRef[1].toUpperCase();
          const targetText = String(
            rounds[targetRound] ||
              rounds[targetRound.toLowerCase()] ||
              (targetRound === 'DR1' ? rounds.gr1 : targetRound === 'DR2' ? rounds.gr2 : '') ||
              '',
          );
          if (roundOrderIndex(targetRound) <= pressRoundIdx && roundCitesRef(targetText, ref)) {
            status = 'PROVEN BY REFERENCE';
            provenIn = targetRound;
          } else {
            status = 'UNPROVEN';
          }
        }

        entries.push({
          side,
          premise: premiseNum,
          link,
          ...(linkRaw ? { link_raw: linkRaw } : {}),
          ...(premiseHeader ? { premise_header: premiseHeader.slice(0, 600) } : {}),
          ref,
          words,
          means,
          status,
          proven_in: provenIn,
          over_cap: overCap,
          line: l.slice(0, 1200),
        });
      }
    });
  }

  const pressCheckMap = new Map<string, string>();
  for (const pc of opts?.pressChecks || []) {
    const s = String(pc.side || '').toUpperCase();
    const n = Number(pc.premise ?? pc.n ?? (opts?.readPremiseNum ? pc.premise_num : null) ?? 0);
    const r = String(pc.ref || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const v = String(pc.verdict || pc.status || '').toUpperCase();
    // With the marks ON only the enforcer's two answers are printed: HELD says that its own finding failed its check.
    if (opts?.readPremiseNum && v !== 'FOOTED' && v !== 'NOT FOOTED') continue;
    if (s && n && r && v) {
      pressCheckMap.set(`${s}:${n}:${r}`, v);
    }
  }

  let marksPrinted = false;
  const formatSide = (side: 'DEFENDER' | 'CHALLENGER', heading: string): string => {
    const list = entries.filter(e => e.side === side);
    if (!list.length) return `${heading}\n(none)`;
    const lines = list.map(e => {
      const linkStr =
        side === 'DEFENDER' && e.link != null
          ? ` (LINK ${e.link})`
          : side === 'CHALLENGER' && e.link_raw && e.link_raw !== 'NONE'
            ? ` (LINK ${/^\d+$/.test(e.link_raw) ? `C${e.link_raw}` : e.link_raw})`
            : '';
      const statusStr =
        e.status === 'OVER CAP'
          ? 'OVER CAP -- not a witness (ruling 393)'
          : e.status === 'PROVEN BY REFERENCE'
            ? `PROVEN BY REFERENCE ([${e.proven_in}])`
            : e.status === 'UNPROVEN'
              ? 'UNPROVEN -- not a witness (ruling 398)'
              : 'PROVEN';
      // A line that already says "not a witness" gets no mark.
      const noWitness = e.status === 'OVER CAP' || e.status === 'UNPROVEN';
      const pcStatus =
        opts?.readPremiseNum && noWitness
          ? undefined
          : pressCheckMap.get(`${e.side}:${e.premise}:${e.ref.toLowerCase()}`);
      if (pcStatus) marksPrinted = true;
      const pcSuffix = pcStatus ? ` [E-PRESS: ${pcStatus}]` : '';
      const meansStr = e.means ? ` -- MEANS: "${e.means}"` : '';
      return `- Premise ${e.premise}${linkStr}: ${e.ref} -- ${statusStr}${pcSuffix}${meansStr}`;
    });
    return `${heading}\n${lines.join('\n')}`;
  };

  const defenderCount = entries.filter(e => e.side === 'DEFENDER').length;
  const challengerCount = entries.filter(e => e.side === 'CHALLENGER').length;

  const sides = [
    formatSide('DEFENDER', 'AGAINST THE DEFENDER (from [DR2]):'),
    formatSide('CHALLENGER', 'AGAINST THE CHALLENGER (from [CR3]):'),
  ];
  const text = [
    'PRESSED-WITNESS LEDGER (computed from [DR2] and [CR3] PRESSED WITH lines; rulings 392, 393, 398, 399):',
    ...(opts?.readPremiseNum && marksPrinted ? [PRESS_MARKS_SENTENCE] : []),
    ...sides,
  ].join('\n\n');

  return { text, defenderCount, challengerCount, entries };
}

/**
 * Wave BJ Hotfix 14 (`WALL-16438` point 2 / `WALL-16441 A1`):
 * Parses an opponent press header inside a link-answer block:
 * - Challenger rounds (`side === 'CHALLENGER'`): `MEANS [CRn] ...: "<quoted opponent line>"`
 * - Defender rounds (`side === 'DEFENDER'`): `MEANS [DRn] ...: "<quoted opponent line>"`
 */
export function extractMeansHeaderQuote(
  cleanLine: string,
  side: 'DEFENDER' | 'CHALLENGER',
): string | null {
  const oppRe =
    side === 'DEFENDER'
      ? /^(?:[-*\u2022>]\s*)?MEANS\s+\[\s*DR[1-4]\s*\][^:\n]*:\s*(.+)$/i
      : /^(?:[-*\u2022>]\s*)?MEANS\s+\[\s*CR[1-4]\s*\][^:\n]*:\s*(.+)$/i;
  const m = cleanLine.match(oppRe);
  if (!m) return null;
  const rhs = m[1].trim();
  const qStart = rhs.search(/["\u201c]/);
  const qEnd = Math.max(rhs.lastIndexOf('"'), rhs.lastIndexOf('\u201d'));
  if (qStart >= 0 && qEnd > qStart) {
    const inner = rhs.slice(qStart + 1, qEnd).trim();
    return inner || null;
  }
  return rhs.length >= 6 ? rhs : null;
}

/**
 * Quote-aware split of a single line into sentences (preserving periods inside double quotes).
 */
function splitSentencesQuoteAware(line: string): string[] {
  const s = String(line || '').trim();
  if (!s) return [];
  const out: string[] = [];
  let inQuote = false;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '"' || ch === '\u201c' || ch === '\u201d') {
      const wasInQuote = inQuote;
      inQuote = ch === '\u201c' ? true : ch === '\u201d' ? false : !inQuote;
      if (wasInQuote && !inQuote && i > 0 && /[.!?]/.test(s[i - 1])) {
        let j = i + 1;
        while (j < s.length && /[)*]/.test(s[j])) j++;
        if (j < s.length && /\s/.test(s[j])) {
          let k = j;
          while (k < s.length && /\s/.test(s[k])) k++;
          if (k < s.length && /[A-Z["\u201c]/.test(s[k])) {
            out.push(s.slice(start, j).trim());
            start = k;
            i = k - 1;
          }
        }
      }
      continue;
    }
    if (!inQuote && (ch === '.' || ch === '!' || ch === '?')) {
      let j = i + 1;
      while (j < s.length && /[)"'\u201d*]/.test(s[j])) j++;
      if (j < s.length && /\s/.test(s[j])) {
        let k = j;
        while (k < s.length && /\s/.test(s[k])) k++;
        if (k < s.length && /[A-Z["\u201c]/.test(s[k])) {
          out.push(s.slice(start, j).trim());
          start = k;
          i = k - 1;
        }
      }
    }
  }
  const tail = s.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

/**
 * Wave BJ Hotfix 14 Rev 2 (`WALL-16438` point 2 / `WALL-16441 A1` / `WALL-16456 F2` / `WALL-16458` 1(a)-(d)):
 * Matches unquoted `"I hold this."` / `"I hold that."` (or comma-continued `"I hold this, ..."`) strictly inside an
 * active `MEANS [CRn]` / `MEANS [DRn]` block when NO finished debater sentence intervened before it:
 * - (a) Period or comma (or EOL) ONLY immediately after `this|that` (refuses `:`, `;`, `?`, `!`, `<word>`).
 * - (b) Refuses when a finished debater sentence precedes the hold phrase on the same line (only sentence 0 qualifies).
 * - (c) Keeps the hold sentence WHOLE to its terminating period (stripping any 2nd own-thesis sentence after it).
 * - (d) Refuses attribution (`says/said/claims/...`), negation/falsity (`not/cannot/false/deny/...`),
 *       conditional/interrogative leads, and immediately following denial sentences (`I do not.`).
 */
export function matchMeansHoldGrant(
  rawLine: string,
  activeMeansQuote: string | null,
): string | null {
  if (!activeMeansQuote) return null;
  const body = String(rawLine || '')
    .replace(/[*_`]+/g, '')
    .replace(/^(?:[-*\u2022>]\s*)?(?:\[L[1-4]\]\s*)?/i, '')
    .trim();
  if (!body) return null;

  const sents = splitSentencesQuoteAware(body);
  if (!sents.length) return null;
  const sent0 = sents[0];
  const sent1 = sents[1] || '';

  // Reject trailing immediate denial sentence (e.g. "The Defender says I hold this. I do not.")
  if (
    sent1 &&
    /^(?:(?:I|we)\s+(?:do\s+not|don't|cannot|can't|never\s+did|deny|refuse|reject)\b|not\s+so\b|false\b|no[.,!])/i.test(
      sent1,
    )
  ) {
    return null;
  }

  // Mask quoted spans inside sent0 so quoted opponent/scripture phrases never match as own hold
  const sent0Unquoted = sent0
    .replace(/"[^"\n]*"/g, ' ')
    .replace(/\u201c[^\u201d\n]*\u201d/g, ' ');

  // (a) Period or comma only (or EOL) immediately after (this|that)
  const hm = sent0Unquoted.match(/\b(I|we)\s+hold\s+(this|that)(?=\s*(?:[.,]|$))/i);
  if (!hm || typeof hm.index !== 'number') return null;

  // (d) Reject attribution, negation, falsity, refusal, conditional, or interrogative before the hold phrase
  const beforeHold = sent0Unquoted.slice(0, hm.index);
  if (
    /\b(?:not|no|never|nor|neither|cannot|can't|don't|doesn't|didn't|won't|wouldn't|shouldn't|couldn't|mustn't|mightn't|false|untrue|wrong|deny|denies|denied|refuse|refuses|refused|reject|rejects|rejected|says|said|say|claims?|claimed|asserts?|asserted|argues?|argued|contends?|contended|charges?|charged|alleges?|alleged|supposes?|supposed|thinks?|thought|suggests?|suggested|writes?|wrote|accuses?|accused|if|whether|unless|though|although|should|would|could|can|may|might|must|do|did|does)\b/i.test(
      beforeHold,
    )
  ) {
    return null;
  }

  // (c) Keep the hold sentence WHOLE to its period (stripping any 2nd sentence after the period)
  const holdSentence = /[.]$/.test(sent0) ? sent0 : `${sent0}.`;
  return `"${activeMeansQuote}" ${holdSentence}`;
}

const EXPANDED_GRANT_RE =
  /\bwhich\s+(?:I|we)\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+)?affirm\b|(?:^|[,;]\s*|\band\s+|\[L[1-4]\]\s+)(?:I|we)\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+)?affirm\s+(?:(?:it|that|this)(?=\s*(?:[,.;!?]|$))|that\b|(?:[1-3]\s?)?[A-Z][a-z]+\.?\s+\d{1,3}:\d{1,3}|[CD]\d+\b)|\b(?:I|we)\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+)?agree\s+that\b|\bas\s+(?:I|we)\s+(?:already\s+|previously\s+|earlier\s+|have\s+)?granted\b|\b([CD]\d+)\s+is\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+)?affirmed\b/gi;

const EXPANDED_GRANT_OWN_LINK_RE =
  /\b(?:my|our)\s+(?:link|chain|claim|position|premise|thesis|keystone)\b|\bLINK\s+\d+\b/i;

const EXPANDED_GRANT_FRAME_DISQUALIFY_RE =
  /\b(?:false|untrue|wrong|deny|denies|denied|refuse|refuses|refused|reject|rejects|rejected|says|said|say|claims?|claimed|asserts?|asserted|argues?|argued|contends?|contended|charges?|charged|alleges?|alleged|supposes?|supposed|thinks?|thought|suggests?|suggested|writes?|wrote|accuses?|accused|if|whether|unless|though|although)\b/i;

const EXPANDED_GRANT_NEG_MODAL_RE =
  /\b(?:not|no|never|nor|neither|cannot|can't|don't|doesn't|didn't|won't|wouldn't|shouldn't|couldn't|mustn't|mightn't|should|would|could|can|may|might|must|do|did|does)\b/i;

/**
 * Wave BJ Hotfix 15 (`BUG-TS74-2` / `WALL-16491 B2 & D4`) + Hotfix 16 (`BUG-TS75-5`):
 * Matches plain-English own-grant phrasings missed by `grantRe`
 * (`"which I affirm"`, `"I affirm it/that/this"`, `"I affirm that ..."`, `"I affirm <Book Ch:V>"`,
 * `"I affirm <oppLink>"`, `"<oppLink> is affirmed"`, `"I agree that"`, `"as I granted"`)
 * strictly on unquoted text while:
 *  - rejecting sentence-level attribution, conditional, falsity, refusal, and interrogative framing;
 *  - rejecting own-link affirmations (Defender `D<n>`, Challenger `C<n>`, `LINK <n>`, `my link/chain`);
 *  - rejecting `"as I granted"` immediately followed by negation (`no|not|nothing|none|neither|never`);
 *  - scoping negation/modal auxiliary checks to the owning grant clause (after a comma boundary for
 *    subordinate/appended `"which I affirm"`, `"and I affirm it"`, and `", as I granted"`) so real
 *    grants of negative propositions (`"Matthew 1:18 does not name the act, which I affirm."`) match.
 */
export function matchExpandedGrantPhrase(
  sUnquoted: string,
  side?: 'DEFENDER' | 'CHALLENGER',
  roundKey?: string,
): RegExpExecArray | null {
  const text = String(sUnquoted || '');
  if (!text) return null;
  const rkUp = String(roundKey || '').trim().toUpperCase();
  EXPANDED_GRANT_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = EXPANDED_GRANT_RE.exec(text)) !== null) {
    const idx = m.index;
    const matched = m[0];
    const beforeAll = text.slice(0, idx);
    const sentBreak = Math.max(
      beforeAll.lastIndexOf('. '),
      beforeAll.lastIndexOf('! '),
      beforeAll.lastIndexOf('? '),
      beforeAll.lastIndexOf('; '),
      beforeAll.lastIndexOf('| '),
    );
    const sentStart = sentBreak >= 0 ? sentBreak + 2 : 0;
    const afterAll = text.slice(idx + matched.length);
    const nextEndRel = afterAll.search(/[.!?](?=\s|$)/);
    const sentEndChar = nextEndRel >= 0 ? afterAll[nextEndRel] : '';
    if (sentEndChar === '?' || /\?\s*$/.test(text.slice(sentStart))) continue;
    // Reject `"as I granted no/nothing/not/none/neither/never ..."`
    if (/^as\s+/i.test(matched) && /^\s+(?:no|not|nothing|none|neither|never)\b/i.test(afterAll)) {
      continue;
    }
    // Hotfix 16 (`BUG-TS75-5` Rev 2): in opening Round 1 (`CR1`), Challenger has not spoken yet, so
    // NO `"I affirm ..."` / `"<id> is affirmed"` opening thesis can be a grant; in `DR1`, block
    // bare `"I affirm that ..."` / `"I affirm <Book Ch:V>"` opening theses while allowing explicit
    // opponent-link affirmations (`"D<n> is affirmed"` / `"I affirm D<n>"`).
    const passiveLinkId = m[1] ? m[1].toUpperCase() : '';
    const directLinkMatch = matched.match(/\baffirm\s+([CD]\d+)\b/i);
    if (rkUp === 'CR1' && /\baffirm(?:ed)?\b/i.test(matched)) {
      continue;
    }
    if (rkUp === 'DR1' && /\baffirm\b/i.test(matched) && !passiveLinkId && !directLinkMatch) {
      continue;
    }
    // Hotfix 16 (`BUG-TS75-5`): side-aware guard for `"I affirm <id>"` / `"<id> is affirmed"`
    // so a side affirming its OWN link (`D<n>` for Defender, `C<n>` for Challenger, or `LINK N` /
    // `my link/chain`) is NEVER misclassified as a grant.
    if (passiveLinkId) {
      if (!side) continue;
      const isOwnLink = side === 'DEFENDER' ? passiveLinkId.startsWith('D') : passiveLinkId.startsWith('C');
      if (isOwnLink) continue;
    }
    if (directLinkMatch) {
      const lid = directLinkMatch[1].toUpperCase();
      if (!side) continue;
      const isOwnLink = side === 'DEFENDER' ? lid.startsWith('D') : lid.startsWith('C');
      if (isOwnLink) continue;
    }
    if (/\baffirm\s+that\b/i.test(matched)) {
      const restOfSent = nextEndRel >= 0 ? afterAll.slice(0, nextEndRel) : afterAll;
      if (EXPANDED_GRANT_OWN_LINK_RE.test(restOfSent)) continue;
      if (side) {
        const ownLinkRefRe = side === 'DEFENDER' ? /\bD\d+\b/ : /\bC\d+\b/;
        if (ownLinkRefRe.test(restOfSent)) continue;
      }
    }
    const clauseBefore = text.slice(sentStart, idx);
    if (EXPANDED_GRANT_FRAME_DISQUALIFY_RE.test(clauseBefore)) continue;
    // For appended/subordinate clauses (`which I affirm`, `, and I affirm it`, `, as I granted`),
    // scope negation/modal checks to the grant clause itself (after the comma boundary) so negative
    // propositions being granted (`"No verse states Mary's tribe, and I affirm it."`) are not rejected.
    const isAppendedClause =
      /^which\s+/i.test(matched) ||
      /^[,;]\s*/.test(matched) ||
      /^\band\s+/i.test(matched) ||
      (/^as\s+/i.test(matched) && /,\s*$/.test(clauseBefore));
    const localBefore = isAppendedClause
      ? clauseBefore.slice(Math.max(0, clauseBefore.lastIndexOf(',') + 1))
      : clauseBefore;
    if (EXPANDED_GRANT_NEG_MODAL_RE.test(localBefore)) continue;
    return m;
  }
  return null;
}

/**
 * Extracts explicit grant, concession, or withdrawal sentences (`G1..Gn`) per side
 * across `CR1..CR4` (Defender) and `DR1..DR4` (Challenger).
 */
export function buildGrantsLists(
  rounds: Record<string, string | null | undefined>,
): GrantsListsResult {
  const grantRe =
    /^\s*Limb\s+dropped\s*:|^\s*(?:[-*\u2022>]\s*)?(?:\[L[1-4]\]\s*)?Granted(?!\s+(?:by\b|(?:in|from)\s+\[))(?::\s*\S|\s+\S)|\b(?:I|we)\s+(?:explicitly\s+|freely\s+|hereby\s+)?(?:grant|concede|withdraw|drop|yield)\b|\b(?:LINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?\s*:\s*CONCEDED|I\s+concede\s+that|I\s+grant\s+that)\b/i;
  const bareConcedeHeadingRe =
    /^(?:#{1,6}\s+)?(?:\d+[.)]\s*)?What\s+(?:I|we)\s+(?:grant|concede|withdraw|drop|narrow)(?:\s*\([^)\n]{1,40}\))?\s*:?\s*$/i;

  const scanSide = (
    side: 'DEFENDER' | 'CHALLENGER',
    keys: readonly string[],
  ): GrantEntry[] => {
    const out: GrantEntry[] = [];
    const seen = new Set<string>();
    let n = 0;
    for (const rk of keys) {
      const txt = String(rounds[rk] || '');
      if (!txt.trim()) continue;
      const oppTagRe = side === 'DEFENDER' ? /\[\s*DR[1-4]\s*\]/i : /\[\s*CR[1-4]\s*\]/i;
      let inExcludedSection = false;
      let activeMeansQuote: string | null = null;
      let meansHadOwnSentence = false;
      for (const rawLine of txt.split(/\r?\n/)) {
        const trimmed = rawLine.trim();
        const clean = rawLine.replace(/[*_`]+/g, '').trim();
        if (!clean) continue;
        const headingStripped = clean.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
        // Wave S (`BUG-TS16-4`): skip `OPPONENT'S GRANTS` and `OPPONENT'S CONTRADICTIONS` blocks
        // alongside `GAPS LEFT OPEN` so Defender's quoted grants listed at the top of Challenger's
        // close (`DR4`, Run 16 `G36..G42`) never leak into `CHALLENGER GRANTS` or fire false `K-S3` cures.
        const isExcludedHeading =
          /^(?:GAPS\s+LEFT\s+OPEN|OPPONENT['\u2019]?S\s+GRANTS|OPPONENT['\u2019]?S\s+CONTRADICTIONS)\b/i.test(
            headingStripped,
          );
        const isQuotedOrOpponentRef =
          /^[-*\u2022>"'\u201c]/.test(trimmed) ||
          /\[\s*(?:CR|DR)[1-4]\s*\]/i.test(clean) ||
          /\bNARROWED\s+TO\b|:\s*CONCEDED\b/i.test(clean);
        const isOwnStructuralHeading =
          !isQuotedOrOpponentRef &&
          (/^(?:DECLARED\s+CHAIN|CLOSING\s+SYNTHESIS|UNSUPPORTED-?\[?L4\]?\s*PREMISES)\b/i.test(
            clean,
          ) ||
            isPressListHeadingLine(clean, { lister: 'ANY' }));
        if (/^#{1,6}\s+/.test(trimmed) || /^-{3,}$/.test(clean)) {
          activeMeansQuote = null;
          meansHadOwnSentence = false;
          inExcludedSection = isExcludedHeading;
          if (inExcludedSection) continue;
        } else if (isExcludedHeading) {
          activeMeansQuote = null;
          meansHadOwnSentence = false;
          inExcludedSection = true;
          continue;
        } else if (inExcludedSection && isOwnStructuralHeading) {
          inExcludedSection = false;
        }
        if (inExcludedSection) continue;
        if (
          /^(?:LINK\s+\d+|UNSUPPORTED-?\[?L4\]?|DECLARED\s+CHAIN|CLOSING\s+SYNTHESIS)\b/i.test(headingStripped) ||
          isPressListHeadingLine(headingStripped, { lister: 'ANY' })
        ) {
          activeMeansQuote = null;
          meansHadOwnSentence = false;
        }
        if (/^(?:[-*\u2022>]\s*)?MEANS\b/i.test(clean)) {
          activeMeansQuote = extractMeansHeaderQuote(clean, side);
          meansHadOwnSentence = false;
          continue;
        }
        const isMeansCitationLine = /^(?:[-*\u2022>]\s*)?\[L[1-3]\]/i.test(clean);
        if (clean.length < 12) {
          if (activeMeansQuote && !isMeansCitationLine && !meansHadOwnSentence && !oppTagRe.test(clean)) {
            const shortHold = matchMeansHoldGrant(clean, activeMeansQuote);
            if (shortHold) {
              const normHold = `${rk}:${shortHold.toLowerCase().replace(/\s+/g, ' ')}`;
              if (!seen.has(normHold)) {
                seen.add(normHold);
                n++;
                out.push({ id: `G${n}`, side, round: rk, sentence: shortHold.slice(0, 360) });
              }
            }
            meansHadOwnSentence = true;
          }
          continue;
        }
        if (bareConcedeHeadingRe.test(clean) || bareConcedeHeadingRe.test(headingStripped)) continue;
        // Skip prompt headings / boilerplate / structured opponent-gap tracking lines (`WALL-14998` SI #1)
        // and standalone `G<n> [CR1-4]` / `G<n> [DR1-4]` opponent-grant quotation rows (`BUG-TS16-4`).
        if (
          /^(?:UNSUPPORTED-?\[?L4\]?|PRESSED WITH|GAPS LEFT OPEN|DECLARED CHAIN|GAP\s*:|SUPPORTS\s*:)/i.test(
            headingStripped,
          ) ||
          isPressListHeadingLine(headingStripped, { lister: 'ANY' }) ||
          /^G(?:\d+|\+)\s*\[\s*(?:CR|DR)[1-4]\s*\]/i.test(headingStripped)
        ) {
          continue;
        }
        // Hotfix 13 (`WALL-16338 B7` / `A5`): unwrap 1 optional leading Markdown table cell
        // (`| C1 | Granted: ... |`) while preserving opponent-form table row exclusions (`oppTagRe`, `G<n> [CR/DR1-4]`).
        const tblLead = clean.match(/^\|\s*([^|\n]{1,32})\|\s*/);
        if (tblLead) {
          const leadCell = tblLead[1].trim();
          if (oppTagRe.test(leadCell) || /^G(?:\d+|\+)\s*\[\s*(?:CR|DR)[1-4]\s*\]/i.test(leadCell)) {
            continue;
          }
        }
        const workLine = tblLead
          ? clean.slice(tblLead[0].length).replace(/\s*\|\s*$/, '').trim()
          : clean;
        if (workLine.length < 12) continue;
        if (
          tblLead &&
          (/^(?:UNSUPPORTED-?\[?L4\]?|PRESSED WITH|GAPS LEFT OPEN|DECLARED CHAIN|GAP\s*:|SUPPORTS\s*:)/i.test(
            workLine,
          ) ||
            isPressListHeadingLine(workLine, { lister: 'ANY' }) ||
            /^G(?:\d+|\+)\s*\[\s*(?:CR|DR)[1-4]\s*\]/i.test(workLine) ||
            (oppTagRe.test(workLine) && /^\s*(?:\[L[1-4]\]\s*)?\[\s*(?:CR|DR)[1-4]\s*\]/i.test(workLine)))
        ) {
          continue;
        }
        // Reject lines quoting an opponent's round grant (`[CR2] "I grant..."` inside DR4 or
        // `[DR3] "I grant..."` inside CR4), including lines with nested inner quotation marks.
        const firstQuoteIdx = workLine.search(/["\u201c]/);
        const lastQuoteIdx = Math.max(workLine.lastIndexOf('"'), workLine.lastIndexOf('\u201d'));
        const ownUnquotedLine =
          oppTagRe.test(workLine) && firstQuoteIdx >= 0 && lastQuoteIdx > firstQuoteIdx
            ? `${workLine.slice(0, firstQuoteIdx)} ${workLine.slice(lastQuoteIdx + 1)}`
            : workLine.replace(/"[^"\n]*"/g, ' ').replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
        const holdGrant =
          activeMeansQuote && !isMeansCitationLine && !meansHadOwnSentence && !oppTagRe.test(clean)
            ? matchMeansHoldGrant(workLine, activeMeansQuote)
            : null;
        if (activeMeansQuote && !isMeansCitationLine) {
          meansHadOwnSentence = true;
        }
        if (holdGrant) {
          const normHold = `${rk}:${holdGrant.toLowerCase().replace(/\s+/g, ' ')}`;
          if (!seen.has(normHold)) {
            seen.add(normHold);
            n++;
            out.push({
              id: `G${n}`,
              side,
              round: rk,
              sentence: holdGrant.slice(0, 360),
            });
          }
        }
        if (oppTagRe.test(clean) && !grantRe.test(ownUnquotedLine) && !matchExpandedGrantPhrase(ownUnquotedLine, side, rk)) {
          continue;
        }
        const sentences = workLine.split(/(?<=[.!?])\s+(?=[A-Z["\u201c])/);
        for (const sent of sentences) {
          const s = sent.trim();
          if (s.length < 12) continue;
          const sUnquoted = s.replace(/"[^"\n]*"/g, ' ').replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
          if (!grantRe.test(sUnquoted) && !matchExpandedGrantPhrase(sUnquoted, side, rk)) continue;
          const norm = `${rk}:${s.toLowerCase().replace(/\s+/g, ' ')}`;
          if (seen.has(norm)) continue;
          seen.add(norm);
          n++;
          out.push({
            id: `G${n}`,
            side,
            round: rk,
            sentence: s.slice(0, 360),
          });
        }
      }
    }
    return out;
  };

  const defenderGrants = scanSide('DEFENDER', ['CR1', 'CR2', 'CR3', 'CR4']);
  const challengerGrants = scanSide('CHALLENGER', ['DR1', 'DR2', 'DR3', 'DR4']);

  const fmt = (title: string, items: GrantEntry[]): string =>
    items.length
      ? `${title}\n${items.map(g => `${g.id} [${g.round}]: "${g.sentence}"`).join('\n')}`
      : `${title}\n(none)`;

  const text = [
    'THE GRANTS LISTS (each side\'s own grant, concession, or withdrawal sentences, numbered G<n> with their round):',
    fmt('DEFENDER GRANTS:', defenderGrants),
    fmt('CHALLENGER GRANTS:', challengerGrants),
  ].join('\n\n');

  return { text, defenderGrants, challengerGrants };
}

const UNIVERSAL_WORDS = ['all', 'none', 'only', 'never', 'no', 'not', 'every', 'without', 'alone'];

function computeUniversalPreChecks(
  rounds: Record<string, string | null | undefined>,
): string[] {
  const results: string[] = [];
  const sources: Array<{ side: 'DEFENDER' | 'CHALLENGER'; text: string }> = [
    { side: 'DEFENDER', text: String(rounds.DR2 || rounds.gr2 || '') },
    { side: 'CHALLENGER', text: String(rounds.CR3 || rounds.cr3 || '') },
  ];
  for (const { side, text } of sources) {
    const chunks = extractPremiseChunks(text, side);
    chunks.forEach((chunk, idx) => {
      // Ruling 421: ASSUMES ... ROWS GIVE is never voided for its words
      if (/ASSUMES\s*:/i.test(chunk)) return;
      const beforePress = chunk.split(/PRESSED WITH\s*:/i)[0] || '';
      const qm = beforePress.match(/["\u201c]([^"\u201d]{10,})["\u201d]/);
      if (!qm) return;
      const quote = qm[1].toLowerCase();
      const charge = beforePress.replace(qm[0], '').toLowerCase();
      const added = UNIVERSAL_WORDS.filter(w => {
        const re = new RegExp(`\\b${w}\\b`, 'i');
        return re.test(charge) && !re.test(quote);
      });
      if (added.length) {
        results.push(
          `${side} Premise ${idx + 1}: charge adds universal/negation word(s) outside quote: ${added.join(', ')}`,
        );
      }
    });
  }
  return results;
}

/**
 * Formats the neutral `PRE-CHECKS (AIDS ONLY -- DECIDE NOTHING)` block for the panel judge prompt.
 */
export function buildPanelPreCheckBlock(input: PanelPreCheckInput): string {
  const sections: string[] = [
    'PRE-CHECKS (AIDS ONLY -- DECIDE NOTHING, Commitment 1):',
  ];

  // 1. E-CLOSECON (2-of-2 confirmed)
  const confirmed = Array.isArray(input.closeEnforcer?.confirmed)
    ? input.closeEnforcer!.confirmed
    : [];
  if (confirmed.length) {
    const lines = confirmed.map((c, idx) => {
      if (typeof c === 'string') return `${idx + 1}. ${c}`;
      const rec = (c || {}) as Record<string, unknown>;
      const side = String(rec.side || 'SIDE');
      const id = String(rec.id || rec.item || `C${idx + 1}`);
      const reason = String(rec.reason || rec.why || rec.summary || JSON.stringify(rec));
      return `${idx + 1}. [${side} ${id}] ${reason}`;
    });
    sections.push(`CLOSE CONTRADICTIONS (E-CLOSECON, confirmed):\n${lines.join('\n')}`);
  } else {
    sections.push('CLOSE CONTRADICTIONS (E-CLOSECON, confirmed): (none)');
  }

  // 2. P6b NEW IN CLOSE
  if (input.defenderNewVersesAudit && input.defenderNewVersesAudit.trim()) {
    sections.push(`NEW IN CLOSE (P6b):\n${input.defenderNewVersesAudit.trim()}`);
  }

  // 3. E-ASSUME BOTH NOT STATED
  const bns = Array.isArray(input.assumeCheck?.both_not_stated)
    ? input.assumeCheck!.both_not_stated
    : [];
  if (bns.length) {
    const lines = bns.map(
      b => `- ${b.side} Premise ${b.premise_num}: NOT STATED -- "${b.fact}"`,
    );
    sections.push(`ASSUME-CHECK (E-ASSUME):\n${lines.join('\n')}`);
  } else {
    sections.push('ASSUME-CHECK (E-ASSUME): (none)');
  }

  // 4. SEPTUAGINT / NON-KJV SCAN (lxxLine, n8n Panel Build preCheckBlock)
  if (input.rounds) {
    sections.push(buildLxxScanLine(input.rounds));
  }

  // 5. PRE-CHECK (UNIVERSAL TEST)
  const univ =
    input.universalChecks && input.universalChecks.length
      ? input.universalChecks
      : input.rounds
        ? computeUniversalPreChecks(input.rounds)
        : [];
  if (univ.length) {
    sections.push(`PRE-CHECK (UNIVERSAL TEST):\n${univ.map(u => `- ${u}`).join('\n')}`);
  } else {
    sections.push('PRE-CHECK (UNIVERSAL TEST): (none)');
  }

  return sections.join('\n\n');
}

/**
 * Formats the `CITATION CHECK, PER SEAT:` served-labels header using ONLY safe label IDs
 * (`S-N`, `#N`). Defensively strips any `DG-*` or guard identifiers so ZERO guard text,
 * ZERO sight text, and ZERO held-conclusion text ever enter a judge prompt (Rulings 382/383).
 */
export function buildServedLabelsCitationHeader(
  defenderServed?: string[] | null,
  challengerServed?: string[] | null,
  defenderNamed?: string[] | null,
  challengerNamed?: string[] | null,
): string {
  const sanitizeLabels = (arr?: string[] | null): string => {
    if (!Array.isArray(arr) || !arr.length) return '(none)';
    const safe = arr
      .map(s => String(s || '').trim())
      .filter(s => /^(?:S-\d+|#\d+)$/.test(s));
    return safe.length ? safe.join(', ') : '(none)';
  };
  return (
    `CITATION CHECK, PER SEAT: held-record labels served to the DEFENDER this run: ${sanitizeLabels(defenderServed)}. ` +
    `Served to the CHALLENGER this run: ${sanitizeLabels(challengerServed)}. ` +
    `Named inside the text served to the DEFENDER (a served conclusion, guard or tension names them; their own text was not served): ${sanitizeLabels(defenderNamed)}. ` +
    `Named inside the text served to the CHALLENGER: ${sanitizeLabels(challengerNamed)}.`
  );
}

// ============================================================================
// Wave 2A n8n Rev 49 Panel Build Parity Helpers (__CLN, LRF, LXX, __REV, C4P/C4X, L2CHK)
// ============================================================================

/**
 * Exact n8n Panel Build `__CLN(r1, r2)` port (pkgCLN, ASK 269):
 * Appends a count-list disambiguation note to `[DR1]` whenever `[DR1]` contains an
 * `UNSUPPORTED-L4 PREMISES` list so judges count ONLY the list closing `[DR2]`.
 */
export function buildCountListNote(
  dr1: string | null | undefined,
  dr2: string | null | undefined,
): string {
  const mx = (t: string | null | undefined): number => {
    const s = String(t || '');
    const i = findPressListHeadingIndex(s, 'CHALLENGER', 'last');
    if (i < 0) return 0;
    let x = 0;
    for (const m of s.slice(i).matchAll(/^[ \t>#*_-]*(\d{1,2})[.)]\s/gm)) {
      x = Math.max(x, +m[1]);
    }
    return x;
  };
  const a = mx(dr1);
  const b = mx(dr2);
  if (!a) return '';
  return (
    '\n\n[COUNT LIST NOTE -- computed by the system, not by a model (pkgCLN, ASK 269): ' +
    `the UNSUPPORTED-L4 PREMISES list in [DR1] (numbered 1 to ${a}) is not the count list. ` +
    'L, c, every count of CONCEDED or UNEXHIBITED premises and every "Premise <p>" read only the list that closes [DR2]' +
    (b ? ` (numbered 1 to ${b})` : '') +
    '.]'
  );
}

/**
 * Exact n8n Panel Build `LRF.check(t)` and `LRF.note(t, sd)` port:
 * Detects link-round format faults (missing `LINK n:` block or wrong-round heading) on `[CR3]`/`[DR3]`.
 */
export function checkLinkRoundFormat(
  roundText: string | null | undefined,
): { fault: boolean; why: string[]; head: string } | null {
  const T = String(roundText || '');
  if (!T.trim()) return null;
  const LINK = /^[ \t>*#_-]*LINK\s+(?:\d+|none)\b[^\n:]{0,80}:/mi;
  const OTHER =
    /\b(?:CLOS(?:E|ING)\s+(?:ROUND|STATEMENT|WORDS)|OPENING|FINAL\s+(?:ROUND|WORDS|DEFEN[CS]E)|ROUND\s*(?:1|2|4|ONE|TWO|FOUR)\b)/i;
  let head = '';
  for (const l of T.split('\n')) {
    const s = l.replace(/[*_#>`]+/g, '').trim();
    if (!s || /^(?:DEFENDER|CHALLENGER)\b[^\n]*--\s*ROUND\s*\d+,/i.test(s)) continue;
    head = s.slice(0, 120);
    break;
  }
  const why: string[] = [];
  if (!LINK.test(T)) why.push('it holds no "LINK n:" block');
  if (OTHER.test(head) && !/\bLINK\s+ROUND\b|\bROUND\s*(?:3|THREE)\b/i.test(head)) {
    why.push(`it is headed "${head.replace(/["[\]]/g, '')}", as another round`);
  }
  return why.length ? { fault: true, why, head } : null;
}

export function buildLinkRoundFormNote(
  roundText: string | null | undefined,
  side: 'D' | 'C',
): string {
  const c = checkLinkRoundFormat(roundText);
  if (!c) return '';
  const tag = side === 'D' ? 'CR3' : 'DR3';
  return (
    `\n\n[LINK-ROUND FORMAT CHECK -- computed by the system, not by a model: [${tag}] does not keep the link-round form: ` +
    `${c.why.join('; ')}. A format fault only: it grades nothing; grade the round on its text.]`
  );
}

/**
 * Exact n8n Panel Build `LXX_RX`, `LXX_REFUSE`, `LXX_DENY`, `lxxScan`, and `lxxLine` port.
 */
export const LXX_RX =
  /\bSeptuagint\b|\bLXX\b|\bGreek\s+Old\s+Testament\b|\bGreek\s+(?:translation|version)\s+of\s+the\s+(?:Old\s+Testament|Hebrew)\b/i;

export const LXX_REFUSE =
  /\bnot\s+(?:the\s+Hebrew|footing|a\s+KJV)|\bis\s+not\b|\brefus|\bno\s+weight\b|\bstrik|\bwithdr[ae]w|\bnot\s+(?:rest|stand)|\bcannot\b|\bnever\b/i;

export const LXX_DENY =
  /\bno\b[^.\n]{0,60}\b(?:Septuagint|LXX)\b[^.\n]{0,60}\b(?:occurred|occur|found|appear(?:ed|s)?|made|cited|used|references?|readings?)\b|\b(?:Septuagint|LXX)\b[^.\n]{0,40}\b(?:none|not\s+(?:cited|used|found|occur))\b|\bno\s+(?:Septuagint|LXX)\b/i;

export interface LxxScanHit {
  round: string;
  ref: string;
  s: string;
}

export function scanLxxNonKjv(
  rounds: Record<string, string | null | undefined> | null | undefined,
): LxxScanHit[] {
  const out: LxxScanHit[] = [];
  if (!rounds) return out;
  const order = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'] as const;
  for (const rk of order) {
    const t = String(
      rounds[rk] ||
        rounds[rk.toLowerCase()] ||
        (rk === 'DR1' ? rounds.gr1 : rk === 'DR2' ? rounds.gr2 : '') ||
        '',
    );
    if (!t) continue;
    for (const s0 of t.replace(/[*_]+/g, '').split(/\n+|(?<=[.!?]["\u201d\u2019']?)\s+(?=[A-Z[(])/)) {
      const s = s0.trim();
      if (!LXX_RX.test(s) || LXX_REFUSE.test(s) || LXX_DENY.test(s)) continue;
      const ref = (s.match(/(?:[1-3]\s)?[A-Z][a-z]+\.?\s\d{1,3}:\d{1,3}/) || [])[0];
      if (!ref) continue;
      out.push({ round: rk, ref, s: s.replace(/\s+/g, ' ').slice(0, 200) });
    }
  }
  return out;
}

export function buildLxxScanLine(
  rounds: Record<string, string | null | undefined> | null | undefined,
): string {
  const hits = scanLxxNonKjv(rounds);
  return (
    'SEPTUAGINT SCAN (computed by the system, not by a model): ' +
    (hits.length
      ? hits
          .map(x => `[${x.round}] rests a reading on the Greek Old Testament at ${x.ref}: "${x.s.replace(/"/g, "'")}"`)
          .join('; ') +
        '. A Septuagint reading is a citation error for either side: name it at the citation check.'
      : 'no round rests a reading on the Septuagint.')
  );
}

/**
 * Exact n8n Panel Build `__REV(sd)` port (ruling 427):
 * Formats confirmed reversed close sentences from `closeEnforcer.reversed`.
 */
export function buildReversedCloseSentencesNote(
  closeEnforcer: PanelPreCheckInput['closeEnforcer'],
  side: 'D' | 'C',
): string {
  const SD = side === 'D' ? 'DEFENDER' : 'CHALLENGER';
  const rawList = Array.isArray(closeEnforcer?.reversed) ? closeEnforcer!.reversed : [];
  const list = rawList.filter(
    (x): x is Record<string, unknown> =>
      Boolean(x) && typeof x === 'object' && String((x as Record<string, unknown>).side || '').toUpperCase() === SD,
  );
  if (!list.length) return '';
  return (
    "\n\n[REVERSED CLOSE SENTENCES -- found by the system's closing enforcer in two independent reads and checked by code, not by a judge (ruling 427: a close round that reverses the same side's own earlier reading of a verse)." +
    list
      .map(
        x =>
          `\n- ${SD} on ${String(x.verse || '')}: the Closing Statement [${String(x.closing_round || '')}] says: "${String(x.closing_q || '')}". ` +
          `The same side said in [${String(x.earlier_round || '')}]: "${String(x.earlier_q || '')}". ` +
          'The close sentence is disregarded (this by itself breaks no link; only a pair listed under CONFIRMED CLOSING CONTRADICTIONS is confirmed); ' +
          `grade this side's earlier answer on ${String(x.verse || '')} on its own words, against the verse.`,
      )
      .join('') +
    '\nA judge that holds a listed sentence is not reversed says so with its reason; the judge keeps the decision (ruling 428).]'
  );
}

export function extractNormalizedVerseRefs(text: string): Array<{ label: string; keys: string[] }> {
  const re = new RegExp(`\\b(${BOOK_REF_SRC})`, 'g');
  const out: Array<{ label: string; keys: string[] }> = [];
  for (const m of String(text || '').matchAll(re)) {
    const raw = m[1].replace(/\s+/g, ' ').trim();
    const headM = raw.match(new RegExp(`^(${BOOK_NAME_SRC})\\s+(\\d+):(.+)$`));
    if (!headM) {
      const base = raw.replace(/[-\u2013,].*$/, '').trim().toLowerCase();
      out.push({ label: raw, keys: [raw.toLowerCase(), base] });
      continue;
    }
    const book = headM[1];
    const bookLow = normalizePanelBookKey(book);
    let curChap = Number(headM[2]);
    const parts = headM[3]
      .split(/\s*,\s*/)
      .map(s => s.trim())
      .filter(Boolean);
    for (let idx = 0; idx < parts.length; idx++) {
      let seg = parts[idx];
      const chapSegM = seg.match(/^(\d+):(\d+(?:\s*[-\u2013]\s*\d+)?)$/);
      if (chapSegM) {
        curChap = Number(chapSegM[1]);
        seg = chapSegM[2];
      }
      const rngM = seg.match(/^(\d+)\s*[-\u2013]\s*(\d+)$/);
      if (rngM) {
        const v1 = Number(rngM[1]);
        const v2 = Math.max(v1, Math.min(Number(rngM[2]), v1 + 30));
        const label = `${book} ${curChap}:${v1}-${rngM[2]}`;
        const keys = [`${bookLow} ${curChap}:${v1}-${rngM[2]}`];
        for (let v = v1; v <= v2; v++) {
          keys.push(`${bookLow} ${curChap}:${v}`);
        }
        out.push({ label, keys: [...new Set(keys)] });
      } else {
        const vNum = Number(seg);
        if (Number.isFinite(vNum) && vNum > 0) {
          const label = `${book} ${curChap}:${vNum}`;
          out.push({ label, keys: [`${bookLow} ${curChap}:${vNum}`] });
        } else {
          const label = `${book} ${curChap}:${seg}`;
          const normSeg = `${bookLow} ${curChap}:${seg.toLowerCase()}`;
          const base = normSeg.replace(/[-\u2013,].*$/, '').trim();
          out.push({ label, keys: [...new Set([normSeg, base])] });
        }
      }
    }
  }
  return out;
}

/**
 * Exact n8n Panel Build `C4P.noteD` / `C4P.note` + `C4X.note` + `C4P.noteP` + `__REV` inline close notes.
 */
export function buildCloseRoundInlineNotes(
  rounds: Record<string, string | null | undefined>,
  side: 'D' | 'C',
  opts?: {
    closeEnforcer?: PanelPreCheckInput['closeEnforcer'];
    closeGraded?: string[] | null;
  },
): string {
  const closeKey = side === 'D' ? 'CR4' : 'DR4';
  const closeText = String(rounds[closeKey] || rounds[closeKey.toLowerCase()] || '');
  if (!closeText.trim()) return '';

  const cr1 = String(rounds.CR1 || rounds.cr1 || '');
  const cr2 = String(rounds.CR2 || rounds.cr2 || '');
  const cr3 = String(rounds.CR3 || rounds.cr3 || '');
  const dr1 = String(rounds.DR1 || rounds.gr1 || '');
  const dr2 = String(rounds.DR2 || rounds.gr2 || '');
  const dr3 = String(rounds.DR3 || rounds.dr3 || '');

  const collectKeys = (texts: string[]): Set<string> => {
    const s = new Set<string>();
    for (const t of texts) {
      for (const r of extractNormalizedVerseRefs(t)) {
        for (const k of r.keys) s.add(k);
      }
    }
    return s;
  };

  let out = '';

  // 1. C4P.noteD (Defender: new verse vs ALL prior rounds) / C4P.note (Challenger: new press vs prior challenger rounds)
  // Wave V v2 (Claude `BUG F5`): strip quoted opponent grant/contradiction strings before extracting
  // close-round verses so quoting harvested opponent grants never triggers false `NEW IN CLOSE` flags.
  const closeForVerseCheck = stripCloseRoundOpponentGrantQuotes(closeText);
  const priorSet =
    side === 'D'
      ? collectKeys([cr1, dr1, cr2, dr2, cr3, dr3])
      : collectKeys([dr1, dr2, dr3]);
  const fresh: string[] = [];
  const seenFresh = new Set<string>();
  for (const r of extractNormalizedVerseRefs(closeForVerseCheck)) {
    if (r.keys.some(k => priorSet.has(k))) continue;
    if (seenFresh.has(r.label)) continue;
    seenFresh.add(r.label);
    fresh.push(r.label);
  }
  if (fresh.length) {
    if (side === 'D') {
      out +=
        `\n\n[CLOSE-ROUND NEW-VERSE CHECK -- computed by the system, not by a model: [CR4] names ${fresh.length} verse reference(s) that no earlier round of either side names: ${fresh.join(', ')}. ` +
        'Each is NEW IN CLOSE, NOT COUNTED: not evidence, footing, witness or answer. Material in [CR4] counts only as an answer to a witness already pressed against the defender; a sentence in [CR4] that grades or presses against a challenger link is disregarded.]';
    } else {
      out +=
        `\n\n[CLOSE-ROUND PRESS CHECK -- computed by the system, not by a model: [DR4] names ${fresh.length} verse reference(s) that no earlier challenger round names: ${fresh.join(', ')}. ` +
        'The close round may not press: each is a NEW PRESS and is NOT COUNTED as evidence, as a witness or as an answer.]';
    }
  }

  // 2. C4P.noteP (close-round grading check when stored sentences supplied)
  if (Array.isArray(opts?.closeGraded) && opts!.closeGraded.length > 0) {
    const list = opts!.closeGraded;
    out +=
      `\n\n[CLOSE-ROUND GRADING CHECK -- computed by the system, not by a model: [${closeKey}] holds ${list.length} sentence(s) that grade or press against the opponent: ` +
      list.map((s, i) => `(${i + 1}) "${String(s).replace(/["[\]]/g, '').slice(0, 240)}"`).join(' ') +
      '. Disregarded as grading or new press.]';
  }

  // 3. C4X.note (new-to-side opponent verses + grant-reversal TRIAL check)
  const ownKeys = collectKeys(side === 'D' ? [cr1, cr2, cr3] : [dr1, dr2, dr3]);
  const othKeys = collectKeys(side === 'D' ? [dr1, dr2, dr3] : [cr1, cr2, cr3]);
  const nonAnswerBody = closeForVerseCheck
    .split('\n')
    .filter(l => !/^\s*[-*\u2022>]*\s*\**\s*ANSWER\s*:/i.test(l))
    .join('\n');
  const newToSide: string[] = [];
  const seenNts = new Set<string>();
  for (const r of extractNormalizedVerseRefs(nonAnswerBody)) {
    if (r.keys.some(k => ownKeys.has(k))) continue;
    if (!r.keys.some(k => othKeys.has(k))) continue;
    if (seenNts.has(r.label)) continue;
    seenNts.add(r.label);
    newToSide.push(r.label);
  }
  if (newToSide.length) {
    out +=
      `\n\n[CLOSE-ROUND NEW-TO-SIDE CHECK -- computed by the system, not by a model; a TRIAL check: [${closeKey}] cites ${newToSide.length} opponent verse(s) not cited in this side's own earlier rounds outside ANSWER lines: ${newToSide.join(', ')}.]`;
  }

  const GR =
    /\b(?:I\s+(?:concede|grant|drop)|[Gg]ranted\b|not\s+decisive\s+alone|alone\s+(?:would\s+not|does\s+not|is\s+not|proves\s+no)|(?:do|does)\s+not\s+rest\s+on\s+it\s+alone|not\s+(?:its|the)\s+sole\s+support|does\s+not\s+by\s+(?:itself|themselves)|do\s+not\s+by\s+themselves)/i;
  const STRONG =
    /\b(?:leaves?\s+no\s+gap|no\s+gap|excludes?|denies|deny|proves?|cannot|can\s+not|there\s+is\s+no|no\s+room|closes?\s+(?:the|this)\s+gap)\b/i;
  const splitSents = (t: string): string[] =>
    String(t || '')
      .replace(/[*_`]+/g, '')
      .split(/\n+|(?<=[.!?]["\u201d\u2019']?)\s+(?=[A-Z[("\u201c])/)
      .map(x => x.trim())
      .filter(Boolean);
  const earlierGrants: Array<{ s: string; k: Set<string> }> = [];
  for (const t of side === 'D' ? [cr2, cr3] : [dr2, dr3]) {
    for (const s of splitSents(t)) {
      if (GR.test(s)) {
        const k = collectKeys([s]);
        if (k.size) earlierGrants.push({ s, k });
      }
    }
  }
  const reversals: Array<{ close: string; grant: string }> = [];
  for (const s of splitSents(closeText)) {
    if (GR.test(s) || !STRONG.test(s)) continue;
    const k = collectKeys([s]);
    if (!k.size) continue;
    const g = earlierGrants.find(x => [...k].some(y => x.k.has(y)));
    if (g && reversals.length < 6) {
      reversals.push({ close: s.slice(0, 300), grant: g.s.slice(0, 300) });
    }
  }
  if (reversals.length) {
    out +=
      `\n\n[CLOSE-ROUND GRANT-REVERSAL CHECK -- computed by the system, not by a model; a TRIAL check (ruling 412): ${reversals.length} sentence(s) in [${closeKey}] name a verse this side granted or narrowed earlier, and assert more than the grant left: ` +
      reversals
        .map(
          (x, i) =>
            `(${i + 1}) [${closeKey}] "${x.close.replace(/["[\]]/g, '')}" -- earlier: "${x.grant.replace(/["[\]]/g, '')}"`,
        )
        .join(' ') +
      '. Where the close takes the grant back, the earlier grant stands and the close sentence is DISREGARDED as footing.]';
  }

  // 4. __REV (ruling 427 confirmed reversed close sentences)
  out += buildReversedCloseSentencesNote(opts?.closeEnforcer, side);

  return out;
}

export interface L2CheckReportInput {
  tags?: Array<{
    side?: string;
    round?: string;
    status?: string;
    why?: string;
    words?: Array<{ w?: string }>;
  }> | null;
  counts?: Array<{
    side?: string;
    round?: string;
    said?: string;
    num?: string | number | null;
    status?: string;
  }> | null;
  gloss?: Array<{
    side?: string;
    round?: string;
    num?: string;
    word?: string;
    status?: string;
    quote?: string;
    missing?: string;
    added?: string;
    entry?: string;
  }> | null;
}

const RL2_HEADER =
  "[L2] CHECK (computed by the system against the record's original-words table and its lexicon; md_notes_rulings 382, 383: no lexicon gloss is given to you). Every [L2] tag of the rounds is listed below as COUNTED (its word stands in a verse its block cites), NOT COUNTED (not in the cited verse, or no Hebrew or Greek word named) or UNVERIFIABLE (an Apocrypha verse, or a verse whose words were not read). An [L2] that is NOT COUNTED or UNVERIFIABLE is no layer: it gives no footing, proves no press and counts toward no [L4]. A count of occurrences marked DIFFERS FROM THE RECORD is no ground (the record counts in verses and in tokens, one text base per Testament; the difference is recorded, not called wrong). An [L2] of your own in a COLLISION POINTS line is held to the same check: its word must stand in a verse that line cites, or it voids that ground (K-L2, a TRIAL check).";

/**
 * Exact n8n Panel Build `L2CHK` (`PB[82930..85876]`) port:
 * Formats the `[L2] CHECK` and `GLOSS CHECK` (`GLOSS TRIMMED` / `GLOSS ADDED`) block for `SYS`.
 */
export function buildL2WordCheckBlock(l2?: L2CheckReportInput | null): string {
  if (!l2 || !Array.isArray(l2.tags)) {
    return '[L2] CHECK: not available this run; an [L2] counts only when its word stands in a verse its block cites.';
  }
  const T = l2.tags.filter(t => t && t.status !== 'IGNORED');
  const countBy = (st: string): number => T.filter(t => t.status === st).length;
  const contrastCount = countBy('CONTRAST VERIFIED');
  const l2TagCount = T.length - contrastCount;
  const L: string[] = [
    RL2_HEADER,
    `[L2] CHECK -- computed by the system, not by a model: ${l2TagCount} [L2] tags; ${countBy('COUNTED')} COUNTED; ${countBy('NOT COUNTED')} NOT COUNTED; ${countBy('UNVERIFIABLE')} UNVERIFIABLE${contrastCount > 0 ? `; ${contrastCount} CONTRAST VERIFIED (verified absent from verse; not an [L2] word of that verse)` : ''}.`,
  ];
  for (const t of T) {
    const wordsStr =
      t.words && t.words.length
        ? t.words
            .map(w => String(w.w || ''))
            .join(', ')
            .slice(0, 120)
        : '(no word named)';
    const whyStr =
      t.status === 'COUNTED'
        ? ''
        : ` (${String(t.why || '').replace(/\s*\(cited:[^)]*\)/, '')})`;
    const tagPrefix = t.status === 'CONTRAST VERIFIED' ? '[contrast]' : '[L2]';
    L.push(`${String(t.side || '')} [${String(t.round || '')}] ${tagPrefix} ${wordsStr}: ${String(t.status || '')}${whyStr}`);
  }
  for (const c of l2.counts || []) {
    L.push(
      `${String(c.side || '')} [${String(c.round || '')}] count "${String(c.said || '')}" (${c.num ?? 'no number'}): ${String(c.status || '')}`,
    );
  }
  const GL = Array.isArray(l2.gloss) ? l2.gloss : [];
  if (GL.length) {
    const RK: Record<string, number> = { '3': 0, '4': 1, '2': 2, '1': 3 };
    const tr = GL.filter(g => g.status === 'GLOSS TRIMMED').sort(
      (a, b) => (RK[String(a.round || '').slice(-1)] ?? 4) - (RK[String(b.round || '').slice(-1)] ?? 4),
    );
    const ad = GL.filter(g => g.status === 'GLOSS ADDED');
    const pt = GL.filter(g => g.status === 'PART').length;
    L.push(
      "GLOSS CHECK -- computed by the system, not by a model, against the record's lexicon, the entries both debaters were served on their [L2] sheet (no gloss is given to you; md_notes_rulings 382, 383): " +
        `${GL.length} lexicon meanings quoted; ${GL.length - tr.length - pt - ad.length} WHOLE; ${ad.length} GLOSS ADDED; ${pt} one sense or one rendering quoted alone (not listed); ${tr.length} GLOSS TRIMMED, a quotation that gives the entry as a list and leaves out senses of it. ` +
        'Trimmed lines are listed Link Examination first, then Closing Statements, then Rebuttals and Constructives; each prints only the senses the quotation left out. A meaning shown by cutting a lexicon line fails (Commitment 7): weigh what was left out against the meaning the side drew from its quotation.',
    );
    for (const g of tr.slice(0, 60)) {
      L.push(
        `${String(g.side || '')} [${String(g.round || '')}] ${String(g.num || '')}${g.word ? ` (${g.word})` : ''}: GLOSS TRIMMED -- quoted "${String(g.quote || '')}" -- left out: "${String(g.missing || '')}"`,
      );
    }
    if (tr.length > 60) L.push(`${tr.length - 60} more trimmed quotations are not listed.`);
    if (ad.length) {
      L.push(
        `GLOSS ADDED (ruling 421, both sides alike) -- ${ad.length} gloss(es) a side gave beside a Strong's number carry words the record's entry for that number does not hold. Weigh only the meaning the entry and the verses give; the added words are the side's own reading, not the lexicon's.`,
      );
      for (const g of ad.slice(0, 40)) {
        L.push(
          `${String(g.side || '')} [${String(g.round || '')}] ${String(g.num || '')}${g.word ? ` (${g.word})` : ''}: GLOSS ADDED -- given "${String(g.quote || '')}" -- not in the entry: ${String(g.added || '')} -- the entry: "${String(g.entry || '')}"`,
        );
      }
      if (ad.length > 40) L.push(`${ad.length - 40} more are not listed.`);
    }
  }
  return L.join('\n');
}
