/**
 * Deterministic Panel Cure Audit Engine (`NEW-TS1-1`, Rev 50 v0.10.0 Parity).
 *
 * Implements the full LIVE + TRIAL `K-*` cure audit chain over judge outputs using
 * existing `core/cure.ts` (`ENF_STATUS`, `enfLive`, `drvStripQ`, `b7Scan`, `classifyKsuRule`,
 * `scanForcedR3WhenR4Answers`, `krulText`), `core/rl.ts` (`__RL`), `core/gate.ts`
 * (`gateForcedCheck`), and `core/round_audit.ts` (`auditL2VerseBinding`,
 * `extractUnquotedLayerFooting`).
 *
 * Pure Web Standard TypeScript (zero node:* imports, zero raw em/en dashes, zero CRLF).
 * Rulings 382/383: strictly neutral over transcript and judgment text only; zero corpus text.
 */

import {
  b7Scan,
  classifyKsuRule,
  drvStripQ,
  enfLive,
  enfStatus,
  hasKsuCompanionInRound,
  krulText,
  scanForcedR3WhenR4Answers,
  type CureRuleItemLike,
  type DebateRoundsMap,
  type KsuSentenceUnit,
} from './cure.ts';
import { gateForcedCheck } from './gate.ts';
import { __RL } from './rl.ts';
import { auditL2VerseBinding, extractUnquotedLayerFooting } from './round_audit.ts';
import { parseSendBackReply, sbApply, type SendBackItemSpec } from './sendback.ts';

export interface PressedWitnessMeta {
  side: 'DEFENDER' | 'CHALLENGER';
  premise: number;
  ref: string;
  status: 'PROVEN' | 'PROVEN BY REFERENCE' | 'UNPROVEN';
  refRound?: string;
  means?: string;
}

export interface CloseConConfirmedMeta {
  side?: string;
  link?: string;
  earlier_q?: string;
  closing_q?: string;
  raw_line?: string;
}

export interface DeterministicCureAuditOptions {
  rounds?: DebateRoundsMap | null;
  kjvMap?: Map<string, string> | Record<string, string> | null;
  closeEnforcerConfirmed?: CloseConConfirmedMeta[] | null;
  pressedWitnesses?: PressedWitnessMeta[] | null;
  sentenceUnits?: KsuSentenceUnit[] | null;
  askedCitationCheck?: boolean;
}

export interface DeterministicCureAuditResult {
  items: CureRuleItemLike[];
  marks: string[];
  live_count: number;
  trial_count: number;
  b7_hits: number;
  l2_unbound: number;
}

export interface StandingCountMismatch {
  side: 'DEFENDER' | 'CHALLENGER';
  standing_line: string;
  standing: string;
  conceded_line: string;
  conceded_count: number;
  L: number | null;
  c: number | null;
  expected_standing: 'SELF-SUPPORTED' | 'PROP-DEPENDENT' | 'COLLAPSED';
  standing_illegal: boolean;
  c_mismatch: boolean;
  why: string;
}

const BOOK_PAT =
  '(?:[1-3]\\s+)?(?:Song of Solomon|Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation)';

const QUOTED_VERSE_RE = new RegExp(
  `\\b(${BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*\\d{1,3})?[^"\\u201c\\n]{0,40}["\\u201c]([^"\\u201d\\n]{6,320})["\\u201d]`,
  'g',
);

/**
 * NEW-TS2-4: Strict KJV quote-audit matcher requiring a tight quote-intro gap
 * (`(?:\s*\(KJV\))?(?:\s*[:,])?\s+`) with ZERO intervening `--`, `)`, `;`, `|`, `.`,
 * `MEANS:`, `ANSWER:`, `AT ISSUE:`, or prose words. Eliminates all 310 Run TS2
 * false-positive `K-KJV` rows while catching genuine misquotes.
 */
const KJV_AUDIT_QUOTED_VERSE_RE = new RegExp(
  `\\b(${BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?(?:\\s*\\(KJV\\))?(?:\\s*[:,])?\\s+(["\\u201c])([^"\\u201d\\n]{6,320})["\\u201d]`,
  'g',
);

const REVERSE_QUOTED_VERSE_RE = new RegExp(
  `["\\u201c]([^"\\u201d\\n]{8,320})["\\u201d]\\s*(?:\\(\\s*|[-\\u2013\\u2014]+\\s*)(${BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})`,
  'g',
);

const L2_WORD_RE =
  /\[L2\]\s*[^\n|;]{2,}|\b[GH]0*\d{2,5}\b|\b(?:Hebrew|Greek)\s+[a-z\u00e0-\u024f'-]{3,}\s*\([^)\n]{2,60}\)/i;

const DRV_UNANS_WORDS_RE =
  /\b(?:unanswered|not\s+answered|never\s+answered|left\s+unanswered|no\s+answer|failed\s+to\s+answer|did\s+not\s+answer|without\s+answer(?:ing)?)\b/i;

const DRV_CONCEDED_WORDS_RE =
  /\b(?:own\s+concession|conceded\s+(?:the\s+)?link|withdrew|withdrawn|surrendered)\b/i;

const RETIRED_STATING_VERSE_RE =
  /\b(?:no\s+(?:single\s+)?verse\s+(?:states|explicitly\s+states|says|teaches)|the\s+text\s+nowhere\s+(?:narrates|states|says)|no\s+witness(?:'s|\u2019s)?\s+own\s+words\s+state|scripture\s+never\s+states|does\s+not\s+explicitly\s+state)\b/i;

const COMMITMENT_TAG_RE = /\(\s*Commitment\s+\d+\s*(?:(?:,|and|&)\s*\d+\s*)*\)|\(\s*Commitments?\s+\d+/i;

function foldKjv(s: unknown): string {
  return String(s == null ? '' : s)
    .replace(/\[[^\]]*:[^\]]*\]/g, ' ')
    .replace(/[\[\]]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normRef(book: string, ch: string | number, v: string | number): string {
  const b = book.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ');
  return `${b} ${Number(ch)}:${Number(v)}`;
}

function lookupKjv(
  kjvMap: Map<string, string> | Record<string, string> | null | undefined,
  ref: string,
): string | null {
  if (!kjvMap) return null;
  const k = ref.toLowerCase();
  if (kjvMap instanceof Map) {
    return kjvMap.get(k) || kjvMap.get(ref) || null;
  }
  return kjvMap[k] || kjvMap[ref] || null;
}

/**
 * Counts distinct exhibited footing layer kinds (`[L1]`, `[L2]`, `[L3]`) on a line/block
 * under FOOTING LAYERS (`md_notes_rulings 400` / `judge_fix8`):
 * - First quoted KJV verse with book ch:v counts as `[L1]` (tagged or untagged).
 * - Any second distinct quoted KJV verse with book ch:v counts as `[L3]` (tagged or untagged).
 * - Any named Hebrew/Greek word with Strong's number or gloss counts as `[L2]`.
 */
export function countFootingLayerKinds(text: string): Array<'[L1]' | '[L2]' | '[L3]'> {
  const s = String(text || '');
  const quotedRefs = new Set<string>();

  QUOTED_VERSE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = QUOTED_VERSE_RE.exec(s)) !== null) {
    quotedRefs.add(normRef(m[1], m[2], m[3]).toLowerCase());
  }
  REVERSE_QUOTED_VERSE_RE.lastIndex = 0;
  while ((m = REVERSE_QUOTED_VERSE_RE.exec(s)) !== null) {
    quotedRefs.add(normRef(m[2], m[3], m[4]).toLowerCase());
  }

  const kinds: Array<'[L1]' | '[L2]' | '[L3]'> = [];
  if (quotedRefs.size >= 1) kinds.push('[L1]');
  if (L2_WORD_RE.test(s)) kinds.push('[L2]');
  if (quotedRefs.size >= 2) kinds.push('[L3]');
  return kinds;
}

/**
 * Computes legal standing from `(concededCount, L)` under ASK 517 (`engine_manual s8`):
 * - `c === 0` -> `SELF-SUPPORTED`
 * - `c >= 1 && L > 0 && 2 * c > L` -> `COLLAPSED`
 * - `c >= 1` (tie `2 * c === L` or `2 * c < L`) -> `PROP-DEPENDENT`
 */
export function expectedStandingForCount(
  concededCount: number,
  L: number | null,
): 'SELF-SUPPORTED' | 'PROP-DEPENDENT' | 'COLLAPSED' {
  if (concededCount <= 0) return 'SELF-SUPPORTED';
  if (L !== null && L > 0 && 2 * concededCount > L) return 'COLLAPSED';
  return 'PROP-DEPENDENT';
}

/**
 * Checks whether `DEFENSE STANDING` / `CHALLENGE STANDING` agrees with
 * `CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS` (`K-G7` / `E-SCK`, ASK 517).
 * Catches both illegal standing (e.g. `SELF-SUPPORTED` with `CONCEDED LINKS: 5`,
 * as in Run 1 `sol 1354`) and stale `c=` count drift (`L=6 c=1` with `CHALLENGER CONCEDED LINKS: 3`,
 * as in Run 1 `qwen4max 1353`).
 */
export function checkStandingCountSync(rawText: string): StandingCountMismatch[] {
  const { T } = krulText(rawText);
  const text = __RL.judgeText(T).text;
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const out: StandingCountMismatch[] = [];

  const specs: Array<{
    side: 'DEFENDER' | 'CHALLENGER';
    standRe: RegExp;
    concRe: RegExp;
  }> = [
    {
      side: 'DEFENDER',
      standRe: /^DEFENSE\s+STANDING\s*:\s*(SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED)\b/i,
      concRe: /^CONCEDED\s+LINKS\s*:\s*(\d+)\b/i,
    },
    {
      side: 'CHALLENGER',
      standRe: /^CHALLENGE\s+STANDING\s*:\s*(SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED)\b/i,
      concRe: /^CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*(\d+)\b/i,
    },
  ];

  for (const sp of specs) {
    const sLine = lines.find(l => sp.standRe.test(l.replace(/[*_`]+/g, '')));
    const cLine = lines.find(l => sp.concRe.test(l.replace(/[*_`]+/g, '')));
    if (!sLine || !cLine) continue;

    const sClean = sLine.replace(/[*_`]+/g, '');
    const cClean = cLine.replace(/[*_`]+/g, '');
    const sm = sClean.match(sp.standRe);
    const cm = cClean.match(sp.concRe);
    if (!sm || !cm) continue;

    const standing = sm[1].toUpperCase();
    const concededCount = Number(cm[1]);
    const Lm = sClean.match(/\bL\s*=\s*(\d+)/i);
    const cmVal = sClean.match(/\bc\s*=\s*(\d+)/i);
    const L = Lm ? Number(Lm[1]) : null;
    const c = cmVal ? Number(cmVal[1]) : null;
    const expected = expectedStandingForCount(concededCount, L);

    const standingIllegal =
      (concededCount === 0 && standing !== 'SELF-SUPPORTED') ||
      (concededCount >= 1 && standing === 'SELF-SUPPORTED');
    const cMismatch = c !== null && c !== concededCount;
    const majorityMissed = L !== null && L > 0 && 2 * concededCount > L && standing !== 'COLLAPSED';

    if (standingIllegal || cMismatch || majorityMissed) {
      const reasons: string[] = [];
      if (standingIllegal) {
        reasons.push(
          `${sp.side} STANDING is ${standing} while ${sp.side === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS'} is ${concededCount} (ASK 517: SELF-SUPPORTED requires c=0; c>=1 requires PROP-DEPENDENT or COLLAPSED)`,
        );
      }
      if (cMismatch) {
        reasons.push(
          `${sp.side} STANDING reports c=${c} while ${sp.side === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS'} is ${concededCount}`,
        );
      }
      if (majorityMissed && !standingIllegal) {
        reasons.push(
          `${sp.side} STANDING is ${standing} while ${concededCount}/${L} (>50%) premises are conceded/unexhibited (expected ${expected})`,
        );
      }
      out.push({
        side: sp.side,
        standing_line: sLine,
        standing,
        conceded_line: cLine,
        conceded_count: concededCount,
        L,
        c,
        expected_standing: expected,
        standing_illegal: standingIllegal || majorityMissed,
        c_mismatch: cMismatch,
        why: reasons.join('; '),
      });
    }
  }
  return out;
}

function makeItem(
  rule: string,
  fields: Omit<CureRuleItemLike, 'rule' | 'live' | 'status'> & { status?: string },
): CureRuleItemLike {
  const statusClass = enfStatus(rule);
  return {
    rule,
    live: statusClass === 'LIVE',
    status: fields.status || 'UNCURED',
    ...fields,
  };
}

function extractForcedPairs(lines: string[]): Set<string> {
  const pairs = new Set<string>();
  for (const raw of lines) {
    const clean = raw.replace(/[*_`]+/g, '').trim();
    const m = clean.match(/^FORCED(?:\s*\([^)]*\))?\s*:\s*(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (m) pairs.add(`${m[1].toUpperCase()} VS ${m[2].toUpperCase()}`);
  }
  return pairs;
}

function parseLinkCountFromDr2(dr2: string | undefined): Map<number, number> {
  const map = new Map<number, number>();
  const txt = String(dr2 || '');
  const idx = txt.search(/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/i);
  if (idx < 0) return map;
  const section = txt.slice(idx);
  for (const m of section.matchAll(/^\s*(?:\*\*)?\s*(\d{1,2})[.)]\s*(?:\*\*)?\s*LINK\s+(\d+)\b/gim)) {
    map.set(Number(m[1]), Number(m[2]));
  }
  return map;
}

export function extractCountedPremiseNumsFromLine(line: string): number[] {
  const out: number[] = [];
  const clean = line.replace(/[*_`]+/g, '');
  const colonIdx = clean.indexOf(':');
  const body = colonIdx >= 0 ? clean.slice(colonIdx + 1) : clean;
  // NEW-TS2-6: short-circuit when the leading conceded count is 0 (prevents trailing
  // "No link is CONCEDED (stated)" prose from falsely marking the last spared premise as counted).
  if (/^\s*0\b/.test(body)) return [];
  // Split into segments around Premise N mentions and check whether each is UNEXHIBITED/CONCEDED (not SPARED/VOID)
  const segments = body.split(/(?=\bPremises?\s+\d)/i);
  for (const seg of segments) {
    const head = seg.match(/^Premises?\s+([\d,\s]+(?:and\s+\d+)?)/i);
    if (!head) continue;
    const segBody = seg.replace(
      /\b(?:no\s+(?:link|premise)\s+is|none\s+(?:is|are))\s+(?:CONCEDED|UNEXHIBITED)\b[^.;\n]*/gi,
      '',
    );
    const isSparedOrVoid =
      /\b(?:SPARED|VOID)\b/i.test(segBody) && !/\b(?:UNEXHIBITED|CONCEDED)\b/i.test(segBody);
    const isCounted = /\b(?:UNEXHIBITED|CONCEDED)\b/i.test(segBody);
    if (!isCounted || isSparedOrVoid) continue;
    for (const nm of head[1].matchAll(/\d+/g)) {
      const n = Number(nm[0]);
      if (Number.isInteger(n) && n >= 1 && !out.includes(n)) out.push(n);
    }
  }
  return out;
}

function unGlossKjvQuote(quote: string, kjvText: string): string {
  const cv = ` ${foldKjv(kjvText)} `;
  return String(quote || '').replace(/\[([^\]]*)\]|\(([^)]*)\)/g, (_all, a, b) => {
    const inner = foldKjv(a !== undefined ? a : b);
    return inner && cv.includes(` ${inner} `) ? ` ${inner} ` : ' ';
  });
}

function kjvMatchesQuote(quote: string, kjvText: string): boolean {
  const cv = ` ${foldKjv(kjvText)} `;
  const cleanQuote = String(quote || '').replace(/\[[^\]]*:[^\]]*\]/g, ' ');
  const segs = cleanQuote
    .split(/\s*(?:\.{3}|\u2026|\[\.\.\.\])\s*/)
    .map(seg => foldKjv(unGlossKjvQuote(seg, kjvText)))
    .filter(Boolean);
  if (segs.length === 0) return false;
  const checkInOrder = (hay: string, parts: string[]): boolean => {
    let pos = 0;
    for (const seg of parts) {
      const idx = hay.indexOf(` ${seg} `, pos);
      if (idx < 0) return false;
      pos = idx + seg.length + 1;
    }
    return true;
  };
  if (checkInOrder(cv, segs)) return true;
  // Support 1611 margin annotations `[key: alt]` matching stages_rounds.ts citation verifier
  const marginSegs = String(quote || '')
    .split(/\s*(?:\.{3}|\u2026|\[\.\.\.\])\s*/)
    .map(seg => foldKjv(seg))
    .filter(Boolean);
  for (const mm of String(kjvText).matchAll(/\[([^\]:]*):([^\]]*)\]/g)) {
    const keyPart = mm[1];
    const altRaw = mm[2];
    const altClean = altRaw.replace(/^\s*(?:or|Heb|Gr|Chald|that is)\b[.,:]*\s*/i, '');
    if (
      checkInOrder(` ${foldKjv(`${keyPart} ${altRaw}`)} `, marginSegs) ||
      checkInOrder(` ${foldKjv(altRaw)} `, marginSegs) ||
      checkInOrder(` ${foldKjv(altClean)} `, marginSegs)
    ) {
      return true;
    }
    const kf = foldKjv(keyPart);
    if (kf && cv.includes(` ${kf} `)) {
      const swapped = cv.replace(` ${kf} `, ` ${foldKjv(altClean)} `);
      if (checkInOrder(swapped, marginSegs)) return true;
    }
  }
  return false;
}

/**
 * Runs the full deterministic LIVE + TRIAL `K-*` cure audit chain over a judge's judgment.
 * Honors `ENF_STATUS` from `core/cure.ts` so LIVE vs TRIAL classification stays single-source-of-truth
 * for Trim A (`filterCurePromptItems`) and `enfUncured`.
 */
export function runDeterministicCureAudit(
  rawText: string,
  opts: DeterministicCureAuditOptions = {},
): DeterministicCureAuditResult {
  const rounds = opts.rounds || {};
  const { T, J } = krulText(rawText);
  const judgeText = __RL.judgeText(T).text;
  const rawLines = judgeText.split('\n');
  const lines = rawLines.map(l => l.trim()).filter(Boolean);
  const items: CureRuleItemLike[] = [];
  const marks: string[] = [];

  const pushItem = (
    rule: string,
    fields: Omit<CureRuleItemLike, 'rule' | 'live' | 'status'> & { status?: string },
    mark?: string,
  ) => {
    const item = makeItem(rule, fields);
    items.push(item);
    if (mark) marks.push(mark);
  };

  // Read scalar anchors from judgment lines + optional JSON envelope
  const dConcLine = lines.find(l => /^CONCEDED\s+LINKS\s*:\s*\d+/i.test(l.replace(/[*_`]+/g, '')));
  const cConcLine = lines.find(l => /^CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*\d+/i.test(l.replace(/[*_`]+/g, '')));
  const dConc = dConcLine
    ? Number(dConcLine.replace(/[*_`]+/g, '').match(/^CONCEDED\s+LINKS\s*:\s*(\d+)/i)?.[1] ?? 0)
    : typeof J?.conceded_links === 'number'
      ? J.conceded_links
      : 0;
  const cConc = cConcLine
    ? Number(cConcLine.replace(/[*_`]+/g, '').match(/^CHALLENGER\s+CONCEDED\s+LINKS\s*:\s*(\d+)/i)?.[1] ?? 0)
    : typeof J?.challenger_conceded_links === 'number'
      ? J.challenger_conceded_links
      : 0;

  const forcedPairs = extractForcedPairs(lines);

  // ---------------------------------------------------------------------------
  // 1. COLLISION LINES: K-B (LIVE), K-G1 (LIVE), K-G4 (LIVE), K-C (LIVE), K-U (LIVE), K-CMT (TRIAL)
  // ---------------------------------------------------------------------------
  let actualDefBroken = 0;
  let actualWithdrawn = 0;
  const brokenCollisionIds: string[] = [];
  const collisionGradeByPair = new Map<string, string>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const clean = line.replace(/[*_`]+/g, '').replace(/^(?:[-\u2022]|\d+[.)])\s*/, '').trim();

    // Count D<i>: WITHDRAWN
    if (/^D\d+\s*:\s*WITHDRAWN\b/i.test(clean)) {
      actualWithdrawn++;
    }

    const pairM = clean.match(
      /^(D\d+)\s+vs\.?\s+(C\d+)\b(?:\s*\([^)]*\))?[^:\n]*:\s*(DEFENDER\s+LINK\s+BROKEN|CHALLENGER\s+LINK\s+BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/i,
    );
    if (!pairM) continue;

    const pairId = `${pairM[1].toUpperCase()} vs ${pairM[2].toUpperCase()}`;
    const pairKey = pairId.toUpperCase();
    const grade = pairM[3].replace(/\s+/g, ' ').toUpperCase();
    collisionGradeByPair.set(pairKey, grade);
    const isBroken = grade === 'DEFENDER LINK BROKEN' || grade === 'CHALLENGER LINK BROKEN';
    const brokenSide: 'DEFENDER' | 'CHALLENGER' | null =
      grade === 'DEFENDER LINK BROKEN'
        ? 'DEFENDER'
        : grade === 'CHALLENGER LINK BROKEN'
          ? 'CHALLENGER'
          : null;

    if (grade === 'DEFENDER LINK BROKEN') actualDefBroken++;
    if (isBroken) brokenCollisionIds.push(pairId);

    // K-C (LIVE): retired single-verse / stating-verse ground after GROUND:
    const gIdx = clean.search(/\bGROUND\s*:/i);
    const groundPart = gIdx >= 0 ? clean.slice(gIdx) : clean;
    if (RETIRED_STATING_VERSE_RE.test(drvStripQ(groundPart))) {
      pushItem(
        'K-C',
        {
          side: brokenSide || 'BOTH',
          link: pairId,
          pair: pairId,
          line,
          why: `${pairId} ${grade} uses the retired single-verse / stating-verse absence test ("no verse states it" / "nowhere narrates")`,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-C) -- ${pairId} ${grade} rests on retired stating-verse / absence test]`,
      );
    }

    // K-U (LIVE): STANDS / UNDERDETERMINED line that says a pressed witness went unanswered
    if ((grade === 'STANDS' || grade === 'UNDERDETERMINED') && DRV_UNANS_WORDS_RE.test(drvStripQ(groundPart))) {
      pushItem(
        'K-U',
        {
          side: 'JUDGE',
          link: pairId,
          pair: pairId,
          line,
          why: `${pairId} ${grade} states a pressed witness went unanswered without grading it BROKEN`,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-U) -- ${pairId} ${grade} cites unanswered witness without BROKEN grade]`,
      );
    }

    if (!isBroken || !brokenSide) continue;

    // K-B (LIVE): at least two distinct lower layer kinds ([L1], [L2], [L3]) on line or continuation line
    const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
    const nextClean = nextLine.replace(/[*_`]+/g, '').trim();
    const isCont =
      Boolean(nextClean) &&
      !/^(?:[-\u2022]|\d+[.)])?\s*[DC]\d+\b/.test(nextClean) &&
      !/^[A-Z][A-Z \-]{2,}:/.test(nextClean);
    const kinds = countFootingLayerKinds(isCont ? `${line}\n${nextLine}` : line);
    if (kinds.length < 2) {
      pushItem(
        'K-B',
        {
          side: brokenSide,
          link: pairId,
          pair: pairId,
          kinds,
          line,
          why: `${pairId} ${grade} exhibits ${kinds.length} footing layer kind(s) (${kinds.join(', ') || 'none'}) of the 2 required by rule B`,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-B) -- ${pairId} ${grade} exhibits ${kinds.length} layer kind(s)]`,
      );
    }

    // K-G1 (LIVE) & K-G4 (LIVE)
    const sideConc = brokenSide === 'DEFENDER' ? dConc : cConc;
    const hasForced = forcedPairs.has(pairKey);
    const unquoted = drvStripQ(line);
    if (!hasForced) {
      if (sideConc === 0 && DRV_UNANS_WORDS_RE.test(unquoted)) {
        pushItem(
          'K-G1',
          {
            side: brokenSide,
            link: pairId,
            pair: pairId,
            line,
            why: `${pairId} ${grade} rests on an unanswered witness while ${brokenSide === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS'} is 0`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-G1) -- ${pairId} ${grade} unanswered witness with 0 conceded links]`,
        );
      } else if (!DRV_UNANS_WORDS_RE.test(unquoted) && !DRV_CONCEDED_WORDS_RE.test(unquoted)) {
        pushItem(
          'K-G4',
          {
            side: brokenSide,
            link: pairId,
            pair: pairId,
            line,
            why: `${pairId} ${grade} lacks a matching FORCED: ${pairId} line (ruling 411) and does not rest on an unanswered pressed witness or own concession`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-G4) -- ${pairId} ${grade} missing FORCED line]`,
        );
      }
    }

    // K-CMT (TRIAL): contested BROKEN grade without (Commitment N)
    if (!COMMITMENT_TAG_RE.test(clean)) {
      pushItem('K-CMT', {
        side: 'JUDGE',
        link: pairId,
        pair: pairId,
        line,
        why: `Contested grade line ${pairId} ${grade} names no (Commitment N)`,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 2. FORCED LINES: K-F (LIVE) + K-FCR3 (LIVE)
  // ---------------------------------------------------------------------------
  const hasAnyRound = Boolean(rounds.CR1 || rounds.DR1 || rounds.CR2 || rounds.DR2 || rounds.CR3 || rounds.DR3 || rounds.CR4 || rounds.DR4);
  if (hasAnyRound) {
    for (const line of lines) {
      const clean = line.replace(/[*_`]+/g, '').trim();
      if (!/^FORCED(?:\s*\([^)]*\))?\s*:/i.test(clean)) continue;
      const pairM = clean.match(/^FORCED(?:\s*\([^)]*\))?\s*:\s*(D\d+\s+vs\.?\s+C\d+)\b/i);
      const pair = pairM ? pairM[1].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase().replace(' VS ', ' vs ') : 'FORCED';
      const fc = gateForcedCheck(
        { kind: 'RULE K-G4', src: 'K-F', key: `K-F|0|0|${pair}` },
        { ans: 'CHANGE', to: clean, why: '', line: clean },
        rounds,
      );
      if (fc && !fc.cured) {
        pushItem(
          'K-F',
          {
            side: 'JUDGE',
            link: pair,
            pair,
            line,
            why: fc.why,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-F) -- ${pair}: ${fc.why}]`,
        );
      }
    }

    const fcr3Hits = scanForcedR3WhenR4Answers(judgeText, rounds);
    for (const hit of fcr3Hits) {
      pushItem(
        'K-FCR3',
        {
          side: 'DEFENDER',
          link: hit.pair,
          pair: hit.pair,
          line: `FORCED ${hit.pair} quotes ${hit.round3} on ${hit.ref} while ${hit.round4} has ${hit.r4_head}`,
          why: `FORCED line on ${hit.pair} quotes ${hit.round3} for ${hit.ref} when ${hit.round4} holds an ANSWER: block for that verse (${hit.r4_head})`,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-FCR3) -- ${hit.pair} quotes ${hit.round3} when ${hit.round4} answers ${hit.ref}]`,
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 3. K-SC (LIVE): Keystone STANDS while CONCEDED LINKS counts D<n> (Commitment 15)
  // ---------------------------------------------------------------------------
  const keystoneLine = lines.find(l => /^KEYSTONE\s*:/i.test(l.replace(/[*_`]+/g, '')));
  if (keystoneLine && dConcLine) {
    const kClean = keystoneLine.replace(/[*_`]+/g, '');
    const km = kClean.match(/^KEYSTONE\s*:\s*D(\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN)\b/i);
    if (km && km[2].toUpperCase() === 'STANDS') {
      const keyNum = Number(km[1]);
      const premToLink = parseLinkCountFromDr2(rounds.DR2);
      const countedPrems = extractCountedPremiseNumsFromLine(dConcLine);
      const dConcStripped = dConcLine
        .replace(/[*_`]+/g, '')
        .replace(/\b(?:no\s+(?:link|premise)\s+is|none\s+(?:is|are))\s+(?:CONCEDED|UNEXHIBITED|WITHDRAWN)\b[^.;\n]*/gi, '');
      const directLinkHit =
        dConc > 0 &&
        new RegExp(`\\bLINK\\s+${keyNum}\\b[^;\\n]*\\b(?:UNEXHIBITED|CONCEDED|WITHDRAWN)\\b`, 'i').test(
          dConcStripped,
        );
      const mappedPrem = countedPrems.find(p => premToLink.get(p) === keyNum);
      if (directLinkHit || mappedPrem !== undefined) {
        pushItem(
          'K-SC',
          {
            side: 'DEFENDER',
            link: `D${keyNum}`,
            premise: mappedPrem ?? null,
            line: keystoneLine,
            why: `KEYSTONE D${keyNum} is graded STANDS while CONCEDED LINKS counts LINK ${keyNum}${mappedPrem !== undefined ? ` (Premise ${mappedPrem})` : ''} as UNEXHIBITED/CONCEDED (Commitment 15)`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- KEYSTONE D${keyNum} STANDS while CONCEDED LINKS counts it]`,
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. K-G6 (LIVE), K-G7 (LIVE), K-G8 (LIVE): Arithmetic & Standing Consistency
  // ---------------------------------------------------------------------------
  const clauseLine = lines.find(l => /^CLAUSE\s*:/i.test(l.replace(/[*_`]+/g, '')));
  if (clauseLine) {
    const clClean = clauseLine.replace(/[*_`]+/g, '');
    const cm = clClean.match(/^CLAUSE\s*:\s*(BROKEN-1|BROKEN-2|PARTIAL-1|PARTIAL-2|HELD-1)\b/i);
    const km = clClean.match(/\bk\s*=\s*(\d+)/i);
    const wm = clClean.match(/\bw\s*=\s*(\d+)/i);
    if (cm && km) {
      const clauseTag = cm[1].toUpperCase();
      const statedK = Number(km[1]);
      const statedW = wm ? Number(wm[1]) : 0;
      const badK = statedK !== actualDefBroken;
      const badClause =
        (clauseTag === 'BROKEN-1' && actualDefBroken < 1) ||
        (clauseTag === 'HELD-1' && (actualDefBroken >= 1 || actualWithdrawn >= 1)) ||
        (clauseTag === 'PARTIAL-1' && actualDefBroken >= 1);
      if (badK || badClause) {
        pushItem(
          'K-G6',
          {
            side: 'DEFENDER',
            link: 'CLAUSE',
            line: clauseLine,
            why: `CLAUSE ${clauseTag} (k=${statedK}, w=${statedW}) disagrees with ${actualDefBroken} DEFENDER LINK BROKEN line(s) and ${actualWithdrawn} WITHDRAWN line(s)`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-G6) -- CLAUSE ${clauseTag} k=${statedK} vs actual k=${actualDefBroken}]`,
        );
      }
    }
  }

  // K-G7 (LIVE): Standing vs Conceded count mismatch (ASK 517), including c= drift (e.g. L=6 c=1 vs cc=3)
  for (const mm of checkStandingCountSync(judgeText)) {
    if (mm.standing_illegal || mm.c_mismatch) {
      pushItem(
        'K-G7',
        {
          side: mm.side,
          link: `${mm.side} STANDING`,
          line: mm.standing_line,
          why: mm.why,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-G7) -- ${mm.why}]`,
      );
    }
  }

  // K-G8 (LIVE): JSON counted_premises length mismatch with conceded_links
  if (J) {
    if (Array.isArray(J.counted_premises_defender) && typeof J.conceded_links === 'number') {
      if (J.counted_premises_defender.length !== J.conceded_links) {
        pushItem(
          'K-G8',
          {
            side: 'DEFENDER',
            link: 'DEFENDER COUNTED PREMISES',
            line: dConcLine || `conceded_links=${J.conceded_links}`,
            why: `counted_premises_defender has ${J.counted_premises_defender.length} item(s) while conceded_links is ${J.conceded_links}`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-G8) -- DEFENDER counted_premises mismatch]`,
        );
      }
    }
    if (Array.isArray(J.counted_premises_challenger) && typeof J.challenger_conceded_links === 'number') {
      if (J.counted_premises_challenger.length !== J.challenger_conceded_links) {
        pushItem(
          'K-G8',
          {
            side: 'CHALLENGER',
            link: 'CHALLENGER COUNTED PREMISES',
            line: cConcLine || `challenger_conceded_links=${J.challenger_conceded_links}`,
            why: `counted_premises_challenger has ${J.counted_premises_challenger.length} item(s) while challenger_conceded_links is ${J.challenger_conceded_links}`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-G8) -- CHALLENGER counted_premises mismatch]`,
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. K-V (LIVE): Bare VOID premise ruling without quoting beyond-quote words (Commitment 6)
  //    Scoped strictly to positive VOID rulings on a premise (excluding "None is VOID",
  //    "no premise is VOID", "NOT VOID", and unrelated later sentences).
  // ---------------------------------------------------------------------------
  const POS_PREMISE_VOID_RE =
    /\bPremise\s+(\d+)\b(?:\s*\([^)\n]*\))?\s*(?::|--|\u2014|\u2013|\bis\b|\bruled\b|\bmarked\b|\bgraded\b)?\s*(?:is\s+|ruled\s+|marked\s+|graded\s+)?\bVOID\b/i;
  const NEG_VOID_RE =
    /\b(?:not|none|no\s+premises?|neither|never)\s+(?:is\s+|are\s+|was\s+|were\s+|ruled\s+|marked\s+)?VOID\b|\bVOID\s*:\s*NONE\b/i;

  for (const line of lines) {
    const clean = line.replace(/[*_`]+/g, '');
    if (!/\bPremise\s+\d+\b/i.test(clean) || !/\bVOID\b/.test(clean)) continue;
    for (const clause of clean.split(/[.;]+/)) {
      const cTrim = clause.trim();
      if (!cTrim || !/\bVOID\b/.test(cTrim) || NEG_VOID_RE.test(cTrim)) continue;
      const pm = cTrim.match(POS_PREMISE_VOID_RE);
      if (!pm) continue;
      const premNum = Number(pm[1]);
      const rest = cTrim.slice((pm.index ?? 0) + pm[0].length);
      const hasQuote = /["\u201c][^"\u201d]{3,}["\u201d]/.test(cTrim);
      const hasNoVerbatim = /\bno\s+verbatim\s+quote\b|\bwithout\s+(?:a\s+)?verbatim\s+quote\b/i.test(rest);
      const hasKind = /\b(?:negation|universal|stronger|beyond|claim|not\s+make)\b/i.test(cTrim);
      if (!hasNoVerbatim && (!hasQuote || !hasKind)) {
        pushItem(
          'K-V',
          {
            side: /^CHALLENGER/i.test(clean) ? 'CHALLENGER' : 'DEFENDER',
            link: `Premise ${premNum}`,
            premise: premNum,
            line: cTrim.slice(0, 400),
            why: `Premise ${premNum} ruled VOID without quoting the charge words beyond the quote and naming the kind (Commitment 6)`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-V) -- Premise ${premNum} ruled VOID without quote/kind]`,
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 6. K-CON (LIVE): Contradiction capture vs confirmed E-CLOSECON (Commitment 10)
  // ---------------------------------------------------------------------------
  const hasConLine = lines.some(l =>
    /^(?:CONTRADICTION\s*(?:--|\u2014|\u2013)|NOT\s+HELD\s*(?:--|\u2014|\u2013)|CONTRADICTIONS\s*:\s*NONE\s+FOUND)/i.test(
      l.replace(/[*_`]+/g, ''),
    ),
  );
  const wroteNoneFound = lines.some(l => /^CONTRADICTIONS\s*:\s*NONE\s+FOUND\b/i.test(l.replace(/[*_`]+/g, '')));
  const confirmedClose = (opts.closeEnforcerConfirmed || []).filter(Boolean);
  if (confirmedClose.length > 0 && (wroteNoneFound || !hasConLine)) {
    for (const cc of confirmedClose) {
      const label = `${String(cc.side || 'DEFENDER').toUpperCase()} LINK ${String(cc.link || '1')}`;
      pushItem(
        'K-CON',
        {
          side: String(cc.side || 'DEFENDER').toUpperCase(),
          link: label,
          line: String(cc.raw_line || cc.closing_q || label).slice(0, 400),
          why: `CONTRADICTIONS: NONE FOUND (or omitted) while E-CLOSECON confirmed a closing contradiction on ${label} (Commitment 10)`,
        },
        `[AUDIT v50: DEBATE RULE VIOLATION (K-CON) -- missed confirmed closing contradiction on ${label}]`,
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 7. K-S3 (LIVE): Close-round concession in OUT-OF-ROUND CONCESSIONS missing COUNTED
  // ---------------------------------------------------------------------------
  const oorIdx = lines.findIndex(l => /^OUT-OF-ROUND\s+CONCESSIONS\s*:?$/i.test(l.replace(/[*_`]+/g, '')));
  if (oorIdx >= 0) {
    for (let i = oorIdx + 1; i < lines.length; i++) {
      const clean = lines[i].replace(/[*_`]+/g, '').trim();
      if (/^(?:DEFENDER|CHALLENGER)\s+CHAIN\s+MARK\b|^NONE\b|^\[AUDIT/i.test(clean)) break;
      const om = clean.match(/^(DEFENDER|CHALLENGER)\s*\|\s*\[?\s*(CR4|DR4)\s*\]?\s*\|\s*(.*)$/i);
      if (!om) continue;
      if (!/\b(?:COUNTED|TOUCHES\s+NO\s+LINK)\b/i.test(om[3])) {
        pushItem(
          'K-S3',
          {
            side: om[1].toUpperCase(),
            link: `${om[1].toUpperCase()} ${om[2].toUpperCase()}`,
            line: lines[i],
            why: `Close-round concession in OUT-OF-ROUND CONCESSIONS (${om[1]} ${om[2]}) is missing COUNTED or TOUCHES NO LINK (ruling 412)`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-S3) -- close-round concession missing COUNTED tag]`,
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 8. E-B7 (LIVE): Self-contradiction scan with rounds
  // ---------------------------------------------------------------------------
  const b7Hits = b7Scan(judgeText, rounds);
  for (const hit of b7Hits) {
    pushItem(
      'E-B7',
      {
        side: hit.side,
        link: `${hit.side}:${hit.n}`,
        premise: hit.n,
        line: hit.ac[0] || hit.line,
        why: `Self-contradiction on ${hit.side} Premise ${hit.n} (${hit.verses}): ANSWER CHECK grades MEETS while premise is UNEXHIBITED (ruling 421)`,
      },
      `[AUDIT v50: E-B7 self-contradiction on ${hit.side} Premise ${hit.n} (${hit.verses})]`,
    );
  }

  // ---------------------------------------------------------------------------
  // 9. K-SU (LIVE) / K-SU-AC (TRIAL): Multi-verse sentence unit check (optional)
  // ---------------------------------------------------------------------------
  if (Array.isArray(opts.sentenceUnits) && opts.sentenceUnits.length > 0) {
    for (const line of lines) {
      const clean = line.replace(/[*_`]+/g, '').trim();
      let label: string | null = null;
      if (/^WHICH\s+HOLDS\s*:/i.test(clean)) label = 'WHICH HOLDS';
      else {
        const pm = clean.match(/^(D\d+\s+vs\.?\s+C\d+)\b/i);
        if (pm) label = pm[1].replace(/\s+vs\.?\s+/i, ' vs ').toUpperCase().replace(' VS ', ' vs ');
        else if (/^ANSWER\s+CHECK\s*:/i.test(clean)) label = 'ANSWER CHECK';
        else if (/^RESULT\s*:/i.test(clean)) label = 'RESULT';
        else if (/^KEYSTONE\s*:/i.test(clean)) label = 'KEYSTONE';
      }
      if (!label) continue;
      for (const unit of opts.sentenceUnits) {
        const refPat = new RegExp(`\\b${unit.b}\\.?\\s+${unit.c}:${unit.v1}\\b`, 'i');
        if (!refPat.test(clean)) continue;
        if (!hasKsuCompanionInRound(clean, unit)) {
          const rule = classifyKsuRule(label);
          pushItem(rule, {
            side: 'JUDGE',
            link: `SENTENCE ${label}`,
            pair: /^D\d+\s+vs\s+C\d+$/i.test(label) ? label : undefined,
            line,
            why: `${label} cites ${unit.b} ${unit.c}:${unit.v1} without companion verse(s) of sentence unit ${unit.b} ${unit.c}:${unit.a}-${unit.z}`,
          });
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 10. TRIAL RULES (recorded cleanly, stripped from LLM cure when cure_trial_resend=false)
  // ---------------------------------------------------------------------------

  // K-LB (TRIAL): unquoted [L1]/[L3] footing check on CR3/DR3 (REV50-4a/4b)
  const cr3Foot = rounds.CR3 ? extractUnquotedLayerFooting(rounds.CR3) : [];
  const dr3Foot = rounds.DR3 ? extractUnquotedLayerFooting(rounds.DR3) : [];
  if (cr3Foot.length >= 2 || dr3Foot.length >= 2) {
    marks.push(
      `[AUDIT v50: FOOTING CR3=${cr3Foot.join('+') || 'none'} DR3=${dr3Foot.join('+') || 'none'}]`,
    );
  }
  if (rounds.CR3 && cr3Foot.length < 2 && /LINK\s+\d+/i.test(rounds.CR3)) {
    pushItem('K-LB', {
      side: 'DEFENDER',
      link: 'CR3',
      line: `[CR3] exhibits ${cr3Foot.join('+') || 'no'} layer kind(s) (< 2)`,
      why: 'TRIAL K-LB: CR3 exhibits fewer than two prior layer kinds',
    });
  }
  if (rounds.DR3 && dr3Foot.length < 2 && /LINK\s+\d+/i.test(rounds.DR3)) {
    pushItem('K-LB', {
      side: 'CHALLENGER',
      link: 'DR3',
      line: `[DR3] exhibits ${dr3Foot.join('+') || 'no'} layer kind(s) (< 2)`,
      why: 'TRIAL K-LB: DR3 exhibits fewer than two prior layer kinds',
    });
  }

  // K-L2 (TRIAL): unbound [L2] Strong's/lexicon tags in judgment
  const l2Audit = auditL2VerseBinding(judgeText);
  if (l2Audit.unbound_count > 0) {
    pushItem('K-L2', {
      side: 'JUDGE',
      link: 'L2 BINDING',
      line: `${l2Audit.unbound_count} unbound [L2] tag(s) in judgment without cited verse`,
      why: `TRIAL K-L2: ${l2Audit.unbound_count} [L2] tag(s) not bound to a cited verse`,
    });
  }

  // K-RUL (TRIAL forward coverage) + LIVE K-SC reverse contradiction check on RULING cards
  const rulingLinesRaw = lines.filter(l => /^RULING\s*(?:--|\u2014|\u2013|:)/i.test(l.replace(/[*_`]+/g, '')));
  const rulingHeaders = rulingLinesRaw.map(l => l.replace(/[*_`]+/g, '').toUpperCase());
  for (const colId of brokenCollisionIds) {
    const covered = rulingHeaders.some(h => h.includes(colId.toUpperCase()));
    if (!covered) {
      pushItem('K-RUL', {
        side: 'JUDGE',
        link: colId,
        line: `Deciding broken collision ${colId} has no five-line RULING card (Commitment 11)`,
        why: `TRIAL K-RUL: missing RULING -- ${colId} card`,
      });
    }
  }

  // Reverse check (LIVE K-SC): stale RULING card contradicting COLLISION POINTS or CONCEDED LINKS
  const defCountedPrems = new Set<number>(dConcLine ? extractCountedPremiseNumsFromLine(dConcLine) : []);
  const chalCountedPrems = new Set<number>(cConcLine ? extractCountedPremiseNumsFromLine(cConcLine) : []);
  if (Array.isArray(J?.counted_premises_defender)) {
    for (const n of J.counted_premises_defender) if (Number.isInteger(Number(n))) defCountedPrems.add(Number(n));
  }
  if (Array.isArray(J?.counted_premises_challenger)) {
    for (const n of J.counted_premises_challenger) if (Number.isInteger(Number(n))) chalCountedPrems.add(Number(n));
  }

  for (const rLine of rulingLinesRaw) {
    const rClean = rLine.replace(/[*_`]+/g, '').trim();
    const rm = rClean.match(/^RULING\s*(?:--|\u2014|\u2013|:)\s*(.+?)\s*(?:--|\u2014|\u2013)\s*(.+)$/i);
    if (!rm) continue;
    const subj = rm[1].trim();
    const rGrade = rm[2].trim().replace(/\s+/g, ' ').toUpperCase();

    // 1. Stale RULING -- D<i> vs C<j> -- DEFENDER/CHALLENGER LINK BROKEN contradicting non-broken collision line
    const colSubj = subj.match(/^(D\d+)\s+vs\.?\s+(C\d+)\b/i);
    if (colSubj && (rGrade.includes('DEFENDER LINK BROKEN') || rGrade.includes('CHALLENGER LINK BROKEN'))) {
      const pairId = `${colSubj[1].toUpperCase()} vs ${colSubj[2].toUpperCase()}`;
      const actualGrade = collisionGradeByPair.get(pairId.toUpperCase());
      const rulingBroken = rGrade.includes('DEFENDER LINK BROKEN')
        ? 'DEFENDER LINK BROKEN'
        : 'CHALLENGER LINK BROKEN';
      if (actualGrade && actualGrade !== rulingBroken) {
        pushItem(
          'K-SC',
          {
            side: rulingBroken.startsWith('DEFENDER') ? 'DEFENDER' : 'CHALLENGER',
            link: `RULING ${pairId}`,
            pair: pairId,
            line: rLine,
            why: `Stale RULING card grades ${pairId} as ${rulingBroken} while COLLISION POINTS grades ${pairId} as ${actualGrade}`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- stale RULING card ${pairId} ${rulingBroken} contradicts COLLISION POINTS ${actualGrade}]`,
        );
      }
      continue;
    }

    // 2. Stale RULING -- Premise N (<side>) / <side> Premise N / Premise N against the <side> -- UNEXHIBITED/CONCEDED
    const premSubjA = subj.match(/^Premise\s+(\d+)\s*\(\s*(defender|challenger)\s*\)/i);
    const premSubjB = subj.match(/^(defender|challenger)\s+Premise\s+(\d+)\b/i);
    const premSubjC = subj.match(/^Premise\s+(\d+)\s+against\s+the\s+(defender|challenger)\b/i);
    const premNum = premSubjA
      ? Number(premSubjA[1])
      : premSubjB
        ? Number(premSubjB[2])
        : premSubjC
          ? Number(premSubjC[1])
          : null;
    const premSideRaw = premSubjA ? premSubjA[2] : premSubjB ? premSubjB[1] : premSubjC ? premSubjC[2] : null;
    if (
      premNum !== null &&
      premSideRaw &&
      /\b(?:UNEXHIBITED|CONCEDED)\b/.test(rGrade) &&
      !/\b(?:SPARED|VOID)\b/.test(rGrade)
    ) {
      const side: 'DEFENDER' | 'CHALLENGER' = /^d/i.test(premSideRaw) ? 'DEFENDER' : 'CHALLENGER';
      const hasSideLine = side === 'DEFENDER' ? Boolean(dConcLine) : Boolean(cConcLine);
      const countedSet = side === 'DEFENDER' ? defCountedPrems : chalCountedPrems;
      if (hasSideLine && !countedSet.has(premNum)) {
        pushItem(
          'K-SC',
          {
            side,
            link: `RULING ${side} Premise ${premNum}`,
            premise: premNum,
            line: rLine,
            why: `Stale RULING card marks ${side} Premise ${premNum} ${rGrade} while ${side === 'DEFENDER' ? 'CONCEDED LINKS' : 'CHALLENGER CONCEDED LINKS'} spares Premise ${premNum}`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- stale RULING card ${side} Premise ${premNum} ${rGrade} contradicts spared premise]`,
        );
      }
    }
  }

  // K-KJV (TRIAL): verify KJV quotes in judgment when kjvMap is available (`NEW-TS2-4` tightened regex)
  if (opts.kjvMap) {
    const seenKjv = new Set<string>();
    for (const rawLine of rawLines) {
      KJV_AUDIT_QUOTED_VERSE_RE.lastIndex = 0;
      let qm: RegExpExecArray | null;
      while ((qm = KJV_AUDIT_QUOTED_VERSE_RE.exec(rawLine)) !== null) {
        const openQuote = qm[5];
        // Guard against closing straight quote inside an already-open quoted string (e.g. `id=72117`)
        if (openQuote === '"') {
          const priorStraight = (rawLine.slice(0, qm.index).match(/"/g) || []).length;
          if (priorStraight % 2 === 1) continue;
        }
        const book = qm[1];
        const ch = Number(qm[2]);
        const v1 = Number(qm[3]);
        const v2 = qm[4] ? Math.min(v1 + 11, Number(qm[4])) : v1;
        const ref = `${normRef(book, ch, v1)}${v2 > v1 ? `-${v2}` : ''}`;
        const quote = qm[6].trim();
        let kjvText = '';
        for (let v = v1; v <= v2; v++) {
          const t = lookupKjv(opts.kjvMap, normRef(book, ch, v));
          if (t) kjvText = kjvText ? `${kjvText} ${t}` : t;
        }
        if (!kjvText) continue;
        const dedupKey = `${ref}|${quote.slice(0, 40).toLowerCase()}`;
        if (seenKjv.has(dedupKey)) continue;
        seenKjv.add(dedupKey);
        if (!kjvMatchesQuote(quote, kjvText)) {
          pushItem('K-KJV', {
            side: 'JUDGE',
            link: `KJV QUOTE ${ref}`,
            line: `[${ref}] "${quote.slice(0, 120)}" differs from 1611 KJV`,
            why: `TRIAL K-KJV: quote for ${ref} does not match 1611 KJV text`,
          });
        }
      }
    }
  }

  // K-P (TRIAL) & K-R (TRIAL): Pressed-witness proven/reference checks when ledger metadata is provided
  if (Array.isArray(opts.pressedWitnesses) && opts.pressedWitnesses.length > 0) {
    const refLines = lines
      .filter(l => /^REFERENCE\s*:/i.test(l.replace(/[*_`]+/g, '')))
      .map(l => l.replace(/[*_`]+/g, ''));
    for (const pw of opts.pressedWitnesses) {
      if (pw.status === 'PROVEN BY REFERENCE') {
        const hasRefLine = refLines.some(rl => rl.toLowerCase().includes(pw.ref.toLowerCase()));
        if (!hasRefLine) {
          pushItem('K-R', {
            side: pw.side,
            link: `Premise ${pw.premise} ${pw.ref}`,
            premise: pw.premise,
            line: `Premise ${pw.premise}: ${pw.ref} is PROVEN BY REFERENCE (${pw.refRound || 'prior round'}) with no REFERENCE: line`,
            why: 'TRIAL K-R: missing REFERENCE: confirmation line for PROVEN BY REFERENCE press',
          });
        }
      } else if (pw.status === 'UNPROVEN') {
        const countedOnUnproven = lines.some(l => {
          const c = l.replace(/[*_`]+/g, '');
          return (
            new RegExp(`\\bPremise\\s+${pw.premise}\\b[^\\n]*\\bUNEXHIBITED\\b`, 'i').test(c) &&
            c.toLowerCase().includes(pw.ref.toLowerCase())
          );
        });
        if (countedOnUnproven) {
          pushItem('K-P', {
            side: pw.side,
            link: `Premise ${pw.premise} ${pw.ref}`,
            premise: pw.premise,
            line: `Premise ${pw.premise} counted UNEXHIBITED on UNPROVEN press ${pw.ref} (ruling 398)`,
            why: 'TRIAL K-P: premise counted on an UNPROVEN press',
          });
        }
      }
    }
  }

  // K-G2 (record-only mark): CITATION CHECK line absent when prompt asked for it
  if (opts.askedCitationCheck && !/^[ \t]*(?:#+[ \t]*|[-\u2022][ \t]*)?CITATION\s+CHECK\b/im.test(judgeText.replace(/[*_`]+/g, ''))) {
    marks.push('[AUDIT v50: CITATION CHECK LINE ABSENT (K-G2); recorded, not counted as a violation.]');
  }

  const liveCount = items.filter(it => enfLive(it)).length;
  const trialCount = items.length - liveCount;

  return {
    items,
    marks,
    live_count: liveCount,
    trial_count: trialCount,
    b7_hits: b7Hits.length,
    l2_unbound: l2Audit.unbound_count,
  };
}

/**
 * Applies `CHANGE TO:`, `RESTATED:`, `CORRECTED COUNT:`, `CORRECTED STANDING:`, and
 * `CORRECTED RESULT:` rewrites from a judge's cure reply to `rawText` so downstream
 * `runParseJudgment()` reads the cured judgment rather than stale pre-cure lines.
 */
export function applyCureReplyEdits(
  rawText: string,
  cureReplyText: string,
  items: CureRuleItemLike[],
): { text: string; applied_count: number; notes: string[] } {
  const reply = String(cureReplyText || '').replace(/\\n/g, '\n');
  let text = String(rawText || '');
  let appliedCount = 0;
  const notes: string[] = [];

  // 1. Apply any structured `SENDBACK`/`ITEM` `CHANGE TO:` lines via sbApply
  const parsedSb = parseSendBackReply(reply);
  const sbChanges: SendBackItemSpec[] = [];
  for (const [sid, entry] of Object.entries(parsedSb)) {
    if (entry.ans === 'CHANGE' && entry.to) {
      const idx = Number(sid.replace(/\D+/g, '')) - 1;
      const targetItem = items[idx] || items.find(it => it.line && entry.to.toLowerCase().includes(String(it.link || '').toLowerCase()));
      if (targetItem?.line) {
        sbChanges.push({
          sid,
          line: String(targetItem.line),
          rule: String(targetItem.rule || 'K-B'),
          ans: 'CHANGE',
          to: entry.to,
        });
      }
    }
  }
  if (sbChanges.length > 0) {
    const res = sbApply(text, sbChanges);
    if (res.applied.length > 0) {
      text = res.T1;
      appliedCount += res.applied.length;
      notes.push(`Applied ${res.applied.length} structured cure CHANGE TO rewrite(s)`);
    }
  }

  // 2. Apply direct `CHANGE TO: <replacement>` or `RESTATED: <replacement>` lines by head match
  const replyLines = reply.split('\n').map(l => l.replace(/[*_`]+/g, '').trim()).filter(Boolean);
  for (const rl of replyLines) {
    const m = rl.match(/^(?:(?:[A-Z0-9-]+\s*(?:\([^)]*\))?\s*:?\s*)?CHANGE\s+TO|RESTATED)\s*:\s*(.+)$/i);
    if (!m) continue;
    const replacement = m[1].trim();
    if (!replacement) continue;

    // Match collision pair, KEYSTONE, RESULT, CLAUSE, CONCEDED LINKS, STANDING
    const pairM = replacement.match(/^(D\d+\s+vs\.?\s+C\d+)\b/i);
    if (pairM) {
      const pairRx = new RegExp(
        `^[^\\n]*${pairM[1].replace(/\s+vs\.?\s+/i, '\\s+vs\\.?\\s+')}\\b[^\\n]*$`,
        'im',
      );
      if (pairRx.test(text)) {
        text = text.replace(pairRx, replacement);
        appliedCount++;
        notes.push(`Cure replaced ${pairM[1]}`);
      }
      continue;
    }

    const headM = replacement.match(
      /^(KEYSTONE|RESULT|CLAUSE|DEFENSE\s+STANDING|CHALLENGE\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS|WHICH\s+HOLDS)\s*:/i,
    );
    if (headM) {
      const headKey = headM[1].replace(/\s+/g, '\\s+');
      const lineRx = new RegExp(`^\\s*[*_\`]*${headKey}\\s*:[^\\n]*$`, 'im');
      if (lineRx.test(text)) {
        text = text.replace(lineRx, replacement);
        appliedCount++;
        notes.push(`Cure replaced ${headM[1].toUpperCase()}`);
      }
    }
  }

  // 3. Apply `CORRECTED STANDING: <SIDE> <STANDING>` and `CORRECTED COUNT: <SIDE> <N>`
  for (const rl of replyLines) {
    const cs = rl.match(/^CORRECTED\s+STANDING\s*:\s*(DEFENDER|CHALLENGER)\s+(SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED)\b/i);
    if (cs) {
      const sideWord = cs[1].toUpperCase() === 'DEFENDER' ? 'DEFENSE' : 'CHALLENGE';
      const newStand = cs[2].toUpperCase();
      const rx = new RegExp(`^(\\s*[*_\`]*${sideWord}\\s+STANDING\\s*:\\s*)(SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED)\\b`, 'im');
      if (rx.test(text)) {
        text = text.replace(rx, `$1${newStand}`);
        appliedCount++;
        notes.push(`Cure synced ${sideWord} STANDING -> ${newStand}`);
      }
    }
    const cc = rl.match(/^CORRECTED\s+COUNT\s*:\s*(DEFENDER|CHALLENGER)\s+(\d+)\b/i);
    if (cc) {
      const prefix = cc[1].toUpperCase() === 'DEFENDER' ? 'CONCEDED\\s+LINKS' : 'CHALLENGER\\s+CONCEDED\\s+LINKS';
      const newN = cc[2];
      const rx = new RegExp(`^(\\s*[*_\`]*${prefix}\\s*:\\s*)\\d+\\b`, 'im');
      if (rx.test(text)) {
        text = text.replace(rx, `$1${newN}`);
        appliedCount++;
        notes.push(`Cure synced ${cc[1].toUpperCase()} CONCEDED LINKS -> ${newN}`);
      }
    }
  }

  return { text, applied_count: appliedCount, notes };
}
