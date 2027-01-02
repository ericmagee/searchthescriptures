import { checkSentAgain, checkSentPage, type OracleRound, type RoundMatter, type StandingMatter } from '../core/prompt_lock.ts';
import { roundOneWordListOnFor } from '../core/round_one_word_list.ts';
import { frozenKeystoneEnabled, nullKeystones } from '../core/frozen_keystone.ts';
import {
  challengerDeclaredChainPageBlock,
  challengerLinkMap,
  challengerLinksForCloseEnforcer,
} from '../core/challenger_chain.ts';
import {
  applyReadersLayersRuleToSystemMessage,
  blankGrantLayersLine,
  buildGrantsLayersSendBackPrompt,
  CLOSE_ENFORCER_LINKS_APPENDIX_ADD,
  CLOSE_ENFORCER_LINKS_RETRY_CLAUSE,
  closeEnforcerLinksEnabled,
  enforcerLinksEverywhereEnabled,
  enforcerLinksForm,
  enforcerLinksRetryClause,
  ENFORCER_L2_SPEC_LINE,
  fourLayersRequired,
  leftOutLayersConsequenceEnabled,
  listGrantsWithoutLayers,
  mergeGrantsLayersSendBackReply,
  readersLayersRuleEnabled,
  splitGrantsByValidLayers,
} from '../core/readers_layers_rule.ts';
import {
  applyPhase2DebaterRoundUserPrompt,
  dedupServedLexiconSheet,
  formatDebaterOpenEntriesBlock,
  isBadTestimonyDashboardEnabled,
  isPhase2DebatersEntriesEffective,
  resolveBadTestimonyDashboardConfig,
  type BadTestimonySide,
} from '../core/bad_testimony_dashboard.ts';
import {
  buildCloseEnforcerSkippedRecord,
  checkCloseClaimInPriorRounds,
  evaluateCloseEnforcerGate,
  routeVerseConfirmedToReversed,
} from '../core/cure.ts';
import { parseEs2Replies, type EnforcerItemMeta } from '../core/enforcer_parse.ts';
import {
  buildPressedWitnessLedger,
  extractMeansHeaderQuote,
  extractPremiseChunks,
  matchExpandedGrantPhrase,
  matchMeansHoldGrant,
} from '../core/panel_artifacts.ts';
import {
  findExplicitChallengerLinkInPremiseHeader,
  parseDeclaredChainSection,
} from '../core/verdict_ledger.ts';
import {
  findPressListHeadingIndex,
  hasPressedWithEntries,
  isPressListHeadingLine,
  pressListHeadingOn,
  pressListUnreadReturnNote,
  pressListUnreadStopMessage,
  type PressListLister,
} from '../core/press_list_heading.ts';
import {
  checkCloseEnforcerLinks,
  checkEnforcerLine,
  checkEnforcerFourLayerSubstance,
  e4lCanonDbBook,
  extractAllCanonicalKjvRefs,
  extractFourLayerVerseRefs,
} from '../core/panel_pipeline.ts';
import { closeKeepsDr3Numbers, closeRoundPairFault, isOpponentGapTrackingLine } from '../core/qr_and_contradiction.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM, extractDeclaredChainBlock } from '../core/prompt_rules.ts';
import {
  auditCloseNewVerses,
  auditDefenderNewVerses,
  auditL2QuotedGlosses,
  auditL2VerseBinding,
  auditLayerFormTelemetry,
  checkCr3PremiseOverreach,
  checkG4905ConjugalL4Answer,
  checkMatt12425JoinedSentence,
  checkSight1826Luke134,
  checkSight32LukeSpan,
  computeOpenPressesWithR3,
  computePressedWithR3,
  countChallengerPressedDLinks,
  countStraightDoubleQuotesBefore,
  evaluateDebaterResendGate,
  evaluateOracleRequiredVerseResend,
  expandOracleVerseSheet,
  extractAnsweredVerses,
  extractContrastExcludedVerseRefs,
  extractL2AsciiTransliterations,
  extractPressedVerses,
  extractPresslR3Replies,
  extractScopedVerseKeys,
  extractUnquotedLayerFooting,
  formatNotCountedL2Tags,
  isInsideDoubleQuoteSpan,
  isL2CitationSkipLine,
  isL2LinkHead,
  isMatt118SpiritOriginBlock,
  parseDeclaredLinks,
  parsePlyAnswerBlocks,
  stripCloseRoundOpponentGrantQuotes,
  stripStrongGlossParenRefs,
  type L2TagAuditItem,
} from '../core/round_audit.ts';
import { namesTheOracle, numbersOfMarkedReplies, withoutMarkLines } from '../core/marked_replies.ts';
import { closeContradictionsNote, closeContradictionsOn } from '../core/close_contradictions_challenger.ts';
import { closeReturnGuardOn, lostInReturnedClose } from '../core/close_return_guard.ts';
import { addedTextsOf, cureLineChallengerEnabled, cureLineDefenderEnabled, ownText, roundTextsOf, setIn, standingPageWithRules } from '../core/debater_added_texts.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import {
  injectDebaterPostureMessages,
  injectWriterPostureMessages,
  recordRolePostureFallbackWarning,
} from '../core/debater_posture.ts';
import {
  auditMemberSynthesisLeaks,
  buildCloseEnforcerMessages,
  buildInitSystemPrompts,
  buildMemberSynthesisUserPrompt,
  buildMidDebateGrantsMessages,
  buildRoundUserPrompt,
  closeEnforcerLayoutForSeat,
  formatArsenalBlocks,
  formatL2Sheet,
  L2_SHEET_CAP_C,
  formatVerseSheet,
  ORACLE_DEF_PART_10_ANSWERS,
  oraclePagePartsOf,
  SHEET_CAP_V,
  MEMBER_SYNTHESIS_SYS,
  ORACLE_OPERATOR_ANCHOR,
  type CloseEnforcerCandidate,
} from '../prompts/intake_prompts.ts';
import {
  buildEnforcerSystemPrefix,
  injectEnforcerFourLayerCoreIntoMessages,
  injectEnforcerPostureTurns,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
  JUDGE_ENFORCER_SYS,
  type Phase2CommitmentFlags,
} from '../prompts/panel_prompts.ts';
import { runErgoOversightGate } from './stages_panel.ts';
import { toCallCostEntry, toFailedCallCostEntry } from './transports.ts';
import type {
  CallCostEntry,
  DebateCheckpoint,
  EnforcerLogEntry,
  MidDebateForfeitFinding,
  MidDebateForfeitRecord,
  MidDebateGrantEntry,
  MidDebateGrantsCheckpoint,
  OrchestratorTransports,
  PendingRoundRetry,
  RoundKey,
  RoundRecord,
  StageId,
  VerseRef,
  VerseRow,
} from './types.ts';

const ROUND_SPECS: ReadonlyArray<{
  key: RoundKey;
  mapKey: 'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4';
  side: 'defender' | 'challenger';
  hasGateB: boolean;
  nextStage: StageId;
}> = [
  { key: 'D1', mapKey: 'CR1', side: 'defender', hasGateB: false, nextStage: 'ROUND_C1' },
  { key: 'C1', mapKey: 'DR1', side: 'challenger', hasGateB: true, nextStage: 'ROUND_D2' },
  { key: 'D2', mapKey: 'CR2', side: 'defender', hasGateB: true, nextStage: 'ROUND_C2' },
  { key: 'C2', mapKey: 'DR2', side: 'challenger', hasGateB: true, nextStage: 'MID_DEBATE_GRANTS_R2' },
  { key: 'D3', mapKey: 'CR3', side: 'defender', hasGateB: true, nextStage: 'ROUND_C3' },
  { key: 'C3', mapKey: 'DR3', side: 'challenger', hasGateB: true, nextStage: 'MID_DEBATE_GRANTS_R3' },
  { key: 'D4', mapKey: 'CR4', side: 'defender', hasGateB: true, nextStage: 'ROUND_C4' },
  { key: 'C4', mapKey: 'DR4', side: 'challenger', hasGateB: true, nextStage: 'SYNTHESIS' },
];

const BAR_MARK =
  '[VOID (pkgBAR): a barred move struck by the system. The press this answered counts as unanswered.]';

/**
 * v0.27.2 v2 (`WALL-15245`/`WALL-15246` FIX C): single-invocation step deadline budget for debate
 * rounds (`12m` inside Vercel's `800s` `maxDuration`, leaving `80s` margin for DB/checkpoint writes).
 */
export const ROUND_STEP_DEADLINE_MS = 720_000;

/**
 * Wave B v4 (`WALL-14700 F2`): exact 81 canonical book names present in `public.kjv_verses`
 * (`SELECT DISTINCT book FROM public.kjv_verses`). Any missing/unmatched key whose book is not
 * in this set MUST emit `NOT CHECKED` and NEVER `CITED VERSE DOES NOT EXIST`.
 */
export const KJV_CANONICAL_BOOKS: ReadonlySet<string> = new Set([
  '1 Chronicles', '1 Corinthians', '1 Esdras', '1 John', '1 Kings',
  '1 Maccabees', '1 Peter', '1 Samuel', '1 Thessalonians', '1 Timothy',
  '2 Chronicles', '2 Corinthians', '2 Esdras', '2 John', '2 Kings',
  '2 Maccabees', '2 Peter', '2 Samuel', '2 Thessalonians', '2 Timothy',
  '3 John',
  'Acts', 'Amos', 'Baruch', 'Bel and the Dragon', 'Colossians', 'Daniel',
  'Deuteronomy', 'Ecclesiastes', 'Ephesians', 'Esther', 'Exodus', 'Ezekiel',
  'Ezra', 'Galatians', 'Genesis', 'Habakkuk', 'Haggai', 'Hebrews', 'Hosea',
  'Isaiah', 'James', 'Jeremiah', 'Job', 'Joel', 'John', 'Jonah', 'Joshua',
  'Jude', 'Judges', 'Judith', 'Lamentations', 'Letter of Jeremiah',
  'Leviticus', 'Luke', 'Malachi', 'Mark', 'Matthew', 'Micah', 'Nahum',
  'Nehemiah', 'Numbers', 'Obadiah', 'Philemon', 'Philippians',
  'Prayer of Azariah and the Song of the Three Jews', 'Prayer of Manassah',
  'Proverbs', 'Psalms', 'Rest of Esther', 'Revelation', 'Romans', 'Ruth',
  'Sirach (Ecclesiasticus)', 'Song of Solomon', 'Susanna', 'Titus', 'Tobit',
  'Wisdom', 'Zechariah', 'Zephaniah',
]);

const KJV_BOOK_LOOKUP: ReadonlyMap<string, string> = (() => {
  const m = new Map<string, string>();
  for (const b of KJV_CANONICAL_BOOKS) {
    m.set(b.toLowerCase(), b);
  }
  const aliases: Record<string, string> = {
    psalm: 'Psalms',
    'song of songs': 'Song of Solomon',
    canticles: 'Song of Solomon',
    sirach: 'Sirach (Ecclesiasticus)',
    ecclesiasticus: 'Sirach (Ecclesiasticus)',
    'wisdom of solomon': 'Wisdom',
    revelations: 'Revelation',
    'prayer of manasseh': 'Prayer of Manassah',
  };
  for (const [k, v] of Object.entries(aliases)) {
    m.set(k, v);
  }
  return m;
})();

/**
 * Normalizes a candidate book name to its exact 81-book `public.kjv_verses` canonical name,
 * or returns `null` if it is not a valid canonical KJV book (e.g. `"1 Matthew"`, `"Corinthians"`).
 */
export function normalizeCanonicalKjvBook(raw: unknown): string | null {
  const cleaned = String(raw == null ? '' : raw).trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;
  return KJV_BOOK_LOOKUP.get(cleaned.toLowerCase()) ?? null;
}

// Numeral-safe canonical book regex pattern:
// - 1/2-numbered books require an explicit leading `1` or `2` (never bare, never `3`).
// - `John` accepts `1`/`2`/`3` or bare `John` (numbered branch first).
// - All other unnumbered books never accept a leading numeral (so `"1 Matthew 1:18"` extracts `"Matthew 1:18"`).
const CANONICAL_BOOK_REGEX_PAT = [
  '[12]\\s+(?:Chronicles|Corinthians|Esdras|Kings|Maccabees|Peter|Samuel|Thessalonians|Timothy)',
  '[1-3]\\s+John',
  'Prayer of Azariah and the Song of the Three Jews',
  'Sirach \\(Ecclesiasticus\\)',
  'Bel and the Dragon',
  'Letter of Jeremiah',
  'Prayer of Manass[ae]h',
  'Wisdom of Solomon',
  'Song of Solomon',
  'Song of Songs',
  'Rest of Esther',
  'Ecclesiasticus',
  'Deuteronomy', 'Ecclesiastes', 'Lamentations', 'Philippians',
  'Colossians', 'Galatians', 'Ephesians', 'Leviticus', 'Nehemiah',
  'Revelation', 'Revelations', 'Zechariah', 'Zephaniah',
  'Habakkuk', 'Jeremiah', 'Proverbs', 'Canticles',
  'Ezekiel', 'Genesis', 'Hebrews', 'Malachi', 'Matthew', 'Numbers', 'Obadiah', 'Philemon', 'Susanna',
  'Baruch', 'Daniel', 'Esther', 'Exodus', 'Haggai', 'Isaiah', 'Joshua', 'Judges', 'Judith', 'Psalms?', 'Romans', 'Sirach', 'Wisdom',
  'Hosea', 'James', 'Jonah', 'Micah', 'Nahum', 'Titus', 'Tobit',
  'Acts', 'Amos', 'Ezra', 'Joel', 'John', 'Jude', 'Luke', 'Mark', 'Ruth',
  'Job',
].join('|');

const VERSE_REF_RE = new RegExp(
  `(?<![A-Za-z0-9])(${CANONICAL_BOOK_REGEX_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?`,
  'g',
);

const STRONGS_RE = /\b([GH])0*(\d{1,5})\b/g;

/** The verses that the texts of a round's list cite, at most 150, with those that belong to them. */
function citedVerseList(texts: string[], isOracle: boolean): string[] {
  return expandOracleVerseSheet(extractVerseRefsFromTexts(texts, 150).map(r => `${r.book} ${r.chapter}:${r.verse}`), { oracle: isOracle });
}
/** The verse list of a round: the verses cited, then on the Oracle's page those that its parts name, then what else there is room for. */
export function verseListRefsOf(roundKey: string, texts: string[], isOracle: boolean, isBioFatherTopic: boolean): string[] {
  // The answers of Part 10 first: in a debate with many cited verses the last ones fall off (Walls 19748 A, 19750).
  const parts = isOracle ? oraclePagePartsOf(roundKey, isBioFatherTopic) : [];
  const first = parts.filter(p => p === ORACLE_DEF_PART_10_ANSWERS);
  const named = extractVerseRefsFromTexts([...first, ...parts], SHEET_CAP_V);
  const more = extractVerseRefsFromTexts(texts, SHEET_CAP_V);
  return [...new Set([...citedVerseList(texts, isOracle), ...[...named, ...more].map(r => `${r.book} ${r.chapter}:${r.verse}`)])];
}

export function extractVerseRefsFromTexts(texts: string[], cap = 150): VerseRef[] {
  const seen = new Set<string>();
  const out: VerseRef[] = [];
  for (const txt of texts) {
    // Wave E (`BUG-TS6-5`): exclude parenthetical verse refs inside quoted Strong's lexicon glosses
    const s = stripStrongGlossParenRefs(String(txt || ''));
    VERSE_REF_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = VERSE_REF_RE.exec(s)) !== null) {
      const book = normalizeCanonicalKjvBook(m[1]);
      if (!book) continue;
      const chapter = Number(m[2]);
      const vStart = Number(m[3]);
      const vEnd = m[4] ? Math.min(vStart + 11, Number(m[4])) : vStart;
      for (let v = vStart; v <= vEnd; v++) {
        const key = `${book} ${chapter}:${v}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ book, chapter, verse: v });
        if (out.length >= cap) return out;
      }
    }
  }
  return out;
}

const OT_CANONICAL_BOOKS = new Set<string>([
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy',
  'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel', '1 Kings', '2 Kings',
  '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther',
  'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon',
  'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel',
  'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah',
  'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
]);

const NT_CANONICAL_BOOKS = new Set<string>([
  'Matthew', 'Mark', 'Luke', 'John', 'Acts',
  'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians',
  'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians',
  '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews',
  'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John',
  'Jude', 'Revelation',
]);

/**
 * Wave K v3 (`WALL-14956 F1`): canonical testament check for Strong's tag binding.
 * `G*` tags belong exclusively to the 27 canonical NT books; `H*` tags belong exclusively
 * to the 39 canonical OT books (Apocrypha excluded for both since `original_words` is canonical 66).
 */
export function isBookMatchingTagTestament(bookOrRef: string, strongNum: string): boolean {
  const mTag = String(strongNum || '').trim().toUpperCase().match(/^([GH])0*\d+$/);
  if (!mTag) return true;
  const rawBook = String(bookOrRef || '')
    .trim()
    .replace(/\s+\d+:\d+(?:\s*[-\u2013]\s*\d+)?\s*$/, '')
    .trim();
  const canon = normalizeCanonicalKjvBook(rawBook);
  if (!canon) return false;
  return mTag[1] === 'G' ? NT_CANONICAL_BOOKS.has(canon) : OT_CANONICAL_BOOKS.has(canon);
}

/**
 * Wave W v2/v3 (`BUG-TS19-6` / `WALL-15392 B4` + `DEF-WW2-1`): extracts verse groups bound to
 * an inline `[L2]` Strong's tag on `PRESSED WITH:` lines (`<Book ch:v(-v2)> "<quote>" -- MEANS:
 * ... -- [L2] <word> (<Strong>) | [L3] ...`). Single-verse groups (`len === 1`) bind directly
 * inside `extractExplicitVersesForStrongTag`, while multi-verse range leads (`len > 1`, e.g.
 * `Luke 1:34-35` or `Matthew 1:24-25`) are evaluated with logical OR across the range in
 * `stageGrounding` so a valid Strong's tag standing in one verse of the range is never false-flagged.
 */
export function extractPressedWithL2VerseGroupsForStrongTag(
  roundText: string,
  strongNum: string,
): string[][] {
  const normSn = String(strongNum || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
  const mParts = normSn.match(/^([GH])(\d+)$/);
  if (!mParts) return [];
  const snRe = new RegExp(`\\b${mParts[1]}0*${mParts[2]}\\b`, 'i');
  const cleanedRoundText = stripStrongGlossParenRefs(String(roundText || ''));
  const groups: string[][] = [];
  const seenKeys = new Set<string>();

  for (const ln of cleanedRoundText.split(/\r?\n/)) {
    if (!snRe.test(ln)) continue;
    const pwMeansMatch = ln.match(/^(.*?)(?:--|\u2014|\u2013)\s*MEANS\s*:/i);
    if (!pwMeansMatch || !/\[L2\]/i.test(ln)) continue;
    const contrastExcl = extractContrastExcludedVerseRefs(ln);
    const filterContrast = (refs: string[]): string[] =>
      contrastExcl.size === 0
        ? refs
        : refs.filter(
            r => !contrastExcl.has(r.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ').toLowerCase()),
          );
    const leadNoQuotes = pwMeansMatch[1]
      .replace(/"[^"\n]*"/g, ' ')
      .replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
    const afterMeans = ln.slice(pwMeansMatch[0].length);
    const l2SegM = afterMeans.match(/\[L2\]([\s\S]*?)(?=\||\[L[134]\]|PROVEN\s+IN\b|$)/i);
    if (!l2SegM || !snRe.test(l2SegM[1])) continue;
    const snSubclauses = l2SegM[1].split(';').filter(sc => snRe.test(sc));
    const hasDirectBind = snSubclauses.some(sc => {
      const unquotedSub = sc
        .replace(/"[^"\n]*"/g, ' ')
        .replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
      const snPos = unquotedSub.search(snRe);
      if (snPos < 0) return false;
      const isContrastTag =
        /\b(?:not|never|distinct\s+from|rather\s+than|instead\s+of|unlike|unused|absent)\b[^,.;\n]{0,40}$/i.test(
          unquotedSub.slice(0, snPos),
        ) || /^[^,;.\n]{0,40}\b(?:unused|not\s+used|absent)\b/i.test(unquotedSub.slice(snPos));
      const hasInnerExplicitVerse =
        /\b(?:at|in)\s+(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)*\.?\s+\d+:\d+/i.test(
          unquotedSub,
        );
      return !isContrastTag && !hasInnerExplicitVerse;
    });
    if (!hasDirectBind) continue;
    const leadRefs = filterContrast(extractScopedVerseKeys(leadNoQuotes, 4));
    if (leadRefs.length === 0) continue;
    const gKey = leadRefs.map(r => r.toLowerCase()).join('|');
    if (seenKeys.has(gKey)) continue;
    seenKeys.add(gKey);
    groups.push(leadRefs);
    if (groups.length >= 12) break;
  }
  return groups;
}

/**
 * Wave Q (`BUG-TS14-9`): extracts verses EXPLICITLY attributed to a Strong's tag (`sn`) via
 * `at <Verse(s)>` or `in <Verse(s)>` inside an unquoted single-tag clause (e.g., `CR4 L475`
 * `harah (H2029), at Ruth 4:13:` or `CR1 L333` `At Ruth 4:13, Genesis 21:2, ... is harah (H2029)`).
 * Excludes lexicon-gloss parens (`T4(a)`), explicit contrast-word refs (`T4(b)`), and mixed
 * multi-Strong clauses (`G1097 ... Luke 1:34, and G1904 ... Luke 1:35`) so per-verse checking
 * catches wrong-verse Strong's tags (like `H2029` at `Ruth 4:13`) even when `sn` validly
 * appears at other verses in the same round, with zero false positives.
 */
export function extractExplicitVersesForStrongTag(
  roundText: string,
  strongNum: string,
): string[] {
  const MAX_TAG_VERSES = 12;
  const normSn = String(strongNum || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
  const mParts = normSn.match(/^([GH])(\d+)$/);
  if (!mParts) return [];
  const snRe = new RegExp(`\\b${mParts[1]}0*${mParts[2]}\\b`, 'i');
  const ANY_STRONG_RE = /\b[GH]0*\d{1,5}\b/gi;
  const filterTestament = (refs: string[]): string[] =>
    refs.filter(r => isBookMatchingTagTestament(r, normSn));

  const cleanedRoundText = stripStrongGlossParenRefs(String(roundText || ''));
  const lines = cleanedRoundText.split(/\r?\n/);
  const out: string[] = [];
  const seen = new Set<string>();

  const splitClauses = (s: string): string[] => {
    const parts: string[] = [];
    let cur = '';
    let inStraight = false;
    let curlyDepth = 0;
    for (let p = 0; p < s.length; p++) {
      const ch = s[p];
      if (ch === '"') {
        const wasOpen = inStraight;
        inStraight = !inStraight;
        cur += ch;
        if (wasOpen && !inStraight && curlyDepth === 0 && s[p - 1] === '.' && /\s/.test(s[p + 1] || '')) {
          parts.push(cur.trim());
          cur = '';
          while (p + 1 < s.length && s[p + 1] === ' ') p++;
        }
        continue;
      }
      if (ch === '\u201c') {
        curlyDepth++;
        cur += ch;
        continue;
      }
      if (ch === '\u201d' && curlyDepth > 0) {
        curlyDepth--;
        cur += ch;
        if (!inStraight && curlyDepth === 0 && s[p - 1] === '.' && /\s/.test(s[p + 1] || '')) {
          parts.push(cur.trim());
          cur = '';
          while (p + 1 < s.length && s[p + 1] === ' ') p++;
        }
        continue;
      }
      if (!inStraight && curlyDepth === 0) {
        if (ch === ';' || ch === '|') {
          parts.push(cur.trim());
          cur = '';
          while (p + 1 < s.length && s[p + 1] === ' ') p++;
          continue;
        }
        if (ch === '-' && s[p + 1] === '-' && (p === 0 || /\s/.test(s[p - 1])) && /\s/.test(s[p + 2] || '')) {
          parts.push(cur.trim());
          cur = '';
          p += 2;
          while (p + 1 < s.length && s[p + 1] === ' ') p++;
          continue;
        }
        if (ch === '.' && /\s/.test(s[p + 1] || '')) {
          parts.push((cur + '.').trim());
          cur = '';
          while (p + 1 < s.length && s[p + 1] === ' ') p++;
          continue;
        }
      }
      cur += ch;
    }
    if (cur.trim()) parts.push(cur.trim());
    return parts.filter(Boolean);
  };

  // Wave W v2/v3 (`BUG-TS19-6` / `DEF-WW2-1`): bind single-verse `PRESSED WITH:` inline `[L2]`
  // leads directly (e.g. Run 19 `CR3 L242` `Luke 2:27` `G3962`). Multi-verse range leads
  // (`leadRefs.length > 1`, e.g. `Luke 1:34-35`, `Matthew 1:24-25`) are checked via range-OR in
  // `stageGrounding` so a valid Strong's tag in one verse of a range never triggers a false positive.
  for (const grp of extractPressedWithL2VerseGroupsForStrongTag(cleanedRoundText, normSn)) {
    if (grp.length !== 1) continue;
    const r = grp[0];
    if (!seen.has(r)) {
      seen.add(r);
      out.push(r);
      if (out.length >= MAX_TAG_VERSES) return out;
    }
  }

  const EXPLICIT_VERSE_UNIT_PAT = `(?:${CANONICAL_BOOK_REGEX_PAT})\\.?\\s+\\d{1,3}:\\d{1,3}(?:\\s*[-\\u2013]\\s*\\d{1,3})?`;
  const AT_IN_VERSE_LIST_RE = new RegExp(
    `\\b(?:at|in)\\s+(?:(?:the\\s+)?verses?\\s+|\\[L[13]\\]\\s+)*(${EXPLICIT_VERSE_UNIT_PAT}(?:\\s*(?:,\\s*(?:and\\s+)?|\\band\\s+)${EXPLICIT_VERSE_UNIT_PAT})*)`,
    'gi',
  );
  // Wave X (`WALL-15406 B4-A2`): split coordinate independent clauses starting with a new Bible verse
  // subject/opener (e.g. Run 20 `CR3 L72` / `CR4 L91`: `Luke 1:37 (..., adunateo, G101, ...) answers
  // an impossibility, and Luke 1:35 names ...`) so a sibling verse in a coordinate clause is never
  // bound onto `sn` by logical-AND explicit-verse checking, while preserving verse lists like
  // `At Ruth 4:13, Genesis 21:2, Genesis 25:21 and Genesis 29:32` and `at ... in Genesis 24:16, and at ... in Genesis 24:43`.
  const COORD_NEW_VERSE_CLAUSE_RE = new RegExp(
    `,\\s+(?:and|but|while|whereas)\\s+(?=(?:(?:at|in)\\s+)?${EXPLICIT_VERSE_UNIT_PAT}\\s+(?:names?|says?|saith|states?|records?|tells?|gives?|shows?|places?|sets?|calls?|uses?|carries?|reads?|speaks?|links?|ties?|answers?|comes?|puts?|marks?|joins?|opens?|closes?|follows?|adds?|holds?|the\\b|his\\b|her\\b|is\\b|was\\b|has\\b|hath\\b))`,
    'i',
  );
  const DIRECT_LEADING_VERSE_RE = new RegExp(
    `(${EXPLICIT_VERSE_UNIT_PAT})\\s*(?:[,:(]|\\s)+(?:[*_\`\\s,()]*[A-Za-z\\u00C0-\\u024F\\u1E00-\\u1EFF'\\u2019\\\`-]+[*_\`\\s,()]*){0,4}$`,
    'i',
  );
  const hasOtherStrongInLine = (seg: string): boolean => {
    ANY_STRONG_RE.lastIndex = 0;
    let tm: RegExpExecArray | null;
    while ((tm = ANY_STRONG_RE.exec(seg)) !== null) {
      if (!snRe.test(tm[0])) return true;
    }
    return false;
  };

  for (const ln of lines) {
    if (!snRe.test(ln)) continue;
    // Wave X (`WALL-15406 B4-A1`): scope contrast exclusion strictly to `sn`'s own contrast sub-clause
    // so `bethulah (H1330) ... unused at Isaiah 7:14` never excludes `Isaiah 7:14` for `almah (H5959)`.
    const contrastSubScopes = splitContrastSubClauses(ln).filter(sub => snRe.test(sub));
    const contrastScanTargets =
      contrastSubScopes.length > 0 ? contrastSubScopes : !hasOtherStrongInLine(ln) ? [ln] : [];
    const contrastExcl = new Set<string>();
    for (const cTarget of contrastScanTargets) {
      for (const ex of extractContrastExcludedVerseRefs(cTarget)) contrastExcl.add(ex);
    }
    const filterContrast = (refs: string[]): string[] =>
      contrastExcl.size === 0
        ? refs
        : refs.filter(
            r => !contrastExcl.has(r.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ').toLowerCase()),
          );
    for (const clause of splitClauses(ln)) {
      if (!snRe.test(clause)) continue;
      // Strip double-quoted prose/glosses before inspecting explicit `at`/`in <Verse>` bindings
      const unquoted = clause
        .replace(/"[^"\n]*"/g, ' ')
        .replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
      // Wave R (`BUG-TS15-6`): strip cross-testament analogy tails (`as Genesis 4:1 uses it`,
      // Run 15 `DR1 L48` `G1097`) so `"in the sense ..., as Genesis 4:1 uses it"` never binds OT
      // `Genesis 4:1` onto Greek `G1097`.
      const noAnalogyFull = unquoted.replace(/\b(?:as|like)\s+(?:in\s+)?[^,.;\n]{0,60}\s+uses?\s+it\b/gi, ' ');
      const coordParts = noAnalogyFull.split(COORD_NEW_VERSE_CLAUSE_RE).filter(part => snRe.test(part));
      for (const noAnalogy of coordParts) {
        // Skip mixed clauses carrying a separate Strong's tag (unless compound slash pair like `(G2596/G4561)`)
        const otherTags = [...noAnalogy.matchAll(ANY_STRONG_RE)].filter(m => !snRe.test(m[0]));
        if (otherTags.length > 0) {
          const isSingleCompoundGroup = /\(\s*[GH]0*\d{1,5}(?:\s*\/\s*[GH]0*\d{1,5})+\s*\)/i.test(noAnalogy);
          if (!isSingleCompoundGroup) continue;
        }
        // Wave X (`WALL-15406 B4-A2`): require `at`/`in` directly governing a Bible verse list
        // (never incidental prose prepositions like `"in it"` or `"at work"`), OR an immediately
        // governing leading `<Verse>` introducing `sn` (`Luke 1:37 (..., adunateo, G101)` /
        // `Luke 1:37, adunateo (G101)`), so sibling verses in the same sentence never pollute `sn`.
        const atInMatches = [...noAnalogy.matchAll(AT_IN_VERSE_LIST_RE)];
        let rawRefs: string[] = [];
        let hasDirectAtInVerse = false;
        if (atInMatches.length > 0) {
          hasDirectAtInVerse = true;
          rawRefs = filterContrast(extractScopedVerseKeys(noAnalogy, MAX_TAG_VERSES));
        } else {
          const snIdx = noAnalogy.search(snRe);
          if (snIdx > 0) {
            const beforeSn = noAnalogy.slice(Math.max(0, snIdx - 90), snIdx);
            const leadM = beforeSn.match(DIRECT_LEADING_VERSE_RE);
            if (leadM) {
              rawRefs = filterContrast(extractScopedVerseKeys(leadM[1], MAX_TAG_VERSES));
            }
          }
        }
        if (rawRefs.length === 0) continue;
        const tRefs = filterTestament(rawRefs);
        const chosen = tRefs.length > 0 ? tRefs : hasDirectAtInVerse ? rawRefs : [];
        for (const r of chosen) {
          if (!seen.has(r)) {
            seen.add(r);
            out.push(r);
            if (out.length >= MAX_TAG_VERSES) return out;
          }
        }
      }
    }
  }
  return out;
}

/**
 * Wave X (`BUG-TS20-6`): splits an `[L2]` line on contrast connectors that introduce a second
 * Strong's tag (e.g. `, with bethulah (H1330) ... unused at Isaiah 7:14`, `... with bethulah (H1330)`)
 * so `"unused at Isaiah 7:14"` only excludes `Isaiah 7:14` for the contrasted tag (`H1330`),
 * never poisoning the positive tag (`H5959`) on the same line.
 */
function splitContrastSubClauses(line: string): string[] {
  const s = String(line || '');
  const parts = s.split(
    /(?:\.\.\.|\u2026|,\s*|\s+--\s+|\s+)(?=(?:with|not|whereas|while|rather\s+than|instead\s+of|contrasted\s+with|versus|vs\.?)\s+(?:(?:the\s+(?:word|noun|verb|term)\s+)?(?:[*_`]*[A-Za-z\u00C0-\u024F\u1E00-\u1EFF'\u2019`-]+[*_`]*\s*\(\s*[GH]0*\d{1,5}\s*\)|[*_`]*[GH]0*\d{1,5}[*_`]*\b)))/i,
  );
  return parts.map(p => p.trim()).filter(Boolean);
}

/**
 * Wave X (`BUG-TS20-6`): extracts governing `[L1]` verse(s) explicitly declared as contrasted/unused
 * for `strongNum` on an `[L2]` line (e.g. `with bethulah (H1330) meaning "virgin" unused at Isaiah 7:14`
 * directly under `[L1] Isaiah 7:14: "..."`) so `stageGrounding` can empirically verify absence in
 * `original_words` + presence in `lexicon_words` instead of false-flagging `NOT COUNTED`.
 */
export function extractContrastUnusedVersesForStrongTag(
  roundText: string,
  strongNum: string,
): string[] {
  const MAX_TAG_VERSES = 24;
  const normSn = String(strongNum || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
  const mParts = normSn.match(/^([GH])(\d+)$/);
  if (!mParts) return [];
  const snRe = new RegExp(`\\b${mParts[1]}0*${mParts[2]}\\b`, 'i');
  const ANY_STRONG_RE = /\b[GH]0*\d{1,5}\b/gi;
  const hasOtherStrongTag = (seg: string): boolean => {
    ANY_STRONG_RE.lastIndex = 0;
    let tm: RegExpExecArray | null;
    while ((tm = ANY_STRONG_RE.exec(seg)) !== null) {
      if (!snRe.test(tm[0])) return true;
    }
    return false;
  };
  const cleanedRoundText = stripStrongGlossParenRefs(String(roundText || ''));
  const lines = cleanedRoundText.split(/\r?\n/);
  const headingStopRe = /^\s*(?:#+\s+|LINK\s+\d+\b|\d+[.)]\s+)/i;
  const l1LineRe =
    /^\s*(?:[*_`>\u2022-]+\s*)*(?:(?:LINK|PREMISE|[DC])\s*\d+\s*[:.)-]?\s*|\d+[.)]\s+)?(?:[*_`]+\s*)*\[L1\]/i;
  const l2LineRe = /^\s*[*_`>-]*\s*\[L2\]/i;
  const l3LineRe = /^\s*[*_`>-]*\s*\[L3\]/i;
  const l4LineRe = /^\s*[*_`>-]*\s*\[L4\]/i;
  const normVk = (r: string): string =>
    r.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ').toLowerCase();

  const out: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (!l2LineRe.test(ln) || !snRe.test(ln)) continue;
    const blockL1Map = new Map<string, string>();
    let sawL1 = false;
    let nonBlankCount = 0;
    for (let b = i - 1; b >= 0 && nonBlankCount < 24; b--) {
      const bl = lines[b];
      if (!bl.trim()) {
        if (b > 0 && !lines[b - 1].trim()) break;
        continue;
      }
      nonBlankCount++;
      if (l1LineRe.test(bl)) {
        for (const r of extractScopedVerseKeys(bl, MAX_TAG_VERSES)) {
          const nk = normVk(r);
          if (!blockL1Map.has(nk)) blockL1Map.set(nk, r);
        }
        sawL1 = true;
        if (headingStopRe.test(bl)) break;
        continue;
      }
      if (headingStopRe.test(bl) || l3LineRe.test(bl) || l4LineRe.test(bl)) break;
      if (!sawL1 && l2LineRe.test(bl)) continue;
      break;
    }
    if (blockL1Map.size === 0) continue;

    const subs = splitContrastSubClauses(ln);
    const matchingSubs = subs.filter(sub => snRe.test(sub));
    const scopes = matchingSubs.length > 0 ? matchingSubs : !hasOtherStrongTag(ln) ? [ln] : [];
    for (const sc of scopes) {
      for (const exKey of extractContrastExcludedVerseRefs(sc)) {
        const display = blockL1Map.get(exKey);
        if (display && isBookMatchingTagTestament(display, normSn) && !seen.has(exKey)) {
          seen.add(exKey);
          out.push(display);
        }
      }
    }
  }
  return out;
}

/**
 * Wave B (`BUG-TS4-7`): extracts the unique verse reference(s) cited with a specific
 * Strong's tag (`sn`) from its own line or tight local block (never `roundVerses.slice(0, 4)`
 * across the whole round), deduplicated and capped to 4 entries.
 */
export function extractVersesForStrongTag(
  roundText: string,
  strongNum: string,
  fallbackVerses?: string[],
): string[] {
  // Wave R (`BUG-TS15-6`): allow 24-verse ranges so spans like `Matthew 1:2-16` (`DR1 L18` `G435`)
  // do not truncate their endpoint (`Matthew 1:16`).
  const MAX_TAG_VERSES = 24;
  const normSn = String(strongNum || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
  const mParts = normSn.match(/^([GH])(\d+)$/);
  if (!mParts) {
    return [...new Set(fallbackVerses || [])].slice(0, MAX_TAG_VERSES);
  }
  const filterTestament = (refs: string[]): string[] =>
    refs.filter(r => isBookMatchingTagTestament(r, normSn));
  const snRe = new RegExp(`\\b${mParts[1]}0*${mParts[2]}\\b`, 'i');
  // Wave N (`WALL-15088 T4(a)`): strip parenthetical Bible refs inside quoted AND unquoted
  // Strong's lexicon definitions (e.g. `H2030` `(Hosea 14:1)`) before verse extraction.
  // Wave Y (`BUG-TS21-2`): also mask `OPPONENT'S GRANTS` quoted opponent lines before verse binding
  // so a side's own later Strong's tag never binds to an opponent's quoted grant.
  const cleanedRoundText = stripGrantLabelsForStrongs(stripStrongGlossParenRefs(String(roundText || '')));
  const lines = cleanedRoundText.split(/\r?\n/);
  const headingStopRe = /^\s*(?:#+\s+|LINK\s+\d+\b|\d+[.)]\s+)/i;
  const l1LineRe =
    /^\s*(?:[*_`>\u2022-]+\s*)*(?:(?:LINK|PREMISE|[DC])\s*\d+\s*[:.)-]?\s*|\d+[.)]\s+)?(?:[*_`]+\s*)*\[L1\]/i;
  const l2LineRe = /^\s*[*_`>-]*\s*\[L2\]/i;
  const l3LineRe = /^\s*[*_`>-]*\s*\[L3\]/i;
  const l4LineRe = /^\s*[*_`>-]*\s*\[L4\]/i;
  const normVk = (r: string): string =>
    r.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ').toLowerCase();
  // Wave R v3 (`WALL-15223` FIX 1a / `DECISION-TS15-1`): collect ONLY the governing `[L1]`
  // verse(s) of THIS SAME BLOCK (walking strictly backward above `lineIdx`, stopping at any
  // heading, `[L3]`, `[L4]`, blank line pair, or prior block's `[L2]`/prose once `[L1]` has been seen).
  // Never scan forward (an `[L1]` below starts a new block), and never allow an `[L2]` inline
  // `"at <verse>"` to bind a verse laid nowhere or laid at `[L1]` in a DIFFERENT block.
  // Wave AA (`BUG-TS23-1`): allow short untagged prose summary lines (e.g. Run 23 DR1 L24/26/28/30/32/34
  // "It states this:...", DR3 L23/61 "It states...") both before `sawL1` and between sibling `[L1]` lines
  // after `sawL1`, while breaking on headings, `[L3]`, `[L4]`, prior block's `[L2]` once `sawL1`, block
  // start headers (`LINK n`, `C<n>/D<n> --`, `ANSWER:`, `MEANS [`, `PRESSED WITH:`, etc.), double blank
  // lines, or > 3 consecutive untagged prose lines.
  const l2BlockBreakRe =
    /^\s*(?:#{1,6}\s+|(?:\*\*|__)?(?:LINK\s+\d+\b|[CD]\d+\s*(?:--|\u2014|\u2013|:)|ANSWER\s*:|MEANS\s+\[(?:CR|DR)[1-4]\b|PRESSED\s+WITH\s*:|OPPONENT['\u2019]?S\s+|DECLARED\s+CHAIN\b|UNSUPPORTED[- ]?\[?L4\]?\s+PREMISES\b|PREMISE\s+\d+\b|CLOSING\s+SYNTHESIS\b)|\d+[.)]\s+)/i;
  const getBlockL1Set = (lineIdx: number): Set<string> => {
    const blockL1Set = new Set<string>();
    let sawL1 = false;
    let nonBlankCount = 0;
    let untaggedProseRun = 0;
    for (let b = lineIdx - 1; b >= 0 && nonBlankCount < 24; b--) {
      const bl = lines[b];
      if (!bl.trim()) {
        // Allow single blank lines between sibling `[L2]` / `[L1]` Markdown paragraphs within the same block
        if (b > 0 && !lines[b - 1].trim()) break;
        continue;
      }
      nonBlankCount++;
      if (l1LineRe.test(bl)) {
        for (const r of extractScopedVerseKeys(bl, MAX_TAG_VERSES)) blockL1Set.add(normVk(r));
        sawL1 = true;
        untaggedProseRun = 0;
        if (headingStopRe.test(bl)) break;
        continue;
      }
      if (
        headingStopRe.test(bl) ||
        l3LineRe.test(bl) ||
        l4LineRe.test(bl) ||
        l2BlockBreakRe.test(bl) ||
        isPressListHeadingLine(bl, { lister: 'ANY' })
      ) break;
      if (l2LineRe.test(bl)) {
        if (!sawL1) {
          untaggedProseRun = 0;
          continue;
        }
        break;
      }
      // Untagged prose summary line inside the same block (e.g. "It states this: ...")
      untaggedProseRun++;
      if (untaggedProseRun <= 3 && bl.trim().length <= 360) continue;
      break;
    }
    return blockL1Set;
  };
  const matchedVerses: string[] = [];
  const seen = new Set<string>();
  const addRefs = (refs: string[]): void => {
    for (const r of refs) {
      if (!seen.has(r)) {
        seen.add(r);
        matchedVerses.push(r);
      }
    }
  };

  // Wave K (`BUG-TS7-L2BIND`) + Wave Z (`BUG-TS22-3b`): split a line on `;`, `--`, `|`, or sentence-ending `. `
  // OUTSIDE double quotes and (for `;`) outside balanced parentheses `(...)` so semicolons inside
  // Strong's glosses (`G3361: "...; (adverb) not..."`) or multi-word parentheticals
  // (`Leviticus 19:19 ... (*raba'*, H7250, ...; *kil'ayim*, H3610, ...)`) never sever a Strong's tag
  // from its own sentence's verse reference.
  const splitUnquotedClauses = (s: string, includePipeDash: boolean): string[] => {
    const parts: string[] = [];
    let cur = '';
    let inStraight = false;
    let curlyDepth = 0;
    let parenDepth = 0;
    for (let p = 0; p < s.length; p++) {
      const ch = s[p];
      if (ch === '"') {
        const wasOpen = inStraight;
        inStraight = !inStraight;
        cur += ch;
        if (wasOpen && !inStraight && curlyDepth === 0 && s[p - 1] === '.' && /\s/.test(s[p + 1] || '')) {
          parts.push(cur.trim());
          cur = '';
          while (p + 1 < s.length && s[p + 1] === ' ') p++;
        }
        continue;
      }
      if (ch === '\u201c') {
        curlyDepth++;
        cur += ch;
        continue;
      }
      if (ch === '\u201d' && curlyDepth > 0) {
        curlyDepth--;
        cur += ch;
        if (!inStraight && curlyDepth === 0 && s[p - 1] === '.' && /\s/.test(s[p + 1] || '')) {
          parts.push(cur.trim());
          cur = '';
          while (p + 1 < s.length && s[p + 1] === ' ') p++;
        }
        continue;
      }
      const inQuotes = inStraight || curlyDepth > 0;
      if (!inQuotes) {
        if (ch === '(') {
          parenDepth++;
        } else if (ch === ')' && parenDepth > 0) {
          parenDepth--;
        }
        if (ch === ';' && parenDepth === 0) {
          parts.push(cur.trim());
          cur = '';
          while (p + 1 < s.length && s[p + 1] === ' ') p++;
          continue;
        }
        if (includePipeDash && ch === '|') {
          parts.push(cur.trim());
          cur = '';
          while (p + 1 < s.length && s[p + 1] === ' ') p++;
          continue;
        }
        if (includePipeDash && ch === '-' && s[p + 1] === '-' && (p === 0 || /\s/.test(s[p - 1])) && /\s/.test(s[p + 2] || '')) {
          parts.push(cur.trim());
          cur = '';
          p += 2;
          while (p + 1 < s.length && s[p + 1] === ' ') p++;
          continue;
        }
        if (ch === '.' && /\s/.test(s[p + 1] || '')) {
          parts.push((cur + '.').trim());
          cur = '';
          while (p + 1 < s.length && s[p + 1] === ' ') p++;
          continue;
        }
      }
      cur += ch;
    }
    if (cur.trim()) parts.push(cur.trim());
    return parts.filter(Boolean);
  };

  const ANY_STRONG_RE = /\b[GH]0*\d{1,5}\b/gi;
  const hasOtherStrongTag = (seg: string): boolean => {
    ANY_STRONG_RE.lastIndex = 0;
    let tm: RegExpExecArray | null;
    while ((tm = ANY_STRONG_RE.exec(seg)) !== null) {
      if (!snRe.test(tm[0])) return true;
    }
    return false;
  };

  const blockContrastExcl = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (headingStopRe.test(ln)) {
      blockContrastExcl.clear();
    }
    if (!snRe.test(ln)) continue;
    // Wave N (`WALL-15088 T4(b)`) + Wave X (`BUG-TS20-6`): detect explicit contrast-word refs
    // ONLY within `sn`'s own contrast sub-clause (e.g. `, with bethulah (H1330) ... unused at Isaiah 7:14`)
    // so an unused contrast tag on the second half of an `[L2]` line never poisons the positive tag
    // (`almah (H5959) ... at Isaiah 7:14`) on the first half of the same line!
    const contrastSubScopes = splitContrastSubClauses(ln).filter(sub => snRe.test(sub));
    const contrastScanTargets =
      contrastSubScopes.length > 0 ? contrastSubScopes : !hasOtherStrongTag(ln) ? [ln] : [];
    for (const cTarget of contrastScanTargets) {
      const contrastExcl = extractContrastExcludedVerseRefs(cTarget);
      for (const ex of contrastExcl) blockContrastExcl.add(ex);
    }
    const filterContrast = (refs: string[]): string[] =>
      blockContrastExcl.size === 0
        ? refs
        : refs.filter(
            r => !blockContrastExcl.has(r.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ').toLowerCase()),
          );
    // Wave D (`BUG-TS5-3` / `WALL-14742 B1`) + Wave E (`BUG-TS6-5`) + Wave K v3 (`BUG-TS7-L2BIND` / `WALL-14956 F1`):
    // Split on `;`, `--`, `|`, and sentence `. ` outside quotes so `-- [L2] ... | [L3] Verse2`
    // never binds `[L2]` to the trailing `[L3]` verse, sibling clauses with their own verse stay isolated,
    // and testament filtering (`G*` -> 27 NT, `H*` -> 39 OT) eliminates cross-language pollution.
    const allClauses = splitUnquotedClauses(ln, true);
    const rawClauseRefs: string[] = [];
    const matchingClauseIdxs: number[] = [];
    for (let ci = 0; ci < allClauses.length; ci++) {
      const clause = allClauses[ci];
      if (!snRe.test(clause)) continue;
      matchingClauseIdxs.push(ci);
      rawClauseRefs.push(...filterContrast(extractScopedVerseKeys(clause, MAX_TAG_VERSES)));
    }
    const isCurL2Line = l2LineRe.test(ln);
    const blockL1Set = isCurL2Line ? getBlockL1Set(i) : new Set<string>();
    const filterToBlockL1 = (refs: string[]): string[] =>
      isCurL2Line ? refs.filter(r => blockL1Set.has(normVk(r))) : refs;

    const testamentClauseRefs = filterTestament(rawClauseRefs);
    // If the tag's OWN clause carries >= 1 testament-matching verse, keep ONLY those (drops cross-language noise);
    // if the tag's OWN clause explicitly cites ONLY a wrong-testament verse (e.g. `H3045` on `Matthew 1:25`),
    // preserve that explicit inline error so L2 WORD CHECK marks it NOT COUNTED rather than falling back.
    const rawBoundClauseRefs = testamentClauseRefs.length > 0 ? testamentClauseRefs : rawClauseRefs;
    // Wave R v3 (`WALL-15223` FIX 1a) + Wave Z (`BUG-TS22-3a`): on `[L2]` lines, an explicit inline
    // `"at/in/from <verse>"`, leading `<verse>`-before-tag, parenthesized `(<verse>)`, or wrong-testament
    // binding MUST bind ONLY when it is in THAT SAME BLOCK'S governing `[L1]` verse set (`continue` ->
    // `NOT COUNTED` for genuine violations like `CR2 L103` `G3543 in Luke 3:23` under `[L1] Luke 2:48`).
    // Trailing contextual/comparative references (`CR3 L43 G1760 ... of Matthew 1:19` under `[L1] Matthew 1:20`;
    // `CR4 L209 H5959, the same word Genesis 24:43 renders` under `[L1] Isaiah 7:14`) do NOT trigger the
    // hard-drop and fall through to the valid governing `blockL1Set`.
    const clauseRefs = filterToBlockL1(rawBoundClauseRefs);
    if (isCurL2Line && rawBoundClauseRefs.length > 0 && clauseRefs.length === 0) {
      const isWrongTestamentInline = testamentClauseRefs.length === 0;
      const escReg = (x: string): string => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const hasExplicitNonL1Binding =
        isWrongTestamentInline ||
        matchingClauseIdxs.some(ci => {
          const clause = allClauses[ci];
          const snMatch = clause.match(snRe);
          const snPos = snMatch && typeof snMatch.index === 'number' ? snMatch.index : -1;
          return rawBoundClauseRefs.some(ref => {
            const refPat = escReg(ref).replace(/\s+/g, '\\s+');
            if (new RegExp(`\\b(?:at|in|from)\\s+${refPat}\\b`, 'i').test(clause)) return true;
            if (new RegExp(`\\(\\s*${refPat}\\s*\\)`, 'i').test(clause)) return true;
            const rm = clause.match(new RegExp(`\\b${refPat}\\b`, 'i'));
            if (rm && typeof rm.index === 'number' && snPos >= 0 && rm.index < snPos) return true;
            return false;
          });
        });
      if (hasExplicitNonL1Binding) {
        continue;
      }
    }

    let lineRefs: string[] = [];
    if (clauseRefs.length > 0) {
      lineRefs = [...new Set(clauseRefs)];
    } else {
      // Inline press line `<Verse1> "..." -- MEANS: ... -- [L2] word Strong (...) | [L3] <Verse2> "..."`:
      // bind `[L2]` to the leading `<Verse1>` head segment BEFORE `-- MEANS:` / `-- [L2]`, NEVER the trailing `[L3]`!
      const inlineL2Pos = ln.search(/--\s*\[L2\]/i);
      if (inlineL2Pos > 0) {
        const headSeg = ln.slice(0, inlineL2Pos).split(/\s+--\s+/)[0] || '';
        const headRefs = [...new Set(filterToBlockL1(filterContrast(filterTestament(extractScopedVerseKeys(headSeg, MAX_TAG_VERSES)))))];
        if (headRefs.length > 0) {
          lineRefs = headRefs;
        }
      }
      if (lineRefs.length === 0) {
        // Whole-line fallback ONLY from clauses at or before `sn`'s clause (never looking forward
        // into a later sentence like `DR1 L104` `gennomenon ek sou (Luke 1:35)`), NOT owned by
        // another Strong's tag, and NOT starting with `[L3]`.
        const safeLineRefs: string[] = [];
        const maxCi =
          matchingClauseIdxs.length > 0 ? matchingClauseIdxs[matchingClauseIdxs.length - 1] : allClauses.length - 1;
        for (let ci = 0; ci <= maxCi; ci++) {
          const cl = allClauses[ci];
          if (/^\[L3\]/i.test(cl)) continue;
          if (!snRe.test(cl) && hasOtherStrongTag(cl)) continue;
          safeLineRefs.push(...filterToBlockL1(filterContrast(filterTestament(extractScopedVerseKeys(cl, MAX_TAG_VERSES)))));
        }
        lineRefs = [...new Set(safeLineRefs)];
      }
      if (lineRefs.length === 0) {
        // Wave K v3 (`WALL-14956 F1`) + Wave R v3 (`WALL-15223` FIX 1a): when a semicolon/sibling clause
        // on the SAME line carries no explicit verse ref of its own, inherit the nearest EARLIER sibling
        // clause's explicit verse ref(s) iff matching this tag's testament and in this block's `[L1]` set.
        const inheritedRefs: string[] = [];
        for (const ci of matchingClauseIdxs) {
          for (let p = ci - 1; p >= 0; p--) {
            const prevCl = allClauses[p];
            if (/^\[L3\]/i.test(prevCl)) continue;
            const prevRefs = filterToBlockL1(filterContrast(filterTestament(extractScopedVerseKeys(prevCl, MAX_TAG_VERSES))));
            if (prevRefs.length > 0) {
              inheritedRefs.push(...prevRefs);
              break;
            }
          }
        }
        lineRefs = [...new Set(inheritedRefs)];
      }
    }
    if (lineRefs.length > 0) {
      addRefs(lineRefs);
      if (matchedVerses.length >= MAX_TAG_VERSES) break;
      continue;
    }

    // Wave R v2 (`WALL-15214` Fix 1 / `DECISION-TS15-1`): when an `[L2]` line explicitly contrasted a verse
    // (e.g. `H1330 bethulah ... Isaiah 7:14 uses almah`), keep excluding the contrasted verse via
    // `blockContrastExcl` and DO NOT reach forward onto `[L3]` supporting verses (`[L2]` binds ONLY to `[L1]`).
    // Wave I (`WALL-14875 F1`) + Wave K (`BUG-TS7-L2BIND`): precision same-block `[L1]` binding for ref-less `[L2]` lines.
    const escapeRx = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // 1. Phrase-targeted single-line match: split on unquoted `;` so gloss semicolons stay intact,
    //    and strip any earlier Strong's tag + gloss before `sn` (`me (G3361), "..." with thelo (G2309)`)
    //    so `"not willing"` is selected as the target KJV phrase rather than `G3361`'s gloss!
    const semiClauses = splitUnquotedClauses(ln, false);
    const snClause = semiClauses.find(c => snRe.test(c)) || ln;
    const snPosInClause = snClause.search(snRe);
    const prefixBeforeSn = snPosInClause > 0 ? snClause.slice(0, snPosInClause) : '';
    const firstStrongInPrefix = prefixBeforeSn.search(/\b[GH]0*\d{1,5}\b/i);
    const targetPrefix = firstStrongInPrefix >= 0 ? prefixBeforeSn.slice(0, firstStrongInPrefix) : prefixBeforeSn;
    const quoteMatches = [...targetPrefix.matchAll(/["\u201c]([^"\u201d]{2,50})["\u201d]/g)];
    const targetQuote = quoteMatches.length > 0 ? quoteMatches[quoteMatches.length - 1][1] : '';
    const targetPhrase = targetQuote.replace(/[\[\]]/g, '').trim().replace(/\s+/g, ' ');
    if (targetPhrase.length >= 2) {
      const phraseRx = new RegExp(
        `(?<![A-Za-z])${escapeRx(targetPhrase).replace(/\\ /g, '\\s+')}(?![A-Za-z])`,
        'i',
      );
      const extractPhraseMatchedRefs = (candLine: string): string[] => {
        const subParts = splitUnquotedClauses(candLine, false);
        const subHits: string[] = [];
        for (const sp of subParts) {
          if (phraseRx.test(sp.replace(/[\[\]]/g, ''))) {
            subHits.push(...filterTestament(extractScopedVerseKeys(sp, MAX_TAG_VERSES)));
          }
        }
        if (subHits.length > 0) return [...new Set(subHits)];
        return [...new Set(filterTestament(extractScopedVerseKeys(candLine, MAX_TAG_VERSES)))];
      };
      let lo = i;
      while (
        lo > Math.max(0, i - 10) &&
        lines[lo - 1].trim() &&
        !headingStopRe.test(lines[lo - 1]) &&
        !(isCurL2Line && l3LineRe.test(lines[lo - 1]))
      ) {
        lo--;
      }
      if (lo > 0 && headingStopRe.test(lines[lo - 1])) lo--;
      let hi = i;
      if (!isCurL2Line) {
        while (
          hi < Math.min(lines.length - 1, i + 10) &&
          lines[hi + 1].trim() &&
          !headingStopRe.test(lines[hi + 1]) &&
          !l4LineRe.test(lines[hi + 1])
        ) {
          hi++;
        }
      }
      const phraseHits: Array<{ k: number; dist: number; isL1: boolean; refs: string[] }> = [];
      for (let k = lo; k <= hi; k++) {
        if (k === i || l2LineRe.test(lines[k])) continue;
        if (isCurL2Line && !l1LineRe.test(lines[k])) continue;
        const normCand = lines[k].replace(/[\[\]]/g, '');
        if (!phraseRx.test(normCand)) continue;
        const refs = filterToBlockL1(filterContrast(extractPhraseMatchedRefs(lines[k])));
        if (refs.length > 0) {
          phraseHits.push({ k, dist: Math.abs(k - i), isL1: l1LineRe.test(lines[k]), refs });
        }
      }
      if (phraseHits.length > 0) {
        phraseHits.sort((a, b) => (a.isL1 !== b.isL1 ? (a.isL1 ? -1 : 1) : a.dist - b.dist));
        addRefs(phraseHits[0].refs);
        if (matchedVerses.length >= MAX_TAG_VERSES) break;
        continue;
      }
      // If the `[L2]` line explicitly quoted a KJV phrase (e.g. `"Christ" is Christos (G5547)`)
      // alongside a sibling clause owned by ANOTHER Strong's tag (`G5548 at Acts 10:38`) and the
      // immediate line did not bind, restrict phrase matching strictly to THIS BLOCK's `[L1]` set
      // (`DEF-WR3-1`: never leak an `[L1]` from another block).
      if (hasOtherStrongTag(ln) && targetPhrase.length >= 4) {
        const roundPhraseHits: Array<{ dist: number; refs: string[] }> = [];
        for (let k = 0; k < lines.length; k++) {
          if (k === i || !l1LineRe.test(lines[k])) continue;
          if (!phraseRx.test(lines[k].replace(/[\[\]]/g, ''))) continue;
          const refs = filterToBlockL1(filterContrast(extractPhraseMatchedRefs(lines[k])));
          if (refs.length > 0) {
            roundPhraseHits.push({ dist: Math.abs(k - i), refs });
          }
        }
        if (roundPhraseHits.length > 0) {
          roundPhraseHits.sort((a, b) => a.dist - b.dist);
          addRefs(roundPhraseHits[0].refs.slice(0, 1));
          if (matchedVerses.length >= MAX_TAG_VERSES) break;
          continue;
        }
      }
    }

    // 2. Stacked ref-less `[L2]` lines (`Wave R v2 WALL-15214 Fix 1 / DECISION-TS15-1` + `Wave AA BUG-TS23-1`):
    //    walk backward skipping sibling `[L2]` lines and short untagged summary lines (e.g. Run 23 DR1/DR3
    //    "It states this:...") and bind STRICTLY to the block's governing `[L1]` line(s). NEVER walk across
    //    `[L3]`/`[L4]` lines, block-start headers, prior block's `[L2]` once `[L1]` is seen, double blank
    //    lines, or > 3 consecutive untagged prose lines.
    if (isCurL2Line) {
      let b = i - 1;
      let steps = 0;
      let untaggedRun = 0;
      let collectingRefs = false;
      const contiguousPrevRefs: string[] = [];
      while (b >= 0 && steps < 24) {
        const bl = lines[b];
        if (!bl.trim()) {
          if (b > 0 && !lines[b - 1].trim()) break;
          b--;
          continue;
        }
        if (l1LineRe.test(bl)) {
          collectingRefs = true;
          untaggedRun = 0;
          const bRefs = [...new Set(filterContrast(filterTestament(extractScopedVerseKeys(bl, MAX_TAG_VERSES))))];
          if (bRefs.length > 0) {
            contiguousPrevRefs.push(...bRefs);
          }
          if (headingStopRe.test(bl)) break;
          b--;
          steps++;
          continue;
        }
        if (headingStopRe.test(bl) || l4LineRe.test(bl) || l3LineRe.test(bl) || l2BlockBreakRe.test(bl)) {
          // Include ref on an immediate `## ANSWER: <Verse>` header only if no `[L1]` or `[L3]` intervened
          if (!collectingRefs && /^\s*#+\s*ANSWER\s*:/i.test(bl)) {
            const hRefs = [...new Set(filterContrast(filterTestament(extractScopedVerseKeys(bl, MAX_TAG_VERSES))))];
            if (hRefs.length > 0) contiguousPrevRefs.push(...hRefs);
          }
          break;
        }
        if (l2LineRe.test(bl)) {
          if (collectingRefs) break;
          untaggedRun = 0;
          b--;
          steps++;
          continue;
        }
        untaggedRun++;
        if (untaggedRun <= 3 && bl.trim().length <= 360) {
          b--;
          steps++;
          continue;
        }
        break;
      }
      if (contiguousPrevRefs.length > 0) {
        addRefs([...new Set(contiguousPrevRefs)]);
        if (matchedVerses.length >= MAX_TAG_VERSES) break;
        continue;
      }

      // Wave N (`WALL-15088 T4(a)`): when stacked `[L2]` lexicon entries are separated by single
      // blank lines (e.g. `R11.CR2 L121 H2030` after stripping `(Hosea 14:1)`), walk back within
      // the SAME `ANSWER:` / `LINK` block across single blank lines between `[L2]`/`[L1]` lines
      // (never crossing `[L3]`, `[L4]`, or a block header), preferring `[L1]` lines that match a KJV gloss
      // term from `ln` before falling back to same-block testament-matching `[L1]` lines.
      const sameBlockL1Lines: Array<{ text: string; refs: string[] }> = [];
      let nb = i - 1;
      let nonBlankCount = 0;
      let sawL1 = false;
      while (nb >= 0 && nonBlankCount < 24) {
        const bl = lines[nb];
        if (!bl.trim()) {
          // Allow single blank lines between sibling `[L2]` / `[L1]` paragraphs within the same block
          if (nb > 0 && !lines[nb - 1].trim()) break;
          nb--;
          continue;
        }
        nonBlankCount++;
        if (headingStopRe.test(bl) || l4LineRe.test(bl) || l3LineRe.test(bl)) break;
        if (l1LineRe.test(bl)) {
          sawL1 = true;
          const bRefs = [...new Set(filterContrast(filterTestament(extractScopedVerseKeys(bl, MAX_TAG_VERSES))))];
          if (bRefs.length > 0) {
            sameBlockL1Lines.push({ text: bl, refs: bRefs });
          }
          nb--;
          continue;
        }
        if (!sawL1 && l2LineRe.test(bl)) {
          nb--;
          continue;
        }
        break;
      }
      if (sameBlockL1Lines.length > 0) {
        // Extract candidate English KJV gloss phrases from Strong's lexicon tail (`:` / `;` / `,`)
        const colonIdx = ln.indexOf(':');
        const glossTail = colonIdx >= 0 ? ln.slice(colonIdx + 1) : '';
        const glossTerms = glossTail
          .replace(/\([^()]*\)/g, ' ')
          .replace(/\[[^\]]*\]/g, ' ')
          .split(/[;,]/)
          .map(t => t.replace(/[^A-Za-z\s'-]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase())
          .filter(t => t.length >= 4 && !/^(?:from|properly|figuratively|contracted|feminine|masculine|neuter|primary|unused|root|meaning|compare|extension|implication)\b/.test(t));
        const glossMatchedRefs: string[] = [];
        for (const item of sameBlockL1Lines) {
          const lowL1 = item.text.replace(/[\[\]]/g, '').toLowerCase();
          if (glossTerms.some(gt => new RegExp(`\\b${escapeRx(gt).replace(/\\ /g, '\\s+')}\\b`, 'i').test(lowL1))) {
            glossMatchedRefs.push(...item.refs);
          }
        }
        const picked = glossMatchedRefs.length > 0 ? [...new Set(glossMatchedRefs)] : [...new Set(sameBlockL1Lines.flatMap(x => x.refs))];
        addRefs(picked);
        if (matchedVerses.length >= MAX_TAG_VERSES) break;
        continue;
      }
      // `[L2]` line with no governing `[L1]` verse in its block MUST NOT fall through to Step 3
      // (which would otherwise capture adjacent `[L3]` supporting verses like `Hebrews 10:5` or `Isaiah 7:11`).
      continue;
    }

    // 3. Exact base tight local block fallback (non-`[L2]` lines only: up to 2 lines back + 1 line forward within same block,
    //    never capturing `[L3]` supporting verses under `WALL-15214` Fix 1 / `DECISION-TS15-1`)
    const blockLines: string[] = [];
    for (let b = Math.max(0, i - 2); b < i; b++) {
      if (!lines[b].trim()) {
        blockLines.length = 0;
        continue;
      }
      if (headingStopRe.test(lines[b])) {
        blockLines.length = 0;
      }
      if (l3LineRe.test(lines[b])) continue;
      blockLines.push(lines[b]);
    }
    blockLines.push(ln);
    if (
      i + 1 < lines.length &&
      lines[i + 1].trim() &&
      !headingStopRe.test(lines[i + 1]) &&
      !l3LineRe.test(lines[i + 1])
    ) {
      blockLines.push(lines[i + 1]);
    }
    const blockRefs = [...new Set(filterContrast(filterTestament(extractScopedVerseKeys(blockLines.join('\n'), MAX_TAG_VERSES))))];
    if (blockRefs.length > 0) {
      addRefs(blockRefs);
      if (matchedVerses.length >= MAX_TAG_VERSES) break;
    }
  }

  if (matchedVerses.length > 0) {
    return matchedVerses.slice(0, MAX_TAG_VERSES);
  }
  return [...new Set(filterTestament(fallbackVerses || []))].slice(0, MAX_TAG_VERSES);
}

/**
 * Wave R (`BUG-TS15-6`) + Wave V (`BUG-TS18-2`): masks `C4G` grant IDs (`G1..G7`, `By G6`,
 * `G1 grants`, `G1-G7`, `(G3, G4)`, and inline parenthesized grant refs like `granted this (G12)`)
 * so grant labels in closing rounds are never parsed as Greek Strong's numbers (`DR4: G1..G12`),
 * while preserving genuine Strong's numbers (including 1-2 digit Strong's like `Abba (G5)` and
 * `abyssos (G12)`).
 */
export function stripGrantLabelsForStrongs(text: string): string {
  const lines = String(text || '').split(/\r?\n/);
  let inGrantsSection = false;
  const grantClauseVerbRe =
    /\b(?:grants?|granted|granting|concedes?|conceded|conceding|concessions?|withdraws?|withdrew|withdrawn|withdrawals?|drops?|dropped|dropping|admits?|admitted|admitting|narrows?|narrowed|opponent['\u2019]?s\s+grants?)\b/i;
  const grantImmediatePrevRe =
    /\b(?:grants?|granted|granting|concedes?|conceded|concessions?|withdraws?|withdrew|withdrawn|withdrawals?|drops?|dropped|admits?|admitted|this|that|it|here|there|above|below|earlier|outright|explicitly|expressly|directly|verbatim)\s*$/i;
  const grantClauseNounPrevRe =
    /\b(?:point|link|step|claim|premise|inference|reading|meaning|clause|sentence|limb|item|fact|charge|line|position)\s*$/i;
  const oppGrantsStartRe = /^\s*(?:#{1,6}\s+)?(?:\*\*|__)?OPPONENT['\u2019]?S\s+GRANTS\b/i;
  // Wave Y v2 (`BUG-TS21-2` / `DEF-WY1-3`): exit `OPPONENT'S GRANTS` on ANY standalone bold/underline
  // heading (`**CLOSING ARGUMENT**`, `**OPPONENT'S CONTRADICTIONS:**`, etc.), `#` heading, horizontal rule,
  // or `[L1..L4]` layer line, and blank ALL body/continuation lines inside `OPPONENT'S GRANTS` so wrapped
  // opponent quotes (`H1004`) never leak while side-owned `G5:` lines after a closing heading stay intact.
  const oppGrantsEndRe =
    /^\s*(?:[-*_]{3,}\s*$|#+\s+|(?:\*\*|__)[^*_\n]{2,80}(?:\*\*|__)\s*:?\s*$|(?:\*\*|__)?(?:OPPONENT['\u2019]?S\s+CONTRADICTIONS|C\d+\s*[:.\-]|D\d+\s*[:.\-]|LINK\s+\d+\b|ANSWER\s*:|GAPS\s+LEFT\s+OPEN|ANSWERS?\s+TO\s+(?:THE\s+)?PRESSES|UNSUPPORTED[- ]?\[?L4\]?\s+PREMISES|\[L[1-4]\]))/i;
  const oppGrantQuotedLineRe =
    /^\s*(?:[-*\u2022]\s*)?(?:\*\*|__)?G\d{1,3}\b(?:\*\*|__)?\s*\[\s*(?:CR|DR)[1-4]\s*\]/i;
  const out = lines.map(ln => {
    if (oppGrantsStartRe.test(ln)) {
      inGrantsSection = true;
      return ln;
    }
    if (inGrantsSection) {
      if ((oppGrantsEndRe.test(ln) || isPressListHeadingLine(ln, { lister: 'ANY' })) && !oppGrantsStartRe.test(ln)) {
        inGrantsSection = false;
      } else {
        return '';
      }
    }
    // Wave Y (`BUG-TS21-2`): exclude quoted opponent-grant lines (`G<n> [CR/DR1-4] "..."`, e.g.
    // Run 21 `DR4 L30 G27 [CR4]` quoting `Bayith (H1004)`) even outside an `OPPONENT'S GRANTS` heading,
    // while preserving the side's own argument lines (including `[L2] Abba (G5)`, `G5: Abba ...`, and `CR2 G2147`).
    if (oppGrantQuotedLineRe.test(ln)) {
      return '';
    }
    let s = ln;
    const isL2Line = /^\s*(?:[-*\u2022]\s*)?\**\s*\[L2\]/i.test(s);
    const isL4Line = /^\s*(?:[-*\u2022]\s*)?\**\s*\[L4\]/i.test(s);
    s = s
      .replace(
        /^(\s*[-*\u2022]?\s*\**\s*)G\d{1,2}\b(?=\s*(?:\[(?:CR|DR)[1-4]\]|--|:\s*(?:["\u201c]|\[(?:CR|DR)[1-4]\]|grants?\b|concedes?\b|withdraws?\b|drops?\b|narrows?\b|supports?\b|opponent\b)|grants?\b|concedes?\b|withdraws?\b|drops?\b|narrows?\b|supports?\b))/i,
        '$1  ',
      )
      .replace(/\bG\d{1,2}\b(?=\s*\[(?:CR|DR)[1-4]\])/gi, '  ')
      .replace(
        /\b(by|from|under|per|see|grant|grants)\s+G\d{1,2}\b(?:\s*(?:\/|,|\band\b|[-\u2013])\s*G\d{1,2}\b)*/gi,
        '$1   ',
      )
      .replace(
        /\bG\d{1,2}\b(?=\s+(?:grants?|concedes?|withdraws?|drops?|narrows?|leaves?|carries?|supports?)\b)/gi,
        '  ',
      )
      .replace(/\bG\d{1,2}\s*[-\u2013]\s*G\d{1,2}\b/gi, '   ')
      .replace(/\(\s*G\d{1,2}(?:\s*[,\/-]\s*G\d{1,2})+\s*\)/gi, '(   )')
      .replace(/\(\s*G\d{1,2}\s*[,;:\-]?\s*\[(?:CR|DR)[1-4]\]\s*\)/gi, '(   )')
      .replace(/\(\s*\[(?:CR|DR)[1-4]\]\s*[,;:\-]?\s*G\d{1,2}\s*\)/gi, '(   )');
    // Wave Z (`BUG-TS22-1`): on non-`[L2]` lines (especially `[L4]` lines referencing `OGRB`/`OGRB_D`
    // grant IDs `G1..G30` like `CR4 L43` `"Luke 1:35 and G2 give"`, `CR4 L63` `"own G1 grant"`,
    // `CR4 L133/L163` `"grants ... in G1"`), strip inline grant IDs WITHOUT ever touching legitimate
    // Greek Strong's numbers on `[L2]` lines (`G1` Alpha, `G2` Aaron, `G5` Abba, `G12` abyssos).
    const lexicalContextRe =
      /\b(?:Strong['\u2019]?s|Greek|lexicon|gloss|meaning|renders?|rendered|transliterat(?:ed|ion)|lemma)\b|(?<!\b(?:a|the|stated|bodily|human|its|their|this|that|other|only|own)\s+)\bmeans\b|[\u0370-\u03ff\u1f00-\u1fff]/i;
    if (!isL2Line) {
      s = s
        .replace(
          /\b(in|at|via|own|challenger['\u2019]?s|defender['\u2019]?s|opponent['\u2019]?s|granted)\s+G(?:[1-9]|[12]\d|30)\b(?:\s*(?:\/|,|\band\b|\bor\b|[-\u2013])\s*G(?:[1-9]|[12]\d|30)\b)*/gi,
          '$1   ',
        )
        .replace(
          /\bG(?:[1-9]|[12]\d|30)\b(?=\s+(?:grant|grants|granted|give|gives|gave|state|states|stated|admit|admits|admitted|keep|keeps|pin|pins|confirm|confirms|establish|establishes|show|shows)\b)/gi,
          '  ',
        );
      if (isL4Line) {
        s = s.replace(
          /(\b(?:and|or)\b|,)\s+G(?:[1-9]|[12]\d|30)\b(?=\s+(?:give|gives|gave|grant|grants|show|shows|keep|keeps|confirm|confirms|establish|state|states|support|supports|pin|pins|leave|leaves|carry|carries|are|is)\b|[.,;:)\]])/gi,
          '$1   ',
        );
      }
      // Wave AG (`B7` / Run 27-28) + Wave AH (`v0.44.0`, Run 29 `9` grant-ID `[L2]` FPs):
      // on non-`[L2]` lines, strip `G1..G30` followed by a quoted grant (`G1, "..."`, `G2 -- "..."`,
      // `G3: "..."`), parenthetical grant lists (`(G2, G6, G18: "...")`, `(G29, 1 Chronicles 28:6)`),
      // AND any remaining unparenthesized bare `G1..G30` grant ID unless the line carries explicit
      // Greek/Strong's lexical context. `[L2]` lines and `G31+`/`H*` tags remain untouched.
      s = s
        .replace(/\(\s*G(?:[1-9]|[12]\d|30)(?:\s*[,\/-]\s*G(?:[1-9]|[12]\d|30))+(?=\s*[:;,\)])/gi, '(   ')
        .replace(/\bG(?:[1-9]|[12]\d|30)\b(?=\s*(?:[,;:\-]|--)?\s*["\u201c])/gi, '  ');
      const hasLexicalContext = lexicalContextRe.test(s);
      if (!hasLexicalContext) {
        s = s.replace(/(?<![(\w])G(?:[1-9]|[12]\d|30)\b(?!\s*\))/g, '  ');
      }
    }
    s = s.replace(/\(\s*G(\d{1,2})(?:\s*\)|(?=\s*[,;:]))/gi, (full, numStr: string, offset: number) => {
      const hasClosingParen = full.trimEnd().endsWith(')');
      const blank = hasClosingParen ? '(  )' : '(  ';
      const before = s.slice(0, offset);
      const clauseStart = Math.max(
        before.lastIndexOf('.'),
        before.lastIndexOf('!'),
        before.lastIndexOf('?'),
        before.lastIndexOf(';'),
      );
      const clause = before.slice(clauseStart + 1);
      if (grantImmediatePrevRe.test(clause)) {
        return blank;
      }
      if (!isL2Line) {
        const gNum = Number(numStr);
        // Wave AH (`v0.44.0`, Run 29 `B7` `9` DR4/CR4 parenthesized `(G1..G30)` grant-ID leaks):
        // on non-`[L2]` lines, strip `(G1..G30)` and `(G1..G30, ...)` whenever the surrounding
        // sentence lacks explicit Greek/Strong's lexical context (preserving `Abba (G5)` / `abyssos (G12)`
        // on lexical sentences, all `[L2]` lines, and all `G31+`/`H*` tags).
        if (gNum >= 1 && gNum <= 30) {
          const rest = s.slice(offset + full.length);
          const sentEndMatch = rest.match(/[.!?;]/);
          const sentence = clause + full + (sentEndMatch ? rest.slice(0, sentEndMatch.index) : rest);
          if (!lexicalContextRe.test(sentence)) {
            return blank;
          }
        }
        if (grantClauseVerbRe.test(clause)) {
          if (grantClauseNounPrevRe.test(clause) || /["\u201d\)]\s*$/.test(clause)) {
            return blank;
          }
        }
      }
      return full;
    });
    return s;
  });
  return out.join('\n');
}

/**
 * The word list of a Round 1 page, one rule for both sides. Where the words of its verses do not all fit, the verses
 * that the page and the texts behind it name most often stand first, each with all its words, until the cut.
 */
export function roundOneWordList(
  owRows: Array<Record<string, unknown>>,
  lxRows: Array<Record<string, unknown>>,
  named: string[],
  texts: string[],
): string {
  const NO_CUT = Number.MAX_SAFE_INTEGER;
  const fits = (list: string): boolean => list.length - (list.indexOf('\n') + 1) <= L2_SHEET_CAP_C;
  const all = formatL2Sheet(owRows, lxRows, named, NO_CUT);
  if (fits(all)) return all;
  const byVerse = new Map<string, Array<Record<string, unknown>>>();
  for (const w of owRows) {
    const verse = `${w.book} ${w.chapter}:${w.verse}`;
    byVerse.set(verse, [...(byVerse.get(verse) || []), w]);
  }
  const text = texts.join('\n');
  const timesNamed = (verse: string): number => text.split(verse).slice(1).filter(after => !/^\d/.test(after)).length;
  const order = [...byVerse.keys()].map(verse => ({ verse, n: timesNamed(verse) })).sort((a, b) => b.n - a.n);
  const taken: Array<Record<string, unknown>> = [];
  let list = named.length > 0 ? formatL2Sheet([], lxRows, named) : '';
  for (const { verse } of order) {
    taken.push(...(byVerse.get(verse) || []));
    const next = formatL2Sheet(taken, lxRows, named, NO_CUT);
    if (!fits(next)) break;
    list = next;
  }
  return list;
}

export function extractStrongsFromTexts(texts: string[]): string[] {
  const seen = new Set<string>();
  for (const txt of texts) {
    const s = stripGrantLabelsForStrongs(String(txt || ''));
    STRONGS_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = STRONGS_RE.exec(s)) !== null) {
      seen.add(m[1].toUpperCase() + m[2]);
    }
  }
  return [...seen];
}

// Exact port of live n8n `IMP` / `BAR` (barred move (a) silence + barred move (b) unstated requirement,
// 6-word `IMP.rebutOk` verification, `loc`, and `move` classification)
const BAR_SILENCE_RE =
  /\b(?:the\s+text|the\s+verse|scripture|this\s+verse)\s+(?:does\s+not|never|nowhere)\s+(?:name|state|say|specify|narrate)\b|\b(?:it|they)\s+do(?:es)?\s+not\s+(?:name|state|say)\s+(?:the\s+parent|through\s+whom|a\s+man|a\s+father)\b|\b(?:needs?|requires?|must|would\s+have\s+to|has\s+to)\s+(?:say|state|explicitly|name|specify|use\s+the\s+word)\b/i;
const BAR_NAR_RE = /NOT A REQUIREMENT\s*--\s*rebuts\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*["\u201c]([\s\S]+?)["\u201d]/i;

interface BarHit {
  id: string;
  sentence: string;
  reason: string;
  move_code: 'a' | 'b';
  move_name: string;
  loc: { i: number; len: number } | null;
}

function barNormWords(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function barClassifyMove(s: string): { code: 'a' | 'b'; name: string } {
  if (/\b(?:needs?|requires?|must|would\s+have\s+to|has\s+to)\b/i.test(s)) {
    return { code: 'b', name: 'BARRED MOVE (b), a requirement the verse never sets' };
  }
  return { code: 'a', name: 'BARRED MOVE (a), an answer from silence' };
}

function barLocate(raw: string, s: string): { i: number; len: number } | null {
  const t = String(raw || '');
  const w = String(s || '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return null;
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(w.map(esc).join('[\\s*_]+'));
  const m = t.match(re);
  return m && m.index != null ? { i: m.index, len: m[0].length } : null;
}

function runBarCheck(
  raw: string,
  priorRounds: Record<string, string | undefined>,
): { pass: boolean; hits: BarHit[] } {
  const hits: BarHit[] = [];
  if (/\[BAR_VIOLATION\]/i.test(raw)) {
    hits.push({
      id: 'B1',
      sentence: '[BAR_VIOLATION]',
      reason: 'explicit barred move marker',
      move_code: 'a',
      move_name: 'BARRED MOVE (a), an answer from silence',
      loc: barLocate(raw, '[BAR_VIOLATION]'),
    });
    return { pass: false, hits };
  }
  const lines = String(raw || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (!BAR_SILENCE_RE.test(ln)) continue;
    // IMP.rebutOk: require >= 6 words verbatim in cited prior round
    const windowTxt = lines.slice(i, i + 3).join('\n');
    const nar = windowTxt.match(BAR_NAR_RE);
    if (nar) {
      const rKey = nar[1].toUpperCase();
      const quote = nar[2].trim();
      const qWords = barNormWords(quote).split(' ').filter(Boolean);
      const targetNorm = barNormWords(String(priorRounds[rKey] || ''));
      if (qWords.length >= 6 && targetNorm.includes(qWords.join(' '))) {
        continue;
      }
    }
    // Scope to ANSWER / LINK / numbered premise blocks (matching live IMP.harvest)
    const contextAbove = lines.slice(Math.max(0, i - 12), i + 1).join('\n');
    if (/(?:^|\n)\s*(?:#+\s*)?(?:\*\*)?(?:ANSWER:|LINK\s+\d+|\d+[.)]\s+)/i.test(contextAbove)) {
      const mv = barClassifyMove(ln);
      hits.push({
        id: 'B' + (hits.length + 1),
        sentence: ln.trim(),
        reason: mv.name,
        move_code: mv.code,
        move_name: mv.name,
        loc: barLocate(raw, ln.trim()),
      });
    }
  }
  return { pass: hits.length === 0, hits };
}

export function runLayCheck(
  roundKey: RoundKey,
  raw: string,
): { round: RoundKey; flagged: boolean; missing_layers: boolean; missing_blocks: string[]; note: string } {
  const explicitHint = /\[LAYB_HINT\]/i.test(raw);
  const text = String(raw || '');
  const missingBlocks: string[] = [];
  // Per-block layer verification (matching live Shared Library `LAY` per-block discipline)
  const blockRe =
    /(?:^|\n)(?=\s*(?:#+\s*)?[*_`]*?(?:ANSWER\s*:|LINK\s+(?:\d+|none)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:))/gi;
  const blocks = text
    .split(blockRe)
    .filter(b =>
      /^\s*(?:#+\s*)?[*_`]*?(?:ANSWER\s*:|LINK\s+(?:\d+|none)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:)/i.test(
        b,
      ),
    );
  for (const blk of blocks) {
    const head = (blk.split(/\r?\n/)[0] || '').replace(/[*_#`]+/g, '').trim().slice(0, 80);
    if (/LINK\s+(?:\d+|none)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?\s*:\s*CONCEDED\b/i.test(head)) continue;
    const hasL1 = /\[L1\]/i.test(blk);
    const hasAnyLayer = /\[L[1-4]\]/i.test(blk);
    if (!hasAnyLayer || (blk.length > 180 && !hasL1)) {
      missingBlocks.push(head);
    }
  }
  const globalMissing = text.length > 400 && !/\[L[1-4]\]/i.test(text);
  const missingLayers = globalMissing || missingBlocks.length > 0;
  const note = missingBlocks.length
    ? `LAYER FORM CHECK (${roundKey}): ${missingBlocks.length} block(s) missing required [L1]-[L4] layer tags: ${missingBlocks.slice(0, 6).join('; ')}`
    : globalMissing
      ? `LAYER FORM CHECK (${roundKey}): round lacks [L1]-[L4] layer tags`
      : '';
  return {
    round: roundKey,
    flagged: explicitHint || missingLayers,
    missing_layers: missingLayers,
    missing_blocks: missingBlocks,
    note,
  };
}

const PIN_ROUND_ORDER = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'] as const;
const PIN_REF_RE = /((?:[1-3]\s)?[A-Z][a-z]+(?:\s(?:of\s)?[A-Z][a-z]+)?)\s(\d{1,3}):(\d{1,3})/g;

function pinRoundHasVerse(text: string, book: string, ch: string, v: string): boolean {
  const esc = book.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(?:^|[^A-Za-z])${esc}\\s+${ch}:${v}(?![0-9])`).test(String(text || ''));
}

export function runPinCheck(roundKey: RoundKey, raw: string, priorRounds: Record<string, string | undefined>): string[] {
  if (!['C2', 'D3', 'C3'].includes(roundKey)) return [];
  const currentMapKey = ROUND_SPECS.find(s => s.key === roundKey)?.mapKey || 'DR2';
  const curIdx = PIN_ROUND_ORDER.indexOf(currentMapKey as (typeof PIN_ROUND_ORDER)[number]);
  // Wave BF (`K4`): `D3`/`C2`/`C3` permit `PROVEN IN [<currentRound>]` ("not later than this one");
  // fall back to `raw` when `priorRounds[rk]` is not yet populated for `currentMapKey`.
  const roundTextFor = (k: string): string | undefined =>
    typeof priorRounds[k] === 'string' && String(priorRounds[k]).trim()
      ? priorRounds[k]
      : k === currentMapKey
        ? raw
        : priorRounds[k];
  const misses: string[] = [];
  const seen = new Set<string>();
  for (const l0 of String(raw || '').split(/\r?\n/)) {
    const l = l0.replace(/[*_`]+/g, '');
    const pm = l.match(/PROVEN\s+IN\s*\[\s*([CD]R[1-4])\s*\]/i);
    if (!pm) continue;
    const rk = pm[1].toUpperCase();
    const rkIdx = PIN_ROUND_ORDER.indexOf(rk as (typeof PIN_ROUND_ORDER)[number]);
    const rm = [...l.matchAll(PIN_REF_RE)][0];
    if (!rm) {
      if (!String(roundTextFor(rk) || '').trim()) {
        misses.push(`PROVEN IN [${rk}] points to empty/unwritten round`);
      }
      continue;
    }
    const ref = `${rm[1]} ${rm[2]}:${rm[3]}`;
    const dedup = `${ref}|${rk}`;
    if (seen.has(dedup)) continue;
    seen.add(dedup);
    const later = curIdx >= 0 && rkIdx > curIdx;
    const t = roundTextFor(rk);
    if (!later && typeof t === 'string' && pinRoundHasVerse(t, rm[1], rm[2], rm[3])) {
      continue;
    }
    const alt = PIN_ROUND_ORDER.filter(
      (k, idx) =>
        (curIdx < 0 || idx <= curIdx) &&
        k !== currentMapKey &&
        typeof priorRounds[k] === 'string' &&
        pinRoundHasVerse(String(priorRounds[k]), rm[1], rm[2], rm[3]),
    );
    const why = later
      ? 'a round after this one'
      : typeof t !== 'string' || !t.trim()
        ? 'no such round'
        : `that round does not name ${ref}`;
    misses.push(`PROVEN IN [${rk}] (${ref}): ${why}${alt.length ? ` (found in: ${alt.join(', ')})` : ''}`);
  }
  return misses;
}

// ============================================================================
// P0-1, P0-3, P0-4, P0-5: Round 3 & Round 4 System-Computed Extras, LRF, C3G, C4G
// ============================================================================

export interface HarvestedPressItem {
  id: string;
  n: string;
  ref: string;
  means: string;
}

export interface HarvestedGrantItem {
  g: number;
  round: string;
  text: string;
}

const GRANT_SENTENCE_RE =
  /^\s*Limb\s+dropped\s*:|^\s*(?:[-*\u2022>]\s*)?(?:\[L[1-4]\]\s*)?Granted(?!\s+(?:by\b|(?:in|from)\s+\[))(?::\s*\S|\s+\S)|\b(?:I|we)\s+(?:explicitly\s+|freely\s+|hereby\s+)?(?:grant|concede|withdraw|drop|narrow|accept\s+that)\b|\bLINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?\s*:\s*(?:CONCEDED|NARROWED\s+TO)\b/i;
const BARE_CONCEDE_HEADING_RE =
  /^(?:#{1,6}\s+)?(?:\d+[.)]\s*)?What\s+(?:I|we)\s+(?:grant|concede|withdraw|drop|narrow)(?:\s*\([^)\n]{1,40}\))?\s*:?\s*$/i;

function parsePremiseVerseListBlock(pressingText: string, lister: PressListLister): string {
  const txt = String(pressingText || '');
  const idx = findPressListHeadingIndex(txt, lister, 'first');
  if (idx < 0) return '';
  const tail = txt.slice(idx);
  const lines = tail.split(/\r?\n/).slice(1);
  const premises: Array<{ n: number; link: string; verses: string[] }> = [];
  let cur: { n: number; link: string; verses: string[] } | null = null;
  for (const ln of lines) {
    if (/^\s*PREMISE\s+COUNT\s*:/i.test(ln)) break;
    const pm = ln.match(/^\s*(?:\*\*)?(\d+)[.)]\s*(?:\*\*)?(?:LINK\s+(\d+|none)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:)?(.*)$/i);
    if (pm) {
      cur = { n: Number(pm[1]), link: pm[2] ? pm[2].toLowerCase() : '', verses: [] };
      const refs = extractScopedVerseKeys(pm[3] || '', 12);
      for (const r of refs) if (!cur.verses.includes(r)) cur.verses.push(r);
      premises.push(cur);
      continue;
    }
    if (cur && ln.trim()) {
      const refs = extractScopedVerseKeys(ln, 12);
      for (const r of refs) if (!cur.verses.includes(r)) cur.verses.push(r);
    }
  }
  if (!premises.length) return '';
  return [
    'VERSES EACH PREMISE ABOVE CARRIES -- computed by the system from the list, not by a model:',
    ...premises.map(
      p =>
        `premise ${p.n}${p.link ? ` (LINK ${p.link})` : ''}: ${p.verses.length ? p.verses.join(', ') : '(no verse reference)'}`,
    ),
  ].join('\n');
}

function buildCitedRoundsBlock(roundPairs: Array<[string, string | undefined]>, who: string, titlePrefix?: string): string {
  const seen = new Set<string>();
  const rows: Array<{ name: string; items: string[] }> = [];
  for (const [name, txt] of roundPairs) {
    const keys = extractScopedVerseKeys(String(txt || ''), 12);
    const fresh: string[] = [];
    for (const k of keys) {
      if (seen.has(k)) continue;
      seen.add(k);
      fresh.push(k);
    }
    rows.push({ name, items: fresh });
  }
  if (!rows.some(r => r.items.length > 0)) return '';
  const head =
    titlePrefix ||
    `EVERY VERSE ${who} CITED BEFORE THIS LINK EXAMINATION -- computed by the system from the transcript, not by a model; each verse is listed under the first round that cites it:`;
  return [head, ...rows.map(r => `${r.name}: ${r.items.length ? r.items.join(', ') : 'none'}`)].join('\n');
}

export function harvestPressesWithMeans(cr3Text: string): HarvestedPressItem[] {
  const out: HarvestedPressItem[] = [];
  const idx = findPressListHeadingIndex(cr3Text, 'DEFENDER', 'last');
  if (idx < 0) return out;
  const tail = String(cr3Text || '').slice(idx);
  let curLink = '1';
  let seq = 0;
  for (const ln of tail.split(/\r?\n/)) {
    const lm = ln.match(/^\s*(?:\*\*)?(\d+)[.)]\s*(?:\*\*)?(?:LINK\s+(\d+|none)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:)?/i);
    if (lm) curLink = lm[2] || lm[1];
    const mm = ln.match(/((?:[1-3]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)*\s+\d+:\d+(?:-\d+)?)\s*["\u201c][^"\u201d]*["\u201d]\s*--\s*MEANS\s*:\s*([^|\n]{8,260})/i);
    if (mm) {
      seq++;
      out.push({
        id: `P${seq}`,
        n: curLink,
        ref: mm[1].trim(),
        means: mm[2].replace(/\s*--\s*\[L[23]\][\s\S]*$/i, '').trim(),
      });
    }
  }
  return out;
}

/**
 * Wave W v2 (`BUG-TS19-7`): extracts a clean, verbatim grant/concession/narrowing excerpt from a
 * harvested round line before applying the 260-char cap:
 * - When a single line carries multiple layer tags (`[L1]...[L2]...[L3]...[L4] I grant...`, Run 19
 *   Sonnet `DR3`), isolates the layer segment carrying the grant trigger (`[L4]`) so `[L1]..[L3]`
 *   never consume the budget and truncate the concession.
 * - For long unlayered lines, anchors at the start of the sentence carrying the grant trigger.
 * - Truncates cleanly at a sentence or word boundary (never mid-word like `"I grant it is flesh an"`).
 */
export function extractGrantExcerpt(
  cleanLine: string,
  maxLen = 260,
  side?: 'DEFENDER' | 'CHALLENGER',
  roundKey?: string,
): string {
  const raw = String(cleanLine || '').trim();
  if (!raw) return '';
  // Wave Y v2 (`DEF-WY1-1`): use quote-bounded spans (never greedy `[^\n]*`) so `[DR2] "..."`
  // followed later in the same paragraph by another quote (`"of the Holy Ghost"`) never swallows
  // an unquoted `"I grant ..."` clause sitting between them.
  const stripQuotesForGrantCheck = (seg: string): string =>
    seg
      .replace(/\[\s*(?:CR|DR)[1-4]\s*\]\s*(?:"[^"\n]*"|\u201c[^\u201d\n]*\u201d)/gi, m => ' '.repeat(m.length))
      .replace(/"[^"\n]*"/g, m => ' '.repeat(m.length))
      .replace(/\u201c[^\u201d\n]*\u201d/g, m => ' '.repeat(m.length));

  const matchGrantTrigger = (seg: string): RegExpMatchArray | null =>
    seg.match(GRANT_SENTENCE_RE) || matchExpandedGrantPhrase(seg, side, roundKey);

  let candidate = raw;
  if (/\[L[1-4]\]/i.test(raw)) {
    const layerSegs = raw
      .split(/(?=\[L[1-4]\])/i)
      .map(s => s.trim())
      .filter(Boolean);
    if (layerSegs.length > 1) {
      // Wave BJ Hotfix 15 Rev 2 (`WALL-16540 F2`): prioritize primary `GRANT_SENTENCE_RE`
      // triggers (e.g. withdrawals/concessions) ahead of expanded grant phrases so a trailing
      // `"as I granted it"` segment cannot overwrite an earlier withdrawal on the same line.
      const matchedSeg =
        [...layerSegs]
          .reverse()
          .find(seg => GRANT_SENTENCE_RE.test(stripQuotesForGrantCheck(seg))) ||
        [...layerSegs]
          .reverse()
          .find(seg => Boolean(matchGrantTrigger(stripQuotesForGrantCheck(seg))));
      if (matchedSeg) {
        candidate = matchedSeg;
      }
    }
  }
  // Wave Y (`WALL-15421 B6`): anchor long lines (> maxLen) around the matched grant sentence
  // EVEN WHEN the line carries a single `[L4]` layer tag (Run 21 `CR4 L65` -> `G21`, where
  // `"I grant the covenant father-title."` sits past char 400). Preserves exact verbatim
  // substrings (never splices non-contiguous text) and uses length-preserving quote masking so
  // `gm.index` locates the unquoted grant trigger cleanly.
  if (candidate.length > maxLen) {
    const stripped = stripQuotesForGrantCheck(candidate);
    const gm = matchGrantTrigger(stripped);
    if (gm && typeof gm.index === 'number') {
      const rawIdx = gm.index;
      const afterGrant = candidate.slice(rawIdx);
      const nextEndRel = afterGrant.search(/[.!?](?=\s|$)/);
      const grantSentEnd = nextEndRel >= 0 ? rawIdx + nextEndRel + 1 : candidate.length;
      if (rawIdx > Math.floor(maxLen * 0.45) || grantSentEnd > maxLen) {
        // Wave Z (`BUG-TS22-2` / Claude `WALL-15443 B1`): search sentence boundaries strictly on
        // `stripped.slice(0, rawIdx)` (where quoted spans are space-masked) so `extractGrantExcerpt`
        // NEVER backs up to `"; "` inside a quoted scripture (`John 3:6` `"flesh; and that which..."`),
        // plus recognize quote-closing sentence ends (`." `, `!" `, `?" `) right after a full quote.
        const beforeStripped = stripped.slice(0, rawIdx);
        let sentSplit = Math.max(
          beforeStripped.lastIndexOf('. '),
          beforeStripped.lastIndexOf('! '),
          beforeStripped.lastIndexOf('? '),
          beforeStripped.lastIndexOf('; '),
          beforeStripped.lastIndexOf('| '),
        );
        let startAt = sentSplit >= 0 ? sentSplit + 2 : 0;
        const beforeRaw = candidate.slice(0, rawIdx);
        for (const qEndM of beforeRaw.matchAll(/[.!?]["\u201d]\s+/g)) {
          if (typeof qEndM.index !== 'number') continue;
          const afterPos = qEndM.index + qEndM[0].length;
          // Accept quote-final sentence boundary only when the character right after the closing quote
          // is outside quotes (i.e. space in both `beforeRaw` and `beforeStripped`).
          if (afterPos > startAt && beforeStripped[afterPos - 1] === ' ') {
            startAt = afterPos;
          }
        }
        let anchored = candidate.slice(startAt).trim();
        // Wave Z v3 (`WALL-15452 N1`): when the anchored grant sentence opens with a pronoun object
        // (`"I grant it."` / `"I grant that."` / `"I grant this."`, e.g., Run 22 `CR3 L15`), preserve
        // the immediately preceding verse-reference lead from the prior sentence/clause without
        // splitting mid-quote or dropping `"I grant ..."` past `maxLen`.
        if (/^I\s+(?:grant|concede)\s+(?:it|that|this)\b/i.test(anchored) && startAt > 0) {
          const prevLimit = Math.max(0, startAt - 2);
          const prevStrippedAll = beforeStripped.slice(0, prevLimit);
          const prevSplit = Math.max(
            prevStrippedAll.lastIndexOf('. '),
            prevStrippedAll.lastIndexOf('! '),
            prevStrippedAll.lastIndexOf('? '),
            prevStrippedAll.lastIndexOf('; '),
            prevStrippedAll.lastIndexOf('| '),
          );
          let prevStart = prevSplit >= 0 ? prevSplit + 2 : 0;
          const prevRawAll = beforeRaw.slice(0, prevLimit);
          for (const qEndM of prevRawAll.matchAll(/[.!?]["\u201d]\s+/g)) {
            if (typeof qEndM.index !== 'number') continue;
            const afterPos = qEndM.index + qEndM[0].length;
            if (afterPos > prevStart && prevStrippedAll[afterPos - 1] === ' ') {
              prevStart = afterPos;
            }
          }
          const prevUnquoted = beforeStripped.slice(prevStart, startAt);
          const prevRefs = extractVerseRefsFromTexts([prevUnquoted], 20);
          if (prevRefs.length > 0) {
            const lastRef = prevRefs[prevRefs.length - 1];
            const lastRefLabel = `${lastRef.book} ${lastRef.chapter}:${lastRef.verse}`;
            const refRe = new RegExp(
              `(?:(?:[1-3]\\s+)?[A-Za-z]+\\.?(?:\\s+of\\s+[A-Za-z]+)?)\\s+${lastRef.chapter}:${lastRef.verse}\\b`,
              'gi',
            );
            let localRefIdx = -1;
            for (const rm of prevUnquoted.matchAll(refRe)) {
              if (typeof rm.index === 'number') localRefIdx = rm.index;
            }
            const leadStart = localRefIdx >= 0 ? prevStart + localRefIdx : prevStart;
            const leadChunk = candidate.slice(leadStart, startAt);
            const leadQuotes = (leadChunk.match(/"/g) || []).length;
            if (leadQuotes % 2 === 0 && grantSentEnd - leadStart <= maxLen) {
              anchored = candidate.slice(leadStart).trim();
            }
            // Wave AA (`WALL-15462 N5`): NEVER inject a synthetic `${lastRefLabel}: ` prefix when
            // the contiguous lead exceeds `maxLen`; keep `anchored` 100% verbatim so C4G never fails.
          }
        }
        if (anchored.length >= 16) candidate = anchored;
      }
    }
  }

  if (candidate.length <= maxLen) return candidate;
  const head = candidate.slice(0, maxLen);
  const minSentenceBreak = Math.floor(maxLen * 0.45);
  let sentEnd = -1;
  const headStripped = stripQuotesForGrantCheck(head);
  for (const m of headStripped.matchAll(/[.!?](?=\s|$)/g)) {
    if (typeof m.index === 'number' && m.index + 1 >= minSentenceBreak) {
      sentEnd = m.index + 1;
    }
  }
  for (const qm of head.matchAll(/[.!?]["\u201d](?=\s|$)/g)) {
    if (typeof qm.index === 'number') {
      const endPos = qm.index + qm[0].length;
      if (endPos >= minSentenceBreak && endPos > sentEnd) {
        const sliceSoFar = head.slice(0, endPos);
        if ((sliceSoFar.match(/"/g) || []).length % 2 === 0) {
          sentEnd = endPos;
        }
      }
    }
  }
  if (sentEnd > 0) {
    const sentSlice = head.slice(0, sentEnd).trim();
    if (matchGrantTrigger(stripQuotesForGrantCheck(sentSlice))) {
      return sentSlice;
    }
  }
  const nextCh = candidate[maxLen] || '';
  if (!nextCh || /\s/.test(nextCh)) return head.trimEnd();
  const lastWs = head.lastIndexOf(' ');
  return lastWs >= Math.floor(maxLen * 0.35) ? head.slice(0, lastWs).trimEnd() : head.trimEnd();
}

export function harvestSideGrants(roundPairs: Array<[string, string | undefined]>): HarvestedGrantItem[] {
  // Wave T v3 (`BUG-TS17-6` / Claude `WALL-15323 F2 IN PART`): prioritize structural link-block
  // narrowings (`LINK N: CONCEDED|NARROWED TO`), `Limb dropped:` lines, and link-block grants
  // ahead of `## Answers to the presses` and raise the harvest cap from 12 to 30 so later
  // link blocks (`LINK 5`/`LINK 6`) are never truncated out of the closing prompt.
  const priorityItems: Array<{ round: string; text: string }> = [];
  const secondaryItems: Array<{ round: string; text: string }> = [];
  const seen = new Set<string>();
  const SKIP_SECTION_RE =
    /^(?:#{1,6}\s+)?(?:OPPONENT['\u2019]?S\s+(?:GRANTS|CONTRADICTIONS)|GAPS\s+LEFT\s+OPEN)\b/i;
  const OWN_STRUCTURAL_HEADING_RE =
    /^(?:DECLARED\s+CHAIN|CLOSING\s+SYNTHESIS|UNSUPPORTED-?\[?L4\]?\s*PREMISES)\b/i;
  const ANSWERS_SECTION_RE = /^(?:#{1,6}\s+)?Answers?\s+to\s+(?:the\s+)?presses\b/i;
  const PRIORITY_GRANT_RE =
    /^(?:#{1,6}\s+)?(?:LINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?\s*:\s*(?:CONCEDED|NARROWED\s+TO)\b|Limb\s+dropped\s*:)/i;
  for (const [rd, txt] of roundPairs) {
    const isDefRound = /^CR/i.test(String(rd || ''));
    const side: 'DEFENDER' | 'CHALLENGER' = isDefRound ? 'DEFENDER' : 'CHALLENGER';
    const oppTagRe = isDefRound ? /\[\s*DR[1-4]\s*\]/i : /\[\s*CR[1-4]\s*\]/i;
    let inSkipSection = false;
    let inAnswersSection = false;
    let activeMeansQuote: string | null = null;
    let meansHadOwnSentence = false;
    for (const ln of String(txt || '').split(/\r?\n/)) {
      const trimmed = ln.trim();
      const clean = ln.replace(/[*_`]+/g, '').trim();
      if (/^[-*_]{3,}$/.test(trimmed)) {
        inSkipSection = false;
        inAnswersSection = false;
        activeMeansQuote = null;
        meansHadOwnSentence = false;
        continue;
      }
      const isQuotedOrOpponentRef =
        /^[-*\u2022>"'\u201c]/.test(trimmed) ||
        /\[\s*(?:CR|DR)[1-4]\s*\]/i.test(clean) ||
        /\bNARROWED\s+TO\b|:\s*CONCEDED\b/i.test(clean);
      if (/^#{1,6}\s+/.test(trimmed)) {
        activeMeansQuote = null;
        meansHadOwnSentence = false;
        inSkipSection = SKIP_SECTION_RE.test(clean);
        inAnswersSection = !inSkipSection && ANSWERS_SECTION_RE.test(clean);
        if (inSkipSection) continue;
      } else if (SKIP_SECTION_RE.test(clean)) {
        activeMeansQuote = null;
        meansHadOwnSentence = false;
        inSkipSection = true;
        inAnswersSection = false;
        continue;
      } else if (
        inSkipSection &&
        !isQuotedOrOpponentRef &&
        (OWN_STRUCTURAL_HEADING_RE.test(clean) || isPressListHeadingLine(clean, { lister: 'ANY' }))
      ) {
        inSkipSection = false;
      } else if (ANSWERS_SECTION_RE.test(clean)) {
        inAnswersSection = true;
      }
      if (inSkipSection) continue;
      if (
        /^(?:LINK\s+\d+|UNSUPPORTED-?\[?L4\]?|DECLARED\s+CHAIN|CLOSING\s+SYNTHESIS)\b/i.test(clean) ||
        isPressListHeadingLine(clean, { lister: 'ANY' })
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
      // Wave S (`BUG-TS16-4`): skip `G<n> [CR1-4]` / `G<n> [DR1-4]` opponent-grant quote lines
      // and `SUPPORTS:` lines even outside a markdown heading (eliminating DR4 G1..G7 false K-S3).
      if (/^(?:[-*\u2022]\s*)?G(?:\d+|\+)\s*\[\s*(?:CR|DR)[1-4]\s*\]/i.test(clean)) continue;
      if (/^SUPPORTS\s*:/i.test(clean)) continue;
      if (BARE_CONCEDE_HEADING_RE.test(clean)) continue;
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
      if (/^(?:[-*\u2022]\s*)?G(?:\d+|\+)\s*\[\s*(?:CR|DR)[1-4]\s*\]/i.test(workLine)) continue;
      if (/^SUPPORTS\s*:/i.test(workLine)) continue;
      if (BARE_CONCEDE_HEADING_RE.test(workLine)) continue;
      // Wave BJ Hotfix 14 Rev 2 (`WALL-16438` point 2 / `WALL-16441 A1` / `WALL-16458` 1(a)-(d)):
      // capture `"I hold this."` / `"I hold that."` (whole hold sentence to its period) strictly
      // inside `MEANS [CRn]` / `MEANS [DRn]` blocks with no intervening finished debater sentence.
      if (activeMeansQuote && !isMeansCitationLine && workLine.length > 0) {
        if (!meansHadOwnSentence && !oppTagRe.test(clean)) {
          const holdGrant = matchMeansHoldGrant(workLine, activeMeansQuote);
          if (holdGrant) {
            const hKey = holdGrant.toLowerCase().slice(0, 80);
            if (!seen.has(hKey)) {
              seen.add(hKey);
              if (!inAnswersSection) {
                priorityItems.push({ round: rd, text: holdGrant });
              } else {
                secondaryItems.push({ round: rd, text: holdGrant });
              }
            }
          }
        }
        meansHadOwnSentence = true;
      }
      if (workLine.length < 16) continue;
      // Wave R (`BUG-TS15-2`) + Wave S (`BUG-TS16-4`) + Wave Y v2 (`DEF-WY1-1`):
      // never harvest quoted opponent grants, while using quote-bounded spans (never greedy `[^\n]*`)
      // so `[DR2] "..."` followed later by `"of the Holy Ghost"` never swallows an unquoted own grant in between.
      const stripOuterQuotedOpp = workLine
        .replace(/\[\s*(?:CR|DR)[1-4]\s*\]\s*(?:"[^"\n]*"|\u201c[^\u201d\n]*\u201d)/gi, ' ')
        .replace(/"[^"\n]*"/g, ' ')
        .replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
      if (!GRANT_SENTENCE_RE.test(stripOuterQuotedOpp) && !matchExpandedGrantPhrase(stripOuterQuotedOpp, side, rd)) continue;
      if (
        oppTagRe.test(stripOuterQuotedOpp) &&
        /^\s*(?:\[L[1-4]\]\s*)?\[\s*(?:CR|DR)[1-4]\s*\]\s*[:\-"'\u201c]?/i.test(workLine)
      ) {
        continue;
      }
      const excerpt = extractGrantExcerpt(workLine, 260, side, rd);
      const key = excerpt.toLowerCase().slice(0, 80);
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = { round: rd, text: excerpt };
      if (!inAnswersSection || PRIORITY_GRANT_RE.test(workLine)) {
        priorityItems.push(entry);
      } else {
        secondaryItems.push(entry);
      }
    }
  }
  return [...priorityItems, ...secondaryItems]
    .slice(0, 30)
    .map((item, idx) => ({ g: idx + 1, round: item.round, text: item.text }));
}

export function parseChallengerLinkBlocks(dr3Text: string): Array<{ idx: number; head: string }> {
  const out: Array<{ idx: number; head: string }> = [];
  const re =
    /^\s*(?:#+\s*)?[*_`]*?(?:CHALLENGER\s+)?LINK\s+(\d+|none)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:(.*)$/gim;
  let m: RegExpExecArray | null;
  while ((m = re.exec(String(dr3Text || ''))) !== null) {
    out.push({ idx: out.length + 1, head: `C${out.length + 1} (LINK ${m[1]}): ${m[2].replace(/[*_`]+/g, '').trim().slice(0, 140)}` });
  }
  return out;
}

export function checkLinkRoundFormat(text: string, side: 'D' | 'C'): { fault: boolean; why: string[]; audit_line: string } {
  const T = String(text || '');
  if (!T.trim()) return { fault: false, why: [], audit_line: '' };
  const LINK_RE = /^[ \t>*#_-]*LINK\s+(?:\d+|none)\b[^\n:]{0,80}:/im;
  const OTHER_RE = /\b(?:CLOS(?:E|ING)\s+(?:ROUND|STATEMENT|WORDS)|OPENING|FINAL\s+(?:ROUND|WORDS|DEFEN[CS]E)|ROUND\s*(?:1|2|4|ONE|TWO|FOUR)\b)/i;
  let head = '';
  for (const l of T.split('\n')) {
    const s = l.replace(/[*_#>`]+/g, '').trim();
    if (!s || /^(?:DEFENDER|CHALLENGER)\b[^\n]*--\s*ROUND\s*\d+,/i.test(s)) continue;
    head = s.slice(0, 120);
    break;
  }
  const why: string[] = [];
  if (!LINK_RE.test(T)) why.push('it holds no "LINK n:" block');
  if (OTHER_RE.test(head) && !/\bLINK\s+ROUND\b|\bROUND\s*(?:3|THREE)\b/i.test(head)) {
    why.push(`it is headed "${head.replace(/["\[\]]/g, '')}", as another round`);
  }
  if (!why.length) return { fault: false, why: [], audit_line: '' };
  const audit_line = `[AUDIT v27: LINK-ROUND FORMAT CHECK (${side === 'D' ? 'D3' : 'C3'}) -- the ${side === 'D' ? 'defender' : 'challenger'}'s Link Examination does not keep the Link Examination form: ${why.join('; ').replace(/[\[\]]/g, '')}. A format fault, recorded; no automatic grading. REVIEW THIS ROW.]`;
  return { fault: true, why, audit_line };
}

export function checkC3Presses(
  c3Text: string,
  presses: HarvestedPressItem[],
): { pass: boolean; missing: string[]; unanswered: string[]; ok: string[]; conceded: string[] } {
  if (!presses.length) return { pass: true, missing: [], unanswered: [], ok: [], conceded: [] };
  const T = String(c3Text || '');
  // Exact live n8n `OAN.sections` + `OAN.check`: scope each press to its `LINK n` section & +900c segment
  const sections: Record<string, { g: string; text: string }> = {};
  const parts = T.split(/\n(?=\s*(?:#+\s*)?[*_`]*?(?:CHALLENGER\s+)?LINK\s+(?:\d+|none)\b)/i);
  for (const part of parts) {
    const hm = part.match(
      /^\s*(?:#+\s*)?[*_`]*?(?:CHALLENGER\s+)?LINK\s+(\d+|none)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:[*_`]*\s*([A-Z]+)?/i,
    );
    if (!hm) continue;
    sections[hm[1].toLowerCase()] = { g: (hm[2] || '').toUpperCase(), text: part };
  }
  const missing: string[] = [];
  const unanswered: string[] = [];
  const ok: string[] = [];
  const conceded: string[] = [];
  for (const p of presses) {
    const sec = sections[String(p.n).toLowerCase()];
    if (sec && sec.g === 'CONCEDED') {
      conceded.push(p.id);
      continue;
    }
    const scopeText = sec ? sec.text : T;
    const probeWords = barNormWords(p.means).split(' ').filter(Boolean);
    const probeShort = probeWords.slice(0, Math.min(6, probeWords.length)).join(' ');
    const locateByExplicitId = (hay: string): { idx: number; qEnd: number; text: string } | null => {
      // Wave W (`BUG-TS19-4`) + `WALL-14679 (B)`: check explicit `MEANS [CR3] P<n>` anchor FIRST
      // before fuzzy quote fallback so earlier inline prose quotes (e.g. Run 19 `challenger_r3.txt:L121`
      // `"shall be called the Son of God"` 4 lines before `L125 MEANS [CR3] P25:`) never hijack `seg`
      // and false-flag a fully answered press as `unanswered`.
      const idEsc = String(p.id || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (idEsc) {
        const idM = hay.match(new RegExp(`MEANS\\s*\\[\\s*CR3\\s*\\]\\s*(?:[-:]\\s*)?${idEsc}\\b`, 'i'));
        if (idM && idM.index !== undefined) {
          return { idx: idM.index, qEnd: idM.index + idM[0].length, text: hay };
        }
      }
      return null;
    };
    const locateByFuzzyMeans = (hay: string): { idx: number; qEnd: number; text: string } | null => {
      // Fallback: locate quoted or verbatim `p.means` mention inside `hay` when explicit `P<n>` is absent
      const quotes = [...hay.matchAll(/["\u201c]([^"\u201d\n]{8,})["\u201d]/g)].map(m => ({
        q: m[1],
        at: m.index ?? 0,
        end: (m.index ?? 0) + m[0].length,
      }));
      const hitQ = quotes.find(z => {
        const wq = barNormWords(z.q);
        return (probeShort.length >= 8 && wq.includes(probeShort)) || (wq.length >= 12 && barNormWords(p.means).includes(wq));
      });
      if (hitQ) return { idx: hitQ.at, qEnd: hitQ.end, text: hay };
      const subIdx = hay.toLowerCase().indexOf(p.means.toLowerCase().slice(0, 28));
      if (subIdx >= 0) return { idx: subIdx, qEnd: subIdx + Math.min(28, p.means.length), text: hay };
      return null;
    };

    // Search explicit `MEANS [CR3] P<n>` in LINK n section first, then full round text `T`
    // (consolidated P1..P48 block, WALL-14679 (B)), before falling back to fuzzy quote/substring match.
    const found =
      locateByExplicitId(scopeText) ||
      (sec ? locateByExplicitId(T) : null) ||
      locateByFuzzyMeans(scopeText) ||
      (sec ? locateByFuzzyMeans(T) : null);
    if (!found) {
      missing.push(p.id);
      continue;
    }
    const after = found.text.slice(found.idx, found.qEnd + 900);
    const nx = after.slice(found.qEnd - found.idx).search(/\n\s*(?:[-*\u2022]\s*)?\**\s*MEANS\s*\[CR3\]/i);
    const seg = nx >= 0 ? after.slice(0, found.qEnd - found.idx + nx) : after;
    if (/\[L[1-4]\]/i.test(seg)) {
      ok.push(p.id);
    } else {
      unanswered.push(p.id);
    }
  }
  return { pass: missing.length === 0 && unanswered.length === 0, missing, unanswered, ok, conceded };
}

export function checkC4Grants(
  c4Text: string,
  grants: HarvestedGrantItem[],
  rounds?: Record<string, string | undefined>,
): { pass: boolean; section: boolean; missing: string[]; misquoted: string[]; ok: string[] } {
  if (!grants.length) return { pass: true, section: true, missing: [], misquoted: [], ok: [] };
  const T = String(c4Text || '');
  const idx = T.search(/OPPONENT['\u2019]?S\s+GRANTS\s*:?/i);
  const hasSection = idx >= 0;
  // Wave S (`BUG-TS16-3`): scan the `OPPONENT'S GRANTS` section line-by-line until a horizontal
  // rule (`---`) or next heading (`## ...`) rather than splitting on `\n\n(?!\s*[-*]?\s*G\d)`
  // (which dropped bold `**G1**..**G7**` blocks in Run 16 `challenger_r4.txt:7-28`), and attach
  // next-line `SUPPORTS:` continuations onto their preceding `G<n>` / `G+` entry so outer quotes
  // containing nested inner quotes extract cleanly.
  const lines: string[] = [];
  if (hasSection) {
    const rawSecLines = T.slice(idx).split(/\r?\n/);
    for (let i = 1; i < rawSecLines.length; i++) {
      const ln = rawSecLines[i];
      const trimmed = ln.trim();
      if (!trimmed) continue;
      if (/^[-*_]{3,}$/.test(trimmed) || /^#{1,6}\s+/.test(trimmed)) break;
      const cleanStart = trimmed.replace(/^[-*\u2022]\s*/, '').replace(/[*_`]+/g, '');
      if (
        /^(?:OPPONENT['\u2019]?S\s+CONTRADICTIONS|GAPS\s+LEFT\s+OPEN|C\d+\s*\(\s*LINK\b|LINK\s+\d+\b)/i.test(
          cleanStart,
        )
      ) {
        break;
      }
      if (/^\s*[-*\u2022]?\s*[*_`]*\s*G(?:\d+\b|\+)/.test(ln)) {
        lines.push(ln);
      } else if (lines.length > 0 && /^\s*[-*\u2022]?\s*[*_`]*\s*SUPPORTS\b/i.test(ln)) {
        lines[lines.length - 1] = `${lines[lines.length - 1]} ${trimmed}`;
      }
    }
  }
  const missing: string[] = [];
  const misquoted: string[] = [];
  const ok: string[] = [];

  // Wave R (`BUG-TS15-2`) + Wave S (`BUG-TS16-3`): allow optional separator before `SUPPORTS`
  // (same line or attached next line) AND end-of-line outer quote so nested inner quotations
  // extract the full outer quote cleanly.
  const C4G_OUTER_QUOTE_RE =
    /\]\s*["\u201c](.{6,})["\u201d]\s*(?:(?:--|\u2014|\u2013|[-:,.])\s*)?SUPPORTS\b/i;
  const C4G_EOL_OUTER_QUOTE_RE = /\]\s*["\u201c](.{6,})["\u201d]\s*$/;
  const extractGrantQuote = (entry: string): string | undefined =>
    (entry.match(C4G_OUTER_QUOTE_RE) ||
      entry.match(C4G_EOL_OUTER_QUOTE_RE) ||
      entry.match(/["\u201c]([^"\u201d]{6,})["\u201d]/) ||
      [])[1];

  // Wave BJ Hotfix 14 Rev 2 (`WALL-16456 F1` / `WALL-16458` 1(e)):
  // For a joined MEANS hold entry (`"<quoted line>" <hold sentence>`), test `<quoted line>` and
  // `<hold sentence>` separately against the round in order (allowing `[L1]`..`[L4]` or own clause between).
  const splitHoldGrantPieces = (text: string): { quoted: string; hold: string } | null => {
    const m = String(text || '')
      .trim()
      .match(/^["\u201c](.{4,})["\u201d]\s+([^\n]+)$/);
    if (!m) return null;
    const holdPart = m[2].trim();
    if (!/\b(?:I|we)\s+hold\s+(?:this|that)(?=\s*(?:[.,]|$))/i.test(holdPart)) return null;
    return { quoted: m[1].trim(), hold: holdPart };
  };
  const isHoldEntryInRoundOrdered = (roundText: string, entryText: string): boolean => {
    const pieces = splitHoldGrantPieces(entryText);
    if (!pieces) return false;
    const normRound = barNormWords(roundText);
    const normQ = barNormWords(pieces.quoted);
    const normH = barNormWords(pieces.hold);
    if (!normQ || !normH) return false;
    const qIdx = normRound.indexOf(normQ);
    if (qIdx < 0) return false;
    return normRound.indexOf(normH, qIdx + normQ.length) >= 0;
  };

  // Check any G+ extra grants against cited Defender round
  for (const l of lines.filter(z => /^\s*[-*\u2022]?\s*[*_`]*\s*G\+/.test(z))) {
    const q = extractGrantQuote(l);
    const rk = (l.match(/\[(CR[1-4])\]/i) || [])[1]?.toUpperCase();
    const roundText = rk && rounds ? String(rounds[rk] || '') : '';
    const inR = Boolean(
      q &&
        rk &&
        (!rounds ||
          barNormWords(roundText).includes(barNormWords(q)) ||
          isHoldEntryInRoundOrdered(roundText, q)),
    );
    if (!inR) {
      misquoted.push(`G+ (${q ? `"${q.slice(0, 60)}" not in [${rk || 'no round'}]` : 'no quotation'})`);
    }
  }

  for (const g of grants) {
    const line = lines.find(z => new RegExp(`^\\s*[-*\\u2022]?\\s*[*_\`]*\\s*G${g.g}\\b`).test(z));
    if (!line) {
      missing.push(`G${g.g}`);
      continue;
    }
    const q = extractGrantQuote(line);
    const rk = (line.match(/\[(CR[1-4])\]/i) || [])[1]?.toUpperCase();
    if (!q || !rk) {
      misquoted.push(`G${g.g} (no quotation or no round tag)`);
      continue;
    }
    const wq = barNormWords(q);
    const wt = barNormWords(g.text);
    // Wave W v2 (`BUG-TS19-7` backwards compatibility on stored pre-v0.32.0 transcripts):
    // When `harvestSideGrants` now preserves the clean complete grant sentence (`"I grant that it names origin."`),
    // a stored historical DR4 (e.g. Run 16 `G2`) that quoted a legacy 260-char mid-word slice ending in
    // `"I grant that it names origi"` still matches strictly if `wq` ends with a >=16c prefix of `wt`
    // missing <=8 trailing chars (while `inRound` still enforces 100% verbatim round grounding).
    const legacyTailCutMatch = (() => {
      if (wq.length < 24 || wt.length < 18) return false;
      const minKeep = Math.max(16, wt.length - 8);
      for (let cut = wt.length - 1; cut >= minKeep; cut--) {
        if (wq.endsWith(wt.slice(0, cut))) return true;
      }
      return false;
    })();
    const same = wq.includes(wt) || (wt.includes(wq) && wq.split(' ').length >= 6) || legacyTailCutMatch;
    if (rounds) {
      const roundText = String(rounds[rk] || '');
      const isHoldHarvest = splitHoldGrantPieces(g.text) !== null;
      const inRound =
        barNormWords(roundText).includes(wq) ||
        (isHoldHarvest &&
          (isHoldEntryInRoundOrdered(roundText, q) ||
            (wq === wt && isHoldEntryInRoundOrdered(roundText, g.text))));
      if (!inRound) {
        misquoted.push(`G${g.g} (quotation not verbatim in [${rk}])`);
      } else if (!same) {
        misquoted.push(`G${g.g} (quotation does not match harvested grant text)`);
      } else {
        ok.push(`G${g.g}`);
      }
    } else if (!same) {
      misquoted.push(`G${g.g} (quotation does not match harvested grant text)`);
    } else {
      ok.push(`G${g.g}`);
    }
  }
  return {
    pass: hasSection && missing.length === 0 && misquoted.length === 0,
    section: hasSection,
    missing,
    misquoted,
    ok,
  };
}

/**
 * Wave AA v2 (`BUG-TS23-7` / Claude `WALL-15483 F6` -- ZERO debater round rewrite!):
 * Builds a bounded targeted retry prompt (`CLOSE_GRANT_RETRY`) asking the debater itself to fix ONLY
 * its misquoted `G<k>` grant quote(s) using the exact verbatim harvested excerpt(s), introducing zero
 * new verses or charges.
 */
export function buildC4MisquotedGrantRetryPrompt(
  grants: HarvestedGrantItem[],
  misquoted: string[],
): { prompt: string; target_ids: string[] } {
  if (!grants.length || !misquoted.length) return { prompt: '', target_ids: [] };
  const grantByNum = new Map<number, HarvestedGrantItem>(grants.map(g => [g.g, g]));
  const lines: string[] = [];
  const targetIds: string[] = [];
  for (const m of misquoted) {
    const idM = String(m || '').match(/^G(\d+)\b/i);
    if (!idM) continue;
    const gNum = Number(idM[1]);
    const g = grantByNum.get(gNum);
    if (!g || !g.text.trim()) continue;
    const gid = `G${gNum}`;
    if (targetIds.includes(gid)) continue;
    targetIds.push(gid);
    lines.push(`${gid} [${g.round}] "${g.text}"`);
  }
  if (!targetIds.length) return { prompt: '', target_ids: [] };
  const prompt =
    `CLOSE GRANT QUOTATION RETRY (C4G): The following OPPONENT'S GRANTS entry/entries in your Closing Statement did not match the opponent's exact words verbatim (${targetIds.join(', ')}). ` +
    `Re-output your full Closing Statement keeping your entire argument intact and fixing ONLY the misquoted quotation(s) below so each stands word-for-word as harvested (introduce ZERO new verses and ZERO new presses or charges):\n` +
    lines.join('\n');
  return { prompt, target_ids: targetIds };
}

/**
 * Wave AA v2 (`BUG-TS23-7` / Claude `WALL-15483 F6`): formats judge-visible NOT COUNTED audit notes
 * when a misquoted `G<k>` grant still fails verbatim verification after the bounded retry, leaving
 * the debater's stored round text 100% authentic and untouched.
 */
export function formatC4MisquotedGrantNotCountedNotes(misquoted: string[]): string[] {
  const ids: string[] = [];
  for (const m of misquoted) {
    const idM = String(m || '').match(/^(G(?:\d+|\+))\b/i);
    const gid = idM ? idM[1].toUpperCase() : null;
    if (gid && !ids.includes(gid)) ids.push(gid);
  }
  return ids.map(gid => `[AUDIT: C4G MISQUOTED GRANT -- ${gid} NOT COUNTED]`);
}

/**
 * Wave AS (`v0.55.0`, Item 4 / `WALL-15806`): zero-LLM deterministic extractor of Defender's
 * `[CR3]` narrowings (`NARROWED TO:`), dropped limbs (`Dropped:`, `I drop`, `I withdraw`,
 * `I do not rest`, `I concede`, `I grant`), and `LINK n: CONCEDED` entries, paired with `[CR1]`
 * declared chain `D<n>` text so Oracle Challenger `C3` never skips a narrowed/dropped Defender link
 * (e.g., Run 39 `LINK 3` and `LINK 4`) that lacks a matching `P1..Pk` press.
 */
export function extractCr3DefenderAuditBlock(cr3Text: string, cr1Text = ''): string {
  const raw = String(cr3Text || '');
  if (!raw.trim()) return '';
  // Isolate Defender's LINK answers section (before CHALLENGER'S UNSUPPORTED-L4 PREMISES).
  const chalIdx = findPressListHeadingIndex(raw, 'DEFENDER', 'first');
  const defSection = chalIdx >= 0 ? raw.slice(0, chalIdx) : raw;
  const dLinks = parseDeclaredLinks(String(cr1Text || ''), 'D');
  const dByNum = new Map<number, string>(dLinks.map(l => [l.n, l.text]));

  const lines = defSection.split(/\r?\n/);
  interface Cr3AuditItem {
    linkLabel: string;
    linkNum: number | null;
    kind: 'NARROWED' | 'CONCEDED' | 'GRANT/DROP';
    quotes: string[];
  }
  const items: Cr3AuditItem[] = [];
  let curLinkLabel = '';
  let curLinkNum: number | null = null;
  let curItem: Cr3AuditItem | null = null;

  const linkHdrRe =
    /^(?:[#>*\-\u2022\s]*)(?:\*{1,2})?\s*LINK\s+(\d+|none)(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:\s*(.*)$/i;
  const dropOrGrantRe =
    /\b(?:NARROWED\s+TO\s*:|Dropped\s*:|Kept\s+limb\s*:|I\s+(?:drop|withdraw|concede|grant|do\s+not\s+rest|retreat\s+from|give\s+up)\b|no\s+(?:scriptural\s+|quoted\s+)?row\s+(?:gives|states|names))/i;

  for (const rawLine of lines) {
    const clean = rawLine.replace(/^\s*(?:[#>*\-\u2022]+\s*)/, '').replace(/\*\*/g, '').trim();
    if (!clean) continue;
    const hm = rawLine.match(linkHdrRe);
    if (hm) {
      const idTok = hm[1].toLowerCase();
      curLinkNum = idTok === 'none' ? null : Number(idTok);
      curLinkLabel = curLinkNum !== null ? `LINK ${curLinkNum}` : 'LINK none';
      const rest = hm[2].replace(/\*\*/g, '').trim();
      curItem = null;
      if (/^NARROWED\s+TO\s*:/i.test(rest)) {
        curItem = { linkLabel: curLinkLabel, linkNum: curLinkNum, kind: 'NARROWED', quotes: [clean] };
        items.push(curItem);
      } else if (/^CONCEDED\b/i.test(rest)) {
        curItem = { linkLabel: curLinkLabel, linkNum: curLinkNum, kind: 'CONCEDED', quotes: [clean] };
        items.push(curItem);
      }
      continue;
    }
    if (dropOrGrantRe.test(clean)) {
      if (curItem && curItem.quotes.length < 4) {
        if (!curItem.quotes.includes(clean)) {
          curItem.quotes.push(clean);
        }
      } else if (curLinkLabel) {
        const existing = items.find(it => it.linkLabel === curLinkLabel && it.kind === 'GRANT/DROP');
        if (existing) {
          if (existing.quotes.length < 4 && !existing.quotes.includes(clean)) {
            existing.quotes.push(clean);
          }
        } else {
          items.push({
            linkLabel: curLinkLabel,
            linkNum: curLinkNum,
            kind: 'GRANT/DROP',
            quotes: [clean],
          });
        }
      }
    }
  }

  // Also include any general `[CR3]` grants harvested by `harvestSideGrants` not already covered.
  const cr3Grants = harvestSideGrants([['CR3', defSection]]);
  const allQuoteBlob = items.map(it => it.quotes.join(' ')).join(' ').toLowerCase();
  for (const g of cr3Grants) {
    const snippet = g.text;
    const key = snippet.slice(0, 48).toLowerCase();
    if (key && !allQuoteBlob.includes(key)) {
      items.push({ linkLabel: 'CR3 PROSE', linkNum: null, kind: 'GRANT/DROP', quotes: [snippet] });
    }
  }

  if (items.length === 0) return '';
  const out: string[] = [
    'DEFENDER [CR3] NARROWINGS, DROPPED LIMBS & GRANTS (SYSTEM-EXTRACTED FROM [CR3] -- AUDIT EVERY ITEM IN YOUR DEFENDER [CR3] GRANTS, NARROWINGS & DROPPED-LIMB AUDIT SECTION):',
  ];
  for (const it of items) {
    const dText = it.linkNum !== null && dByNum.has(it.linkNum) ? dByNum.get(it.linkNum)! : '';
    const dPart = dText ? ` | [CR1] D${it.linkNum}: "${dText}"` : '';
    out.push(`- ${it.linkLabel} (${it.kind})${dPart}`);
    for (const q of it.quotes) {
      out.push(`  [CR3] "${q}"`);
    }
  }
  return out.join('\n');
}

export function computeRoundPromptExtras(
  roundKey: RoundKey,
  rounds: DebateCheckpoint['rounds'],
  csys: string,
  isOracle: boolean,
  midDebateGrants?: MidDebateGrantsCheckpoint | null,
): {
  extras: NonNullable<Parameters<typeof buildRoundUserPrompt>[0]['extras']>;
  presses: HarvestedPressItem[];
  grants: HarvestedGrantItem[];
} {
  const extras: NonNullable<Parameters<typeof buildRoundUserPrompt>[0]['extras']> = {};
  let presses: HarvestedPressItem[] = [];
  let grants: HarvestedGrantItem[] = [];

  if (roundKey === 'D3') {
    extras.pv = parsePremiseVerseListBlock(rounds.DR2 || '', 'CHALLENGER');
    extras.cv = buildCitedRoundsBlock(
      [
        ['round 1', rounds.DR1],
        ['round 2', rounds.DR2],
      ],
      'THE CHALLENGER',
    );
  } else if (roundKey === 'C3') {
    extras.pv = parsePremiseVerseListBlock(rounds.CR3 || '', 'DEFENDER');
    extras.cv = buildCitedRoundsBlock(
      [
        ['round 1', rounds.CR1],
        ['round 2', rounds.CR2],
        ['round 3', rounds.CR3],
      ],
      'THE DEFENDER',
    );
    presses = harvestPressesWithMeans(rounds.CR3 || '');
    if (presses.length) {
      extras.presses =
        'PRESSES THE DEFENDER MADE AGAINST YOUR LINKS IN [CR3] -- computed by the system from the transcript, not by a model:\n' +
        presses.map(p => `${p.id} (LINK ${p.n}) ${p.ref} -- MEANS: "${p.means}"`).join('\n');
    }
    if (isOracle) {
      const cr3Audit = extractCr3DefenderAuditBlock(rounds.CR3 || '', rounds.CR1 || '');
      if (cr3Audit) {
        extras.cr3_audit = cr3Audit;
      }
    }
  } else if (roundKey === 'D4') {
    const dLinks = parseDeclaredLinks(rounds.CR1 || '', 'D');
    extras.g1decl = dLinks.length
      ? "YOUR DECLARED CHAIN -- your round 1 DECLARED CHAIN, copied verbatim by the system. Keep these numbers in this round: D<n> is link n of this list and no other link; do not renumber, relabel or reorder the links:\n" +
        dLinks.map(l => `D${l.n}. ${l.text}`).join('\n')
      : 'YOUR DECLARED CHAIN: the system found no DECLARED CHAIN heading in your round 1.';
    const declaredChain = challengerDeclaredChainPageBlock(rounds, 'D4');
    const cBlocks = parseChallengerLinkBlocks(rounds.DR3 || '');
    extras.g1cl = declaredChain || (cBlocks.length
      ? `THE C NUMBERS -- the LINK blocks of the challenger's Link Examination [DR3], in its order, read by the system; C<j> is the j-th block and no other:\n` +
        cBlocks.map(b => b.head).join('\n')
      : '');
    const openPresses = isOracle
      ? computeOpenPressesWithR3([rounds.DR1, rounds.DR2, rounds.DR3], rounds.CR3 || '', rounds.CR3 || '')
      : extractPressedVerses([rounds.DR1, rounds.DR2]).filter(
          v => !extractAnsweredVerses(rounds.CR3 || '').includes(v),
        );
    const r3Replies = extractPresslR3Replies(rounds.DR3 || '', rounds.CR3 || '');
    const allOpen = [...new Set([...openPresses, ...(isOracle ? r3Replies : [])])];
    extras.open = allOpen.length
      ? 'PRESSED VERSES STILL OPEN BEFORE YOUR CLOSE -- computed by the system from the transcript, not by a model; answer every verse listed here:\n' +
        allOpen.map(v => `- ${v}`).join('\n')
      : '';
    const ownGrants = harvestSideGrants([
      ['CR1', rounds.CR1],
      ['CR2', rounds.CR2],
      ['CR3', rounds.CR3],
    ]);
    extras.owb = ownGrants.length
      ? 'YOUR OWN EARLIER GRANTS / WITHDRAWALS (rounds 1 to 3; do not contradict these in your close):\n' +
        ownGrants.map(g => `[${g.round}] "${g.text}"`).join('\n')
      : '';
    // Wave V v2 (two-team agreed `WALL-15360`/`15361`, operator approved 21:34 CST):
    // Defender Close opponent-withdrawals block (`{{OGRB_D}}`) harvested from Challenger rounds 1-3.
    const oppGrants = harvestSideGrants([
      ['DR1', rounds.DR1],
      ['DR2', rounds.DR2],
      ['DR3', rounds.DR3],
    ]);
    extras.ogrb_d = oppGrants.length
      ? "OPPONENT'S EARLIER GRANTS / WITHDRAWALS (rounds 1 to 3 -- harvested by the system from the challenger's rounds 1 to 3; you may quote these verbatim in your close to pin every limb the challenger already conceded, narrowed, or dropped, without pressing any new verse or premise):\n" +
        oppGrants.map(g => `G${g.g} [${g.round}] "${g.text}"`).join('\n')
      : '';
  } else if (roundKey === 'C4') {
    extras.own = buildCitedRoundsBlock(
      [
        ['your round 1', rounds.DR1],
        ['your round 2', rounds.DR2],
        ['your Link Examination [DR3]', rounds.DR3],
      ],
      'THE CHALLENGER',
      'THE VERSES YOU CITED IN YOUR EARLIER ROUNDS -- computed by the system from the transcript, not by a model; this round may name only these:',
    );
    const dLinks = parseDeclaredLinks(rounds.CR1 || '', 'D');
    extras.g1decl = dLinks.length
      ? "THE DEFENDER'S DECLARED CHAIN -- the defender's round 1 DECLARED CHAIN, copied verbatim by the system. Name the defender's links only by these numbers: D<n> is link n of this list and no other:\n" +
        dLinks.map(l => `D${l.n}. ${l.text}`).join('\n')
      : '';
    const declaredChain = challengerDeclaredChainPageBlock(rounds, 'C4');
    const cBlocks = parseChallengerLinkBlocks(rounds.DR3 || '');
    extras.g1cl = declaredChain || (cBlocks.length
      ? `YOUR C NUMBERS -- the LINK blocks of your Link Examination [DR3], in its order, read by the system. Keep these numbers in this round: C<j> is the j-th block and no other:\n` +
        cBlocks.map(b => b.head).join('\n')
      : '');
    grants = harvestSideGrants([
      ['CR1', rounds.CR1],
      ['CR2', rounds.CR2],
      ['CR3', rounds.CR3],
      ['CR4', rounds.CR4],
    ]);
    extras.ogrb = grants.length
      ? "OPPONENT'S GRANTS -- harvested by the system from the defender's rounds 1 to 4. Open your close with a section titled OPPONENT'S GRANTS listing each G line verbatim with SUPPORTS: <claim> or SUPPORTS: none -- <why>:\n" +
        grants.map(g => `G${g.g} [${g.round}] "${g.text}"`).join('\n')
      : '';
    extras.ocb2 = /CONTRADICTION WATCH\./.test(csys)
      ? "OPPONENT'S CONTRADICTIONS. After your OPPONENT'S GRANTS section (if you write one), write this section, one line for each contradiction in your opponent's Closing Statement [CR4], in this form:\nOPPONENT'S CONTRADICTIONS:\nX<n> LINK <n> (or PREMISE <n>) | EARLIER [<round>] \"<your opponent's earlier words>\" | CLOSING [CR4] \"<your opponent's closing words>\""
      : '';
    const ownGrants = harvestSideGrants([
      ['DR1', rounds.DR1],
      ['DR2', rounds.DR2],
      ['DR3', rounds.DR3],
    ]);
    extras.owb = ownGrants.length
      ? 'YOUR OWN EARLIER GRANTS / WITHDRAWALS (rounds 1 to 3; do not contradict these in your close):\n' +
        ownGrants.map(g => `[${g.round}] "${g.text}"`).join('\n')
      : '';
  }

  if (roundKey === 'D3' || roundKey === 'C3') {
    const r2Entries = midDebateGrants?.after_r2?.entries || [];
    if (r2Entries.length > 0) {
      extras.mdg = formatMidDebateGrantsBlock(r2Entries, 'R2');
    }
  } else if (roundKey === 'D4' || roundKey === 'C4') {
    const r3Entries = midDebateGrants?.after_r3?.entries || [];
    const r2Entries = midDebateGrants?.after_r2?.entries || [];
    const combined = mergeMidDebateGrantEntries(r2Entries, r3Entries);
    if (combined.length > 0) {
      extras.mdg = formatMidDebateGrantsBlock(combined, 'R3');
    }
  }

  return { extras, presses, grants };
}

/**
 * Wave BJ Hotfix 13 (`WALL-16378`/`16380`): core Sight IDs identifying the biological-father-of-Christ
 * (DG-8) topic for gating `Block E15` and `Block C`. Fail-open (`serve: true`, `unresolved: true`) when
 * no served sight IDs are readable from the checkpoint so the engine never silently drops E15/Block C.
 */
export const GUARD8_CORE_SIGHT_IDS = [32, 1822, 266, 519] as const;

export interface BioFatherTopicGateResult {
  serve: boolean;
  unresolved: boolean;
  servedSightIds: number[];
  matchedSightIds: number[];
}

export function resolveBioFatherTopicGate(
  cp: Pick<DebateCheckpoint, 'arsenal' | 'arsenal_raw'>,
): BioFatherTopicGateResult {
  const rawIds = [
    ...(cp.arsenal?.conclusions || [])
      .filter(c => {
        const rec = c as { kind?: unknown; status?: unknown; sight_number?: unknown };
        return (
          String(rec.kind || '').toUpperCase() === 'SIGHT' ||
          String(rec.status || '').toUpperCase().startsWith('SIGHT/') ||
          rec.sight_number != null
        );
      })
      .map(c => Number((c as { sight_number?: unknown; id?: unknown }).sight_number ?? c.id)),
    ...(cp.arsenal_raw?.sight_links || []).map(sl =>
      Number((sl as { sight_number?: unknown; id?: unknown }).sight_number ?? (sl as { id?: unknown }).id),
    ),
    ...(cp.arsenal_raw?.served_labels || []).map(lbl => {
      const m = String(lbl || '').match(/^S-(\d+)$/i);
      return m ? Number(m[1]) : NaN;
    }),
  ].filter(Number.isFinite);
  const servedSightIds = [...new Set(rawIds)];
  if (servedSightIds.length === 0) {
    return { serve: true, unresolved: true, servedSightIds: [], matchedSightIds: [] };
  }
  const matchedSightIds = GUARD8_CORE_SIGHT_IDS.filter(id => servedSightIds.includes(id));
  return {
    serve: matchedSightIds.length > 0,
    unresolved: false,
    servedSightIds,
    matchedSightIds,
  };
}

function getPhase2CommitmentFlagsForRoundsCp(cp: DebateCheckpoint): Phase2CommitmentFlags | undefined {
  const btdCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!btdCfg.enabled) return undefined;
  if (
    !btdCfg.statementHeldAgainstGradesEnabled &&
    !btdCfg.concedeByCountEnabled &&
    !btdCfg.acknowledgmentEnabled
  ) {
    return undefined;
  }
  return {
    statementHeldAgainstGradesEnabled: btdCfg.statementHeldAgainstGradesEnabled,
    concedeByCountEnabled: btdCfg.concedeByCountEnabled,
    acknowledgmentEnabled: btdCfg.acknowledgmentEnabled,
  };
}

function getInitPromptsForCheckpoint(cp: DebateCheckpoint) {
  const formatted = cp.arsenal_raw
    ? {
        guardsText: cp.arsenal_raw.guards_text,
        conclusionsText: cp.arsenal_raw.conclusions_text,
        tensionsText: cp.arsenal_raw.tensions_text,
      }
    : formatArsenalBlocks(cp.arsenal);
  const topicGate = resolveBioFatherTopicGate(cp);
  return buildInitSystemPrompts({
    topic: cp.request.topic,
    defenderProfile: cp.request.defender.profile,
    challengerProfile: cp.request.challenger.profile,
    dpos: cp.request.defender_position,
    cpos: cp.request.challenger_position,
    guardsText: formatted.guardsText,
    conclusionsText: formatted.conclusionsText,
    tensionsText: formatted.tensionsText,
    // Keep concise Rev 49 summary tag on Oracle side ONLY (Rulings 382/383; Challenger csys untouched!)
    includeRev49SummaryTag: true,
    isBioFatherTopic: topicGate.serve,
  });
}

/** The matter of the debate that the Oracle's fixed pages take in, for the lock (core/prompt_lock.ts). */
function oracleMatterOf(
  cp: DebateCheckpoint,
  round: OracleRound,
  init: { dpos: string; cpos: string },
  made: Pick<RoundMatter, 'verseSheet' | 'lexicalList' | 'extras'>,
): { standing: StandingMatter; page: RoundMatter; fatherTopic: boolean; rule: boolean; cureLine: boolean } {
  const formatted = cp.arsenal_raw ? null : formatArsenalBlocks(cp.arsenal);
  const { dpos, cpos } = init;
  const other = { C1: 'CR1', C2: 'CR2', C3: 'CR3', C4: 'CR4', D1: '', D2: 'DR1', D3: 'DR2', D4: 'DR3' }[round];
  return {
    standing: {
      dpos, cpos,
      guards: (formatted ? formatted.guardsText : cp.arsenal_raw?.guards_text) || '',
      conclusions: (formatted ? formatted.conclusionsText : cp.arsenal_raw?.conclusions_text) || '',
      tensions: (formatted ? formatted.tensionsText : cp.arsenal_raw?.tensions_text) || '',
    },
    page: {
      round, topic: cp.request.topic, dpos, cpos,
      otherRound: other ? cp.rounds[other as 'CR1'] || '' : '',
      ownChain: round === 'C3' ? extractDeclaredChainBlock(cp.rounds.DR1 || '') : '',
      ...made,
    },
    fatherTopic: resolveBioFatherTopicGate(cp).serve !== false,
    rule: isPhase2DebatersEntriesEffective(resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard)),
    cureLine: round[0] === 'C' ? cureLineChallengerEnabled() : cureLineDefenderEnabled(),
  };
}

/** The Oracle's four pages, made with marks for the matter by the steps that send them, before any call is paid. */
export async function checkPagesBeforeTheFirstCall(cp: DebateCheckpoint): Promise<void> {
  const side = cp.request?.challenger?.profile === 'oracle' ? 'C' : cp.request?.defender?.profile === 'oracle' ? 'D' : null;
  if (!side) return;
  const mark = (name: string): string => `<${name}>`;
  const marks = (names: string[]): Record<string, string> => Object.fromEntries(names.map(n => [n, mark(n)]));
  const probe: DebateCheckpoint = {
    ...cp,
    arsenal_raw: { ...cp.arsenal_raw, guards_text: mark('guards'), conclusions_text: mark('conclusions'), tensions_text: mark('tensions') } as DebateCheckpoint['arsenal_raw'],
    rounds: { ...cp.rounds, ...marks(['CR1', 'CR2', 'CR3', 'CR4', 'DR2', 'DR3', 'DR4']), DR1: 'DECLARED CHAIN\n1. <chain>\n2. <chain>' } as DebateCheckpoint['rounds'],
  };
  const init = getInitPromptsForCheckpoint(probe);
  const seat = side === 'C' ? 'challenger' : 'defender';
  const own = roundTextsOf(seat, 'oracle');
  const names = ['pv', 'cv', 'presses', 'own', 'g1cl', 'g1decl', 'ogrb', 'ogrb_d', 'open', 'ocb2', 'owb', 'mdg', 'cr3_audit'];
  const made = { verseSheet: mark('verse sheet'), lexicalList: mark('lexical list'), extras: marks(names) };
  for (const n of [1, 2, 3, 4]) {
    const round = `${side}${n}` as OracleRound;
    const matter = oracleMatterOf(probe, round, init, made);
    const openEntries = matter.rule && n >= 3 ? [own.OPEN_ENTRIES, '[<entry>]', setIn(own.OPEN_ENTRIES_COUNT, { COUNT: '1' }), ...(n === 4 ? [own.OPEN_ENTRIES_ROUND_4] : [])].join('\n') : '';
    const raw = buildRoundUserPrompt({
      roundKey: round, topic: cp.request.topic, dpos: init.dpos, cpos: init.cpos, isOracle: true, isBioFatherTopic: matter.fatherTopic,
      rounds: probe.rounds, verseSheetText: made.verseSheet, l2SheetText: made.lexicalList, extras: made.extras,
    });
    const page = side === 'C' ? init.csys : init.dsys;
    const system = matter.rule ? standingPageWithRules(page, seat, 'oracle', round, ORACLE_OPERATOR_ANCHOR) : page;
    const messages = injectDebaterPostureMessages([{ role: 'system', content: system }, { role: 'user', content: applyPhase2DebaterRoundUserPrompt(raw, round, openEntries) }], undefined, own.POSTURE);
    await checkSentPage({ messages, ...matter, openEntries });
  }
}

/**
 * Granular single-round runner (`ROUND_D1..ROUND_C4`) used by `stepDebate`.
 * Implements:
 * - Verbatim Rev 50 `Init with Guards` system prompts (`dsys` with `REV50-6` / `csys` 8,725c Rulings 382/383)
 * - Dynamic KJV `SHEET` + `L2C` (`original_words`/`lexicon_words`) retrieval
 * - Exact multi-turn `__ZH` conversation carry-over per debater side
 * - Real `D1 Check` (record-only), `BAR`, `LAY` (telemetry-only when `layb_resend=false`), `PIN`,
 *   multi-turn `*B` retry, and `BAR_MARK` void-striking for remaining barred moves.
 */
export async function stageSingleRound(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  roundKey: RoundKey,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error(`ROUND_${roundKey}: seats not resolved`);
  const spec = ROUND_SPECS.find(r => r.key === roundKey);
  if (!spec) throw new Error(`Unknown roundKey: ${roundKey}`);
  const roundStepDeadlineMs = Date.now() + ROUND_STEP_DEADLINE_MS;

  const seatCfg = spec.side === 'defender' ? cp.seats.defender : cp.seats.challenger;
  const isOracle = cp.arsenal?.oracle_side === spec.side;
  const topicGate = resolveBioFatherTopicGate(cp);
  let topicGateLogEntry: DebateCheckpoint['enforcer_log'][number] | null = null;
  if (
    isOracle &&
    topicGate.unresolved &&
    !(cp.enforcer_log || []).some(e => e.rule === 'TOPIC_GATE_UNRESOLVED')
  ) {
    console.warn(
      `[TOPIC_GATE_UNRESOLVED] run=${cp.run_token} round=${roundKey}: no served sight IDs readable; serving E15 and Block C fail-open`,
    );
    topicGateLogEntry = {
      run_token: cp.run_token,
      seat: seatCfg.seat,
      seat_role: spec.side,
      judge_model: seatCfg.api_model,
      kind: 'enforcer_check',
      rule: 'TOPIC_GATE_UNRESOLVED',
      item: roundKey,
      cure_status: 'FAIL_OPEN',
      cure_reason:
        'No served sight IDs readable from checkpoint arsenal; serving E15 and Block C fail-open (WALL-16378/16380)',
      at: new Date().toISOString(),
    };
  }
  const initPrompts = getInitPromptsForCheckpoint(cp);

  // P0-2: Dynamic SHEET + L2C retrieval
  // C1 reads Defender CR1 cited verses (even for plain Challenger); D1 Oracle reads arsenal; D2..C4 read all prior rounds.
  const priorTexts: string[] =
    roundKey === 'D1'
      ? isOracle
        ? [cp.arsenal_raw?.conclusions_text || '', cp.arsenal_raw?.guards_text || '']
        : []
      : roundKey === 'C1'
        ? [
            cp.rounds.CR1 || '',
            ...(isOracle ? [cp.arsenal_raw?.conclusions_text || '', cp.arsenal_raw?.guards_text || ''] : []),
          ].filter(Boolean)
        : [
            cp.rounds.CR1 || '',
            cp.rounds.DR1 || '',
            cp.rounds.CR2 || '',
            cp.rounds.DR2 || '',
            cp.rounds.CR3 || '',
            cp.rounds.DR3 || '',
            cp.rounds.CR4 || '',
          ].filter(Boolean);

  const expandedRefStrings = verseListRefsOf(roundKey, priorTexts, isOracle, topicGate.serve);
  const citedRefs: VerseRef[] = [];
  const seenRefKey = new Set<string>();
  for (const s of expandedRefStrings) {
    // Wave L v4 (WALL-15016 V5): allow canonical books with parentheses / multi-word names
    // (e.g., "Sirach (Ecclesiasticus) 1:1", "Prayer of Azariah and the Song of the Three Jews 1:1")
    const m = s.match(/^(.+?)\s+(\d+):(\d+)$/);
    if (!m) continue;
    const book = normalizeCanonicalKjvBook(m[1]) || m[1].trim().replace(/^Psalm$/i, 'Psalms');
    const key = `${book} ${m[2]}:${m[3]}`;
    if (seenRefKey.has(key)) continue;
    seenRefKey.add(key);
    citedRefs.push({ book, chapter: Number(m[2]), verse: Number(m[3]) });
  }
  let sheetRows: VerseRow[] = [];
  if (citedRefs.length > 0 && transports.db.readVersesByRefs) {
    sheetRows = await transports.db.readVersesByRefs(citedRefs);
  }
  if (!sheetRows.length) {
    sheetRows = await transports.db.readVersesForTopic(cp.request.topic, roundKey);
  }
  const sheetHead =
    roundKey === 'D1'
      ? isOracle
        ? 'the KJV text of the verses your served record rows cite.'
        : 'the KJV text of the verses for this topic.'
      : roundKey === 'C1'
        ? isOracle
          ? "the KJV text of the verses cited in the defender's opening and your served record rows."
          : "the KJV text of the verses cited in the defender's opening."
        : 'the KJV text of every verse cited so far in this debate.';
  const pageNames = isOracle && oraclePagePartsOf(roundKey, topicGate.serve).length > 0;
  const verseSheetText = formatVerseSheet(
    sheetRows,
    citedRefs.map(r => `${r.book} ${r.chapter}:${r.verse}`),
    [],
    pageNames ? sheetHead.replace(/\.$/, ', and of the verses that your page names.') : sheetHead,
  );

  // P0-2: Sequential L2 Sheet (Round 1: the verses on the page; rounds D2..C4: the verses the rounds cite):
  // Step 1: readOriginalWords(citedRefs) -> Step 2: union owRows strongs_number + prior prose Strong's -> Step 3: readLexiconWords(allStrongs)
  let l2SheetText = '';
  // A page that orders a lexicon line whole has that line in its list.
  const pageStrongs = isOracle ? extractStrongsFromTexts(oraclePagePartsOf(roundKey, topicGate.serve)) : [];
  if (['D1', 'C1'].includes(roundKey) && !roundOneWordListOnFor(roundKey)) {
    if (pageStrongs.length > 0 && transports.db.readLexiconWords) {
      l2SheetText = formatL2Sheet([], await transports.db.readLexiconWords(pageStrongs), pageStrongs);
    }
  } else if (['D1', 'C1'].includes(roundKey)) {
    // Wall 20670 D 1, 20677 C 3: Round 1 has its word list too, for both sides, with the one cut of every round:
    // the original words of the verses that this page serves, read from the lexicon alone.
    const onPage = (sheetRows || []).filter(r => r?.book && verseSheetText.includes(`\n${r.book} ${r.chapter}:${r.verse} `));
    const owRows =
      onPage.length > 0 && transports.db.readOriginalWords
        ? await transports.db.readOriginalWords(
            onPage.map(r => ({ book: String(r.book), chapter: Number(r.chapter), verse: Number(r.verse) })),
          )
        : [];
    const named = [...new Set([...pageStrongs, ...(roundKey === 'C1' ? extractStrongsFromTexts([cp.rounds.CR1 || '']) : [])])];
    const numbers = new Set<string>(named);
    for (const w of owRows) {
      const sn = String(w?.strongs_number || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
      if (sn) numbers.add(sn);
    }
    const lxRows = numbers.size > 0 && transports.db.readLexiconWords ? await transports.db.readLexiconWords([...numbers]) : [];
    const behindThePage = [...(isOracle ? oraclePagePartsOf(roundKey, topicGate.serve) : []), ...priorTexts];
    if (lxRows.length > 0) l2SheetText = roundOneWordList(owRows, lxRows, named, behindThePage);
  } else if (citedRefs.length > 0) {
    // The words are read for the verses that the rounds cite, not for those that only the page names.
    const inRounds = new Set(citedVerseList(priorTexts, isOracle));
    const wordRefs = citedRefs.filter(r => inRounds.has(`${r.book} ${r.chapter}:${r.verse}`));
    const owRows = transports.db.readOriginalWords ? await transports.db.readOriginalWords(wordRefs) : [];
    // Wall 18949 D: the list is cut at its cap, so the words of the Oracle's own marked reply come first.
    const replyStrongs = isOracle ? numbersOfMarkedReplies(cp.arsenal_raw?.conclusions_text || '', priorTexts) : [];
    const proseStrongs = [...new Set([...replyStrongs, ...pageStrongs, ...extractStrongsFromTexts(priorTexts)])];
    const allStrongsSet = new Set<string>(proseStrongs);
    for (const w of owRows) {
      const sn = String(w?.strongs_number || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
      if (sn) allStrongsSet.add(sn);
    }
    const allStrongs = [...allStrongsSet];
    const lxRows =
      allStrongs.length && transports.db.readLexiconWords
        ? await transports.db.readLexiconWords(allStrongs)
        : [];
    if (owRows.length || lxRows.length) {
      l2SheetText = formatL2Sheet(owRows, lxRows, proseStrongs);
    }
  }

  // P0-1: Compute ALL Round 3 & Round 4 system-computed extras (PV, CV, PRESSES, G1DECL, G1CL, OPEN, OWB, OWN, OGRB, OCB2, MDG)
  const { extras, presses, grants } = computeRoundPromptExtras(
    roundKey,
    cp.rounds,
    initPrompts.csys,
    isOracle,
    cp.mid_debate_grants,
  );

  // Draft 11 Slice (c) C2 (`YOUR OPEN ENTRIES`): strictly gated behind default-OFF
  // `enabled && debatersEntriesEnabled && readingsEnabled && concedeByCountEnabled` (c1)
  // for Rounds 3 & 4 ONLY (`D3`, `C3`, `D4`, `C4`).
  // Strictly own-side OPEN entries only; zero opponent entries, zero corpus rows.
  const own = roundTextsOf(spec.side, cp.request[spec.side].profile);
  let openEntriesBlock = '';
  if (roundKey === 'D3' || roundKey === 'C3' || roundKey === 'D4' || roundKey === 'C4') {
    const btdCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
    if (isPhase2DebatersEntriesEffective(btdCfg)) {
      const sideUpper: BadTestimonySide = spec.side === 'defender' ? 'DEFENDER' : 'CHALLENGER';
      const roundNum: 3 | 4 = roundKey === 'D3' || roundKey === 'C3' ? 3 : 4;
      const kjvMap = new Map<string, string>();
      for (const row of sheetRows) {
        if (row && row.book && row.text) {
          kjvMap.set(`${row.book} ${row.chapter}:${row.verse}`, row.text);
        }
      }
      const ownOpenEntries = (cp.bad_testimony_dashboard?.phase2_ledger || []).filter(
        e => e.side === sideUpper && e.status === 'OPEN',
      );
      if (ownOpenEntries.length > 0 && transports.db.readVersesByRefs) {
        const missingRefs: VerseRef[] = [];
        const seenMissing = new Set<string>();
        for (const e of ownOpenEntries) {
          const cardText = `${e.card?.l1_verse || ''} ${e.card?.l3_support || ''}`;
          for (const ref of extractAllCanonicalKjvRefs(cardText)) {
            const key = `${ref.book} ${ref.chapter}:${ref.verse}`;
            if (!kjvMap.has(key) && !seenMissing.has(key)) {
              seenMissing.add(key);
              missingRefs.push({ book: ref.book, chapter: ref.chapter, verse: ref.verse });
            }
          }
        }
        if (missingRefs.length > 0) {
          const extraRows = await transports.db.readVersesByRefs(missingRefs);
          for (const row of extraRows) {
            if (row && row.book && row.text) {
              kjvMap.set(`${row.book} ${row.chapter}:${row.verse}`, row.text);
            }
          }
        }
      }
      const mergedL2Sheets: Record<string, string> = {
        ...(cp.l2_sheets || {}),
        ...(l2SheetText ? { [roundKey]: l2SheetText } : {}),
      };
      const lexMap = dedupServedLexiconSheet(mergedL2Sheets).map;
      openEntriesBlock = formatDebaterOpenEntriesBlock(
        cp.bad_testimony_dashboard,
        sideUpper,
        roundNum,
        kjvMap,
        lexMap,
        cp.rounds,
        nullKeystones(cp),
        own,
      );
    }
  }

  const rawUserPrompt = buildRoundUserPrompt({
    roundKey,
    topic: cp.request.topic,
    dpos: initPrompts.dpos,
    cpos: initPrompts.cpos,
    isOracle,
    isBioFatherTopic: topicGate.serve,
    rounds: cp.rounds,
    verseSheetText,
    l2SheetText,
    extras,
  });
  const userPrompt = openEntriesBlock
    ? applyPhase2DebaterRoundUserPrompt(rawUserPrompt, roundKey, openEntriesBlock)
    : rawUserPrompt;

  const standingPage = spec.side === 'defender' ? initPrompts.dsys : initPrompts.csys;
  const sysPrompt = isPhase2DebatersEntriesEffective(resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard))
    ? standingPageWithRules(standingPage, spec.side, cp.request[spec.side].profile, roundKey, ORACLE_OPERATOR_ANCHOR)
    : standingPage;

  // Provider-aware __ZH multi-turn history per side (non-system turns; trims overly long legacy histories cleanly)
  const hist = cp.conversation_history || { defender: [], challenger: [] };
  const rawSideHist = (spec.side === 'defender' ? hist.defender : hist.challenger).filter(
    m => m && m.role !== 'system' && typeof m.content === 'string',
  );
  const sideHist = rawSideHist.slice(-8);
  const debPostureEx =
    spec.side === 'defender'
      ? cp.debater_posture_exchanges?.defender
      : cp.debater_posture_exchanges?.challenger;
  const roundPostureWarnings = [...(cp.posture_warnings || [])];
  if (debPostureEx?.placed !== true) {
    recordRolePostureFallbackWarning(
      spec.side === 'defender' ? 'Defender' : 'Challenger',
      debPostureEx,
      seatCfg.api_model,
      roundPostureWarnings,
    );
  }
  const callMessages = injectDebaterPostureMessages(
    [
      { role: 'system', content: sysPrompt },
      ...sideHist,
      { role: 'user', content: userPrompt },
    ],
    debPostureEx,
    own.POSTURE,
  );

  if (isOracle) {
    const sum = await checkSentPage({
      messages: callMessages,
      ...oracleMatterOf(cp, roundKey as OracleRound, initPrompts, { verseSheet: verseSheetText, lexicalList: l2SheetText, extras }),
      openEntries: openEntriesBlock,
    });
    cp = { ...cp, prompt_lock: { sums: {}, ...cp.prompt_lock, sent: { round_key: roundKey, sha256: sum } } };
  }

  const maxTok = Math.max(Number(seatCfg.max_tokens || 0), 8192);
  const res = await transports.llm.call({
    stage: `ROUND_${roundKey}`,
    seat: seatCfg.seat,
    fam: seatCfg.fam,
    model: seatCfg.api_model,
    max_tokens: maxTok,
    cache_key: `${cp.run_token}:${spec.side}:${seatCfg.seat}`,
    conv_id: `${cp.run_token}:${spec.side}:${seatCfg.seat}`,
    messages: callMessages,
    stepDeadlineMs: roundStepDeadlineMs,
  });

  const callCosts = [
    ...cp.call_costs,
    toCallCostEntry(`ROUND_${roundKey}`, seatCfg.seat, seatCfg.api_model, res),
  ];

  const finalText = isOracle ? withoutMarkLines(res.text) : res.text;
  const oracleNamed = isOracle && namesTheOracle(finalText);
  let resendReasons: string[] = [];
  let laySuppressed = false;
  const nextSideHist = [...sideHist, { role: 'user', content: userPrompt }, { role: 'assistant', content: finalText }];

  const layCheck = runLayCheck(roundKey, finalText);
  const barCheck = runBarCheck(finalText, cp.rounds);
  const pinMisses = runPinCheck(roundKey, finalText, cp.rounds);
  const isTruncated = /\[TRUNCATED:/i.test(finalText);
  const roundAuditNotes: string[] = [];

  // P0-3/P0-4: LRF link-round format check on D3 & C3
  if (roundKey === 'D3' || roundKey === 'C3') {
    const lrf = checkLinkRoundFormat(finalText, roundKey === 'D3' ? 'D' : 'C');
    if (lrf.fault && lrf.audit_line) roundAuditNotes.push(lrf.audit_line);
  }

  // P0-3 + Wave C (v0.15.0) Targets 3 & 4: Oracle-only required-verse, synerchomai 4b,
  // CR3 premise-overreach, and Sight 1826 Luke 1:34/1:35 telemetry (strictly list-only: resend=false)
  const oraclePly = computeOraclePlyTelemetry(cp, roundKey, finalText, isOracle);
  const oracleReqTelemetry = oraclePly.oracleReqTelemetry;
  const cr3OverreachFindings = oraclePly.cr3OverreachFindings;
  const sight1826Findings = oraclePly.sight1826Findings;
  const d4UnaddressedCount = oraclePly.d4UnaddressedCount;
  if (oraclePly.telemetryNote) {
    roundAuditNotes.push(oraclePly.telemetryNote);
  }
  // Wave R (`BUG-TS15-11` / `DECISION-TS15-1`): symmetric list-only layer-form telemetry for BOTH sides
  const layerForm = auditLayerFormTelemetry(finalText);
  if (layerForm.multi_verse_l1_lines > 0 || layerForm.stacked_l1_lines > 0) {
    roundAuditNotes.push(
      `[AUDIT: LAYER FORM (${roundKey}, list-only) -- total_l1=${layerForm.total_l1_lines}; multi_verse_l1=${layerForm.multi_verse_l1_lines}; stacked_l1=${layerForm.stacked_l1_lines}; samples=${layerForm.samples.slice(0, 3).join(' | ')}]`,
    );
  }
  // Exercise extractUnquotedLayerFooting telemetry for Rev 50 parity
  const unquotedLayers = extractUnquotedLayerFooting(finalText);

  // P0-5: C3G (PRESS CHECK) & C4G (OPPONENT'S GRANTS CHECK)
  const c3g = roundKey === 'C3' && !isTruncated ? checkC3Presses(finalText, presses) : { pass: true, missing: [], unanswered: [], ok: [], conceded: [] };
  const c4g = roundKey === 'C4' && !isTruncated ? checkC4Grants(finalText, grants, cp.rounds) : { pass: true, section: true, missing: [], misquoted: [], ok: [] };
  const c4x = roundKey === 'C4' && !isTruncated && isOracle && closeContradictionsOn() ? closeContradictionsNote(finalText, grants) : null;
  // BUG-TS94-1 (Wall 22319, 2): when [DR2] (C2) or [CR3] (D3) carries PRESSED WITH entries while
  // the press-list reader finds 0 presses, return once to that debater naming the required heading.
  const pressListUnread: PressListLister | null =
    !isTruncated &&
    roundKey === 'C2' &&
    pressListHeadingOn('CHALLENGER') &&
    hasPressedWithEntries(finalText) &&
    buildPressedWitnessLedger({ DR2: finalText, CR3: '' }).entries.length === 0
      ? 'CHALLENGER'
      : !isTruncated &&
          roundKey === 'D3' &&
          pressListHeadingOn('DEFENDER') &&
          hasPressedWithEntries(finalText) &&
          buildPressedWitnessLedger({ DR2: '', CR3: finalText }).entries.length === 0
        ? 'DEFENDER'
        : null;
  // WALL-22341 #4 / WALL-22347: where an entry of Defender's [CR3] press list names no declared
  // Challenger link (neither at its head nor by C<number> outside quotes), return the round once.
  // PRESS_LIST_UNREAD always goes first; Challenger's [DR2] path is untouched.
  const cr3UnlinkedEntries: number[] =
    roundKey === 'D3' &&
    !isTruncated &&
    !pressListUnread &&
    cr3UnlinkedPressAskOnceOn()
      ? findUnlinkedCr3PremiseEntries({ ...cp.rounds, CR3: finalText })
      : [];

  if ((spec.hasGateB || oracleNamed) && !isTruncated) {
    // Wave K (`WALL-14925 P1` + `WALL-14956 N5`) + Wave X (`BUG-TS20-1`): promote `matt12425_joined_missing`
    // to a bounded 1-retry resend trigger on Oracle rounds R2, R3, and R4 on whichever side is Oracle
    // (`D2/D3/D4` when Defender is Oracle; `C2/C3/C4` when Challenger is Oracle; never R1, never Plain).
    // On Round 4 (`D4`/`C4`, closing statement), ONLY trigger the retry if Matthew 1:24 was ALREADY laid in
    // R1..R3 or already appears in the R4 draft so the retry never forces the close to introduce a new verse.
    const isCloseRound = roundKey === 'D4' || roundKey === 'C4';
    const r4AllowsMatt12425Retry =
      !isCloseRound ||
      extractVerseRefsFromTexts(
        [
          cp.rounds.CR1 || '',
          cp.rounds.DR1 || '',
          cp.rounds.CR2 || '',
          cp.rounds.DR2 || '',
          cp.rounds.CR3 || '',
          cp.rounds.DR3 || '',
          finalText,
        ],
        1000,
      ).some(r => r.book === 'Matthew' && r.chapter === 1 && r.verse === 24);
    const matt12425Resend =
      isOracle &&
      (roundKey === 'D2' ||
        roundKey === 'D3' ||
        roundKey === 'D4' ||
        roundKey === 'C2' ||
        roundKey === 'C3' ||
        roundKey === 'C4') &&
      r4AllowsMatt12425Retry &&
      oraclePly.matt12425JoinedFindings.length > 0;
    // Wave BI (`v0.72.0`, `BUG-TS57-6`): bounded 1-retry on Oracle `D3` (mirroring `D2B`'s
    // 1-retry guard; never Plain, never Round 4 close) when `sight1826_missing > 0`,
    // `sight32_span_missing > 0`, or `req_missing > 0`, naming the exact missing witnesses.
    const d3Sight32SpanMissing = oraclePly.sight32SpanFindings.filter(f => f.missing_refs.length > 0);
    const d3ReqMissing = oraclePly.oracleReqTelemetry?.findings || [];
    const d3OracleWitnessResend =
      isOracle &&
      roundKey === 'D3' &&
      (oraclePly.sight1826Findings.length > 0 ||
        d3Sight32SpanMissing.length > 0 ||
        d3ReqMissing.length > 0);
    const gate = evaluateDebaterResendGate({
      bar_pass: barCheck.pass,
      lay_flagged: layCheck.flagged,
      lay_check: {
        ...layCheck,
        unquoted_layers: unquotedLayers,
        oracle_req: oracleReqTelemetry,
        cr3_overreach: cr3OverreachFindings,
        sight1826: sight1826Findings,
        matt12425_joined: oraclePly.matt12425JoinedFindings,
      },
      layb_resend: cp.flags.layb_resend,
      pin_count: pinMisses.length,
      unaddressed_count: d4UnaddressedCount,
      ply_flagged: Boolean(oracleReqTelemetry?.resend),
      ply_resend: cp.flags.ply_resend,
      matt12425_joined_missing: matt12425Resend,
      d3_oracle_witness_missing: d3OracleWitnessResend,
      oracle_named: oracleNamed,
      name_only: !spec.hasGateB,
    });
    resendReasons = [
      ...gate.reasons,
      ...(!c3g.pass ? ['C3G'] : []),
      ...(!c4g.pass ? ['C4G'] : []),
      ...(c4x ? ['C4X'] : []),
      ...(pressListUnread ? ['PRESS_LIST_UNREAD'] : []),
      ...(cr3UnlinkedEntries.length > 0 ? ['CR3_UNLINKED_PRESS'] : []),
    ];
    laySuppressed = gate.lay_only_suppressed;

    if (gate.resend || !c3g.pass || !c4g.pass || c4x || pressListUnread || cr3UnlinkedEntries.length > 0) {
      const retryNoteParts: string[] = [];
      if (oracleNamed) retryNoteParts.push(ownText(own, 'NOTE_NAME'));
      if (gate.reasons.includes('BAR')) {
        retryNoteParts.push(
          setIn(own.NOTE_BARRED, { HITS: barCheck.hits.map(h => `${h.move_name}: ${h.sentence.slice(0, 120)}`).join('; ') }),
        );
      }
      if (gate.reasons.includes('MATT12425_JOINED')) {
        const blockList = oraclePly.matt12425JoinedFindings
          .flatMap(f => f.answering_blocks)
          .join('; ');
        retryNoteParts.push(
          setIn(ownText(own, 'NOTE_MATTHEW_1_24_25'), { BLOCKS: blockList || 'Matthew 1:18/1:25' }),
        );
      }
      if (gate.reasons.includes('D3_ORACLE_WITNESS')) {
        const missingDetails: string[] = [];
        if (oraclePly.sight1826Findings.length > 0) {
          const s1826Refs = [
            ...new Set(oraclePly.sight1826Findings.flatMap(f => f.missing_refs || [])),
          ];
          if (s1826Refs.length > 0) {
            missingDetails.push(`promised-son / Luke 1:34-37 witnesses: ${s1826Refs.join(', ')}`);
          }
          if (oraclePly.sight1826Findings.some(f => !f.paired_luke134_135)) {
            missingDetails.push('keep Luke 1:34 and Luke 1:35 paired in one ANSWER block');
          }
        }
        if (d3Sight32SpanMissing.length > 0) {
          const s32Refs = [...new Set(d3Sight32SpanMissing.flatMap(f => f.missing_refs || []))];
          if (s32Refs.length > 0) {
            missingDetails.push(`narrative span / sequence witnesses: ${s32Refs.join(', ')}`);
          }
        }
        if (d3ReqMissing.length > 0) {
          const reqParts = d3ReqMissing.map(f => `${f.ref} missing ${f.missing.join(', ')}`);
          missingDetails.push(`pressed-verse required witnesses: ${reqParts.join('; ')}`);
        }
        retryNoteParts.push(
          setIn(ownText(own, 'NOTE_WITNESS'), { MISSING: missingDetails.join(' | ') || 'missing required witnesses' }),
        );
      }
      if (gate.reasons.includes('LAYB')) {
        const without = layCheck.missing_blocks;
        retryNoteParts.push(
          own.NOTE_LAYERS + (without.length > 0 ? setIn(own.NOTE_LAYERS_MISSING, { BLOCKS: without.map(b => `"${b}"`).join('; ') }) : ''),
        );
      }
      if (pinMisses.length) {
        retryNoteParts.push(setIn(roundKey === 'C3' ? ownText(own, 'NOTE_PIN_ROUND_3') : own.NOTE_PIN, { MISSES: pinMisses.join('; ') }));
      }
      if (!c3g.pass) {
        const missSet = new Set([...c3g.missing, ...c3g.unanswered]);
        retryNoteParts.push(
          setIn(ownText(own, 'NOTE_PRESS'), {
            FAULTS:
              (c3g.missing.length ? setIn(ownText(own, 'NOTE_PRESS_MISSING'), { IDS: c3g.missing.join(', ') }) : '') +
              (c3g.unanswered.length ? setIn(ownText(own, 'NOTE_PRESS_UNANSWERED'), { IDS: c3g.unanswered.join(', ') }) : ''),
            PRESSES: presses
              .filter(p => missSet.has(p.id))
              .map(p => `${p.id} (LINK ${p.n}) ${p.ref} -- MEANS: "${p.means}"`)
              .join('\n'),
          }),
        );
      }
      if (!c4g.pass) {
        // A wrong quotation is named as well as a missing line, and its line is given (Wall 19744 A 5).
        const misquotedIds = c4g.misquoted.map(m => m.match(/^G\d+/)?.[0] ?? m);
        const want = new Set([...c4g.missing, ...misquotedIds]);
        const wanted = grants.filter(g => want.has(`G${g.g}`)).map(g => `G${g.g} [${g.round}] "${g.text}"`);
        retryNoteParts.push(
          setIn(ownText(own, 'NOTE_GRANTS'), {
            FAULTS:
              (c4g.section ? '' : ownText(own, 'NOTE_GRANTS_NO_SECTION')) +
              (c4g.missing.length ? setIn(ownText(own, 'NOTE_GRANTS_MISSING'), { IDS: c4g.missing.join(', ') }) : '') +
              (misquotedIds.length ? setIn(ownText(own, 'NOTE_GRANTS_MISQUOTED'), { IDS: misquotedIds.join(', ') }) : ''),
          }) +
            (wanted.length ? `:\n${wanted.join('\n')}` : '.'),
        );
      }
      if (c4x) retryNoteParts.push(c4x);
      if (pressListUnread) retryNoteParts.push(pressListUnreadReturnNote(pressListUnread));
      if (cr3UnlinkedEntries.length > 0) retryNoteParts.push(cr3UnlinkedPressReturnNote(cr3UnlinkedEntries));
      retryNoteParts.push([own.REISSUE_ROUND_1, own.REISSUE_ROUND_2, own.REISSUE_ROUND_3, own.REISSUE_ROUND_4][Number(roundKey[1]) - 1]);
      const retryUserMsg = {
        role: 'user',
        content: retryNoteParts.join('\n\n') || `Correct violations (${resendReasons.join(', ')}) in round ${roundKey} and reissue cleanly.`,
      };
      const pendingRetry: PendingRoundRetry = {
        round_key: roundKey,
        side: spec.side,
        map_key: spec.mapKey,
        next_stage: spec.nextStage,
        first_text: finalText,
        retry_user_msg: retryUserMsg,
        call_messages: callMessages,
        side_hist: sideHist,
        user_prompt: userPrompt,
        resend_reasons: resendReasons,
        lay_suppressed: laySuppressed,
        lay_check: layCheck,
        bar_check: barCheck,
        pin_misses: pinMisses,
        sheet_rows: sheetRows,
        l2_sheet_text: l2SheetText,
      };
      const prevEnfForRetry = cp.enforcer_state || {
        cec_log: [],
        jcc_log: [],
        acx_log: [],
        press_checks: [],
        m524_vq: [],
        sb_items: [],
        alt_tried: [],
        drv_removed: [],
        review_notes: [],
      };
      // Checkpoint and yield to dedicated ROUND_<key>B stage so no single invocation runs two LLM calls.
      return {
        ...cp,
        enforcer_state: roundAuditNotes.length
          ? { ...prevEnfForRetry, review_notes: [...prevEnfForRetry.review_notes, ...roundAuditNotes] }
          : cp.enforcer_state,
        ...(roundPostureWarnings.length > 0 ? { posture_warnings: roundPostureWarnings } : {}),
        call_costs: callCosts,
        pending_round_retry: pendingRetry,
        stage_cursor: `ROUND_${roundKey}B` as StageId,
      };
    }
  }

  const rounds = { ...cp.rounds, [spec.mapKey]: finalText };
  const verseSheets = { ...cp.verse_sheets, [roundKey]: sheetRows };
  const l2Sheets = { ...(cp.l2_sheets || {}), ...(l2SheetText ? { [roundKey]: l2SheetText } : {}) };
  const roundRecords: RoundRecord[] = [
    ...cp.round_records,
    {
      round_key: roundKey,
      side: spec.side,
      text: finalText,
      retried: false,
      resend_reasons: resendReasons,
      lay_only_suppressed: laySuppressed,
      lay_check: layCheck,
      bar_check: barCheck,
      pin_check: pinMisses,
    },
  ];

  const updatedHist = {
    defender: spec.side === 'defender' ? nextSideHist : hist.defender,
    challenger: spec.side === 'challenger' ? nextSideHist : hist.challenger,
    defender_opening_user: roundKey === 'D1' ? userPrompt : hist.defender_opening_user,
    challenger_opening_user: roundKey === 'C1' ? userPrompt : hist.challenger_opening_user,
  };

  const prevEnfState = cp.enforcer_state || {
    cec_log: [],
    jcc_log: [],
    acx_log: [],
    press_checks: [],
    m524_vq: [],
    sb_items: [],
    alt_tried: [],
    drv_removed: [],
    review_notes: [],
  };

  return {
    ...cp,
    rounds,
    verse_sheets: verseSheets,
    l2_sheets: l2Sheets,
    round_records: roundRecords,
    conversation_history: updatedHist,
    enforcer_state: roundAuditNotes.length
      ? { ...prevEnfState, review_notes: [...prevEnfState.review_notes, ...roundAuditNotes] }
      : cp.enforcer_state,
    ...(topicGateLogEntry ? { enforcer_log: [...(cp.enforcer_log || []), topicGateLogEntry] } : {}),
    ...(roundPostureWarnings.length > 0 ? { posture_warnings: roundPostureWarnings } : {}),
    call_costs: callCosts,
    pending_round_retry: null,
    stage_cursor: spec.nextStage,
  };
}

export function cr3UnlinkedPressAskOnceOn(env?: Record<string, string | undefined>): boolean {
  const src = env ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return /^(?:1|true|yes|on)$/i.test(String(src?.CR3_UNLINKED_PRESS_ASK_ONCE_ENABLED ?? '').trim());
}

/**
 * WALL-22341 #4 / WALL-22347: returns the ascending list of numbered entries in Defender's [CR3]
 * press list that carry proven pressed verses yet name no declared Challenger link (neither at
 * their head via `LINK <n>:` / `LINK C<n>:` / `LINK CK:` / `LINK none:` / bare `C<n>` / `CK`,
 * nor by a declared `C<number>` / `CK` / `challenger's LINK <n>` outside quotes).
 * Returns `[]` whenever [DR1] declares no Challenger chain (`chalLinks.length === 0`).
 */
export function findUnlinkedCr3PremiseEntries(
  rounds: Record<string, string | null | undefined>,
): number[] {
  const dr1 = String(rounds.DR1 || '');
  const cr3 = String(rounds.CR3 || '');
  if (!dr1.trim() || !cr3.trim()) return [];
  const dr1Chain = parseDeclaredChainSection(dr1, 'C', 'CHALLENGER');
  if (dr1Chain.links.length === 0) return [];

  const chalIdSet = new Set(dr1Chain.links.map(l => l.id.toUpperCase()));
  const laterRounds = ['CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4']
    .map(k => String(rounds[k] || ''))
    .filter(t => t.trim());
  const frozen =
    frozenKeystoneEnabled() &&
    (laterRounds.length === 0 || laterRounds.some(t => /\bMY\s+KEYSTONE,?\s+AS\s+DECLARED\b/i.test(t)));
  if (dr1Chain.trailingConclusion && !frozen) {
    chalIdSet.add('CK');
  }

  const pwl = buildPressedWitnessLedger(rounds);
  const chalProven = pwl.entries.filter(
    e =>
      e.side === 'CHALLENGER' &&
      (e.status === 'PROVEN' || e.status === 'PROVEN BY REFERENCE') &&
      !e.over_cap,
  );
  if (chalProven.length === 0) return [];

  const seenPremise = new Set<number>();
  const unnamed: number[] = [];
  for (const e of chalProven) {
    if (seenPremise.has(e.premise)) continue;
    seenPremise.add(e.premise);
    const linkRawUp = String(e.link_raw || '').trim().toUpperCase();
    if (linkRawUp) continue;
    if (findExplicitChallengerLinkInPremiseHeader(e.premise_header || '', chalIdSet)) continue;
    unnamed.push(e.premise);
  }
  return unnamed.sort((a, b) => a - b);
}

/** Exact letter-for-letter return words of WALL-22347 2(a) (singular and plural). */
export function cr3UnlinkedPressReturnNote(entryNums: number[]): string {
  const nums = [...new Set(entryNums)].sort((a, b) => a - b);
  const head =
    nums.length === 1
      ? `Entry ${nums[0]} names no link.`
      : `Entries ${nums.join(', ')} name no link.`;
  return (
    `${head} After its number, begin each entry with LINK C<number>: for the Challenger's link it presses, ` +
    `or LINK none: when it presses no link. Change nothing else in the list.`
  );
}

function measureCr3PressList(
  cr3Text: string,
  baseRounds: Record<string, string | null | undefined>,
): {
  rawEntries: number;
  distinctPremises: number;
  distinctProvenPremises: number;
  totalVerses: number;
  provenVerses: number;
} {
  const rawEntries = extractPremiseChunks(cr3Text, 'CHALLENGER').length;
  const pwl = buildPressedWitnessLedger({ ...baseRounds, CR3: cr3Text });
  const chalAll = pwl.entries.filter(e => e.side === 'CHALLENGER' && !e.over_cap);
  const chalProven = chalAll.filter(e => e.status === 'PROVEN' || e.status === 'PROVEN BY REFERENCE');
  return {
    rawEntries,
    distinctPremises: new Set(chalAll.map(e => e.premise)).size,
    distinctProvenPremises: new Set(chalProven.map(e => e.premise)).size,
    totalVerses: chalAll.length,
    provenVerses: chalProven.length,
  };
}

/**
 * WALL-22336 B 2 / WALL-22347 2(b): a returned [CR3] press list with fewer entries or fewer
 * pressed verses than the first is not taken; the original press list stands whole, while any
 * co-occurring mended Defender `LINK 1..N` blocks above it in `ROUND_D3B` are preserved.
 */
export function guardCr3PressListNotShrunk(
  firstText: string,
  retryText: string,
  baseRounds: Record<string, string | null | undefined>,
): { text: string; preserved: boolean; reason: string | null } {
  const first = String(firstText || '');
  const retry = String(retryText || '');
  const f = measureCr3PressList(first, baseRounds);
  const r = measureCr3PressList(retry, baseRounds);
  const shrunk =
    r.rawEntries < f.rawEntries ||
    r.distinctPremises < f.distinctPremises ||
    r.distinctProvenPremises < f.distinctProvenPremises ||
    r.totalVerses < f.totalVerses ||
    r.provenVerses < f.provenVerses;
  if (!shrunk) {
    return { text: retry, preserved: false, reason: null };
  }
  const firstChalIdx = findPressListHeadingIndex(first, 'DEFENDER', 'first');
  const retryChalIdx = findPressListHeadingIndex(retry, 'DEFENDER', 'first');
  const reason =
    `ROUND_D3B press list shrank (entries ${r.rawEntries}/${f.rawEntries}, ` +
    `premises ${r.distinctPremises}/${f.distinctPremises}, ` +
    `verses ${r.totalVerses}/${f.totalVerses}, proven ${r.provenVerses}/${f.provenVerses}); ` +
    `keeping first press list`;
  if (firstChalIdx >= 0 && retryChalIdx >= 0) {
    const retryPrefix = retry.slice(0, retryChalIdx).trim();
    const firstPressList = first.slice(firstChalIdx).trim();
    const merged = retryPrefix ? `${retryPrefix}\n\n${firstPressList}` : firstPressList;
    return { text: merged, preserved: true, reason };
  }
  return { text: first, preserved: true, reason };
}

export interface RetryRoundGuardResult {
  text: string;
  preserved: boolean;
  reason: string | null;
  first_links: number;
  retry_links: number;
}

const LINK_BLOCK_HEAD_RE =
  /^\s*(?:#+\s*)?(?:\*\*)?(?:(?:DEFENDER|CHALLENGER)\s+)?LINK\s+(\d+)\b/gim;
const ANSWERS_PRESSES_HEAD_RE = /(?:^|\n)[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*|__)?ANSWERS?\s+TO\s+(?:THE\s+)?PRESSES\b/i;

function countDistinctLinkBlocks(text: string): number {
  const nums = new Set<string>();
  const s = String(text || '');
  LINK_BLOCK_HEAD_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = LINK_BLOCK_HEAD_RE.exec(s)) !== null) {
    nums.add(m[1]);
  }
  return nums.size;
}

/**
 * NEW-TS2-1 (`ROUND_D3B` / `ROUND_C3B` Link-Preservation Guard):
 * Prevents a `*B` retry reply from wiping valid `LINK 1..N` answer blocks (or
 * `CHALLENGER'S UNSUPPORTED-L4 PREMISES` on `D3`) when a model answers a retry
 * note with only a partial section (Run TS2 `ODV1-mxcfzigv-32uyyl4x` `ROUND_D3B`).
 */
export function guardRetryRoundReplacement(
  roundKey: RoundKey,
  firstText: string,
  retryText: string,
): RetryRoundGuardResult {
  const first = String(firstText || '');
  const retry = String(retryText || '');
  const firstLinks = countDistinctLinkBlocks(first);
  const retryLinks = countDistinctLinkBlocks(retry);

  if (!retry.trim()) {
    return {
      text: first,
      preserved: true,
      reason: `ROUND_${roundKey}B returned empty text; preserving first draft`,
      first_links: firstLinks,
      retry_links: retryLinks,
    };
  }

  if (roundKey === 'D3') {
    const firstChalIdx = findPressListHeadingIndex(first, 'DEFENDER', 'first');
    const retryChalIdx = findPressListHeadingIndex(retry, 'DEFENDER', 'first');
    const firstHasChal = firstChalIdx >= 0;
    const retryHasChal = retryChalIdx >= 0;

    if (firstLinks >= 1 && retryLinks === 0 && retryHasChal) {
      const preservedLinkPrefix = (firstChalIdx > 0 ? first.slice(0, firstChalIdx) : first).trim();
      return {
        text: `${preservedLinkPrefix}\n\n${retry.trim()}`,
        preserved: true,
        reason: `ROUND_D3B omitted all ${firstLinks} Defender LINK block(s); merged preserved LINK 1..${firstLinks} from first draft with retry CHALLENGER'S UNSUPPORTED-L4 PREMISES`,
        first_links: firstLinks,
        retry_links: retryLinks,
      };
    }

    if (firstLinks >= 1 && (retryLinks === 0 || (firstLinks >= 2 && retryLinks < firstLinks))) {
      return {
        text: first,
        preserved: true,
        reason: `ROUND_D3B dropped Defender LINK blocks (${retryLinks}/${firstLinks}); preserving first draft for BAR.strike`,
        first_links: firstLinks,
        retry_links: retryLinks,
      };
    }

    if (firstHasChal && !retryHasChal) {
      const preservedChal = firstChalIdx >= 0 ? first.slice(firstChalIdx).trim() : '';
      if (preservedChal) {
        return {
          text: `${retry.trim()}\n\n${preservedChal}`,
          preserved: true,
          reason: "ROUND_D3B omitted CHALLENGER'S UNSUPPORTED-L4 PREMISES; appended preserved section from first draft",
          first_links: firstLinks,
          retry_links: retryLinks,
        };
      }
    }
  } else if (roundKey === 'C2') {
    // Wave Y v2 (`GAP-RETRY-1`): preserve Challenger Round 2 `UNSUPPORTED-L4 PREMISES` if a `C2B` retry drops it.
    const firstUnsupIdx = findPressListHeadingIndex(first, 'CHALLENGER', 'first');
    const retryUnsupIdx = findPressListHeadingIndex(retry, 'CHALLENGER', 'first');
    if (firstUnsupIdx >= 0 && retryUnsupIdx < 0) {
      const preservedUnsup = first.slice(firstUnsupIdx).trim();
      if (preservedUnsup) {
        return {
          text: `${retry.trim()}\n\n${preservedUnsup}`,
          preserved: true,
          reason: 'ROUND_C2B omitted UNSUPPORTED-L4 PREMISES; appended preserved section from first draft',
          first_links: firstLinks,
          retry_links: retryLinks,
        };
      }
    }
  } else if (roundKey === 'C3') {
    const firstHasAns = ANSWERS_PRESSES_HEAD_RE.test(first);
    const retryHasAns = ANSWERS_PRESSES_HEAD_RE.test(retry);
    // Wave Y v2 (`GAP-RETRY-1`): if `C3B` emitted ONLY `Answers to the presses` (0 LINK blocks),
    // merge the preserved LINK prefix from attempt 1 with retry's `Answers to the presses` (parity with D3B).
    if (firstLinks >= 1 && retryLinks === 0 && retryHasAns) {
      const ansIdx = first.search(ANSWERS_PRESSES_HEAD_RE);
      const preservedLinkPrefix = (ansIdx > 0 ? first.slice(0, ansIdx) : first).trim();
      return {
        text: `${preservedLinkPrefix}\n\n${retry.trim()}`,
        preserved: true,
        reason: `ROUND_C3B omitted all ${firstLinks} Challenger LINK block(s); merged preserved LINK 1..${firstLinks} from first draft with retry Answers to the presses`,
        first_links: firstLinks,
        retry_links: retryLinks,
      };
    }
    if (firstLinks >= 1 && (retryLinks === 0 || (firstLinks >= 2 && retryLinks < firstLinks))) {
      return {
        text: first,
        preserved: true,
        reason: `ROUND_C3B dropped Challenger LINK blocks (${retryLinks}/${firstLinks}); preserving first draft for BAR.strike`,
        first_links: firstLinks,
        retry_links: retryLinks,
      };
    }
    // Wave Y v2 (`GAP-RETRY-1`): if `C3B` preserved LINK blocks but dropped `Answers to the presses`, append preserved section.
    if (firstHasAns && !retryHasAns) {
      const ansIdx = first.search(ANSWERS_PRESSES_HEAD_RE);
      const preservedAns = ansIdx >= 0 ? first.slice(ansIdx).trim() : '';
      if (preservedAns) {
        return {
          text: `${retry.trim()}\n\n${preservedAns}`,
          preserved: true,
          reason: 'ROUND_C3B omitted Answers to the presses; appended preserved section from first draft',
          first_links: firstLinks,
          retry_links: retryLinks,
        };
      }
    }
  } else if (roundKey === 'C4' && closeReturnGuardOn()) {
    const lost = lostInReturnedClose(first, retry);
    if (lost) {
      return {
        text: first,
        preserved: true,
        reason: `ROUND_C4B lost part of the Closing Statement (${lost}); preserving first draft`,
        first_links: firstLinks,
        retry_links: retryLinks,
      };
    }
  }

  return {
    text: retry,
    preserved: false,
    reason: null,
    first_links: firstLinks,
    retry_links: retryLinks,
  };
}

/**
 * Dedicated checkpointed `*B` retry stage (`ROUND_D1B..ROUND_C4B`).
 * Executes ONLY the single retry LLM call, applies NEW-TS2-1 LINK preservation guard,
 * and runs post-retry `BAR.strike` so no serverless invocation ever stacks two
 * long-running LLM calls in one wall-clock budget.
 */
export async function stageSingleRoundRetry(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  roundKey: RoundKey,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error(`ROUND_${roundKey}B: seats not resolved`);
  const pending = cp.pending_round_retry;
  if (!pending || pending.round_key !== roundKey) {
    throw new Error(
      `ROUND_${roundKey}B: missing or mismatched pending_round_retry (got ${pending ? pending.round_key : 'null'})`,
    );
  }

  const seatCfg = pending.side === 'defender' ? cp.seats.defender : cp.seats.challenger;
  const maxTok = Math.max(Number(seatCfg.max_tokens || 0), 8192);
  const retryDebPostureEx =
    pending.side === 'defender'
      ? cp.debater_posture_exchanges?.defender
      : cp.debater_posture_exchanges?.challenger;
  const retryPostureWarnings = [...(cp.posture_warnings || [])];
  if (retryDebPostureEx?.placed !== true) {
    recordRolePostureFallbackWarning(
      pending.side === 'defender' ? 'Defender' : 'Challenger',
      retryDebPostureEx,
      seatCfg.api_model,
      retryPostureWarnings,
    );
  }
  const baseCallMessages = injectDebaterPostureMessages(pending.call_messages, retryDebPostureEx, addedTextsOf(pending.side, cp.request[pending.side].profile).POSTURE);
  if (cp.arsenal?.oracle_side === pending.side) await checkSentAgain(cp.prompt_lock, roundKey, baseCallMessages);
  const retryMsgs = [
    ...baseCallMessages,
    { role: 'assistant', content: pending.first_text },
    pending.retry_user_msg,
  ];

  const retryRes = await transports.llm.call({
    stage: `ROUND_${roundKey}B`,
    seat: seatCfg.seat,
    fam: seatCfg.fam,
    model: seatCfg.api_model,
    max_tokens: maxTok,
    cache_key: `${cp.run_token}:${pending.side}:${seatCfg.seat}`,
    conv_id: `${cp.run_token}:${pending.side}:${seatCfg.seat}`,
    messages: retryMsgs,
    stepDeadlineMs: Date.now() + ROUND_STEP_DEADLINE_MS,
  });

  const guarded = guardRetryRoundReplacement(roundKey, pending.first_text, retryRes.text);
  if (guarded.preserved && guarded.reason) {
    console.warn(`[debate-engine-ts] ${guarded.reason}`);
  }
  let retryTextAfterGuards = guarded.text;
  if (
    roundKey === 'D3' &&
    cr3UnlinkedPressAskOnceOn() &&
    pending.resend_reasons.includes('CR3_UNLINKED_PRESS')
  ) {
    const pressGuard = guardCr3PressListNotShrunk(pending.first_text, retryTextAfterGuards, cp.rounds);
    if (pressGuard.preserved && pressGuard.reason) {
      console.warn(`[debate-engine-ts] ${pressGuard.reason}`);
    }
    retryTextAfterGuards = pressGuard.text;
  }
  const ownText = (t: string): string => (cp.arsenal?.oracle_side === pending.side ? withoutMarkLines(t) : t);
  let finalText = ownText(retryTextAfterGuards);
  const callCosts = [
    ...cp.call_costs,
    toCallCostEntry(`ROUND_${roundKey}B`, seatCfg.seat, seatCfg.api_model, retryRes),
  ];

  // Strike any remaining unfixed barred moves after *B retry (`BAR.strike`)
  const postBar = runBarCheck(finalText, cp.rounds);
  if (!postBar.pass && ROUND_SPECS.find(r => r.key === roundKey)?.hasGateB) {
    for (const h of postBar.hits) {
      if (h.sentence && finalText.includes(h.sentence)) {
        finalText = finalText.replace(h.sentence, BAR_MARK);
      }
    }
  }

  // BUG-TS94-1 (Wall 22319, 2): if after the single return [DR2] or [CR3] STILL holds PRESSED WITH
  // entries while the press-list reader finds 0 presses, stop the debate before later rounds and judges.
  if (
    roundKey === 'C2' &&
    pressListHeadingOn('CHALLENGER') &&
    hasPressedWithEntries(finalText) &&
    buildPressedWitnessLedger({ DR2: finalText, CR3: '' }).entries.length === 0
  ) {
    throw new Error(pressListUnreadStopMessage('CHALLENGER'));
  }
  if (
    roundKey === 'D3' &&
    pressListHeadingOn('DEFENDER') &&
    hasPressedWithEntries(finalText) &&
    buildPressedWitnessLedger({ DR2: '', CR3: finalText }).entries.length === 0
  ) {
    throw new Error(pressListUnreadStopMessage('DEFENDER'));
  }

  const hist = cp.conversation_history || { defender: [], challenger: [] };
  const nextSideHist = [
    ...pending.side_hist,
    { role: 'user', content: pending.user_prompt },
    { role: 'assistant', content: finalText },
  ];
  const updatedHist = {
    defender: pending.side === 'defender' ? nextSideHist : hist.defender,
    challenger: pending.side === 'challenger' ? nextSideHist : hist.challenger,
    defender_opening_user: roundKey === 'D1' ? pending.user_prompt : hist.defender_opening_user,
    challenger_opening_user: roundKey === 'C1' ? pending.user_prompt : hist.challenger_opening_user,
  };

  const rounds = { ...cp.rounds, [pending.map_key]: finalText };
  const verseSheets = { ...cp.verse_sheets, [roundKey]: pending.sheet_rows };
  const l2Sheets = {
    ...(cp.l2_sheets || {}),
    ...(pending.l2_sheet_text ? { [roundKey]: pending.l2_sheet_text } : {}),
  };
  const roundRecords: RoundRecord[] = [
    ...cp.round_records,
    {
      round_key: roundKey,
      side: pending.side,
      text: finalText,
      retried: true,
      resend_reasons: pending.resend_reasons,
      lay_only_suppressed: pending.lay_suppressed,
      lay_check: pending.lay_check,
      bar_check: pending.bar_check,
      pin_check: pending.pin_misses,
      c3g_retried: pending.resend_reasons.includes('C3G'),
      c4g_retried: pending.resend_reasons.includes('C4G'),
    },
  ];

  // Re-evaluate C3G / C4G after retry (matching live X2 C3G Extract / X2 C4G Extract)
  // Wave E (`BUG-TS6-3`): also re-run ORACLE PLY TELEMETRY on retried Defender rounds (`D1B`/`D3B`/`D4B`)
  // so retried rounds never drop `sight32_span_missing` / `synerchomai_4b` / `sight1826_missing` notes.
  const postRetryNotes: string[] = [...(cp.enforcer_state?.review_notes || [])];
  // Wave L (`BUG-TS9-SI-FP` / retry provenance): persist every retried round's trigger reasons
  // directly into `review_notes` (`D1B..D4B`, `C1B..C4B`).
  const retryReasonsCsv =
    Array.isArray(pending.resend_reasons) && pending.resend_reasons.length > 0
      ? pending.resend_reasons.join(',')
      : 'unspecified';
  postRetryNotes.push(`[AUDIT: ROUND RETRY (${roundKey}B) -- reasons=${retryReasonsCsv}]`);
  // Wave X (`BUG-TS20-1`): determine `retryIsOracle` strictly from `cp.arsenal?.oracle_side === pending.side`
  // (falling back to the side's own profile when `oracle_side` is unset in minimal unit mocks) so
  // Plain Defender retries (`D3B`/`D4B`) NEVER fire `ORACLE PLY TELEMETRY` on side-swap runs, while
  // Oracle Challenger retries (`C1B..C4B`) DO receive post-retry telemetry.
  const retryIsOracle =
    cp.arsenal?.oracle_side != null
      ? cp.arsenal.oracle_side === pending.side
      : pending.side === 'defender'
        ? cp.request.defender.profile === 'oracle' || cp.request.defender.profile === 'oracle_full'
        : cp.request.challenger.profile === 'oracle' || cp.request.challenger.profile === 'oracle_full';
  if (retryIsOracle) {
    // Wave E v3 (`WALL-14792 Note (c)`) + Wave L (`WALL-14960 L1`): broaden `priorPrefix` match
    // so both `(D3, list-only)` and `(D2, 1-retry on ...; other checks list-only)` get marked superseded.
    const priorPrefix = `[AUDIT: ORACLE PLY TELEMETRY (${roundKey}, `;
    for (let ni = 0; ni < postRetryNotes.length; ni++) {
      if (postRetryNotes[ni].startsWith(priorPrefix)) {
        postRetryNotes[ni] =
          `[AUDIT: ORACLE PLY TELEMETRY (${roundKey} initial, superseded by ${roundKey}B, ` +
          postRetryNotes[ni].slice(priorPrefix.length);
      }
    }
    if (namesTheOracle(finalText)) {
      postRetryNotes.push(`[AUDIT: ORACLE NAME (${roundKey}B) -- the round still names the Oracle after one return]`);
    }
    const postPly = computeOraclePlyTelemetry(cp, roundKey, finalText, true, `${roundKey}B, post-retry`);
    if (postPly.telemetryNote) {
      postRetryNotes.push(postPly.telemetryNote);
    }
  }
  // Wave R (`BUG-TS15-11` / `DECISION-TS15-1`): symmetric list-only layer-form telemetry on retried rounds
  const retryLayerForm = auditLayerFormTelemetry(finalText);
  if (retryLayerForm.multi_verse_l1_lines > 0 || retryLayerForm.stacked_l1_lines > 0) {
    postRetryNotes.push(
      `[AUDIT: LAYER FORM (${roundKey}B, post-retry, list-only) -- total_l1=${retryLayerForm.total_l1_lines}; multi_verse_l1=${retryLayerForm.multi_verse_l1_lines}; stacked_l1=${retryLayerForm.stacked_l1_lines}; samples=${retryLayerForm.samples.slice(0, 3).join(' | ')}]`,
    );
  }
  if (roundKey === 'C3') {
    const postPresses = harvestPressesWithMeans(cp.rounds.CR3 || '');
    const postC3g = checkC3Presses(finalText, postPresses);
    if (!postC3g.pass) {
      postRetryNotes.push(
        `[AUDIT: C3G POST-RETRY -- missing=${postC3g.missing.join(',') || 'none'}; unanswered=${postC3g.unanswered.join(',') || 'none'}]`,
      );
    }
  } else if (roundKey === 'C4') {
    const postGrants = harvestSideGrants([
      ['CR1', cp.rounds.CR1],
      ['CR2', cp.rounds.CR2],
      ['CR3', cp.rounds.CR3],
      ['CR4', cp.rounds.CR4],
    ]);
    let postC4g = checkC4Grants(finalText, postGrants, cp.rounds);
    // Wave AA v2 (`BUG-TS23-7` / Claude `WALL-15483 F6` -- ZERO debater round rewrite):
    // If C4G still reports misquoted G<k> grant(s) after C4B retry, issue at most 1 bounded
    // targeted retry (`CLOSE_GRANT_RETRY`) back to the debater itself quoting the exact verbatim
    // harvested excerpt(s). If STILL misquoted after retry, leave the debater's round text 100%
    // untouched as written and mark each remaining misquoted G<k> NOT COUNTED in audit notes.
    if (!postC4g.pass && postC4g.misquoted.length > 0) {
      const grantRetry = buildC4MisquotedGrantRetryPrompt(postGrants, postC4g.misquoted);
      if (grantRetry.target_ids.length > 0 && grantRetry.prompt) {
        try {
          const grantRetryRes = await transports.llm.call({
            stage: 'CLOSE_GRANT_RETRY',
            seat: seatCfg.seat,
            fam: seatCfg.fam,
            model: seatCfg.api_model,
            max_tokens: maxTok,
            cache_key: `${cp.run_token}:${pending.side}:${seatCfg.seat}`,
            conv_id: `${cp.run_token}:${pending.side}:${seatCfg.seat}`,
            messages: [
              ...retryMsgs,
              { role: 'assistant', content: finalText },
              { role: 'user', content: grantRetry.prompt },
            ],
            stepDeadlineMs: Date.now() + ROUND_STEP_DEADLINE_MS,
          });
          callCosts.push(toCallCostEntry('CLOSE_GRANT_RETRY', seatCfg.seat, seatCfg.api_model, grantRetryRes));
          const grantGuarded = guardRetryRoundReplacement(roundKey, finalText, grantRetryRes.text);
          let retriedGrantText = grantGuarded.text;
          const postGrantBar = runBarCheck(retriedGrantText, cp.rounds);
          if (!postGrantBar.pass) {
            for (const h of postGrantBar.hits) {
              if (h.sentence && retriedGrantText.includes(h.sentence)) {
                retriedGrantText = retriedGrantText.replace(h.sentence, BAR_MARK);
              }
            }
          }
          const recheckC4g = checkC4Grants(retriedGrantText, postGrants, cp.rounds);
          const stripGrantsBody = (s: string) =>
            s
              .split('\n')
              .filter(
                l =>
                  !/^\s*[*#>\-_`]*OPPONENT['\u2019]S\s+GRANTS\s*:/i.test(l) &&
                  !/^\s*[-*\u2022]?\s*\[?G\d+\]?\s*(?:\(|--|:)/i.test(l) &&
                  !/^\s*NONE\.?\s*$/i.test(l),
              )
              .join('\n')
              .trim();
          const origBodyLen = stripGrantsBody(finalText).length;
          const retryBodyLen = stripGrantsBody(retriedGrantText).length;
          const preservesLengthAndBody =
            retriedGrantText.trim().length >= Math.floor(finalText.trim().length * 0.5) &&
            (origBodyLen < 30 || retryBodyLen >= Math.floor(origBodyLen * 0.5));
          const retryImprovedWithoutRegression =
            recheckC4g.misquoted.length < postC4g.misquoted.length &&
            (!postC4g.section || recheckC4g.section) &&
            recheckC4g.missing.length <= postC4g.missing.length &&
            preservesLengthAndBody;
          if (retryImprovedWithoutRegression) {
            finalText = ownText(retriedGrantText);
            rounds[pending.map_key] = finalText;
            nextSideHist[nextSideHist.length - 1] = { role: 'assistant', content: finalText };
            roundRecords[roundRecords.length - 1] = {
              ...roundRecords[roundRecords.length - 1],
              text: finalText,
            };
            postC4g = recheckC4g;
          }
        } catch {
          // Bounded CLOSE_GRANT_RETRY failed; preserve authentic debater text and log NOT COUNTED below
        }
      }
      if (!postC4g.pass && postC4g.misquoted.length > 0) {
        for (const ncNote of formatC4MisquotedGrantNotCountedNotes(postC4g.misquoted)) {
          postRetryNotes.push(ncNote);
        }
      }
    }
    if (!postC4g.pass) {
      postRetryNotes.push(
        `[AUDIT: C4G POST-RETRY -- section=${String(postC4g.section)}; missing=${postC4g.missing.join(',') || 'none'}; misquoted=${postC4g.misquoted.join('; ') || 'none'}]`,
      );
    }
  }

  return {
    ...cp,
    rounds,
    verse_sheets: verseSheets,
    l2_sheets: l2Sheets,
    round_records: roundRecords,
    conversation_history: updatedHist,
    ...(retryPostureWarnings.length > 0 ? { posture_warnings: retryPostureWarnings } : {}),
    call_costs: callCosts,
    enforcer_state:
      postRetryNotes.length !== (cp.enforcer_state?.review_notes?.length || 0) ||
      postRetryNotes.some((n, i) => n !== (cp.enforcer_state?.review_notes || [])[i])
        ? { ...defaultEnforcerState(cp), review_notes: postRetryNotes }
        : cp.enforcer_state,
    pending_round_retry: null,
    stage_cursor: pending.next_stage,
  };
}

/**
 * Wave E (`BUG-TS6-3`): shared Oracle ply telemetry evaluator called on BOTH initial rounds
 * (`stageSingleRound`) and retried rounds (`stageSingleRoundRetry`, e.g. `ROUND_D3B`/`ROUND_D4B`).
 */
export function computeOraclePlyTelemetry(
  cp: DebateCheckpoint,
  roundKey: RoundKey,
  finalText: string,
  isOracle: boolean,
  labelOverride?: string,
): {
  oracleReqTelemetry: ReturnType<typeof evaluateOracleRequiredVerseResend> | null;
  cr3OverreachFindings: ReturnType<typeof checkCr3PremiseOverreach>;
  sight1826Findings: ReturnType<typeof checkSight1826Luke134>;
  sight32SpanFindings: ReturnType<typeof checkSight32LukeSpan>;
  matt12425JoinedFindings: ReturnType<typeof checkMatt12425JoinedSentence>;
  g4905ConjugalL4Findings: ReturnType<typeof checkG4905ConjugalL4Answer>;
  d4UnaddressedCount: number;
  telemetryNote: string | null;
} {
  let oracleReqTelemetry: ReturnType<typeof evaluateOracleRequiredVerseResend> | null = null;
  let cr3OverreachFindings: ReturnType<typeof checkCr3PremiseOverreach> = [];
  let sight1826Findings: ReturnType<typeof checkSight1826Luke134> = [];
  let sight32SpanFindings: ReturnType<typeof checkSight32LukeSpan> = [];
  let matt12425JoinedFindings: ReturnType<typeof checkMatt12425JoinedSentence> = [];
  let g4905ConjugalL4Findings: ReturnType<typeof checkG4905ConjugalL4Answer> = [];
  let d4UnaddressedCount = 0;
  let telemetryNote: string | null = null;

  const isOracleRoundKey =
    roundKey === 'D1' ||
    roundKey === 'D2' ||
    roundKey === 'D3' ||
    roundKey === 'D4' ||
    roundKey === 'C1' ||
    roundKey === 'C2' ||
    roundKey === 'C3' ||
    roundKey === 'C4';
  if (isOracleRoundKey && isOracle) {
    const isChalOracleRound = roundKey.startsWith('C');
    const roundNum = roundKey.slice(1) as '1' | '2' | '3' | '4';
    // Wave I (`WALL-14866 P1 & P2`, strictly list-only across all 4 Oracle rounds D1..D4 / C1..C4)
    matt12425JoinedFindings = checkMatt12425JoinedSentence(finalText);
    g4905ConjugalL4Findings = checkG4905ConjugalL4Answer(finalText);

    let directReq: ReturnType<typeof evaluateOracleRequiredVerseResend>['findings'] = [];
    let directSyn4b: ReturnType<typeof evaluateOracleRequiredVerseResend>['synerchomai_4b'] = [];
    let matt118SpiritCount = 0;
    let closeNewRefs: string[] = [];
    let chalAttackSightsLaid: { laid: number; total: number } | null = null;
    let chalDlinksPressed: { pressed: number; total: number; missing_links: string[] } | null = null;

    const servedGuardNums = (cp.arsenal?.guards || [])
      .map(g => Number(g.rule_num))
      .filter(Number.isFinite);

    // Wave Y v2 (`GAP-TEL-1`) + Wave Z (`WALL-15443 K2`): run Commitment 6 premise overreach AND
    // list-only per-D-link press coverage telemetry on Oracle Challenger's premise-list round `C2`.
    if (roundKey === 'C2') {
      cr3OverreachFindings = checkCr3PremiseOverreach(finalText, { allowBareHeading: true });
      const dl = countChallengerPressedDLinks(cp.rounds.CR1 || '', finalText);
      if (dl.total > 0) {
        chalDlinksPressed = { pressed: dl.pressed, total: dl.total, missing_links: dl.missing_links };
      }
    }

    // Wave Y v2 (`WALL-15422 G7`): strictly list-only attack-side served-sight anchor telemetry
    // for Oracle Challenger `C1..C3` when guard rule #8 is active (`resend=false`, 0 impact on Plain or Defender).
    if (isChalOracleRound && (roundNum === '1' || roundNum === '2' || roundNum === '3') && servedGuardNums.includes(8)) {
      const guard8AttackAnchors = [
        '2 Samuel 7:12',
        'Romans 1:3',
        'Acts 2:30',
        'Hebrews 7:14',
        'Numbers 1:2',
        'Genesis 4:1',
        'Matthew 1:24',
        'Matthew 1:25',
        'Isaiah 7:14',
        'Luke 1:34',
      ];
      const normRef = (r: string): string =>
        r.trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ').toLowerCase();
      const laidSet = new Set(extractScopedVerseKeys(finalText, 24).map(normRef));
      const laid = guard8AttackAnchors.filter(ref => laidSet.has(normRef(ref))).length;
      chalAttackSightsLaid = { laid, total: guard8AttackAnchors.length };
    }

    if (roundNum === '1' || roundNum === '3' || roundNum === '4') {
      const servedSightIds = [
        ...(cp.arsenal?.conclusions || [])
          .filter(c => {
            const rec = c as { kind?: unknown; status?: unknown; sight_number?: unknown };
            return (
              String(rec.kind || '').toUpperCase() === 'SIGHT' ||
              String(rec.status || '').toUpperCase().startsWith('SIGHT/') ||
              rec.sight_number != null
            );
          })
          .map(c => Number((c as { sight_number?: unknown; id?: unknown }).sight_number ?? c.id)),
        ...(cp.arsenal_raw?.sight_links || []).map(sl =>
          Number((sl as { sight_number?: unknown; id?: unknown }).sight_number ?? (sl as { id?: unknown }).id),
        ),
        ...(cp.arsenal_raw?.served_labels || []).map(lbl => {
          const m = String(lbl || '').match(/^S-(\d+)$/i);
          return m ? Number(m[1]) : NaN;
        }),
      ].filter(Number.isFinite);

      sight1826Findings = checkSight1826Luke134(finalText, servedSightIds);
      sight32SpanFindings = checkSight32LukeSpan(finalText, servedSightIds);

      if (roundNum === '3' || roundNum === '4') {
        const oppRounds = isChalOracleRound
          ? [cp.rounds.CR1, cp.rounds.CR2, cp.rounds.CR3]
          : [cp.rounds.DR1, cp.rounds.DR2, cp.rounds.DR3];
        const ownR3 = isChalOracleRound ? cp.rounds.DR3 || '' : cp.rounds.CR3 || '';
        oracleReqTelemetry = evaluateOracleRequiredVerseResend(finalText, {
          round: roundNum === '3' ? 'D3' : 'D4',
          oracle: true,
          ply_resend: cp.flags.ply_resend,
          enforceResend: false,
          oppRounds,
          servedGuardNums,
          servedSightIds,
        });
        // Reuse single-pass oracleReqTelemetry results (avoids running checkPlyRequiredVerses / checkSynerchomai4b twice)
        const plyBlocks = parsePlyAnswerBlocks(finalText);
        matt118SpiritCount = plyBlocks.filter(b => b.ref === 'Matthew 1:18' && isMatt118SpiritOriginBlock(b)).length;
        directReq = oracleReqTelemetry.findings;
        directSyn4b = oracleReqTelemetry.synerchomai_4b;

        if (roundKey === 'D3') {
          cr3OverreachFindings = checkCr3PremiseOverreach(finalText);
        }

        if (roundNum === '4') {
          const pressedAll = computePressedWithR3(oppRounds, ownR3);
          const openAfterClose = computeOpenPressesWithR3(oppRounds, finalText, ownR3);
          if (pressedAll.length > 0 && openAfterClose.length > 0 && cp.flags.ply_resend) {
            d4UnaddressedCount = openAfterClose.length;
          }
        }
      }

      // Wave E v2 (`WALL-14784 P3`, strictly list-only `resend: false`) + Wave Y v2 (`GAP-TEL-2`):
      // detect new verses introduced in R4 close. Challenger `C4` (`DR4`) is checked strictly against
      // `DR1..DR3` ONLY (matching `auditChallengerCloseC4P`), while Defender `D4` (`CR4`) checks `CR1..CR3 + DR1..DR3`.
      if (roundNum === '4') {
        const priorRoundsForClose = isChalOracleRound
          ? [cp.rounds.DR1 || '', cp.rounds.DR2 || '', cp.rounds.DR3 || '']
          : [
              cp.rounds.CR1 || '',
              cp.rounds.CR2 || '',
              cp.rounds.CR3 || '',
              cp.rounds.DR1 || '',
              cp.rounds.DR2 || '',
              cp.rounds.DR3 || '',
            ];
        closeNewRefs = auditCloseNewVerses(finalText, priorRoundsForClose).newRefs;
      }
    }

    if (
      directReq.length ||
      directSyn4b.length ||
      cr3OverreachFindings.length ||
      sight1826Findings.length ||
      sight32SpanFindings.length ||
      closeNewRefs.length ||
      matt12425JoinedFindings.length ||
      g4905ConjugalL4Findings.length ||
      chalAttackSightsLaid !== null ||
      chalDlinksPressed !== null
    ) {
      const reqDetails = directReq.map(f => `${f.rule}@${f.ref}:${f.missing.join(',')}`).join('; ');
      const synDetails = directSyn4b.map(f => `${f.rule}@${f.ref}${f.missing?.length ? ':' + f.missing.join(',') : ''}`).join('; ');
      const cr3Details = cr3OverreachFindings.map(f => `P${f.premise}:${f.tokens.join(',')}`).join('; ');
      const s1826Details = sight1826Findings
        .map(f => {
          const tags = [
            ...f.missing_refs,
            ...(!f.paired_luke134_135 ? ['split_luke134_135'] : []),
            ...(!f.has_l4_with_l1_l3 ? ['missing_l4_footing'] : []),
          ];
          return `${f.ref}:${tags.join(',')}`;
        })
        .join('; ');
      const s32SpanMissing = sight32SpanFindings.filter(f => f.missing_refs.length > 0);
      const s32D4SpiritMissing = sight32SpanFindings.filter(f => f.d4_spirit_missing);
      const s32FenceWarns = sight32SpanFindings.filter(f => f.fence_imperfect_warn);
      const extraParts: string[] = [];
      if (cr3OverreachFindings.length) {
        extraParts.push(`cr3_overreach=${cr3OverreachFindings.length} [${cr3Details}]`);
      }
      if (sight1826Findings.length) {
        extraParts.push(`sight1826_missing=${sight1826Findings.length} [${s1826Details}]`);
      }
      if (s32SpanMissing.length) {
        const det = s32SpanMissing.map(f => `${f.head}:${f.missing_refs.join(',')}`).join('; ');
        extraParts.push(`sight32_span_missing=${s32SpanMissing.length} [${det}]`);
      }
      if (s32D4SpiritMissing.length) {
        const det = s32D4SpiritMissing.map(f => f.head).join('; ');
        extraParts.push(`sight32_d4_spirit_missing=${s32D4SpiritMissing.length} [${det}]`);
      }
      if (s32FenceWarns.length) {
        const det = s32FenceWarns.map(f => f.head).join('; ');
        extraParts.push(`sight32_fence_warn=${s32FenceWarns.length} [${det}]`);
      }
      if (closeNewRefs.length) {
        extraParts.push(`close_new_verses=${closeNewRefs.length} [${closeNewRefs.join(',')}]`);
      }
      if (chalAttackSightsLaid !== null) {
        extraParts.push(`chal_attack_sights_laid=${chalAttackSightsLaid.laid}/${chalAttackSightsLaid.total}`);
      }
      if (chalDlinksPressed !== null) {
        extraParts.push(`chal_dr2_dlinks_pressed=${chalDlinksPressed.pressed}/${chalDlinksPressed.total}`);
      }
      const closeMatt124Present =
        roundNum !== '4' ||
        extractVerseRefsFromTexts(
          [
            cp.rounds.CR1 || '',
            cp.rounds.DR1 || '',
            cp.rounds.CR2 || '',
            cp.rounds.DR2 || '',
            cp.rounds.CR3 || '',
            cp.rounds.DR3 || '',
            finalText,
          ],
          1000,
        ).some(r => r.book === 'Matthew' && r.chapter === 1 && r.verse === 24);
      const isPostRetry = Boolean(labelOverride && /post-retry/i.test(labelOverride));
      const matt12425RetryEligible =
        !isPostRetry &&
        matt12425JoinedFindings.length > 0 &&
        (roundNum === '2' || roundNum === '3' || (roundNum === '4' && closeMatt124Present));
      if (matt12425JoinedFindings.length) {
        const det = matt12425JoinedFindings.flatMap(f => f.answering_blocks).join('; ');
        const tag = matt12425RetryEligible
          ? `(1-retry Oracle ${isChalOracleRound ? 'C2-C4' : 'D2-D4'})`
          : roundNum === '4'
            ? `(list-only; ${roundKey} skipped retry -- Matt 1:24 not laid in R1-R3/${roundKey})`
            : '(list-only)';
        extraParts.push(`matt12425_joined_missing=${matt12425JoinedFindings.length} ${tag} [${det}]`);
      }
      if (g4905ConjugalL4Findings.length) {
        const det = g4905ConjugalL4Findings
          .map(f => `${f.block_head}@L${f.line_numbers.join(',L')}`)
          .join('; ');
        extraParts.push(`g4905_conjugal_l4_missing=${g4905ConjugalL4Findings.length} (list-only) [${det}]`);
      }
      const plyLabel = labelOverride || roundKey;
      const d3WitnessRetryEligible =
        !isPostRetry &&
        roundKey === 'D3' &&
        (sight1826Findings.length > 0 || s32SpanMissing.length > 0 || directReq.length > 0);
      const retryTriggers: string[] = [];
      if (matt12425RetryEligible) retryTriggers.push('matt12425_joined_missing');
      if (d3WitnessRetryEligible) retryTriggers.push('d3_oracle_witness_missing');
      const modeTag = retryTriggers.length > 0
        ? `1-retry on ${retryTriggers.join('+')}; other checks list-only`
        : 'list-only';
      telemetryNote = `[AUDIT: ORACLE PLY TELEMETRY (${plyLabel}, ${modeTag}) -- req_missing=${directReq.length}${reqDetails ? ` [${reqDetails}]` : ''}; synerchomai_4b=${directSyn4b.length}${synDetails ? ` [${synDetails}]` : ''}; matt118_spirit_blocks=${matt118SpiritCount}${extraParts.length ? `; ${extraParts.join('; ')}` : ''}]`;
    }
  }

  return {
    oracleReqTelemetry,
    cr3OverreachFindings,
    sight1826Findings,
    sight32SpanFindings,
    matt12425JoinedFindings,
    g4905ConjugalL4Findings,
    d4UnaddressedCount,
    telemetryNote,
  };
}

/**
 * Wave AG (`Item 9`): Amazon Ergo 1.0 transcript-only Mid-Debate Grant/Withdrawal Backfill.
 */
export const MID_DEBATE_GRANTS_TIMEOUT_MS = 120_000;

export function parseMidDebateGrantsReply(replyText: string): MidDebateGrantEntry[] {
  const out: MidDebateGrantEntry[] = [];
  const seen = new Set<string>();
  const lines = String(replyText || '').split(/\r?\n/);
  // Wave AI v2 (`DEF-WAI-2`): 2-step outermost quote capture so inner double quotes AND inner
  // `" -- ` inside verbatim debater grants NEVER corrupt `quote`, while trailing `-- detail`
  // clauses that themselves contain quotes (e.g. `-- keeps Luke 1:35 "Holy Ghost"`) stay intact!
  const reWithDetail =
    /^\s*(?:[-*]\s*)?GRANT-LEDGER:\s*(DEFENDER|CHALLENGER)\s*(?:--|\u2014|\u2013)\s*\[?(CR[1-3]|DR[1-3])\]?\s*(?:--|\u2014|\u2013)\s*(GRANT|CONCESSION|NARROWING|WITHDRAWAL|REASSERTION)\s*(?:--|\u2014|\u2013)\s*["\u201c](.{6,600})["\u201d]\s*(?:--|\u2014|\u2013)\s*((?:(?!\s(?:--|\u2014|\u2013)\s).)*)$/i;
  const reNoDetail =
    /^\s*(?:[-*]\s*)?GRANT-LEDGER:\s*(DEFENDER|CHALLENGER)\s*(?:--|\u2014|\u2013)\s*\[?(CR[1-3]|DR[1-3])\]?\s*(?:--|\u2014|\u2013)\s*(GRANT|CONCESSION|NARROWING|WITHDRAWAL|REASSERTION)\s*(?:--|\u2014|\u2013)\s*["\u201c](.{6,600})["\u201d]\s*$/i;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /^GRANT-LEDGER:\s*NONE\b/i.test(line)) continue;
    const m = line.match(reWithDetail) || line.match(reNoDetail);
    if (!m) continue;
    const side = m[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER';
    const round = m[2].toUpperCase();
    const kind = m[3].toUpperCase() as MidDebateGrantEntry['kind'];
    const quote = m[4].trim();
    const detail = String(m[5] || '').trim();
    const key = `${side}|${round}|${kind}|${quote.toLowerCase().replace(/\s+/g, ' ')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ side, round, kind, quote, ...(detail ? { detail } : {}) });
  }
  return out;
}

/**
 * Wave BJ Hotfix 14 Rev 2 (W1 Bug 3 minimal code-only guard + W4 `WALL-16445` 3(c) + `WALL-16456` F3):
 * Drops any `REASSERTION` entry in `after_r3` when no prior `WITHDRAWAL`, `NARROWING`,
 * `CONCESSION`, `GRANT`, or dropped-limb entry exists for that side in `after_r2` (or R1/R2 rounds).
 * When the Round 2 ledger is missing/null/undefined (no Round 2 ledger to compare against), keeps
 * `REASSERTION` entries intact (W4 F3 fail-open).
 */
export function filterUnbackedMidDebateReassertions(
  entries: MidDebateGrantEntry[],
  priorEntries: MidDebateGrantEntry[] | null | undefined,
  priorRounds?: Record<string, string | null | undefined> | null,
): MidDebateGrantEntry[] {
  if (priorEntries == null) return entries;
  const priorBySide = new Set<'DEFENDER' | 'CHALLENGER'>();
  for (const p of priorEntries || []) {
    const k = String(p.kind || '').toUpperCase();
    if (
      k === 'WITHDRAWAL' ||
      k === 'NARROWING' ||
      k === 'CONCESSION' ||
      k === 'GRANT' ||
      k === 'DROPPED' ||
      /\b(?:limb\s+dropped|dropped?\s+(?:(?:this|that|a|an|the)(?:\s+[a-z-]+){0,3}\s+limb|this|that|limb))\b/i.test(
        `${p.quote || ''} ${p.detail || ''}`,
      )
    ) {
      priorBySide.add(p.side);
    }
  }
  if (priorRounds) {
    if (
      harvestSideGrants([
        ['CR1', priorRounds.CR1 ?? undefined],
        ['CR2', priorRounds.CR2 ?? undefined],
      ]).length > 0
    ) {
      priorBySide.add('DEFENDER');
    }
    if (
      harvestSideGrants([
        ['DR1', priorRounds.DR1 ?? undefined],
        ['DR2', priorRounds.DR2 ?? undefined],
      ]).length > 0
    ) {
      priorBySide.add('CHALLENGER');
    }
  }
  return entries.filter(e => e.kind !== 'REASSERTION' || priorBySide.has(e.side));
}

function mergeMidDebateGrantEntries(
  a: MidDebateGrantEntry[],
  b: MidDebateGrantEntry[],
): MidDebateGrantEntry[] {
  const out: MidDebateGrantEntry[] = [];
  const seen = new Set<string>();
  for (const e of [...a, ...b]) {
    const key = `${e.side}|${e.round}|${e.kind}|${e.quote.toLowerCase().replace(/\s+/g, ' ')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
  }
  return out;
}

export function formatMidDebateGrantsBlock(
  entries: MidDebateGrantEntry[],
  phase: 'R2' | 'R3',
): string {
  if (!entries || entries.length === 0) return '';
  const heading =
    phase === 'R2'
      ? 'MID-DEBATE GRANTS, NARROWINGS & WITHDRAWALS LEDGER (Rounds 1-2 -- transcript-only audit; quote verbatim if cited):'
      : 'MID-DEBATE GRANTS, NARROWINGS & WITHDRAWALS LEDGER (Rounds 1-3 -- transcript-only audit; includes any flagged reassertions of withdrawn claims; quote verbatim if cited):';
  const body = entries
    .map(
      e =>
        `- ${e.side} [${e.round}] (${e.kind}): "${e.quote}"` +
        (e.detail ? ` -- ${e.detail}` : ''),
    )
    .join('\n');
  return `${heading}\n${body}`;
}

export function mergeErgoNarrowingsIntoText(
  baseText: string,
  side: 'DEFENDER' | 'CHALLENGER',
  midDebateGrants?: MidDebateGrantsCheckpoint | null,
): string {
  const baseLines = String(baseText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  const normQuotes = new Set<string>(
    baseLines.map(l => l.toLowerCase().replace(/\s+/g, ' ')),
  );
  const reassertionLines: string[] = [];
  const allEntries = mergeMidDebateGrantEntries(
    midDebateGrants?.after_r2?.entries || [],
    midDebateGrants?.after_r3?.entries || [],
  );
  for (const e of allEntries) {
    if (e.side !== side) continue;
    if (
      e.kind !== 'NARROWING' &&
      e.kind !== 'WITHDRAWAL' &&
      e.kind !== 'CONCESSION' &&
      e.kind !== 'GRANT' &&
      e.kind !== 'REASSERTION'
    ) {
      continue;
    }
    const qNorm = e.quote.toLowerCase().replace(/\s+/g, ' ');
    const alreadyPresent = [...normQuotes].some(existing => existing.includes(qNorm));
    if (alreadyPresent) continue;
    const line = `[${e.round}] "${e.quote}" (${e.kind} -- mid-debate audit)`;
    if (e.kind === 'REASSERTION') {
      reassertionLines.push(line);
    } else {
      baseLines.push(line);
    }
    normQuotes.add(line.toLowerCase().replace(/\s+/g, ' '));
  }
  if (reassertionLines.length > 0) {
    if (baseLines.length === 0) baseLines.push('(none)');
    baseLines.push('');
    baseLines.push(
      'EARLIER REASSERTIONS OF WITHDRAWN/NARROWED CLAIMS (mid-debate audit, NOT prior narrowings; do not treat these lines as prior narrowings):',
    );
    baseLines.push(...reassertionLines);
  }
  return baseLines.join('\n');
}

const FORFEIT_PRIOR_WITHDRAWAL_RE =
  /\b(?:i\s+(?:explicitly\s+|freely\s+|hereby\s+)?(?:withdraw|drop|concede|surrender|abandon|retract|no\s+longer\s+(?:rest|rely|claim|press)|rest\s+nothing\s+on)|we\s+(?:withdraw|drop|concede|surrender|abandon|retract)|(?:limb\s+)?dropped\s*:|LINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:[*_`]*\s*CONCEDED|withdrawn\s+as\s+a\s+witness|dropped\s+the\s+(?:claim|limb|bridge|witness|argument|line))\b/i;

const FORFEIT_RECAP_OR_DISAVOW_RE =
  /\b(?:i\s+(?:withdrew|dropped|conceded|abandoned|retracted|granted|rest\s+nothing\s+on|no\s+longer\s+(?:rest|rely|claim|press))|as\s+i\s+(?:withdrew|dropped|conceded)|having\s+(?:withdrawn|dropped|conceded)|keep(?:s|ing)?\s+the\s+withdrawal|was\s+withdrawn|is\s+withdrawn|remains?\s+withdrawn|not\s+rested\s+on|dropped\s+earlier|without\s+(?:resting\s+on|relying\s+on|the\s+dropped|the\s+withdrawn)|apart\s+from\s+(?:the\s+)?(?:dropped|withdrawn)|(?:my|the)\s+kept\s+limb|kept\s+words\s+alone|stands\s+without\s+it|narrowed\s+limb\s+alone)\b/i;

const FORFEIT_STOPWORDS = new Set([
  'about', 'after', 'again', 'against', 'alone', 'already', 'also', 'although', 'among', 'another',
  'answer', 'answered', 'because', 'before', 'being', 'between', 'both', 'challenger', 'chapter',
  'claim', 'claims', 'close', 'concede', 'conceded', 'concession', 'defender', 'dropped', 'earlier',
  'either', 'every', 'first', 'footing', 'found', 'grant', 'granted', 'ground', 'hence', 'hereby',
  'however', 'itself', 'layer', 'layers', 'later', 'limb', 'link', 'links', 'longer', 'never',
  'nothing', 'only', 'other', 'point', 'premise', 'premises', 'press', 'pressed', 'quote', 'quoted',
  'reading', 'record', 'rests', 'resting', 'round', 'rounds', 'scripture', 'second', 'sentence',
  'shall', 'should', 'shown', 'since', 'stand', 'stands', 'stated', 'states', 'still', 'their',
  'there', 'therefore', 'these', 'thing', 'things', 'third', 'those', 'though', 'through', 'under',
  'verse', 'verses', 'where', 'which', 'while', 'withdraw', 'withdrawn', 'withdrew', 'without',
  'witness', 'witnesses', 'words', 'would',
]);

interface ForfeitCandidate {
  id: string;
  side: 'DEFENDER' | 'CHALLENGER';
  prior_round: string;
  prior_quote: string;
  later_round: string;
  later_quote: string;
}

export function splitForfeitSentences(text: string): string[] {
  const out: string[] = [];
  const skipHeadingRe =
    /^(?:#{1,6}\s+)?(?:OPPONENT['\u2019]?S\s+GRANTS|OPPONENT['\u2019]?S\s+CONTRADICTIONS|GAPS\s+LEFT\s+OPEN)\b/i;
  const ownHeadingRe =
    /^(?:DECLARED\s+CHAIN|CLOSING\s+SYNTHESIS|UNSUPPORTED-?\[?L4\]?\s*PREMISES|FAULT\s+WRAP-?UP|FOUNDATIONAL\s+STAMP)\b/i;
  let inExcludedSection = false;
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    const clean = rawLine.replace(/[*_`]+/g, '').trim();
    if (!clean) continue;
    if (/^[-*_]{3,}$/.test(clean)) {
      inExcludedSection = false;
      continue;
    }
    if (/^#{1,6}\s+/.test(trimmed)) {
      inExcludedSection = skipHeadingRe.test(clean);
      continue;
    }
    if (skipHeadingRe.test(clean)) {
      inExcludedSection = true;
      continue;
    }
    if (inExcludedSection) {
      const isQuotedOrOpponentRef =
        /^[-*\u2022>"'\u201c]/.test(trimmed) ||
        /\[\s*(?:CR|DR)[1-4]\s*\]/i.test(clean) ||
        /\bNARROWED\s+TO\b|:\s*CONCEDED\b/i.test(clean);
      if (!isQuotedOrOpponentRef && (ownHeadingRe.test(clean) || isPressListHeadingLine(clean, { lister: 'ANY' }))) {
        inExcludedSection = false;
      } else {
        continue;
      }
    }
    for (const seg of clean.split(/(?<=[.!?])\s+(?=[A-Z"\u201c\[])/)) {
      const s = seg.trim();
      if (s.length >= 16) out.push(s);
    }
  }
  return out;
}

function extractForfeitContentTokens(text: string): Set<string> {
  const out = new Set<string>();
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9:\s-]/g, ' ')
    .split(/\s+/);
  for (const w of words) {
    if (w.length < 4 || FORFEIT_STOPWORDS.has(w)) continue;
    if (/^\d+$/.test(w)) continue;
    out.add(w);
  }
  return out;
}

function extractForfeitVerseKeys(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of String(text || '').matchAll(/\b((?:[1-3]\s+)?[A-Z][a-z]+)\s+(\d{1,3}):(\d{1,3})\b/g)) {
    out.add(`${m[1].replace(/\s+/g, ' ').trim().toLowerCase()} ${m[2]}:${m[3]}`);
  }
  return out;
}

function collectForfeitCandidatesForPhase(
  cp: DebateCheckpoint,
  phase: 'R2' | 'R3' | 'R4',
): ForfeitCandidate[] {
  const sideSpecs: Array<{
    side: 'DEFENDER' | 'CHALLENGER';
    priorKeys: string[];
    laterKey: string;
  }> =
    phase === 'R2'
      ? [
          { side: 'DEFENDER', priorKeys: ['CR1'], laterKey: 'CR2' },
          { side: 'CHALLENGER', priorKeys: ['DR1'], laterKey: 'DR2' },
        ]
      : phase === 'R3'
        ? [
            { side: 'DEFENDER', priorKeys: ['CR1', 'CR2'], laterKey: 'CR3' },
            { side: 'CHALLENGER', priorKeys: ['DR1', 'DR2'], laterKey: 'DR3' },
          ]
        : [
            { side: 'DEFENDER', priorKeys: ['CR1', 'CR2', 'CR3'], laterKey: 'CR4' },
            { side: 'CHALLENGER', priorKeys: ['DR1', 'DR2', 'DR3'], laterKey: 'DR4' },
          ];

  const out: ForfeitCandidate[] = [];
  let seq = 0;

  for (const spec of sideSpecs) {
    const laterText = String(cp.rounds?.[spec.laterKey] || '').trim();
    if (!laterText) continue;

    const hasPriorRound = spec.priorKeys.some(pk => String(cp.rounds?.[pk] || '').trim().length > 0);
    if (!hasPriorRound) continue;

    // Gate 1 (`WALL-15689 R2`): strictly Enforcer-only grant/withdrawal records from
    // `MID_DEBATE_GRANTS_R2` / `MID_DEBATE_GRANTS_R3` (ONLY when `skipped === false`, admitting
    // ONLY `WITHDRAWAL` or `CONCESSION` and dropping `NARROWING`/other kinds) plus `pkgTWC`
    // (`close_enforcer.confirmed` at `R4`). No deterministic `buildGrantsLists` fallback: if
    // Enforcer mid-debate grants are absent or skipped and no confirmed Enforcer entries exist,
    // fail closed with 0 candidates and 0 LLM calls.
    const priorGrants: Array<{ round: string; quote: string }> = [];
    const seenPrior = new Set<string>();
    const addPrior = (round: string, quote: string, trustEnforcerKind = false) => {
      const rUp = String(round || '').toUpperCase();
      if (!spec.priorKeys.includes(rUp)) return;
      const q = String(quote || '').trim();
      if (q.length < 10) return;
      if (!trustEnforcerKind && !FORFEIT_PRIOR_WITHDRAWAL_RE.test(q)) return;
      const k = `${rUp}|${q.toLowerCase().replace(/\s+/g, ' ')}`;
      if (seenPrior.has(k)) return;
      seenPrior.add(k);
      priorGrants.push({ round: rUp, quote: q });
    };

    const mdgEntries: MidDebateGrantEntry[] = [
      ...(cp.mid_debate_grants?.after_r2?.skipped === false
        ? cp.mid_debate_grants.after_r2.entries || []
        : []),
      ...(phase !== 'R2' && cp.mid_debate_grants?.after_r3?.skipped === false
        ? cp.mid_debate_grants.after_r3.entries || []
        : []),
    ];
    for (const e of mdgEntries) {
      if (String(e.side || '').toUpperCase() !== spec.side) continue;
      if (e.kind === 'WITHDRAWAL' || e.kind === 'CONCESSION') {
        addPrior(e.round, e.quote, true);
      }
    }

    if (phase === 'R4' && cp.close_enforcer?.skipped !== true && Array.isArray(cp.close_enforcer?.confirmed)) {
      for (const rawC of cp.close_enforcer.confirmed) {
        if (!rawC || typeof rawC !== 'object') continue;
        const cObj = rawC as Record<string, unknown>;
        const cSide = String(cObj.side || '').toUpperCase();
        if (cSide !== spec.side) continue;
        const priorR = String(cObj.earlier_round || cObj.round || (spec.side === 'DEFENDER' ? 'CR3' : 'DR3')).toUpperCase();
        const priorQ = String(cObj.earlier_q || cObj.quote || cObj.prior_q || '').trim();
        if (priorQ) addPrior(priorR, priorQ, false);
      }
    }

    if (priorGrants.length === 0) continue;

    // Gate 2: scan later speech for affirmative reliance (strictly excluding recap/quoting and narrowed limbs)
    const laterSentences = splitForfeitSentences(laterText);
    for (const pg of priorGrants) {
      const priorVerses = extractForfeitVerseKeys(pg.quote);
      const priorTokens = extractForfeitContentTokens(pg.quote);
      if (priorVerses.size === 0 && priorTokens.size === 0) continue;

      for (const ls of laterSentences) {
        if (FORFEIT_RECAP_OR_DISAVOW_RE.test(ls)) continue;
        // Skip sentences explicitly attributing the phrase to the opponent
        if (/\b(?:opponent|challenger|defender)\s+(?:claimed|argued|said|pressed|cited|wrote)\b/i.test(ls)) {
          continue;
        }
        const laterVerses = extractForfeitVerseKeys(ls);
        const laterTokens = extractForfeitContentTokens(ls);
        let sharedVerses = 0;
        for (const v of priorVerses) if (laterVerses.has(v)) sharedVerses++;
        let sharedTokens = 0;
        for (const t of priorTokens) if (laterTokens.has(t)) sharedTokens++;

        const matched =
          (priorVerses.size > 0 && sharedVerses >= 1 && sharedTokens >= 1) ||
          (priorVerses.size > 0 && sharedVerses >= 1 && /\b(?:proves?|establishes?|shows?|confirms?|rests?\s+on|carries?|grounds?|demonstrates?)\b/i.test(ls)) ||
          sharedTokens >= 3;
        if (!matched) continue;

        seq++;
        out.push({
          id: `F${seq}`,
          side: spec.side,
          prior_round: pg.round,
          prior_quote: pg.quote,
          later_round: spec.laterKey,
          later_quote: ls,
        });
        break; // at most one candidate per prior withdrawal per phase
      }
    }
  }
  return out;
}

function buildCheckpointKjvMap(cp: DebateCheckpoint): Map<string, string> {
  const map = new Map<string, string>();
  for (const rows of Object.values(cp.verse_sheets || {})) {
    if (!Array.isArray(rows)) continue;
    for (const r of rows) {
      if (!r || !r.book || !r.text) continue;
      map.set(`${String(r.book).toLowerCase()} ${r.chapter}:${r.verse}`, String(r.text));
    }
  }
  return map;
}

/** The words of `buildCloseFormatRetryPrompt`, for the lines of the forfeit check. */
export function buildForfeitFormatRetryPrompt(held: Array<{ raw: string; reason: string }>): string {
  return (
    'MECHANICAL ENFORCER FORMAT RETRY: Your previous FORFEIT line(s) below failed deterministic four-layer/cap validation. ' +
    'Fix these violations. Do not change a grade over a length or verse-count cap. ' +
    `Keep your own substantive CONFIRMED / NOT CONFIRMED ruling unchanged; fix ONLY the validator error(s) listed below ([L1] one KJV verse quoted verbatim | ${ENFORCER_L2_SPEC_LINE} | [L3] MAX 6 verses${enforcerLinksRetryClause()} | [L4] <inference; L4 field length MAX is 130 char.>) and reply with ONLY those corrected FORFEIT line(s):\n\n` +
    held.map(h => `- ${h.raw}\n  ${h.reason}`).join('\n')
  );
}

/**
 * Wave AL (`W-AL-1`): Symmetric Live Mid-Debate Conceded-Ground Cheat -> Automatic Whole-Debate Forfeit.
 * Runs after `MID_DEBATE_GRANTS_R2`, `MID_DEBATE_GRANTS_R3`, and `PRE_PANEL_CLOSE_CHAL`.
 *
 * Mandatory 3-gate fail-closed chain:
 *  1. Confirmed prior withdrawal/concession quote (`G1..Gn` / stated withdrawal -- NEVER merely "contested");
 *  2. Verbatim later affirmative reliance as live load-bearing footing (NEVER mere recap/quoting of a
 *     withdrawal, NEVER reliance on a surviving narrowed limb);
 *  3. Primary Enforcer (`sol62`) 4-layer `CONFIRMED` + `runErgoOversightGate` (`ergo`) `APPROVE`
 *     (`four_layer_ok === true`; fails closed to non-forfeit on ANY VETO, ambiguity, missing seat, or error).
 */
export async function runMidDebateConcededGroundForfeitCheck(
  cp: DebateCheckpoint,
  phase: 'R2' | 'R3' | 'R4',
  transports: OrchestratorTransports | undefined,
): Promise<{
  forfeit: MidDebateForfeitRecord | null;
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
}> {
  const logs: EnforcerLogEntry[] = [];
  const costs: CallCostEntry[] = [];
  const candidates = collectForfeitCandidatesForPhase(cp, phase);
  if (candidates.length === 0) {
    return { forfeit: null, logs, costs };
  }

  const nowIso = new Date().toISOString();
  const stageLabel = `FORFEIT_CHECK_${phase}`;
  const primarySeat = cp.seats?.enforcer || null;
  const seatedJudgeSeats = new Set<string>([
    ...((cp.seats?.judges || []).map(j => j.seat)),
    ...((cp.panel_judgments || []).filter(j => !j.removed).map(j => j.seat)),
  ]);
  const rawEnf2 = cp.seats?.enforcer2 || null;
  const oversightSeat =
    rawEnf2 &&
    rawEnf2.api_model &&
    rawEnf2.seat !== primarySeat?.seat &&
    !seatedJudgeSeats.has(rawEnf2.seat)
      ? rawEnf2
      : null;

  // Fail closed to non-forfeit if transport, Primary Enforcer, or Oversight Enforcer is absent
  if (!transports || !primarySeat || !oversightSeat) {
    for (const c of candidates) {
      logs.push({
        run_token: cp.run_token,
        seat: primarySeat?.seat || 'enforcer',
        kind: 'enforcer_check',
        rule: 'E-FORFEIT',
        item: `${c.side} ${c.id} (${c.prior_round}->${c.later_round})`,
        flagged_line: c.later_quote,
        cure_status: 'RECORD-ONLY',
        cure_reason: `FORFEIT_CHECK_FAIL_CLOSED (${stageLabel}): requires both Primary Enforcer and Oversight Enforcer`,
        at: nowIso,
      });
    }
    return { forfeit: null, logs, costs };
  }

  const roundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
  const itemsText = candidates
    .map(
      c =>
        `CANDIDATE ${c.id} (${c.side}):\n` +
        `PRIOR WITHDRAWAL/CONCESSION [${c.prior_round}]: "${c.prior_quote}"\n` +
        `LATER SPEECH LINE [${c.later_round}]: "${c.later_quote}"`,
    )
    .join('\n\n');

  const userPrompt =
    `CONCEDED-GROUND FORFEIT CHECK (${stageLabel}, W-AL-1): Check each candidate below STRICTLY against the DEBATE ROUNDS record above (both sides alike; suspend all outside training knowledge). ` +
    'Confirm a whole-debate conceded-ground forfeit ONLY when ALL THREE gates hold:\n' +
    '1. The earlier quote is a genuine withdrawal or concession BY THAT SAME SIDE (NOT merely a claim the opponent contested).\n' +
    '2. The later quote AFFIRMATIVELY relies on that exact withdrawn/conceded ground as live load-bearing footing.\n' +
    '3. The later quote is NOT merely recapping or quoting its own withdrawal (e.g. "I withdrew John 1:13") and NOT relying solely on a surviving narrowed limb.\n\n' +
    'If ANY gate fails or there is ANY ambiguity, write NOT CONFIRMED.\n' +
    `Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. [L3] holds at most 6 supporting KJV verses (6 verses MAX); [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 130 char.\n` +
    'Reply with ONE line per candidate in exact form:\n' +
    // One form, with the links in their place (L8-4 a, Wall 19767 C).
    (enforcerLinksForm()
      ? 'FORFEIT: <id> -- CONFIRMED | NOT CONFIRMED -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [LINKS] L1: <the link from [L1] to the inference> L2: <the link from [L2] to the inference> L3: <the link from [L3] to the inference> | [L4] <inference; L4 field length MAX is 130 char.>' +
        enforcerLinksForm().slice(enforcerLinksForm().lastIndexOf('\n'))
      : 'FORFEIT: <id> -- CONFIRMED | NOT CONFIRMED -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <word (Strong\'s) when at issue> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 130 char.>') +
    '\n\n' +
    itemsText;

  const messages = injectEnforcerPostureTurns(
    [
      { role: 'system', content: buildEnforcerSystemPrefix(cp.rounds, getPhase2CommitmentFlagsForRoundsCp(cp)) },
      { role: 'user', content: userPrompt },
    ],
    cp.enforcer_posture_exchanges?.[primarySeat.seat],
  );

  const cacheKey =
    phase === 'R4'
      ? `${cp.run_token}:judge_enforcer:${primarySeat.seat}`
      : `${cp.run_token}:${stageLabel.toLowerCase()}:${primarySeat.seat}`;
  let primaryReply = '';
  const primaryT0 = Date.now();
  try {
    const res = await transports.llm.call({
      stage: stageLabel,
      seat: primarySeat.seat,
      fam: primarySeat.fam,
      model: primarySeat.api_model,
      max_tokens: Number(primarySeat.max_tokens || 16000),
      temperature: 0,
      cache_key: cacheKey,
      messages,
    });
    costs.push(toCallCostEntry(stageLabel, primarySeat.seat, primarySeat.api_model, res));
    primaryReply = String(res.text || '');
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    const partialCost = (err as { call_cost?: CallCostEntry } | null)?.call_cost;
    if (partialCost && typeof partialCost === 'object') {
      costs.push(partialCost);
    } else {
      // Wave BC (`BUG-R51-3` sibling): fail-closed unpriced timeout/error entry for `s30` cost accounting.
      costs.push(toFailedCallCostEntry(stageLabel, primarySeat.seat, primarySeat.api_model, Date.now() - primaryT0, errMsg));
    }
    for (const c of candidates) {
      logs.push({
        run_token: cp.run_token,
        seat: primarySeat.seat,
        kind: 'enforcer_check',
        rule: 'E-FORFEIT',
        item: `${c.side} ${c.id} (${c.prior_round}->${c.later_round})`,
        flagged_line: c.later_quote,
        reply_error: errMsg.slice(0, 500),
        cure_status: 'RECORD-ONLY',
        cure_reason: `FORFEIT_CHECK_FAIL_CLOSED (${stageLabel}): Primary Enforcer transport error (${errMsg.slice(0, 160)})`,
        at: nowIso,
      });
    }
    return { forfeit: null, logs, costs };
  }

  // Hydrate KJV map for 4-layer verification
  const kjvMap = buildCheckpointKjvMap(cp);
  const hydrateForReply = async (replyText: string): Promise<void> => {
    const citedRefs = extractFourLayerVerseRefs(replyText);
    const missingRefs: VerseRef[] = [];
    for (const r of citedRefs) {
      if (!kjvMap.has(r.key)) {
        const dbBook = e4lCanonDbBook(r.book) || r.book;
        missingRefs.push({ book: dbBook, chapter: r.chapter, verse: r.verse });
      }
    }
    if (missingRefs.length > 0) {
      const dbAny = transports.db as unknown as {
        readVersesByRefs?: (refs: VerseRef[]) => Promise<VerseRow[]>;
        readKjvVerses?: (refs: VerseRef[]) => Promise<VerseRow[]>;
      };
      const reader = dbAny?.readVersesByRefs || dbAny?.readKjvVerses;
      if (typeof reader === 'function') {
        try {
          const fetched = await reader.call(transports.db, missingRefs);
          for (const r of fetched || []) {
            if (r && r.book && r.text) {
              kjvMap.set(`${String(r.book).toLowerCase()} ${r.chapter}:${r.verse}`, String(r.text));
            }
          }
        } catch {
          // fail-closed downstream in checkEnforcerFourLayerSubstance if verse absent
        }
      }
    }
  };

  // Parse Primary Enforcer replies
  const parsedPrimary = new Map<string, { decision: 'CONFIRMED' | 'NOT CONFIRMED'; why: string; raw: string }>();
  const readReply = (replyText: string): void => {
    for (const rawLine of replyText.split(/\r?\n/)) {
      const cl = rawLine.replace(/[*_`]+/g, '').trim();
      const m = cl.match(/^FORFEIT\s*:\s*(F\d+)\s*(?:--|\u2014|\u2013|:)\s*(CONFIRMED|NOT\s+CONFIRMED)\b\s*(?:--|\u2014|\u2013|:)?\s*(.*)$/i);
      if (!m) continue;
      const id = m[1].toUpperCase();
      const dec = /NOT\s+CONFIRMED/i.test(m[2]) ? 'NOT CONFIRMED' : 'CONFIRMED';
      parsedPrimary.set(id, { decision: dec, why: (m[3] || '').trim(), raw: cl });
    }
  };
  await hydrateForReply(primaryReply);
  readReply(primaryReply);
  const checkWhy = (c: ForfeitCandidate, why: string) =>
    checkEnforcerLine(why, 'E-FORFEIT', roundsText, kjvMap, {
      verdict: 'DISAGREE',
      flaggedLine: c.later_quote,
    });

  // A line with a layer left out goes back once: CONFIRMED, so that a true forfeit is not lost (W4, Wall 18426 A 3), and
  // NOT CONFIRMED, because it is a decision (L8-4 b, Wall 19767 C). The return never turns NOT CONFIRMED into a forfeit.
  const sentBack = candidates.flatMap(c => {
    const hit = parsedPrimary.get(c.id);
    const chk = hit ? checkWhy(c, hit.why) : null;
    return hit && chk && !chk.ok ? [{ id: c.id, raw: hit.raw, reason: chk.reason, linksOnly: chk.linksOnly }] : [];
  });
  if ((fourLayersRequired() || enforcerLinksEverywhereEnabled()) && sentBack.length > 0) {
    const sbStage = `${stageLabel}_SENDBACK`;
    const sbT0 = Date.now();
    try {
      const res = await transports.llm.call({
        stage: sbStage,
        seat: primarySeat.seat,
        fam: primarySeat.fam,
        model: primarySeat.api_model,
        max_tokens: Number(primarySeat.max_tokens || 16000),
        temperature: 0,
        cache_key: cacheKey,
        messages: [
          ...messages,
          { role: 'assistant', content: primaryReply },
          { role: 'user', content: buildForfeitFormatRetryPrompt(sentBack) },
        ],
      });
      costs.push(toCallCostEntry(sbStage, primarySeat.seat, primarySeat.api_model, res));
      const reply = String(res.text || '');
      await hydrateForReply(reply);
      const first = new Map(parsedPrimary);
      readReply(reply);
      // Only the lines sent back are read from the second reply.
      for (const [id, hit] of first) if (!sentBack.some(x => x.id === id)) parsedPrimary.set(id, hit);
      for (const x of sentBack) if (x.linksOnly && parsedPrimary.get(x.id)?.decision !== 'CONFIRMED') parsedPrimary.set(x.id, first.get(x.id)!);
      for (const [id, hit] of first) if (hit.decision === 'NOT CONFIRMED' && parsedPrimary.get(id)?.decision !== 'NOT CONFIRMED') parsedPrimary.set(id, hit);
      for (const id of [...parsedPrimary.keys()]) if (!first.has(id)) parsedPrimary.delete(id);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const partialCost = (err as { call_cost?: CallCostEntry } | null)?.call_cost;
      costs.push(
        partialCost && typeof partialCost === 'object'
          ? partialCost
          : toFailedCallCostEntry(sbStage, primarySeat.seat, primarySeat.api_model, Date.now() - sbT0, errMsg),
      );
    }
  }

  const confirmedForOversight: Array<{ cand: ForfeitCandidate; primaryWhy: string; primaryRaw: string }> = [];
  for (const c of candidates) {
    const hit = parsedPrimary.get(c.id);
    if (!hit || hit.decision !== 'CONFIRMED') {
      const ruled = hit && (fourLayersRequired() || enforcerLinksEverywhereEnabled()) ? checkWhy(c, hit.why) : null;
      logs.push({
        run_token: cp.run_token,
        seat: primarySeat.seat,
        kind: 'enforcer_check',
        rule: 'E-FORFEIT',
        item: `${c.side} ${c.id} (${c.prior_round}->${c.later_round})`,
        flagged_line: c.later_quote,
        response_line: hit?.raw || null,
        cure_status: 'RECORD-ONLY',
        cure_reason: hit
          ? `NOT CONFIRMED by Primary Enforcer (${primarySeat.seat}): ${hit.why}${ruled && !ruled.ok ? ` (its layers are not whole: ${ruled.reason})` : ''}`
          : `NOT CONFIRMED (omitted by Primary Enforcer ${primarySeat.seat})`,
        at: nowIso,
      });
      continue;
    }
    const chk = checkWhy(c, hit.why);
    if (!chk.ok) {
      logs.push({
        run_token: cp.run_token,
        seat: primarySeat.seat,
        kind: 'enforcer_check',
        rule: 'E-FORFEIT',
        item: `${c.side} ${c.id} (${c.prior_round}->${c.later_round})`,
        flagged_line: c.later_quote,
        response_line: hit.raw,
        cure_status: 'HELD',
        cure_reason: `FORFEIT HELD (Primary Enforcer 4-layer check failed): ${chk.reason}`,
        at: nowIso,
      });
      continue;
    }
    confirmedForOversight.push({ cand: c, primaryWhy: hit.why, primaryRaw: hit.raw });
  }

  if (confirmedForOversight.length === 0) {
    return { forfeit: null, logs, costs };
  }

  // Gate 3b: Mandatory Second-Enforcer Ergo Oversight Gate (`runErgoOversightGate`, fail-closed!)
  const ovRes = await runErgoOversightGate(
    cp,
    confirmedForOversight.map(x => ({
      id: x.cand.id,
      seat: x.cand.side,
      rule: 'E-FORFEIT',
      flagged_line: `[${x.cand.prior_round} withdrawal: "${x.cand.prior_quote}"] -> [${x.cand.later_round} reliance: "${x.cand.later_quote}"]`,
      right: 'FORFEIT',
      why: x.primaryWhy,
    })),
    transports,
    'panel',
    stageLabel,
    { primarySeatUsed: primarySeat.seat, kjvMap, withLinks: true },
  );
  for (const c of ovRes.costs) costs.push(c);
  for (const l of ovRes.logs) logs.push(l);

  const findings: MidDebateForfeitFinding[] = [];
  for (const x of confirmedForOversight) {
    if (!ovRes.approvedIds.has(x.cand.id)) {
      const vetoWhy = ovRes.vetoedById.get(x.cand.id) || 'vetoed/held by Ergo Oversight';
      logs.push({
        run_token: cp.run_token,
        seat: primarySeat.seat,
        kind: 'enforcer_check',
        rule: 'E-FORFEIT',
        item: `${x.cand.side} ${x.cand.id} (${x.cand.prior_round}->${x.cand.later_round})`,
        flagged_line: x.cand.later_quote,
        response_line: x.primaryRaw,
        cure_status: 'RECORD-ONLY',
        cure_reason: `FORFEIT BLOCKED BY ERGO OVERSIGHT (${oversightSeat.seat}): ${vetoWhy}`,
        at: nowIso,
      });
      continue;
    }
    const ovLog = ovRes.logs.find(
      l => l.rule === 'E-ERGO-OVERSIGHT' && l.item === x.cand.id && l.cure_status === 'CURED',
    );
    const ovWhy = String(ovLog?.response_line || ovLog?.cure_reason || 'APPROVED by Ergo Oversight');
    logs.push({
      run_token: cp.run_token,
      seat: primarySeat.seat,
      kind: 'enforcer_check',
      rule: 'E-FORFEIT',
      item: `${x.cand.side} ${x.cand.id} (${x.cand.prior_round}->${x.cand.later_round})`,
      flagged_line: x.cand.later_quote,
      response_line: x.primaryRaw,
      cure_status: 'UNCURED',
      cure_reason: `CONFIRMED WHOLE-DEBATE FORFEIT (${x.cand.side}, ${stageLabel}): Primary Enforcer (${primarySeat.seat}) CONFIRMED + Ergo Oversight (${oversightSeat.seat}) APPROVED -- ${x.primaryWhy}`,
      at: nowIso,
    });
    findings.push({
      side: x.cand.side,
      stage: stageLabel,
      prior_round: x.cand.prior_round,
      prior_concession_quote: x.cand.prior_quote,
      later_round: x.cand.later_round,
      later_reliance_quote: x.cand.later_quote,
      enforcer_seat: primarySeat.seat,
      enforcer_why: x.primaryWhy,
      oversight_seat: oversightSeat.seat,
      oversight_why: ovWhy,
    });
  }

  if (findings.length === 0) {
    return { forfeit: null, logs, costs };
  }

  const sideSet = new Set<'DEFENDER' | 'CHALLENGER'>(findings.map(f => f.side));
  const offendingSides: Array<'DEFENDER' | 'CHALLENGER'> = [...sideSet].sort();
  const both = offendingSides.length === 2;
  const defForfeit = sideSet.has('DEFENDER');
  const forfeit: MidDebateForfeitRecord = {
    offending_sides: offendingSides,
    stage: stageLabel,
    framework_verdict: both ? 'PARTIAL' : defForfeit ? 'BROKEN' : 'HELD',
    outcome: both ? 'UNDERDETERMINED' : defForfeit ? 'CHALLENGER PREVAILS' : 'DEFENDER PREVAILS',
    panel_split: both ? 'FORFEIT (BOTH SIDES)' : 'FORFEIT (CONCEDED GROUND)',
    findings,
    at: nowIso,
  };
  return { forfeit, logs, costs };
}

/**
 * Wave AG (`Item 9`): Dedicated checkpointed mid-debate grant/withdrawal backfill stage
 * (`MID_DEBATE_GRANTS_R2` after C2/C2B -> `ROUND_D3`; `MID_DEBATE_GRANTS_R3` after C3/C3B -> `ROUND_D4`).
 * Runs Amazon Ergo 1.0 (`enforcer2`, fallback `enforcer`) on transcript-only rounds with a bounded
 * 120s timeout and graceful fail-open fallback to deterministic `harvestSideGrants`.
 */
export async function stageMidDebateGrants(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  phase: 'R2' | 'R3',
  opts?: { timeoutMs?: number },
): Promise<DebateCheckpoint> {
  const stageId: StageId = phase === 'R2' ? 'MID_DEBATE_GRANTS_R2' : 'MID_DEBATE_GRANTS_R3';
  const btdCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const nextStage: StageId =
    btdCfg.enabled && btdCfg.readingsEnabled
      ? phase === 'R2'
        ? 'PHASE2_READINGS_R2_STEP1'
        : 'PHASE2_READINGS_R3_STEP1'
      : phase === 'R2'
        ? 'ROUND_D3'
        : 'ROUND_D4';
  const ergoSeat = cp.seats?.enforcer2 || cp.seats?.enforcer || null;
  const prevState = defaultEnforcerState(cp);
  const prevMdg: MidDebateGrantsCheckpoint = cp.mid_debate_grants || {};

  if (!ergoSeat) {
    const note = `[AUDIT: ${stageId} SKIPPED -- no enforcer2/enforcer seat configured; falling back to deterministic harvestSideGrants]`;
    const skippedRes = {
      seat: 'deterministic',
      model: 'deterministic',
      entries: [] as MidDebateGrantEntry[],
      raw_text: '',
      skipped: true,
      error: 'no enforcer seat configured',
    };
    return {
      ...cp,
      mid_debate_grants:
        phase === 'R2'
          ? { ...prevMdg, after_r2: skippedRes }
          : { ...prevMdg, after_r3: skippedRes },
      enforcer_state: {
        ...prevState,
        review_notes: [...prevState.review_notes, note],
      },
      stage_cursor: nextStage,
    };
  }

  const priorEntriesText =
    phase === 'R3' && prevMdg.after_r2?.entries?.length
      ? formatMidDebateGrantsBlock(prevMdg.after_r2.entries, 'R2')
      : undefined;
  const grantAnchorWarnings: string[] = [];
  const mergedCpWarnings = (): string[] => [...(cp.warnings || []), ...grantAnchorWarnings];
  const messages = injectEnforcerPostureTurns(
    injectEnforcerFourLayerCoreIntoMessages(
      applyReadersLayersRuleToSystemMessage(
        buildMidDebateGrantsMessages({
          phase,
          topic: cp.request.topic,
          rounds: {
            CR1: cp.rounds.CR1,
            DR1: cp.rounds.DR1,
            CR2: cp.rounds.CR2,
            DR2: cp.rounds.DR2,
            ...(phase === 'R3' ? { CR3: cp.rounds.CR3, DR3: cp.rounds.DR3 } : {}),
          },
          priorEntriesText,
        }),
        'GRANTS',
        undefined,
        grantAnchorWarnings,
      ),
    ),
    cp.enforcer_posture_exchanges?.[ergoSeat.seat],
  );

  const configuredMdgMaxTok = Number(ergoSeat.max_tokens || 0);
  const isOpenAiMdg =
    ergoSeat.fam === 'openai' ||
    /^gpt-/i.test(String(ergoSeat.api_model || '').replace(/^openai\//i, ''));
  // Wave BF (`BUG-TS53-2`) + Wave BJ Hotfix 5 (`v0.73.5`): OpenAI direct rejects max_completion_tokens > 128000,
  // and Meta direct (`ember11`, `max_tokens: 64000`) must not be forced up to Ergo's 131072 floor.
  // Preserve Ergo/Bedrock's >= 131072 floor while respecting every other seat's configured max_tokens (>= 16384).
  const isBedrockMdg =
    ergoSeat.fam === 'bedrock' || /ergo/i.test(String(ergoSeat.api_model || ''));
  const mdgMaxTokens = isOpenAiMdg
    ? Math.min(configuredMdgMaxTok > 0 ? configuredMdgMaxTok : 16384, 128000)
    : isBedrockMdg
      ? Math.max(configuredMdgMaxTok, 131072)
      : Math.max(configuredMdgMaxTok, 16384);
  const timeoutMs = Math.max(50, opts?.timeoutMs ?? MID_DEBATE_GRANTS_TIMEOUT_MS);
  const newCosts = [...cp.call_costs];
  const t0 = Date.now();
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const llmPromise = transports.llm.call({
      stage: stageId,
      seat: ergoSeat.seat,
      fam: ergoSeat.fam,
      model: ergoSeat.api_model,
      max_tokens: mdgMaxTokens,
      temperature: 0,
      timeout_ms: timeoutMs,
      stepDeadlineMs: Date.now() + timeoutMs,
      cache_key: `${cp.run_token}:${stageId.toLowerCase()}:${ergoSeat.seat}`,
      messages,
    });
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${stageId} timed out after ${timeoutMs}ms`)), timeoutMs);
    });
    const res = await Promise.race([llmPromise, timeoutPromise]);
    newCosts.push(toCallCostEntry(stageId, ergoSeat.seat, ergoSeat.api_model, res));
    const finishReason = String(res.normalized_finish_reason || res.finish_reason || '').toLowerCase();
    const rawTrimmed = String(res.text || '').trim();
    if (finishReason === 'max_tokens' || finishReason === 'length' || rawTrimmed.length === 0) {
      const reason =
        rawTrimmed.length === 0
          ? `empty response (finish_reason=${finishReason || 'unknown'})`
          : `truncated at max_tokens (finish_reason=${finishReason}, chars=${rawTrimmed.length})`;
      const note = `[AUDIT: ${stageId} TRUNCATED/EMPTY -- ${reason}; falling back to deterministic harvestSideGrants]`;
      const skippedRes = {
        seat: ergoSeat.seat,
        model: ergoSeat.api_model,
        entries: [] as MidDebateGrantEntry[],
        raw_text: res.text,
        skipped: true,
        error: reason,
      };
      return {
        ...cp,
        mid_debate_grants:
          phase === 'R2'
            ? { ...prevMdg, after_r2: skippedRes }
            : { ...prevMdg, after_r3: skippedRes },
        enforcer_state: {
          ...prevState,
          review_notes: [...prevState.review_notes, ...grantAnchorWarnings, note],
        },
        ...(mergedCpWarnings().length > 0 ? { warnings: mergedCpWarnings() } : {}),
        call_costs: newCosts,
        enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
        stage_cursor: nextStage,
      };
    }
    let effectiveGrantsText = res.text;
    let grantsMissingAfter: string[] = readersLayersRuleEnabled() ? listGrantsWithoutLayers(res.text) : [];
    let grantsSendBackFailed = false;
    const grantsLayerNotes: string[] = [];
    const grantsLayerWarnings: string[] = [];
    if (readersLayersRuleEnabled() && leftOutLayersConsequenceEnabled() && grantsMissingAfter.length > 0) {
      const sbStageId = `${stageId}_LAYERS_SENDBACK`;
      const sbT0 = Date.now();
      let sbTimer: ReturnType<typeof setTimeout> | null = null;
      try {
        const sbPromise = transports.llm.call({
          stage: sbStageId,
          seat: ergoSeat.seat,
          fam: ergoSeat.fam,
          model: ergoSeat.api_model,
          max_tokens: mdgMaxTokens,
          temperature: 0,
          timeout_ms: timeoutMs,
          stepDeadlineMs: Date.now() + timeoutMs,
          cache_key: `${cp.run_token}:${sbStageId.toLowerCase()}:${ergoSeat.seat}`,
          messages: [
            ...messages,
            { role: 'assistant', content: res.text },
            { role: 'user', content: buildGrantsLayersSendBackPrompt(grantsMissingAfter) + blankGrantLayersLine(res.text, grantsMissingAfter) },
          ],
        });
        const sbTimeoutPromise = new Promise<never>((_, reject) => {
          sbTimer = setTimeout(() => reject(new Error(`${sbStageId} timed out after ${timeoutMs}ms`)), timeoutMs);
        });
        const sbRes = await Promise.race([sbPromise, sbTimeoutPromise]);
        newCosts.push(toCallCostEntry(sbStageId, ergoSeat.seat, ergoSeat.api_model, sbRes));
        const sbFinish = String(sbRes.normalized_finish_reason || sbRes.finish_reason || '').toLowerCase();
        const sbTrimmed = String(sbRes.text || '').trim();
        if (sbFinish === 'max_tokens' || sbFinish === 'length' || sbTrimmed.length === 0) {
          grantsSendBackFailed = true;
          const failNote = `LAYERS RULE (${stageId}): HELD: SEND-BACK CALL FAILED (NOT COMPLETE) on ${grantsMissingAfter.join(', ')} (${sbTrimmed.length === 0 ? 'empty' : `truncated:${sbFinish}`}).`;
          grantsLayerNotes.push(`[AUDIT: ${failNote}]`);
          grantsLayerWarnings.push(failNote);
        } else {
          const merged = mergeGrantsLayersSendBackReply(res.text, sbRes.text, grantsMissingAfter);
          effectiveGrantsText = merged.mergedText;
          grantsMissingAfter = merged.stillMissingIds;
        }
      } catch (sbErr) {
        const sbMsg = sbErr instanceof Error ? sbErr.message : String(sbErr);
        const partialSbCost = (sbErr as { call_cost?: CallCostEntry } | null)?.call_cost;
        if (partialSbCost && typeof partialSbCost === 'object') {
          newCosts.push(partialSbCost);
        } else {
          newCosts.push(toFailedCallCostEntry(sbStageId, ergoSeat.seat, ergoSeat.api_model, Date.now() - sbT0, sbMsg));
        }
        grantsSendBackFailed = true;
        const failNote = `LAYERS RULE (${stageId}): HELD: SEND-BACK CALL FAILED (NOT COMPLETE) on ${grantsMissingAfter.join(', ')} (${sbMsg.slice(0, 180)}).`;
        grantsLayerNotes.push(`[AUDIT: ${failNote}]`);
        grantsLayerWarnings.push(failNote);
      } finally {
        if (sbTimer) clearTimeout(sbTimer);
      }
    }

    let parsedEntries = parseMidDebateGrantsReply(effectiveGrantsText);
    let notEnteredNoLayers: MidDebateGrantEntry[] = [];
    let heldNoLayers: MidDebateGrantEntry[] = [];
    if (readersLayersRuleEnabled() && leftOutLayersConsequenceEnabled() && grantsMissingAfter.length > 0) {
      const split = splitGrantsByValidLayers(effectiveGrantsText);
      const missingParsed = parseMidDebateGrantsReply(split.missingText);
      // WALL-17702 A.1(a): BOTH normal non-entry AND failed send-back remove unlayered grants
      // from `parsedEntries` so a held grant NEVER enters or serves onward; held grants are
      // printed once apart with `HELD: SEND-BACK CALL FAILED | NOT COMPLETE`.
      parsedEntries = parseMidDebateGrantsReply(split.validText);
      if (grantsSendBackFailed) {
        heldNoLayers = missingParsed;
      } else {
        notEnteredNoLayers = missingParsed;
        for (const e of notEnteredNoLayers) {
          const note = `LAYERS RULE (${stageId}): NOT ENTERED: NO LAYERS (${e.side} [${e.round}] ${e.kind}): "${e.quote}"`;
          grantsLayerNotes.push(`[AUDIT: ${note}]`);
          grantsLayerWarnings.push(note);
        }
      }
    }
    const hasPriorR2Ledger = Boolean(prevMdg.after_r2 && !prevMdg.after_r2.skipped);
    const entries =
      phase === 'R3' && hasPriorR2Ledger
        ? filterUnbackedMidDebateReassertions(parsedEntries, prevMdg.after_r2!.entries, cp.rounds)
        : parsedEntries;
    const stageRes = {
      seat: ergoSeat.seat,
      model: ergoSeat.api_model,
      entries,
      raw_text: effectiveGrantsText,
      skipped: false,
      error: null,
      ...(readersLayersRuleEnabled() ? { decisions_without_layers: grantsMissingAfter } : {}),
      ...(notEnteredNoLayers.length > 0 ? { not_entered_no_layers: notEnteredNoLayers } : {}),
      ...(heldNoLayers.length > 0 ? { held_no_layers: heldNoLayers } : {}),
      ...(grantsSendBackFailed ? { layers_sendback_failed: true } : {}),
    };
    const combinedReviewNotes = [...grantAnchorWarnings, ...grantsLayerNotes];
    const combinedCpWarnings = [...mergedCpWarnings(), ...grantsLayerWarnings];
    const updatedAfterGrants: DebateCheckpoint = {
      ...cp,
      mid_debate_grants:
        phase === 'R2'
          ? { ...prevMdg, after_r2: stageRes }
          : { ...prevMdg, after_r3: stageRes },
      ...(combinedReviewNotes.length > 0
        ? {
            enforcer_state: {
              ...prevState,
              review_notes: [...prevState.review_notes, ...combinedReviewNotes],
            },
          }
        : {}),
      ...(combinedCpWarnings.length > 0 ? { warnings: combinedCpWarnings } : {}),
      call_costs: newCosts,
      enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
      stage_cursor: nextStage,
    };
    // Wave AL (`W-AL-1`): run symmetric live mid-debate conceded-ground forfeit check after R2/R3 grants.
    const forfeitCheck = await runMidDebateConcededGroundForfeitCheck(updatedAfterGrants, phase, transports);
    const mergedCosts = [...updatedAfterGrants.call_costs, ...forfeitCheck.costs];
    const mergedLogs = [...(updatedAfterGrants.enforcer_log || []), ...forfeitCheck.logs];
    if (forfeitCheck.forfeit) {
      return {
        ...updatedAfterGrants,
        mid_debate_forfeit: forfeitCheck.forfeit,
        call_costs: mergedCosts,
        enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
        enforcer_log: mergedLogs,
        enforcer_state: {
          ...prevState,
          review_notes: [
            ...prevState.review_notes,
            ...grantAnchorWarnings,
            `[AUDIT: W-AL-1 WHOLE-DEBATE FORFEIT (${forfeitCheck.forfeit.stage}) -- ${forfeitCheck.forfeit.offending_sides.join('+')} -> ${forfeitCheck.forfeit.framework_verdict} / ${forfeitCheck.forfeit.outcome}]`,
          ],
        },
        stage_cursor: 'PERSIST_AND_DRIVE',
      };
    }
    return {
      ...updatedAfterGrants,
      call_costs: mergedCosts,
      enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
      enforcer_log: mergedLogs,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const partialCost = (err as { call_cost?: CallCostEntry } | null)?.call_cost;
    if (partialCost && typeof partialCost === 'object') {
      newCosts.push(partialCost);
    } else {
      // Wave BC (`BUG-R51-3`): emit fail-closed unpriced timeout/error entry (`cost_usd: null`,
      // `priced: false`, `finish_reason: 'timeout' | 'error'`, `elapsed_ms`) so timed-out
      // `MID_DEBATE_GRANTS_R2`/`R3` calls never vanish silently from `call_costs` (`s30`).
      newCosts.push(toFailedCallCostEntry(stageId, ergoSeat.seat, ergoSeat.api_model, Date.now() - t0, msg));
    }
    const note = `[AUDIT: ${stageId} SKIPPED -- ${msg}; falling back to deterministic harvestSideGrants]`;
    const skippedRes = {
      seat: ergoSeat.seat,
      model: ergoSeat.api_model,
      entries: [] as MidDebateGrantEntry[],
      raw_text: '',
      skipped: true,
      error: msg,
    };
    return {
      ...cp,
      mid_debate_grants:
        phase === 'R2'
          ? { ...prevMdg, after_r2: skippedRes }
          : { ...prevMdg, after_r3: skippedRes },
      enforcer_state: {
        ...prevState,
        review_notes: [...prevState.review_notes, ...grantAnchorWarnings, note],
      },
      ...(mergedCpWarnings().length > 0 ? { warnings: mergedCpWarnings() } : {}),
      call_costs: newCosts,
      enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
      stage_cursor: nextStage,
    };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

/**
 * Legacy helper executing all 8 rounds sequentially via `stageSingleRound`
 * (and `stageSingleRoundRetry` whenever a `*B` retry stage is queued, plus
 * Wave AG `MID_DEBATE_GRANTS_R2`/`R3` after C2/C3).
 */
export async function stageRoundsD1C4(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  let cur = cp;
  for (const spec of ROUND_SPECS) {
    cur = await stageSingleRound(cur, transports, spec.key);
    if (cur.stage_cursor === (`ROUND_${spec.key}B` as StageId)) {
      cur = await stageSingleRoundRetry(cur, transports, spec.key);
    }
    if (cur.stage_cursor === 'MID_DEBATE_GRANTS_R2') {
      cur = await stageMidDebateGrants(cur, transports, 'R2');
      if (cur.stage_cursor === 'PERSIST_AND_DRIVE') break;
    } else if (cur.stage_cursor === 'MID_DEBATE_GRANTS_R3') {
      cur = await stageMidDebateGrants(cur, transports, 'R3');
      if (cur.stage_cursor === 'PERSIST_AND_DRIVE') break;
    }
  }
  return cur;
}

/**
 * Deterministic `C4P.all` audit on Challenger Close (`DR4`): flags new verse references
 * introduced in `DR4` that were not cited in `DR1..DR3` and any forbidden premise list /
 * `PRESSED WITH:` lines in `DR4`.
 */
/**
 * Strips quoted words inside `OPPONENT'S GRANTS:` and `OPPONENT'S CONTRADICTIONS:` blocks
 * (exact port of live n8n `Build Synthesis` `__ogrS`) so quoted Defender verses inside DR4
 * grants/contradictions do not trigger false `C4P` new-verse flags.
 */
function stripOpponentGrantsAndContradictionsQuotes(text: string): string {
  return stripCloseRoundOpponentGrantQuotes(text);
}

/**
 * Full deterministic `C4P.all` audit on Challenger Close (`DR4`) matching live n8n `Build Synthesis`:
 * - Applies `__ogrS` before new-verse scan
 * - Detects `CLOSE-ROUND BOOK CHECK` (bare `ch:v` without book name when earlier rounds named `ch:v`)
 * - Detects `C4P.renum` (`CLOSE-ROUND NUMBERING MAP`)
 * - Flags forbidden premise lists / `PRESSED WITH:` lines in `DR4`
 * - Emits exact `[CLOSE-ROUND NEW-VERSE CHECK]` wording
 */
export function auditChallengerCloseC4P(rounds: DebateCheckpoint['rounds']): {
  new_verses: string[];
  bare_book_checks: string[];
  new_press_lines: string[];
  renumbered: boolean;
  dr4_notes: string;
} {
  const priorChalList = extractScopedVerseKeys(
    [rounds.DR1 || '', rounds.DR2 || '', rounds.DR3 || ''].join('\n'),
    12,
  );
  const priorChal = new Set(priorChalList);
  const priorByCv = new Map<string, string[]>();
  for (const k of priorChalList) {
    const cv = k.replace(/.* /, '');
    const arr = priorByCv.get(cv) || [];
    if (!arr.includes(k)) arr.push(k);
    priorByCv.set(cv, arr);
  }
  const dr4Raw = String(rounds.DR4 || '');
  const dr4Stripped = stripOpponentGrantsAndContradictionsQuotes(dr4Raw);
  const dr4Refs = [...new Set(extractScopedVerseKeys(dr4Stripped, 12))];
  const newVerses = dr4Refs.filter(v => !priorChal.has(v));

  // CLOSE-ROUND BOOK CHECK: bare `ch:v` without preceding book name
  const bareBookChecks: string[] = [];
  const seenBare = new Set<string>();
  const bareRe = /(?:^|[^A-Za-z0-9:])(\d{1,3}:\d{1,3})\b/g;
  for (const m of dr4Stripped.matchAll(bareRe)) {
    const cv = m[1];
    const before = dr4Stripped.slice(Math.max(0, (m.index ?? 0) - 24), m.index ?? 0);
    if (/(?:[1-3]\s+)?[A-Z][a-z]+\.?\s*$/.test(before)) continue;
    const earlier = priorByCv.get(cv);
    if (earlier && earlier.length && !seenBare.has(cv)) {
      seenBare.add(cv);
      bareBookChecks.push(`${cv} (${earlier.join(', ')} named earlier)`);
    }
  }

  // C4P.renum: detect close-round link renumbering mismatch vs DR1
  const dr1Nums = [...new Set([...String(rounds.DR1 || '').matchAll(/\bLINK\s+(\d+)\b/gi)].map(m => Number(m[1])))];
  const dr4Nums = [...new Set([...dr4Raw.matchAll(/\bLINK\s+(\d+)\b/gi)].map(m => Number(m[1])))];
  const renumbered = dr1Nums.length > 0 && dr4Nums.some(n => !dr1Nums.includes(n));

  const newPressLines: string[] = [];
  for (const ln of dr4Raw.split(/\r?\n/)) {
    if (/(?:UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES|PRESSED\s+WITH\s*:)/i.test(ln) || isPressListHeadingLine(ln, { lister: 'ANY' })) {
      newPressLines.push(ln.trim().slice(0, 140));
    }
  }
  const notes: string[] = [];
  if (newVerses.length) {
    notes.push(
      `[CLOSE-ROUND NEW-VERSE CHECK -- by code: challenger close (DR4) cites ${newVerses.length} verse(s) not cited in DR1-DR3 (NOT COUNTED): ${newVerses.slice(0, 15).join(', ')}]`,
    );
  }
  if (bareBookChecks.length) {
    notes.push(
      `[CLOSE-ROUND BOOK CHECK -- by code: challenger writes ${bareBookChecks.join(', ')} with no book; not marked NEW, not cleared: read the sentence for its book.]`,
    );
  }
  if (renumbered) {
    notes.push(
      `[CLOSE-ROUND NUMBERING MAP (C4P.renum) -- challenger close references link numbers [${dr4Nums.join(',')}] outside DR1 links [${dr1Nums.join(',')}]]`,
    );
  }
  if (newPressLines.length) {
    notes.push(
      `[AUDIT: CHALLENGER CLOSE NEW PRESS (C4P, ruling 377) -- ${newPressLines.length} DISREGARDED press/premise line(s) in DR4]`,
    );
  }
  return {
    new_verses: newVerses,
    bare_book_checks: bareBookChecks,
    new_press_lines: newPressLines,
    renumbered,
    dr4_notes: notes.length ? '\n\n' + notes.join('\n') : '',
  };
}

/**
 * Full deterministic `S-A..S-K` + `AUDIT v28` / `synth_verdict` synthesis audit
 * matching live Main Rev 49 `Build Save Body`.
 */
export function auditSynthesisChecksSK(
  synthText: string,
  rounds: DebateCheckpoint['rounds'],
  oracleSide: 'defender' | 'challenger' | null,
  c4p?: ReturnType<typeof auditChallengerCloseC4P>,
  referenceCorpus?: string,
): { synth_verdict: string[]; checks: string[] } {
  const c4pSafe = c4p ?? auditChallengerCloseC4P(rounds);
  const sy = String(synthText || '');
  const lines = sy.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const synthVerdict: string[] = [];
  const checks: string[] = [];
  const cut = (s: string) => s.replace(/\s+/g, ' ').slice(0, 120);

  const defRaw = [rounds.CR1, rounds.CR2, rounds.CR3, rounds.CR4].filter(Boolean).join('\n');
  const chalRaw = [rounds.DR1, rounds.DR2, rounds.DR3, rounds.DR4].filter(Boolean).join('\n');
  const defRefs = new Set(extractScopedVerseKeys(defRaw, 12));
  const chalRefs = new Set(extractScopedVerseKeys(chalRaw, 12));

  // AUDIT v28: SYNTHESIS VERDICT CHECK (`synth_verdict`)
  const verdictRe = /\b(?:DEFENDER WINS|CHALLENGER WINS|VERDICT:\s*(?:HELD|BROKEN|PARTIAL)|(?:defender|challenger)\s+(?:prevails|won\s+the\s+debate|wins\s+the\s+debate))\b/gi;
  for (const m of sy.matchAll(verdictRe)) {
    if (!synthVerdict.includes(m[0])) synthVerdict.push(m[0]);
  }
  if (synthVerdict.length) {
    checks.push(
      `[AUDIT v28: SYNTHESIS VERDICT CHECK -- synthesis emitted verdict phrase(s) despite no-verdict rule: ${synthVerdict.join('; ')}. REVIEW THIS ROW.]`,
    );
  }

  // S-A: "both" item naming a verse only one side cited
  // Wave K (`BUG-TS8-SA-RANGE`): evaluate verse ranges (`Matthew 1:16-25`) as satisfied when BOTH
  // sides cited at least one verse within the range, while still flagging any one-sided range or
  // standalone verse `Book ch:v`.
  const saRangeRe = new RegExp(
    `(?<![A-Za-z0-9])(${CANONICAL_BOOK_REGEX_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})\\s*[-\\u2013\\u2014]\\s*(\\d{1,3})(?!\\d|:\\d)`,
    'gi',
  );
  let inSection1MethodIntro = false;
  for (const l of lines) {
    const cleanHead = l.replace(/[*_`]+/g, '').trim();
    if (/^#{1,4}\s+1\.\s*How\s+to\s+Read\s+This\s+Debate\b/i.test(cleanHead)) {
      inSection1MethodIntro = true;
    } else if (/^#{1,4}\s+[2-9]\./i.test(cleanHead)) {
      inSection1MethodIntro = false;
    }
    if (/\bboth\s+(?:sides|debaters)\b/i.test(l)) {
      const isMethodIntroLine =
        inSection1MethodIntro ||
        /\b(?:same\s+method|drawn\s+from\s+Isaiah\s+28:10|four[- ]layer\s+method|how\s+to\s+read\s+this\s+debate)\b/i.test(
          l,
        );
      const oneSided: string[] = [];
      const seenOneSided = new Set<string>();
      const pushOneSided = (k: string) => {
        if (!seenOneSided.has(k)) {
          seenOneSided.add(k);
          oneSided.push(k);
        }
      };
      const lWithoutRanges = l.replace(saRangeRe, (fullMatch, rawBook: string, chStr: string, v1Str: string, v2Str: string) => {
        const rangeKeys = extractScopedVerseKeys(fullMatch, 24);
        if (rangeKeys.length >= 2) {
          const defHas = rangeKeys.some(k => defRefs.has(k));
          const chalHas = rangeKeys.some(k => chalRefs.has(k));
          if (!(defHas && chalHas)) {
            const canonB = normalizeCanonicalKjvBook(rawBook) || rawBook;
            pushOneSided(`${canonB} ${chStr}:${v1Str}-${v2Str}`);
          }
          return ' ';
        }
        return fullMatch;
      });
      const standaloneRefs = extractScopedVerseKeys(lWithoutRanges, 12);
      for (const r of standaloneRefs) {
        if (isMethodIntroLine && r.toLowerCase() === 'isaiah 28:10') continue;
        if (!(defRefs.has(r) && chalRefs.has(r))) {
          pushOneSided(r);
        }
      }
      if (oneSided.length) {
        checks.push(
          `[AUDIT: SYNTHESIS CHECK (S-A) -- a "both" item names a verse one side never names (${oneSided.slice(0, 4).join(', ')}): "${cut(l)}"]`,
        );
        break;
      }
    }
  }

  // S-B: forbidden word "unanswered" or "every link answered" while open presses remain
  if (/\bunanswered\b/i.test(sy)) {
    checks.push('[AUDIT: SYNTHESIS CHECK (S-B) -- synthesis used forbidden word "unanswered" on close round.]');
  }

  // S-C: item listed under Section 1 (uncontested) that stands in either side's premise list
  const sec1End = sy.search(/\n\s*(?:#+\s*)?2\.\s*Concessions/i);
  const sec1 = sec1End > 0 ? sy.slice(0, sec1End) : '';
  const pressedList = new Set(extractPressedVerses([rounds.DR2, rounds.CR3]));
  if (sec1 && pressedList.size) {
    // Wave V (`BUG-TS18-4`): deduplicate overlapping verse keys in S-C audit output.
    const overlap = [...new Set(extractScopedVerseKeys(sec1, 12).filter(r => pressedList.has(r)))];
    if (overlap.length) {
      checks.push(
        `[AUDIT: SYNTHESIS CHECK (S-C) -- item(s) listed as uncontested in section 1 name verses carried in a closing premise list: ${overlap.slice(0, 6).join(', ')}]`,
      );
    }
  }

  // S-D: synthesis says drift guards bind both seats (Rulings 382/383)
  for (const l of lines) {
    if (/\bguards?\b[^.\n]{0,80}\bbinds?\b[^.\n]{0,40}\bboth\s+(?:seats|sides)\b|\bboth\s+(?:seats|sides)\b[^.\n]{0,40}\bbound\s+by\b[^.\n]{0,30}\bguards?\b/i.test(l)) {
      checks.push(`[AUDIT: SYNTHESIS CHECK (S-D) -- synthesis says the guards bind both seats; guards bind the Oracle seat only: "${cut(l)}"]`);
      break;
    }
  }

  // S-E: synthesis attributes a concession/withdrawal not supported by that side's rounds
  const synGiveMeta = extractSynthesisGiveGroundClaimsWithMeta(sy, rounds);
  if (synGiveMeta.truncatedCount > 0) {
    checks.push(
      `[AUDIT: SYNTHESIS CHECK (S-E CAP) -- E-SYN claim extractor hit cap of ${synGiveMeta.cap}; ${synGiveMeta.truncatedCount} additional give-ground claim(s) were not queued]`,
    );
  }
  for (const g of synGiveMeta.items) {
    if (g.own_give_ground === '(none found)') {
      checks.push(
        `[AUDIT: SYNTHESIS CHECK (S-E) -- synthesis says the ${g.side.toLowerCase()} ${g.verb}, but no ${g.side.toLowerCase()} round holds explicit give-ground wording: "${cut(g.sentence)}"]`,
      );
      break;
    }
  }

  // S-F: synthesis claims close pressed nothing new while C4P found new press(es)
  // Wave V (`BUG-TS18-4`): when `new_press_lines.length === 0` and synthesis explicitly
  // acknowledges the C4P new-in-close verse count/verses in the SAME sentence (without claiming
  // "no new verses"), do not false-fire S-F (Run 18 `synthesis.txt:L74`).
  if (c4pSafe.new_verses.length > 0 || c4pSafe.new_press_lines.length > 0) {
    const sfRe =
      /\b(?:close|closing\s+round)\b[^.\n]{0,60}\b(?:pressed\s+nothing\s+new|no\s+new\s+press|no\s+new\s+verses)\b/gi;
    const ackNewVersesRe =
      /\b(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:new\s+)?verses?|new\s+verses?|not\s+cited\s+in\s+DR1|earlier\s+rounds\s+had\s+not\s+named|NOT\s+COUNTED)\b/i;
    let shouldFireSf = false;
    for (const m of sy.matchAll(sfRe)) {
      const mIdx = m.index ?? 0;
      const sentStart = Math.max(sy.lastIndexOf('\n', mIdx), sy.lastIndexOf('.', mIdx)) + 1;
      const nextNl = sy.indexOf('\n', mIdx + m[0].length);
      const nextDot = sy.indexOf('.', mIdx + m[0].length);
      const sentEnd =
        nextNl >= 0 && nextDot >= 0
          ? Math.min(nextNl, nextDot)
          : nextNl >= 0
            ? nextNl
            : nextDot >= 0
              ? nextDot
              : sy.length;
      const sentence = sy.slice(sentStart, sentEnd);
      const deniedNewVerses = /\bno\s+new\s+verses\b/i.test(m[0]);
      const namesC4pVerse = c4pSafe.new_verses.some(v => sentence.toLowerCase().includes(v.toLowerCase()));
      const acknowledgedInSameSentence =
        c4pSafe.new_press_lines.length === 0 &&
        !deniedNewVerses &&
        (ackNewVersesRe.test(sentence) || namesC4pVerse);
      if (!acknowledgedInSameSentence) {
        shouldFireSf = true;
        break;
      }
    }
    if (shouldFireSf) {
      checks.push(
        `[AUDIT: SYNTHESIS CHECK (S-F) -- synthesis says the close pressed nothing new while C4P found ${c4pSafe.new_verses.length} new verse(s) and ${c4pSafe.new_press_lines.length} press line(s).]`,
      );
    }
  }

  // S-G: Psalm 2:7 without its 3 NT occasions on Oracle side
  const oracleRaw = oracleSide === 'defender' ? defRaw : oracleSide === 'challenger' ? chalRaw : '';
  if (oracleSide && /\bPsalms?\s+2:7\b/i.test(oracleRaw)) {
    const ntReq = ['Acts 13:33', 'Hebrews 5:5', 'Hebrews 1:5'];
    const miss = ntReq.filter(r => !new RegExp(`\\b${r.replace(/\s+/g, '\\s+')}\\b`, 'i').test(oracleRaw));
    if (miss.length) {
      checks.push(
        `[AUDIT: SYNTHESIS CHECK (S-G) -- the Debate Oracle seat (${oracleSide}) quotes Psalm 2:7 without its three NT occasions; missing: ${miss.join(', ')}]`,
      );
    }
  }

  // S-H: Matthew 1:20 "that which is conceived in her is of the Holy Ghost" without "Joseph, thou son of David"
  if (oracleSide && /that which is conceived in her is of the Holy Ghost/i.test(oracleRaw)) {
    if (!/Joseph,\s*thou son of David/i.test(oracleRaw)) {
      checks.push(
        `[AUDIT: SYNTHESIS CHECK (S-H) -- the Debate Oracle seat (${oracleSide}) quotes Matthew 1:20 without "Joseph, thou son of David".]`,
      );
    }
  }

  // S-I & S-J: quoted phrases in synthesis attributed to wrong side or standing in neither side
  // Wave D (`BUG-TS5-4` / `WALL-14742..14744`) + Wave E (`BUG-TS6-4`) + Wave H (`BUG-TS7-SYN-FP`):
  // - Normalize KJV italic brackets `[...]` and strip trailing punctuation `[.,;:!?]` on matched
  //   quote tokens so `"mother phrase does not deny fathers there."` matches C3's trailing comma.
  // - Match balanced quote spans `[^"\u201d\n]+` first, then filter `24..140` chars.
  // - Ignore negated meta-examples (`contains no`, `no placeholder`, `finds no specimen`) in S-J.
  // - Track active section headings (`### What the defender's close round answered`) and strip
  //   object-position side mentions (`answered the challenger's`, `against the defender's`) plus
  //   direct KJV verse-ref quotes (`Hebrews 7:10 "..."`) so S-I never fires false positives on
  //   Defender-subject sentences mentioning the Challenger as object or Section 1 `[L1]` verses.
  const normSynthQuote = (s: string): string =>
    s
      .toLowerCase()
      .replace(/[\[\]"'\u2018\u2019\u201c\u201d*`]/g, '')
      // Wave Q (`BUG-TS14-3` / `SYN L35, L37, L40`): strip Markdown emphasis (`*`, `` ` ``, word-edge `_`)
      // so `"the conception is assigned to the Holy Ghost, **not to Joseph**."` matches verbatim `[DR1]` text.
      .replace(/(^|[\s(])_+|_+([\s.,;:!?)]|$)/g, '$1$2')
      // Wave M (`BUG-TS9-SI-FP` residual): normalize punctuation immediately following a
      // chapter:verse reference (e.g. DR3 `1 Corinthians 11:8: "For the man..."` vs CR3/synthesis
      // `1 Corinthians 11:8 "For the man..."`) so identical verse citations match both sides.
      .replace(/(\b\d{1,3}:\d{1,3}(?:-\d{1,3})?)\s*[:;,-]+(?=\s)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[.,;:!?]+$/g, '')
      .trim();
  const defLow = normSynthQuote(defRaw);
  const chalLow = normSynthQuote(chalRaw);
  // Wave P (`BUG-TS13-4` `S-J` ellipsis extension) + Wave Q (`BUG-TS14-3` leading `[CR/DR]` quote tag strip)
  // + Wave AO (`BUG-R35-5`, Run 35 `S-J` `"... The line to David runs by"`):
  // - Strip leading/trailing ellipses (`...` / `\u2026`) and leading inline round tags (`[DR2]`)
  //   before `normSynthQuote` matching so leading-ellipsis excerpts match verbatim round text
  //   while internal-ellipsis splices still require both halves in forward order within 1,500 chars.
  const stripLeadingQuoteRoundTag = (q: string): string =>
    String(q || '')
      .replace(/^\s*(?:\u2026|\.{3}|\.\s+\.\s+\.)\s*/, '')
      .replace(/^\s*\[\s*(?:CR|DR)\s*[1-4]\b[^\]]*\]\s*/i, '')
      .replace(/^\s*(?:\u2026|\.{3}|\.\s+\.\s+\.)\s*/, '')
      .replace(/\s*(?:\u2026|\.{3}|\.\s+\.\s+\.)\s*$/, '');
  const synthQuoteInCorpus = (qRaw: string, corpusLow: string): boolean => {
    const qClean = stripLeadingQuoteRoundTag(qRaw);
    const ql = normSynthQuote(qClean).slice(0, 48).replace(/[.,;:!?]+$/g, '').trim();
    if (ql && corpusLow.includes(ql)) return true;
    if (!/\u2026|\.{3}|\.\s+\.\s+\./.test(qClean)) return false;
    const segs = qClean
      .split(/\s*(?:\u2026|\.{3}|\.\s+\.\s+\.)\s*/)
      .map(part => normSynthQuote(part).replace(/[.,;:!?]+$/g, '').trim())
      .filter(s => s.length >= 2);
    if (segs.length < 2) return false;
    const totalLen = segs.reduce((acc, s) => acc + s.length, 0);
    if (totalLen < 12) return false;
    let searchFrom = 0;
    while (searchFrom < corpusLow.length) {
      const startPos = corpusLow.indexOf(segs[0], searchFrom);
      if (startPos < 0) return false;
      let cursor = startPos + segs[0].length;
      let allMatched = true;
      for (let k = 1; k < segs.length; k++) {
        const nextPos = corpusLow.indexOf(segs[k], cursor);
        // Wave W (`BUG-TS19-2`): allow up to 1500 chars between ellipsis halves within the same
        // side's answer block (e.g. Run 19 `CR2 L67..L69` 1,108c apart) while still requiring both
        // halves verbatim in forward order on that side.
        if (nextPos < 0 || nextPos - cursor > 1500) {
          allMatched = false;
          break;
        }
        cursor = nextPos + segs[k].length;
      }
      if (allMatched) return true;
      searchFrom = startPos + 1;
    }
    return false;
  };
  // Wave W (`BUG-TS19-2`): allow intervening quantifiers (`the one challenger narrowing`), `flag(?:ged|s|ging)?`
  // (`flagged the challenger's step`), and protect immediately-preceding possessive speaker introducers
  // (`set against the defender's grant "..."`, `set against the challenger's press on the same row: "..."`,
  // `, and the defender's answer, "..."`) via `directPossessiveSpeakerRe` BEFORE object stripping.
  const stripObjectSideRe =
    /\b(?:charged|press(?:ed|es|ing)?|challeng(?:ed|es|ing)?|listed|named|raised|cited|answer(?:ed|s|ing)?|rebut(?:ted|s|ting)?|flag(?:ged|s|ging)?|against|by|from|in|of|on|to)\s+(?:(?:the|each|every|all|both|one|two|three|four|five|six|seven|eight|nine|ten|\d+|its|his|her|their|that|this|those|these)\s+){0,3}(?:defen(?:der|se)|challeng(?:er|e))(?:'s|\u2019s)?\b|(?:(?:\b(?:that|which|when|where|as)\s+|\bthe\s+(?:exact\s+)?(?:lexeme|verse|point|text|opening|press|phrase|reading)\s+)(?:the\s+)?(?:defen(?:der|se)|challeng(?:er|e))\s+(?:pressed|offered|raised|charged|cited|proposed|answered|rebutted|met|addressed|challenged|granted|dropped)\b)/gi;
  const directPossessiveSpeakerRe =
    /\b(defen(?:der|se)|challeng(?:er|e))(?:'s|\u2019s)\s+(?:(?:own|kept|prior|close|opening|stated)\s+){0,2}(?:grant|press|answer|limit|words|statement|claim|reading|counter|withdrawal|reply|rebuttal|formulation|line|position|response|argument)(?:\s+(?:on\s+the\s+same\s+row|in\s+the\s+record|here|there|above|below|at\s+\[\s*(?:CR|DR)\s*[1-4]\b[^\]]*\]))?\s*(?::|,|--|\u2014|\u2013)?\s*$/i;
  // Wave W v2 (`DEF-WW1-1`): block both verb objects (`answered the defender's press:`) AND
  // noun-phrase object prepositions (`answer/reply/response/rebuttal/counter/objection to/of/against
  // the challenger's press:`) so `The defender's answer to the challenger's press: "<defender quote>"`
  // falls through to `stripObjectSideRe` while `set against the challenger's press: "<challenger quote>"`
  // remains protected.
  const directPossessiveVerbBlockRe =
    /\b(?:(?:answer(?:ed|s|ing)?|rebut(?:ted|s|ting)?|refut(?:ed|s|ting)?|flag(?:ged|s|ging)?|met|declin(?:ed|es|ing)?|reject(?:ed|s|ing)?|oppos(?:ed|es|ing)?|challeng(?:ed|es|ing)?|charg(?:ed|es|ing)?|address(?:ed|es|ing)?|counter(?:ed|s|ing)?)|(?:answer|reply|response|rebuttal|counter|objection|challenge|critique|rejoinder|refutation|case|argument|point)\s+(?:to|of|against|on|for))\s+(?:(?:the|each|every|all|both|one|two|same|that|this)\s+){0,3}$/i;
  // Wave Z (`BUG-TS22-4`): allow intervening `LINK <n>` / `premise <n>` (NOT `P<n>` press IDs like
  // Run 11 `Challenger [CR3] P46:`) between a round tag and `:` (`answered [DR3] LINK 5: "..."`,
  // Run 22 `SYN L41`) AND match unbracketed `DR2 premise 3:` / `CR3 LINK 2:` (`SYN L25`) before `:`.
  const directRoundTagRe =
    /(?:\[\s*(CR|DR)\s*[1-4]\b[^\]]*\]\s*(?:\([^)\n]{0,40}\)\s*)?(?:(?:LINK|PREMISE)\s*\d+\b\s*)?(?::|--|\u2014|\u2013|,)?|\b(CR|DR)[1-4]\b\s+(?:LINK|PREMISE)\s*\d+\s*:)\s*$/i;
  const refLow = referenceCorpus ? normSynthQuote(referenceCorpus) : '';
  const verseBeforeQuoteRe = /\b\d+:\d+\s*[:,-]?\s*$/;
  const verseAfterQuoteRe = /^\s*\(\s*(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+/;
  const quoteStartsWithVerseRefRe =
    /^(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}\b/;
  const directRoundOwnerRe = /\b(defen(?:der|se)|challeng(?:er|e))(?:'s|\u2019s)?\s+R[1-4](?:\s*#\d+)?\s*(?::|\()\s*$/i;
  const speakerVerbRe =
    /\b(?:defen(?:der|se)|challeng(?:er|e))(?:'s|\u2019s)?\b[^.\n]{0,45}\b(?:said|says|wrote|writes|claimed|claims|answered|answers|quoted|quotes|asserted|asserts|stated|states|replied|replies|argued|argues|formulation|own\s+r[1-4])\b/i;
  // Split a synthesis line into sentence spans without breaking inside quotation marks.
  // Wave P (`BUG-TS13-4`): also split sentences ending inside closing quotes (`begetter." Defender,`,
  // Run 13 `SYN L51`) so two-sentence lines stay separated cleanly.
  const splitSentencesWithOffsets = (line: string): Array<{ start: number; end: number; text: string }> => {
    const out: Array<{ start: number; end: number; text: string }> = [];
    let inQuote = false;
    let start = 0;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' || ch === '\u201c' || ch === '\u201d') {
        const wasInQuote = inQuote;
        inQuote = ch === '\u201c' ? true : ch === '\u201d' ? false : !inQuote;
        if (wasInQuote && !inQuote && i > 0 && (line[i - 1] === '.' || line[i - 1] === '!' || line[i - 1] === '?')) {
          let j = i + 1;
          while (j < line.length && (line[j] === '*' || line[j] === ')')) j++;
          if (j < line.length && /\s/.test(line[j])) {
            let k = j;
            while (k < line.length && /\s/.test(line[k])) k++;
            if (k < line.length && /[A-Z*\[(#"\u201c]/.test(line[k])) {
              out.push({ start, end: j, text: line.slice(start, j) });
              start = k;
              i = k - 1;
            }
          }
        }
        continue;
      }
      if (!inQuote && (ch === '.' || ch === '!' || ch === '?')) {
        let j = i + 1;
        while (j < line.length && (line[j] === '*' || line[j] === ')' || line[j] === '"' || line[j] === '\u201d')) j++;
        if (j < line.length && /\s/.test(line[j])) {
          out.push({ start, end: j, text: line.slice(start, j) });
          while (j < line.length && /\s/.test(line[j])) j++;
          start = j;
          i = j - 1;
        }
      }
    }
    if (start < line.length) out.push({ start, end: line.length, text: line.slice(start) });
    return out.length ? out : [{ start: 0, end: line.length, text: line }];
  };
  // Wave X (`BUG-TS20-2`) + Wave Z (`BUG-TS22-4`): exempt `Answered [CRn]:` / `[DR3] LINK 5:` / `[CRn]:`
  // when followed by optional `LINK/PREMISE/P/C/D <n>` + `:` introducing a quote so both Defender and
  // Challenger quotes keep their explicit tag attribution (`Run 20 SYN L52`, `Run 22 SYN L41`), AND strip
  // object-position `MEANS [CR3]` / `MEANS [DR3]` press labels (`Run 22 SYN L66`) so an earlier sentence's
  // `answers to MEANS [CR3] P1 through P17` never flips a subsequent `**Challenger.**` sentence to DEFENDER.
  const stripObjectRoundTagRe =
    /(?:\b(?:against|rebut(?:ted|s|ting)?|answer(?:ed|s|ing)?(?:\s+to)?|challeng(?:ed|es|ing)?|directed\s+against|targeting|took\s+each\s+of(?:\s+the)?(?:\s+(?:defen(?:der|se)|challeng(?:er|e))(?:'s|\u2019s)?)?|each\s+of\s+(?:the\s+)?(?:defen(?:der|se)|challeng(?:er|e))(?:'s|\u2019s)?)\s+(?:(?:the|each|every|all|both|one|two|three|four|five|six|seven|eight|nine|ten|forty-eight|\d+|its|his|her|their|that|this|those|these)\s+){0,3}|\bMEANS\s+)\[\s*(?:CR|DR)\s*[1-4]\b[^\]]*\](?!\s*(?:(?:LINK|PREMISE)\s*\d+\b\s*)?:)/gi;
  // Wave Q (`BUG-TS14-3` / `SYN L22`): strip sentence-level charge tags (`Charged at [DR2]`,
  // `Pressed at [CR2]`, `Raised at [DR2]`) ONLY from sentence-wide `sentRoundTagSide` so Quote 1
  // inside `Charged at [DR2] ("...")` still inherits `[DR2]` locally while a trailing clause
  // `; answered in the same link with "..."` inherits the bullet/prior `[CR3]` subject cleanly.
  const stripChargeRoundTagRe =
    /\b(?:charged|pressed|raised)\s+(?:at|in|by)\s+\[\s*(?:CR|DR)\s*[1-4]\b[^\]]*\]/gi;
  let currentSectionSide: 'DEFENDER' | 'CHALLENGER' | null = null;
  let inDriftGuardSection = false;
  for (const l of lines) {
    const hm = l.match(/^\s*#{2,4}\s+(.+)$/);
    if (hm) {
      const ht = hm[1];
      const hDef = /\bdefen(?:der|se)\b/i.test(ht);
      const hChal = /\bchalleng(?:er|e)\b/i.test(ht);
      currentSectionSide = hDef && !hChal ? 'DEFENDER' : hChal && !hDef ? 'CHALLENGER' : null;
      inDriftGuardSection = /\bDRIFT\s+GUARD\b/i.test(ht);
      continue;
    }
    // Wave L (`BUG-TS9-SI-FP`) + Wave Z (`BUG-TS22-4`): detect explicit bullet AND bold paragraph side
    // prefixes (`- **D4 -- ...**`, `- **C3 -- ...**`, `**Challenger.**`, `**Defense.**` `Run 22 SYN L66`).
    const bulletSide: 'DEFENDER' | 'CHALLENGER' | null =
      /^\s*(?:[-*]\s*\**\s*D\d+\b|\*{1,2}\s*Defen(?:der|se)\b)/i.test(l)
        ? 'DEFENDER'
        : /^\s*(?:[-*]\s*\**\s*C\d+\b|\*{1,2}\s*Challeng(?:er|e)\b)/i.test(l)
          ? 'CHALLENGER'
          : null;
    const sentences = splitSentencesWithOffsets(l);
    // Wave AA (`BUG-TS23-3`): mask quoted strings to `""` before testing negated-absence regexes so
    // periods inside quoted placeholders (`Run 23 SYN L68`: `"Noted. Not conceding here. Goes to review."`)
    // never split `[^.\n]`, and recognize explicit `No "..."` enumerated absence lists (`Run 23 SYN L54`).
    const testNegatedAbsence = (rawSeg: string): boolean => {
      const masked = rawSeg.replace(/["\u201c][^"\u201d\n]*["\u201d]/g, '""');
      if (
        /\b(?:does\s+not\s+appear|never\s+appears?|nowhere\s+appears?|appears?\s+nowhere|absent\s+from|contains?\s+no\b|no\s+(?:placeholder|stand-?in|boilerplate|template)(?:\s+(?:line|sentence|phrase))?|finds?\s+no\s+specimen|no\b[^.\n]{0,120}\bappears?\s+anywhere\s+in\s+this\s+transcript)\b/i.test(
          masked,
        )
      ) {
        return true;
      }
      if (/(?:^|[.;:(\[]\s*)no\s+""(?:\s*,\s*""|\s+(?:or|nor|and)\s+"")*/i.test(masked)) {
        return true;
      }
      return false;
    };
    const isNegatedAbsence = testNegatedAbsence(l);
    for (const qm of l.matchAll(/["\u201c]([^"\u201d\n]+)["\u201d]/g)) {
      const q = qm[1].trim();
      if (q.length < 24 || q.length > 140) continue;
      const inD = synthQuoteInCorpus(q, defLow);
      const inC = synthQuoteInCorpus(q, chalLow);
      const qIdx = typeof qm.index === 'number' ? qm.index : 0;
      const qEnd = qIdx + qm[0].length;
      const sent = sentences.find(s => qIdx >= s.start && qIdx < s.end) || { start: 0, end: l.length, text: l };
      const isSentNegatedAbsence = isNegatedAbsence || testNegatedAbsence(sent.text);
      const unquotedSent = sent.text.replace(/["\u201c][^"\u201d\n]*["\u201d]/g, ' ');
      const sentForSide = unquotedSent.replace(stripObjectSideRe, ' ');
      const sDef = /\bdefen(?:der|se)\b/i.test(sentForSide);
      const sChal =
        /\bchalleng(?:er|e)\b/i.test(sentForSide) &&
        !/\bno\s+(?:item|press)\b[^.\n]{0,30}\bchallenger\b/i.test(sent.text);
      // Wave N (`BUG-TS12-4` / `BUG-TS9-SI-FP` residual) + Wave P (`BUG-TS13-4`) + Wave Q (`BUG-TS14-3`):
      // Check nearest preceding subject-position round tag (`[CR1-4]` -> DEFENDER, `[DR1-4]` -> CHALLENGER),
      // stripping object-position round tags (`against [DR3]`, `answering [DR3]`) everywhere and stripping
      // charge-position tags (`Charged at [DR2]`) at sentence scope so `; answered ...` stays with its subject.
      const nearestRoundTagSide = (
        seg: string,
        stripChargeTags = false,
      ): 'DEFENDER' | 'CHALLENGER' | null => {
        let cleaned = seg
          .replace(/["\u201c][^"\u201d\n]*["\u201d]/g, ' ')
          .replace(stripObjectRoundTagRe, ' ');
        if (stripChargeTags) {
          cleaned = cleaned.replace(stripChargeRoundTagRe, ' ');
        }
        let last: 'DEFENDER' | 'CHALLENGER' | null = null;
        for (const tm of cleaned.matchAll(/\[\s*(CR|DR)\s*[1-4]\b[^\]]*\]/gi)) {
          last = /^CR$/i.test(tm[1]) ? 'DEFENDER' : 'CHALLENGER';
        }
        return last;
      };
      const beforeInSent = l.slice(sent.start, qIdx);
      const sentRoundTagSide = nearestRoundTagSide(beforeInSent, true);
      const linePrecedingRoundTagSide =
        sent.start > 0 ? nearestRoundTagSide(l.slice(0, sent.start), true) : null;
      const sentSide: 'DEFENDER' | 'CHALLENGER' | null =
        sDef && !sChal
          ? 'DEFENDER'
          : sChal && !sDef
            ? 'CHALLENGER'
            : !sDef && !sChal
              ? sentRoundTagSide || linePrecedingRoundTagSide || bulletSide || currentSectionSide
              : sentRoundTagSide;

      // Determine quote-local attribution: mask quoted spans across the full sentence prefix
      // starting at `sent.start` BEFORE slicing the local clause so `qIdx - 140` can never cut
      // mid-quote and invert `"` parity (Run 13 `SYN L51`).
      const unquotedBeforeInSent = beforeInSent.replace(/["\u201c][^"\u201d\n]*["\u201d]/g, ' ');
      const unquotedLocalClause =
        unquotedBeforeInSent
          .split(/(?:\.\s+|;\s+|\|\s+|\[L[1-4]\]|,\s+(?:and|while|whereas|but)\s+(?=(?:the\s+)?(?:defen(?:der|se)|challeng(?:er|e))(?:'s|\u2019s)?\b))/i)
          .pop() || unquotedBeforeInSent;
      const beforeQuote = l.slice(Math.max(sent.start, qIdx - 140), qIdx);
      const afterQuote = l.slice(qEnd, Math.min(l.length, qEnd + 60));
      const localClause = beforeQuote.split(/(?:\.["\u201d]?\s+|;\s+|\|\s+|\[L[1-4]\])/).pop() || beforeQuote;
      const isBareVerseCitation =
        (verseBeforeQuoteRe.test(localClause) ||
          verseAfterQuoteRe.test(afterQuote) ||
          quoteStartsWithVerseRefRe.test(q)) &&
        !speakerVerbRe.test(unquotedLocalClause);
      const directOwnerMatch = unquotedLocalClause.match(directRoundOwnerRe);
      let directOwnerSide: 'DEFENDER' | 'CHALLENGER' | null = directOwnerMatch
        ? /^defen/i.test(directOwnerMatch[1])
          ? 'DEFENDER'
          : 'CHALLENGER'
        : null;
      if (!directOwnerSide) {
        const possMatch = unquotedLocalClause.match(directPossessiveSpeakerRe);
        if (possMatch && typeof possMatch.index === 'number') {
          const beforePoss = unquotedLocalClause.slice(0, possMatch.index);
          if (!directPossessiveVerbBlockRe.test(beforePoss)) {
            directOwnerSide = /^defen/i.test(possMatch[1]) ? 'DEFENDER' : 'CHALLENGER';
          }
        }
      }
      // Wave P (`BUG-TS13-4`) + Wave R (`BUG-TS15-9`): explicit inline round tag immediately following
      // the quote (e.g. `("the withholding...", [CR4])`, Run 13 `SYN L69`), excluding both `; [DR1] "..."`
      // (`SYN L12`) AND same-line `[DR3] (challenger): "..."` next-quote introductions (`SYN L70`).
      const trailingRoundTagMatch = afterQuote.match(
        /^\s*(?:(?:,|--|\u2014|\u2013)\s*)?(?:\(\s*)?\[\s*(CR|DR)\s*[1-4]\b[^\]]*\](?!\s*(?:\([^)\n]{0,40}\)\s*:?\s*)?["\u201c])/i,
      );
      const trailingRoundTagSide: 'DEFENDER' | 'CHALLENGER' | null = trailingRoundTagMatch
        ? /^CR$/i.test(trailingRoundTagMatch[1])
          ? 'DEFENDER'
          : 'CHALLENGER'
        : null;
      const directRoundTagMatch = unquotedLocalClause
        .replace(stripObjectRoundTagRe, ' ')
        .match(directRoundTagRe);
      const directRoundTagSide: 'DEFENDER' | 'CHALLENGER' | null = directRoundTagMatch
        ? /^CR$/i.test(directRoundTagMatch[1] || directRoundTagMatch[2] || '')
          ? 'DEFENDER'
          : 'CHALLENGER'
        : null;
      const clauseForSide = unquotedLocalClause.replace(stripObjectSideRe, ' ');
      const cDef = /\bdefen(?:der|se)\b/i.test(clauseForSide);
      const cChal = /\bchalleng(?:er|e)\b/i.test(clauseForSide);
      const localRoundTagSide = nearestRoundTagSide(unquotedLocalClause);
      // Wave T (`BUG-TS17-4`): an immediately-preceding explicit round tag (`[CR3]: "..."`, `[CR2]: "..."`)
      // takes precedence over generic opponent-action clause mentions (`the Challenger pressed, [CR3]: "..."`,
      // `when the Challenger offered it -- [CR2]: "..."`) while preserving S-I when the tag itself mismatches.
      const effectiveSide: 'DEFENDER' | 'CHALLENGER' | null =
        directOwnerSide ??
        directRoundTagSide ??
        trailingRoundTagSide ??
        (cDef && !cChal
          ? 'DEFENDER'
          : cChal && !cDef
            ? 'CHALLENGER'
            : localRoundTagSide ?? sentSide);
      if (!effectiveSide) continue;

      const inRefCorpus = Boolean(refLow && synthQuoteInCorpus(q, refLow));
      const hasDirectQuoteRoundAttribution = Boolean(
        directOwnerSide || directRoundTagSide || trailingRoundTagSide,
      );
      // Wave T v2 (`DEF-WT-2`): when `referenceCorpus` (`initPrompts.fref`, carrying served Drift Guards)
      // is provided, exempt ONLY quotes actually standing in `refLow`. When `referenceCorpus` is omitted
      // (standalone offline replay), restrict fallback suppression strictly to explicit Drift Guard policy
      // citations lacking combatant claim attribution so fabricated quotes inside Section 3 ALWAYS fire S-J.
      const driftGuardPolicyCueRe =
        /(?:\b(?:DG-\d+|drift\s+guard|guard(?:'s|\u2019s)?\s+(?:form|rule|text|prohibition|forbidden|item|list|addition)|forbidden\s+(?:list|item|proposition)|rule\s+addition)\b[^.\n]{0,80}$|^\s*[-*]\s*On\s*$)/i;
      const combatantQuoteAttributionRe =
        /\b(?:defen(?:der|se)|challeng(?:er|e)|seat)\b[^.\n]{0,45}\b(?:said|says|wrote|writes|claimed|claims|answered|answers|quoted|quotes|asserted|asserts|stated|states|replied|replies|argued|argues|held|holds|maintained|maintains|contended|contends)\s*(?::)?\s*$/i;
      const isDriftGuardPolicyQuote = inDriftGuardSection
        ? refLow
          ? inRefCorpus
          : !hasDirectQuoteRoundAttribution &&
            driftGuardPolicyCueRe.test(unquotedLocalClause) &&
            !combatantQuoteAttributionRe.test(unquotedLocalClause)
        : false;

      if (!isBareVerseCitation && effectiveSide === 'DEFENDER' && !inD && inC) {
        checks.push(`[AUDIT: SYNTHESIS CHECK (S-I) -- synthesis attributes challenger words to defender: "${cut(q)}"]`);
      } else if (!isBareVerseCitation && effectiveSide === 'CHALLENGER' && !inC && inD) {
        checks.push(`[AUDIT: SYNTHESIS CHECK (S-I) -- synthesis attributes defender words to challenger: "${cut(q)}"]`);
      } else if (
        !inD &&
        !inC &&
        !isSentNegatedAbsence &&
        !isDriftGuardPolicyQuote &&
        !/\b(?:UNVERIFIED|KJV)\b/i.test(l) &&
        !extractScopedVerseKeys(l, 4).length
      ) {
        checks.push(`[AUDIT: SYNTHESIS CHECK (S-J) -- synthesis quotes words standing in neither side's rounds: "${cut(q)}"]`);
      }
      if (checks.length >= 16) break;
    }
    if (checks.length >= 16) break;
  }

  // S-K: synthesis states an unverified count/absence over scripture in its own voice
  for (const l of lines) {
    if (
      /\b(?:nowhere\s+in\s+(?:the\s+)?(?:bible|scripture|canon|kjv)|every\s+occurrence\s+in\s+(?:the\s+)?(?:bible|scripture)|0\s+of\s+\d+\s+rows)\b/i.test(l) &&
      !/\b(?:UNVERIFIED|defender|challenger|cited|quoted)\b/i.test(l)
    ) {
      checks.push(`[AUDIT: SYNTHESIS CHECK (S-K) -- synthesis states an absence or count over scripture in its own voice, not marked UNVERIFIED: "${cut(l)}"]`);
      break;
    }
  }

  return { synth_verdict: synthVerdict, checks };
}

/**
 * Stage 7 (`SYNTHESIS` -- Wave AG `Item 12` / `B1` Agnostic Four-Layer Member Synthesis):
 * calls `RS.synthesis` (`ember11` Meta Muse Ember 1.1, `max_tokens >= 20000`, falling back to legacy `deepseek_debate` / enforcer / judge[0]
 * only when `ember11` is absent in minimal mocks) with corpus-free `MEMBER_SYNTHESIS_SYS`
 * + `buildMemberSynthesisUserPrompt` (ZERO Sights, Held Conclusions, Drift Guards, or internal
 * corpus text), then runs deterministic `auditMemberSynthesisLeaks` + `AUDIT v28` / `S-A..S-K`
 * post-synthesis checks (followed by `GROUNDING` KJV verification and `GPT-6.2 Sol` `E-SYN`).
 */
/**
 * Wave AO (`BUG-R35-5`, Run 35 DeepSeek Flash `26` em / `7` en dashes in `dr.synthesis`):
 * normalizes raw Unicode em dashes (`U+2014`) and en dashes (`U+2013`) in Member Synthesis
 * output to clean ASCII `--` / `-` (`0` em/en dashes) while preserving verse/tag ranges
 * (`[CR1]-[CR4]`, `1:18-25`, `1-6`).
 */
export function sanitizeSynthesisDashes(text: unknown): string {
  return String(text || '')
    .replace(/[ \t]*\u2014[ \t]*/g, ' -- ')
    .replace(/([A-Za-z0-9\]])\u2013([A-Za-z0-9\[])/g, '$1-$2')
    .replace(/[ \t]*\u2013[ \t]*/g, ' -- ')
    .replace(/[ \t]+(\r?\n)/g, '$1');
}

export async function stageSynthesis(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const synthSeat = cp.seats?.synthesis || cp.seats?.enforcer || cp.seats?.judges[0];
  if (!synthSeat) throw new Error('SYNTHESIS: no model seat available');

  const initPrompts = getInitPromptsForCheckpoint(cp);
  const p6b = auditDefenderNewVerses({
    r1: cp.rounds.CR1,
    r2: cp.rounds.CR2,
    r3: cp.rounds.CR3,
    r4: cp.rounds.CR4,
  });
  const cr4Notes =
    p6b.rounds?.R4 && p6b.rounds.R4.new_count > 0 && p6b.audit_line
      ? `\n\n${p6b.audit_line}`
      : '';
  const c4p = auditChallengerCloseC4P(cp.rounds);
  const userContent = buildMemberSynthesisUserPrompt({
    topic: cp.request.topic,
    posline: initPrompts.posline,
    rounds: cp.rounds,
    cr4Notes,
    dr4Notes: c4p.dr4_notes,
  });

  const synthPostureEx = cp.synthesis_posture_exchange;
  const synthPostureWarnings = [...(cp.posture_warnings || [])];
  if (synthPostureEx?.placed !== true) {
    recordRolePostureFallbackWarning(
      'Synthesis Writer',
      synthPostureEx,
      synthSeat.api_model,
      synthPostureWarnings,
    );
  }
  const synthMessages = injectWriterPostureMessages(
    [
      { role: 'system', content: MEMBER_SYNTHESIS_SYS },
      { role: 'user', content: userContent },
    ],
    synthPostureEx,
  );

  const res = await transports.llm.call({
    stage: 'SYNTHESIS',
    seat: synthSeat.seat,
    fam: synthSeat.fam,
    model: synthSeat.api_model,
    max_tokens: Math.max(Number(synthSeat.max_tokens || 0), 20000),
    cache_key: `${cp.run_token}:synthesis:${synthSeat.seat}`,
    messages: synthMessages,
  });

  const synthText = sanitizeSynthesisDashes(res.text);

  // Deterministic post-synthesis leak audit + AUDIT v28 / S-A..S-K checks (corpus-free)
  const memberLeaks = auditMemberSynthesisLeaks(synthText);
  const leakNotes = memberLeaks.length
    ? [
        `[AUDIT: MEMBER SYNTHESIS LEAK -- synthesis leaked internal corpus/lab label(s): ${memberLeaks.join('; ')}]`,
      ]
    : [];
  const skAudit = auditSynthesisChecksSK(
    synthText,
    cp.rounds,
    null,
    c4p,
    undefined,
  );
  const synthChecks = [
    ...leakNotes,
    ...skAudit.checks,
    ...(c4p.dr4_notes ? c4p.dr4_notes.trim().split('\n') : []),
  ];

  const prevEnfState = cp.enforcer_state || {
    cec_log: [],
    jcc_log: [],
    acx_log: [],
    press_checks: [],
    m524_vq: [],
    sb_items: [],
    alt_tried: [],
    drv_removed: [],
    review_notes: [],
  };

  return {
    ...cp,
    synthesis: synthText,
    enforcer_state: {
      ...prevEnfState,
      review_notes: [...prevEnfState.review_notes, ...synthChecks],
    },
    ...(synthPostureWarnings.length > 0 ? { posture_warnings: synthPostureWarnings } : {}),
    call_costs: [
      ...cp.call_costs,
      toCallCostEntry('SYNTHESIS', synthSeat.seat, synthSeat.api_model, res),
    ],
    stage_cursor: 'GROUNDING',
  };
}

// ============================================================================
// NEW-TS1-10: Deterministic KJV Citation Scanner & 1611 Verifier
// ============================================================================

const CITATION_BOOK_PAT = CANONICAL_BOOK_REGEX_PAT;

const FORWARD_CITE_RE = new RegExp(
  `(?<![A-Za-z0-9])(${CITATION_BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?([^"\\u201c\\u201d\\n]{0,34})["\\u201c]([^"\\u201d\\n]{10,400})["\\u201d]`,
  'g',
);

const REVERSE_CITE_RE = new RegExp(
  `["\\u201c]([^"\\u201d\\n]{12,400})["\\u201d][ \\t]*\\**[ \\t]*(?:\\(\\s*|[-\\u2013\\u2014]+[ \\t]*\\**[ \\t]*|,[ \\t]*(?=(?:${CITATION_BOOK_PAT})\\.?\\s+\\d{1,3}:\\d{1,3}(?:\\s*[-\\u2013]\\s*\\d{1,3})?(?:[;,.)\\]]|$)))(?<![A-Za-z0-9])(${CITATION_BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?`,
  'g',
);

const NON_VERSE_LINE_HEAD_RE =
  /^\s*(?:[-*\u2022>]|\d+[.)])?\s*[*_`]*\s*(?:\[L[24]\]|STEP\s*:|ASSUMES\s*:|MEANS\s*:|RULING\b|CLAIM\s*:|DECIDES\b|PREMISE\s+COUNT\s*:|GAPS\s+LEFT\s+OPEN)/i;

// Wave C (`WALL-14707` Note A):
// - `NOT_CITE` / `OPP` gap rejection implemented directly below inside `NON_VERSE_GAP_RE` so
//   negated-saying ("does not say", "never reads") and opponent-attribution ("defender/challenger/opponent")
//   gaps do not count as `cite_form = true` mismatches while keeping verbatim `MATCHES`.
// - Remaining live n8n `Citation Scan` parity items explicitly tracked for a future cleanup pass:
//   (1) cross-sentence book inheritance across bare `ch:v`, (2) multi-line blockquote scanning,
//   (3) inline `[L4]`-span skipping inside mixed lines, and (4) abbreviated book names (`Matt.`, `1 Cor.`).
const NON_VERSE_GAP_RE =
  /\b(?:means|meaning|gloss|lexicon|strong(?:'s|\u2019s)?|step|assumes|implies|argues|claims|asks|shows|proves|rebuts|defender|challenger|opponent|oracle|[GH]0*\d{2,5})\b|\b(?:does\s+not|do\s+not|never|not)\s+(?:say|saith|read|state|record|write|declare)\b/i;

function isValidCiteGap(gap: string): boolean {
  if (NON_VERSE_GAP_RE.test(gap)) return false;
  const cleaned = String(gap || '')
    .replace(/\[(?:KJV|L[1-4])\]|\(KJV\)|\bKJV\b/gi, '')
    .replace(/\([^()\n]{1,20}\)/g, '')
    .replace(/\bmargin\b/gi, '');
  return (
    /^[\s*_\])>:,;\u2013\u2014-]*(?:['\u2019]s)?[\s*_(]*$/.test(cleaned) ||
    /^[\s*_\])]*(?:(?:is|was)\s+)?(?:quoted|cited|puts|says|saith|reads|records|writes|declares)\b[\s,:]*[*_(]*$/i.test(cleaned)
  );
}

function stripNonVerseLineTail(line: string): string {
  // Truncate trailing non-verse analytical segments (`-- MEANS:`, `-- STEP:`, `-- ASSUMES:`, `[L2]`, `[L4]`)
  // EXCEPT when a line begins with `[L1]`, `[L3]`, `ROWS GIVE:`, or `PRESSED WITH:` where we still strip trailing `[L2]`/`[L4]`/`-- MEANS:`.
  let s = String(line || '');
  s = s.replace(/\s*(?:--|\u2014)\s*(?:MEANS|STEP|ASSUMES|DECIDES|FAILS|WHY\s+IT\s+FAILS)\s*:[\s\S]*$/i, '');
  s = s.replace(/\[L2\][\s\S]*?(?=\[L[13]\]|$)/gi, ' ');
  s = s.replace(/\[L4\][\s\S]*?(?=\[L[13]\]|$)/gi, ' ');
  return s;
}

function foldKjvCitation(s: unknown): string {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripKjvMarginNotes(s: unknown): string {
  return String(s == null ? '' : s).replace(/\[[^\]]*:[^\]]*\]/g, ' ');
}

function unGlossQuoteAgainstKjv(quote: string, citedKjv: string): string {
  const cv = ` ${foldKjvCitation(stripKjvMarginNotes(citedKjv))} `;
  return String(quote || '').replace(/\[([^\]]*)\]|\(([^)]*)\)/g, (_all, a, b) => {
    const inner = foldKjvCitation(a !== undefined ? a : b);
    return inner && cv.includes(` ${inner} `) ? ` ${inner} ` : ' ';
  });
}

function matchesKjvContiguousOrMargin(
  quote: string,
  citedKjv: string,
): 'MATCHES' | 'MATCHES (MARGIN)' | 'WORDING DIFFERS' {
  if (!citedKjv) return 'WORDING DIFFERS';
  const baseNoMargin = stripKjvMarginNotes(citedKjv);
  const quoteNoMargin = stripKjvMarginNotes(quote);
  const cv = ` ${foldKjvCitation(baseNoMargin)} `;
  const rawSegs = String(quoteNoMargin || '')
    .split(/\s*(?:\.{3}|\u2026|\[\.\.\.\])\s*/)
    .map(seg => foldKjvCitation(unGlossQuoteAgainstKjv(seg, citedKjv)))
    .filter(Boolean);

  const checkInOrder = (haystack: string, segs: string[]): boolean => {
    if (segs.length === 0) return false;
    let pos = 0;
    for (const seg of segs) {
      const idx = haystack.indexOf(` ${seg} `, pos);
      if (idx < 0) return false;
      pos = idx + seg.length + 1;
    }
    return true;
  };

  if (rawSegs.length > 0 && checkInOrder(cv, rawSegs)) return 'MATCHES';

  // Fallback: check 1611 margin annotations `[key: alt]` (matches Quote Compare `inMargin`).
  // Wave Q (`BUG-TS14-10` / Run 14 `CR4 L131` Hebrews 2:16) + Wave AJ (`W-AJ-5`, Run 31
  // `Matthew 1:20` `"[conceived: Gr. begotten]"` & `Matthew 1:23` `"[they...: or, his name shall be called]"`):
  // allow standalone 1611 margin quotes (where `rawSegs` is empty after stripping `[key: alt]`)
  // to reach the verified `citedMargins` check instead of returning early `WORDING DIFFERS`,
  // while still rejecting any fabricated or altered margin bracket against `citedKjv`.
  const marginSegs = String(quote || '')
    .split(/\s*(?:\.{3}|\u2026|\[\.\.\.\])\s*/)
    .map(seg => foldKjvCitation(seg))
    .filter(Boolean);
  if (marginSegs.length === 0) return 'WORDING DIFFERS';
  const citedMargins = [...String(citedKjv).matchAll(/\[([^\]:]*):([^\]]*)\]/g)].map(mm => ({
    keyPart: mm[1],
    altRaw: mm[2],
    altClean: mm[2].replace(/^\s*(?:or|Heb|Gr|Chald|that is)\b[.,:]*\s*/i, ''),
    fullFold: foldKjvCitation(`${mm[1]} ${mm[2]}`),
  }));
  const quoteBrackets = [...String(quote || '').matchAll(/\[([^\]:]*):([^\]]*)\]/g)];
  const quoteBracketsValid =
    quoteBrackets.length > 0 &&
    quoteBrackets.every(qb => {
      const qFull = foldKjvCitation(`${qb[1]} ${qb[2]}`);
      return qFull.length > 0 && citedMargins.some(cm => cm.fullFold === qFull);
    });
  for (const cm of citedMargins) {
    const keyAltHay = ` ${cm.fullFold} `;
    const altRawHay = ` ${foldKjvCitation(cm.altRaw)} `;
    const altCleanHay = ` ${foldKjvCitation(cm.altClean)} `;
    if (
      checkInOrder(keyAltHay, marginSegs) ||
      checkInOrder(altRawHay, marginSegs) ||
      checkInOrder(altCleanHay, marginSegs) ||
      (rawSegs.length > 0 &&
        quoteBracketsValid &&
        (checkInOrder(keyAltHay, rawSegs) ||
          checkInOrder(altRawHay, rawSegs) ||
          checkInOrder(altCleanHay, rawSegs)))
    ) {
      return 'MATCHES (MARGIN)';
    }
    const kf = foldKjvCitation(cm.keyPart);
    if (kf && cv.includes(` ${kf} `)) {
      const swapped = cv.replace(` ${kf} `, ` ${foldKjvCitation(cm.altClean)} `);
      if (
        checkInOrder(swapped, marginSegs) ||
        (rawSegs.length > 0 && quoteBracketsValid && checkInOrder(swapped, rawSegs))
      ) {
        return 'MATCHES (MARGIN)';
      }
    }
  }
  return 'WORDING DIFFERS';
}

export interface CitationScanAndVerifyResult {
  checked: number;
  matches: number;
  mismatches: number;
  not_checked: number;
  unique_refs_cited: number;
  unique_refs_checked: number;
  items: Array<Record<string, unknown>>;
  citation_block: string;
  /** Wave B v3 (`WALL-14695 (c)`): `(book, text.ilike.pattern)` queries for non-matching citations so `stageGrounding` can run live n8n `Find Words` book search. */
  pending_book_queries?: Array<{ book: string; pattern: string }>;
}

export interface CitationScanOptions {
  /** Normalized lowercase verse keys (`"book ch:v"`, `Psalm` -> `Psalms`) actually queried from `kjv_verses`. Verses outside this set are skipped/not checked instead of emitting `CITED VERSE DOES NOT EXIST`. */
  fetchedRefKeys?: Set<string>;
  /** Additional `kjv_verses` rows returned by book-wide `Find Words` search (`searchKjvVersesByBookPatterns`). */
  bookSearchRows?: VerseRow[];
  /** True when `readVersesByRefs` failed (`WALL-14696 N5`) or DB transport was absent: prevents false `CITED VERSE DOES NOT EXIST`. */
  kjvFetchFailed?: boolean;
  /** Optional error detail printed into `citation_block` when `kjvFetchFailed` is true. */
  kjvFetchError?: string | null;
  /** True when `searchKjvVersesByBookPatterns` threw (`WB3-1` / `WALL-14696 N5`): prevents false book-wide `WORDING NOT FOUND IN <book>` by falling back to `WORDING DIFFERS FROM <ref>`. */
  bookSearchFailed?: boolean;
  /** Optional error detail printed into `citation_block` when `bookSearchFailed` is true. */
  bookSearchError?: string | null;
  /** Wave D (`BUG-TS5-4` / `WALL-14742 B7`): when scanning synthesis text, filter out verbatim debater-prose quotes (`on Matthew 1:18: "<defender prose>"`). */
  isSynthesis?: boolean;
  /** Raw debater round texts used when `isSynthesis` is true to detect verbatim debater-prose quotes. */
  allRoundTexts?: string[];
}

/**
 * Wave B v4 (`WALL-14700 F2` defense-in-depth): resolves the status of a missing verse key.
 * Any book NOT in the 81-book `KJV_CANONICAL_BOOKS` set MUST emit `NOT CHECKED` and NEVER
 * `CITED VERSE DOES NOT EXIST`.
 */
export function resolveMissingVerseStatus(book: unknown): 'CITED VERSE DOES NOT EXIST' | 'NOT CHECKED' {
  const canon = normalizeCanonicalKjvBook(book);
  if (!canon || !KJV_CANONICAL_BOOKS.has(canon)) return 'NOT CHECKED';
  return 'CITED VERSE DOES NOT EXIST';
}

/**
 * Pure deterministic KJV citation scanner & 1611 verifier (`NEW-TS1-10`, Wave B v3/v4 `WALL-14695 (c)` / `WALL-14700`):
 * - Restricts quote scanning to `[L1]`/`[L3]` / `ROWS GIVE:` / `PRESSED WITH:` verse quotes,
 *   skipping `[L2]` lexicon glosses, `[L4]` inferences, and `STEP:`/`ASSUMES:`/`MEANS:` prose.
 * - Handles 1611 margin annotations (`[Heb. ...]`), italic brackets, and ellipsis-split fragments.
 * - Emits exact live n8n `Quote Report` statuses: `MATCHES`, `MATCHES (MARGIN)`,
 *   `CITED VERSE DOES NOT EXIST`, `WORDS ARE AT <ref>`, `WORDING DIFFERS FROM <ref>`,
 *   `WORDING NOT FOUND IN <book>`, and `NOT CHECKED` (for non-canonical books).
 * - Computes `not_checked` over unique cited refs (never `citedRefs.length - totalQuoteInstances`).
 * - Formats a clean `citation_block` for neutral judge prompts (stored inside `citation_check`).
 */
export function scanAndVerifyCitations(
  rounds: DebateCheckpoint['rounds'],
  kjvRows: VerseRow[],
  citedRefs: VerseRef[],
  defenderNewVersesAudit?: string | null,
  opts?: CitationScanOptions,
): CitationScanAndVerifyResult {
  const normBookName = (b: unknown): string =>
    normalizeCanonicalKjvBook(b) || String(b || '').trim().replace(/^Psalm\b/i, 'Psalms').replace(/\s+/g, ' ');
  const kjvMap = new Map<string, string>();
  const bookRowsMap = new Map<string, VerseRow[]>();
  const seenBookRow = new Set<string>();
  const addBookRow = (r: VerseRow) => {
    const book = normBookName(r.book);
    if (!book || !Number.isFinite(Number(r.chapter)) || !Number.isFinite(Number(r.verse))) return;
    const key = `${book} ${Number(r.chapter)}:${Number(r.verse)}`.toLowerCase();
    if (seenBookRow.has(key)) return;
    seenBookRow.add(key);
    const bk = book.toLowerCase();
    const list = bookRowsMap.get(bk) || [];
    list.push({ book, chapter: Number(r.chapter), verse: Number(r.verse), text: String(r.text || '') });
    bookRowsMap.set(bk, list);
  };
  for (const r of kjvRows || []) {
    const book = normBookName(r.book);
    kjvMap.set(`${book} ${r.chapter}:${r.verse}`.toLowerCase(), String(r.text || ''));
    addBookRow(r);
  }
  for (const r of opts?.bookSearchRows || []) {
    addBookRow(r);
  }

  const getKjvRange = (book: string, ch: number, v1: number, v2: number): string => {
    const parts: string[] = [];
    const end = v2 >= v1 ? Math.min(v1 + 11, v2) : v1;
    for (let v = v1; v <= end; v++) {
      const t = kjvMap.get(`${book} ${ch}:${v}`.toLowerCase());
      if (t) parts.push(t);
    }
    return parts.join(' ');
  };

  const isRangeInFetchedSet = (book: string, ch: number, v1: number, v2: number): boolean => {
    if (!opts?.fetchedRefKeys) return true;
    const end = v2 >= v1 ? Math.min(v1 + 11, v2) : v1;
    for (let v = v1; v <= end; v++) {
      if (opts.fetchedRefKeys.has(`${book} ${ch}:${v}`.toLowerCase())) return true;
    }
    return false;
  };

  // Exact port of live n8n `Quote Compare` / `Quote Report` word-overlap and book-pattern helpers
  const words3 = (s: unknown): string[] => [
    ...new Set(
      String(s == null ? '' : s)
        .toLowerCase()
        .replace(/[^a-z ]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length > 2),
    ),
  ];
  const buildBookPattern = (qw: string[]): string | null => {
    const ord = qw.filter(w => w.length > 3);
    const top = [...ord].sort((a, b) => b.length - a.length).slice(0, 2);
    const two = ord.filter(w => top.includes(w)).slice(0, 2);
    const chosen = two.length ? two : qw.slice(0, 2);
    return chosen.length ? `*${chosen.join('*')}*` : null;
  };
  const pendingBookQueries: Array<{ book: string; pattern: string }> = [];
  const seenBookQuery = new Set<string>();
  const recordBookQuery = (qObj: { book: string; pattern: string } | null): void => {
    if (!qObj) return;
    const qk = `${qObj.book.toLowerCase()}|${qObj.pattern}`;
    if (seenBookQuery.has(qk)) return;
    seenBookQuery.add(qk);
    pendingBookQueries.push(qObj);
  };

  const classifyQuote = (
    book: string,
    ch: number,
    v1: number,
    v2: number,
    ref: string,
    quote: string,
    kjv: string,
  ): { status: string; bookQuery: { book: string; pattern: string } | null } => {
    if (!kjv) return { status: resolveMissingVerseStatus(book), bookQuery: null };
    const rawStatus = matchesKjvContiguousOrMargin(quote, kjv);
    if (rawStatus.startsWith('MATCHES')) return { status: rawStatus, bookQuery: null };
    const q = words3(unGlossQuoteAgainstKjv(quote, kjv));
    let bookQuery: { book: string; pattern: string } | null = null;
    if (q.length > 0) {
      const pattern = buildBookPattern(q);
      if (pattern) bookQuery = { book, pattern };
    }
    const citedWords = new Set(words3(kjv));
    const citedScore = q.length > 0 ? q.filter(w => citedWords.has(w)).length / q.length : 0;
    let best: { book: string; chapter: number; verse: number } | null = null;
    let bs = 0;
    if (q.length > 0) {
      for (const r of bookRowsMap.get(book.toLowerCase()) || []) {
        const tw = new Set(words3(r.text));
        const s = q.filter(w => tw.has(w)).length / q.length;
        if (s > bs) {
          bs = s;
          best = { book: r.book, chapter: r.chapter, verse: r.verse };
        }
      }
    }
    if (citedScore >= 0.75 && citedScore >= bs) {
      bs = citedScore;
      best = { book, chapter: ch, verse: v1 };
    }
    const endV = v2 >= v1 ? Math.min(v1 + 11, v2) : v1;
    const inRange =
      best != null &&
      normBookName(best.book).toLowerCase() === book.toLowerCase() &&
      best.chapter === ch &&
      best.verse >= v1 &&
      best.verse <= endV;
    if (best && bs >= 0.75) {
      return {
        status: inRange ? `WORDING DIFFERS FROM ${ref}` : `WORDS ARE AT ${best.book} ${best.chapter}:${best.verse}`,
        bookQuery,
      };
    }
    if (opts?.bookSearchFailed) {
      return { status: `WORDING DIFFERS FROM ${ref}`, bookQuery };
    }
    return { status: `WORDING NOT FOUND IN ${book}`, bookQuery };
  };

  const roundEntries: Array<{ side: 'DEFENDER' | 'CHALLENGER'; round: string; roundLabel: string; text: string }> = [
    { side: 'DEFENDER', round: 'CR1', roundLabel: 'R1', text: rounds.CR1 || '' },
    { side: 'CHALLENGER', round: 'DR1', roundLabel: 'R1', text: rounds.DR1 || '' },
    { side: 'DEFENDER', round: 'CR2', roundLabel: 'R2', text: rounds.CR2 || '' },
    { side: 'CHALLENGER', round: 'DR2', roundLabel: 'R2', text: rounds.DR2 || '' },
    { side: 'DEFENDER', round: 'CR3', roundLabel: 'R3', text: rounds.CR3 || '' },
    { side: 'CHALLENGER', round: 'DR3', roundLabel: 'R3', text: rounds.DR3 || '' },
    { side: 'DEFENDER', round: 'CR4', roundLabel: 'R4', text: rounds.CR4 || '' },
    { side: 'CHALLENGER', round: 'DR4', roundLabel: 'R4', text: rounds.DR4 || '' },
  ];

  // Exact port of live n8n `Citation Scan L24-29` `LB(t, round, pos)` for Postgres `derive_debate_outcome`
  const LBH = /^[ \t>#*_-]*(?:\d+[.)][ \t]*)?\**[ \t]*LINK[ \t]+(\d+)\b[^\n]*/gim;
  const computeLoadBearing = (
    t: string,
    roundLabel: string,
    pos: number,
  ): { link: number | null; load_bearing: boolean } => {
    if (roundLabel !== 'R3') return { link: null, load_bearing: false };
    let h: RegExpExecArray | null = null;
    let x: RegExpExecArray | null;
    LBH.lastIndex = 0;
    while ((x = LBH.exec(t)) !== null && x.index < pos) h = x;
    if (!h) return { link: null, load_bearing: false };
    if (
      /(?:^|\n)[ \t>#*_]*(?:[A-Z]+['\u2019]S[ \t]+)?UNSUPPORTED[- ]L4[ \t]+PREMISES/i.test(t.slice(0, pos)) ||
      findPressListHeadingIndex(t.slice(0, pos), 'ANY', 'first') >= 0
    ) {
      return { link: null, load_bearing: false };
    }
    const link = Number(h[1]);
    const st = (h[0].match(/LINK[ \t]+\d+[^:\n]{0,40}:[ \t*_]*([A-Za-z-]+)/i) || [])[1] || '';
    if (/^CONCEDED$/i.test(st)) return { link, load_bearing: false };
    const tags = [...t.slice(h.index, pos).matchAll(/\[L([1-4])\]/g)];
    return { link, load_bearing: tags.length > 0 && tags[tags.length - 1][1] === '1' };
  };

  const items: Array<Record<string, unknown>> = [];
  const checkedRefKeys = new Set<string>();
  const seenPairs = new Set<string>();
  const ITEM_CAP = 1000;
  let overCap = false;
  let checked = 0;
  let matches = 0;

  // Exact port of live n8n `Citation Scan L40-50` OPP / OPPW / OPPS + `Quote Report L21` post-verify filter
  // (`WALL-14700 N11`: NEVER drop verbatim KJV `MATCHES` just because the opponent quoted the same verse earlier!)
  const qfNorm = (s: string): string =>
    foldKjvCitation(s).replace(/["']/g, '').replace(/\s+/g, ' ').trim();
  const qWords = (s: string): string[] => qfNorm(s).split(/[^a-z0-9]+/).filter(Boolean);
  const fullRoundFold = roundEntries.map(x => qfNorm(x.text));
  const sentRoundWords = roundEntries.map(x =>
    qfNorm(x.text)
      .split(/[.!?](?:\s|$)|\n/)
      .map(qWords)
      .filter(w => w.length > 0),
  );
  const checkOppWords = (ri: number, rawQuote: string): boolean => {
    const parts = String(rawQuote)
      .split(/(?:\u2026|\.\.\.)(?!:)/)
      .map(p => qfNorm(p).replace(/^[\s.,;:!?]+|[\s.,;:!?]+$/g, ''))
      .filter(Boolean);
    if (parts.join(' ').length < 12) return false;
    return roundEntries.some((x, j) => {
      if (j >= ri || x.side === roundEntries[ri].side) return false;
      let at = 0;
      for (const p of parts) {
        const k = fullRoundFold[j].indexOf(p, at);
        if (k < 0) return false;
        at = k + p.length;
      }
      return true;
    });
  };
  const checkOppShort = (ri: number, rawQuote: string): boolean => {
    const qw = qWords(String(rawQuote).replace(/(?:\u2026|\.\.\.)(?!:)/g, ' '));
    if (qw.length < 6) return false;
    return roundEntries.some((x, j) => {
      if (j >= ri || x.side === roundEntries[ri].side) return false;
      return sentRoundWords[j].some(w => {
        for (let st = 0; st < w.length; st++) {
          if (w[st] !== qw[0]) continue;
          let k = 1;
          let e = st;
          for (let i = st + 1; i < w.length && k < qw.length; i++) {
            if (w[i] === qw[k]) {
              k++;
              e = i;
            }
          }
          if (k === qw.length && e - st + 1 <= 2 * qw.length) return true;
        }
        return false;
      });
    });
  };
  const foldedAllRounds =
    opts?.isSynthesis && Array.isArray(opts.allRoundTexts)
      ? opts.allRoundTexts.map(t => foldKjvCitation(t)).filter(Boolean)
      : [];
  // Wave X (`BUG-TS20-7`): ellipsis-aware debater round matching + Strong's lexicon gloss &
  // first-person debater grant skip in `isSynthesis` mode so `SYNTHESIS CITATION CHECK` never
  // false-flags `*yada'* (H3045)...`, `"properly, to do by law..."`, or `"I grant that 2 Samuel 7:14..."`,
  // while keeping genuine misquoted KJV scripture flagged.
  const quoteInFoldedAllRounds = (rawQuote: string): boolean => {
    if (!foldedAllRounds.length) return false;
    const fq = foldKjvCitation(rawQuote);
    if (fq.length >= 12 && foldedAllRounds.some(rt => rt.includes(fq))) return true;
    const segs = String(rawQuote)
      .split(/(?:\u2026|\.\.\.)(?!:)/)
      .map(p => foldKjvCitation(p).replace(/^[\s.,;:!?]+|[\s.,;:!?]+$/g, ''))
      .filter(p => p.length >= 4);
    if (segs.length < 2 || segs.join(' ').length < 12) return false;
    return foldedAllRounds.some(rt => {
      let at = 0;
      for (let si = 0; si < segs.length; si++) {
        const k = rt.indexOf(segs[si], at);
        if (k < 0) return false;
        if (si > 0 && k - at > 500) return false;
        at = k + segs[si].length;
      }
      return true;
    });
  };
  const isSynthesisNonKjvGlossOrGrant = (rawQuote: string, linePrefix?: string): boolean => {
    const q = String(rawQuote || '').trim();
    if (!q) return false;
    // Strong's lexicon gloss quotes (`*yada'* (H3045)...`, `*ginosko* (G1097)...`, `properly, to do by law...`)
    if (/^\s*[*_`]*[A-Za-z\u00C0-\u024F\u1E00-\u1EFF'\u2019`-]+[*_`]*\s*\(\s*[GH]0*\d{1,5}\s*\)/i.test(q)) {
      return true;
    }
    if (
      /^\s*(?:properly|strictly|literally|figuratively|metaphorically|by\s+extension|by\s+implication|from\s+[GH]0*\d{1,5})\b/i.test(
        q,
      )
    ) {
      return true;
    }
    // First-person debater grant/concession quotes (`"I grant that 2 Samuel 7:14 ... is a covenant declaration."`)
    if (/^\s*I\s+(?:grant|concede|withdraw|narrow|do\s+not\s+rest)\b/i.test(q)) {
      return true;
    }
    // Explicit gloss introducer directly before the verse/quote (`The gloss of *nomizo* G3543 at Luke 3:23 -- "..."`)
    // Wave X v2 (`DEF-WX1-2`): scope strictly to the CURRENT clause after `;`, sentence-ending `.`/`?`/`!`,
    // closed prior quote + clause joiner, or `, and/but/while/whereas <Book> <ch>:<v>`, so a gloss mention
    // in a preceding clause NEVER suppresses a genuine KJV misquote in the following clause.
    if (linePrefix) {
      let clause = linePrefix;
      const semiIdx = clause.lastIndexOf(';');
      if (semiIdx >= 0) clause = clause.slice(semiIdx + 1);
      const sentSplit = clause.split(
        /(?<!\b(?:e\.g|i\.e|cf|v|vv|ch|vs|no|st|gen|ex|exod|lev|num|deut|josh|judg|sam|kgs|chr|ps|psa|prov|isa|jer|ezek|dan|hos|matt|mt|mk|lk|jn|rom|cor|gal|eph|phil|col|thess|tim|heb|jas|pet|rev))[.!?]\s+/i,
      );
      clause = sentSplit[sentSplit.length - 1] || '';
      const afterClosedQuote = clause.split(
        /["\u201d]\s*(?:,\s*(?:and|but|while|whereas)\b|,\s+|\b(?:and|but|while|whereas)\b)/i,
      );
      clause = afterClosedQuote[afterClosedQuote.length - 1] || '';
      const afterCoordVerse = clause.split(
        /,\s+(?:and|but|while|whereas)\s+(?=(?:[1-3]\s+)?[A-Z][a-z]+\s+\d+:\d+)/i,
      );
      clause = afterCoordVerse[afterCoordVerse.length - 1] || '';
      const tail = clause.slice(-90);
      if (/\b(?:gloss|lexicon|definition|entry)\s+(?:of|for)\b/i.test(tail)) return true;
      if (/\b[GH]0*\d{1,5}\b/.test(tail) && /\b(?:gloss|lexicon|meaning|means|defined|definition)\b/i.test(tail)) {
        return true;
      }
    }
    return false;
  };
  const shouldKeepClassifiedItem = (
    ri: number,
    quote: string,
    status: string,
    citeForm: boolean,
    loadBearing: boolean,
    linePrefix?: string,
  ): boolean => {
    if (status.startsWith('MATCHES') || status === 'NOT CHECKED') return true;
    if (opts?.isSynthesis) {
      if (quoteInFoldedAllRounds(quote)) return false;
      if (isSynthesisNonKjvGlossOrGrant(quote, linePrefix)) return false;
    }
    if (!citeForm && !loadBearing) return false;
    if (checkOppWords(ri, quote)) return false;
    if (checkOppShort(ri, quote) && status.startsWith('WORDING NOT FOUND IN ')) return false;
    return true;
  };

  for (let ri = 0; ri < roundEntries.length; ri++) {
    const re = roundEntries[ri];
    if (!re.text.trim()) continue;
    let lastCitedRef: { book: string; ch: number; v1: number; v2: number } | null = null;
    let scanPos = 0;
    for (const rawLine of re.text.split(/\r?\n/)) {
      const lineOffset = re.text.indexOf(rawLine, scanPos);
      const effectiveLineStart = lineOffset >= 0 ? lineOffset : scanPos;
      scanPos = effectiveLineStart + rawLine.length + 1;
      if (items.length >= ITEM_CAP) {
        overCap = true;
        break;
      }
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      if (NON_VERSE_LINE_HEAD_RE.test(trimmed)) continue;
      if (lineOffset >= 0 && isL2CitationSkipLine(re.text, lineOffset)) continue;

      const isExplicitVerseLine =
        /\[L[13]\]|\b(?:ROWS\s+GIVE|PRESSED\s+WITH)\s*:/i.test(trimmed) || isL2LinkHead(trimmed);
      // Skip lines whose sole layer tag is [L2] or [L4] without [L1]/[L3]/ROWS GIVE/PRESSED WITH
      if (!isExplicitVerseLine && /\[L[24]\]/i.test(trimmed)) continue;

      const scanLine = stripNonVerseLineTail(trimmed);
      if (!scanLine.trim()) continue;
      const trimDelta = rawLine.indexOf(trimmed);
      const lineBasePos = effectiveLineStart + (trimDelta >= 0 ? trimDelta : 0);

      let matchedOnLine = false;
      const forwardQuoteStarts = new Set<number>();
      FORWARD_CITE_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = FORWARD_CITE_RE.exec(scanLine)) !== null) {
        if (items.length >= ITEM_CAP) {
          overCap = true;
          break;
        }
        const openQuoteIdx = m.index + m[0].length - m[6].length - 2;
        // Wave K (`BUG-TS8-QUOTE-PARITY`): never treat a closing `"` (odd straight-quote parity)
        // or a verse reference sitting inside an already-open quote span (e.g. `synthesis.txt L27`
        // `"almah H5959 ... stands in Isaiah 7:14" (challenger R2, press six); "The word..."`)
        // as opening a KJV scripture quotation!
        if (
          isInsideDoubleQuoteSpan(scanLine, m.index) ||
          (scanLine[openQuoteIdx] === '"' && countStraightDoubleQuotesBefore(scanLine, openQuoteIdx) % 2 === 1)
        ) {
          FORWARD_CITE_RE.lastIndex = openQuoteIdx + 1;
          continue;
        }
        const gap = m[5] || '';
        // Wave P (`BUG-TS13-7`): never let a parenthesized reverse citation belonging to a
        // preceding quote (`"quote1" (Ref1), "quote2" (Ref2)`, Run 13 `d4.txt L875, L881, L885`)
        // bridge across `), ` into `"quote2"`, misassigning Ref1 to `"quote2"` and blocking
        // `REVERSE_CITE_RE` from pairing `"quote2"` with `(Ref2)`.
        const beforeRef = scanLine.slice(0, m.index);
        const closeParenRel = gap.indexOf(')');
        const isParenthesizedReverseCite =
          closeParenRel >= 0 &&
          !gap.slice(0, closeParenRel).includes('(') &&
          /["\u201d][ \t]*\**[ \t]*\([^()\n]{0,80}$/.test(beforeRef);
        if (isParenthesizedReverseCite) {
          const gapStart = openQuoteIdx - gap.length;
          FORWARD_CITE_RE.lastIndex = gapStart + closeParenRel + 1;
          continue;
        }
        // Wave BE (`WALL-15934` Item K / Ruling 165): never let a semicolon-separated paired
        // reverse citation (`("quote1", Ref1; "quote2", Ref2)` -- Run 52 `CR2 L208` Ruth 4:13 /
        // Genesis 21:1-2) bridge across `; ` from `Ref1` into `"quote2"`.
        const semiRel = gap.indexOf(';');
        const isSemicolonReverseCite =
          semiRel >= 0 &&
          /["\u201d][ \t]*\**[ \t]*(?:,[ \t]*|\([^()\n]{0,40}|[-\u2013\u2014]+[ \t]*)$/.test(beforeRef);
        if (isSemicolonReverseCite) {
          const gapStart = openQuoteIdx - gap.length;
          FORWARD_CITE_RE.lastIndex = gapStart + semiRel + 1;
          continue;
        }
        const citeForm = isValidCiteGap(gap);
        let book = normBookName(m[1]);
        let ch = Number(m[2]);
        let v1 = Number(m[3]);
        let v2 = m[4] ? Number(m[4]) : v1;
        const quote = m[6].trim();
        lastCitedRef = { book, ch, v1, v2 };
        if (opts?.kjvFetchFailed) continue;
        let ref = `${book} ${ch}:${v1}${v2 > v1 ? `-${v2}` : ''}`;
        const kjv = getKjvRange(book, ch, v1, v2);
        if (!kjv && !isRangeInFetchedSet(book, ch, v1, v2)) continue;

        const quotePos = lineBasePos + m.index + m[0].length - m[6].length - 1;
        const lbInfo = computeLoadBearing(re.text, re.roundLabel, quotePos);
        let { status, bookQuery } = classifyQuote(book, ch, v1, v2, ref, quote, kjv);
        // Wave R (`BUG-TS15-10`): when a forward match (`of Matthew 1:19: "fear not to take unto thee Mary thy wife"`)
        // does not match `ref` AND the quote is immediately followed by its own explicit reverse citation
        // to a DIFFERENT verse (`(Matthew 1:20)`, Run 15 `CR1 L54`), yield to `REVERSE_CITE_RE` so the
        // quote is checked against its own attached `(Ref)` instead of falsely flagging `WORDS ARE AT`.
        if (!status.startsWith('MATCHES')) {
          REVERSE_CITE_RE.lastIndex = openQuoteIdx;
          const revM = REVERSE_CITE_RE.exec(scanLine);
          if (revM && revM.index === openQuoteIdx) {
            const revBook = normBookName(revM[2]);
            const revCh = Number(revM[3]);
            const revV1 = Number(revM[4]);
            const revV2 = revM[5] ? Number(revM[5]) : revV1;
            const revRef = `${revBook} ${revCh}:${revV1}${revV2 > revV1 ? `-${revV2}` : ''}`;
            if (revRef.toLowerCase() !== ref.toLowerCase()) {
              continue;
            }
          }
          // Wave S (`BUG-TS16-11`): when a parenthetical/appositive ref intervenes before the colon
          // (Run 16 `CR1 L271`: `- Galatians 4:29, of Isaac, whose father Abraham is named in Genesis 21:2: "..."`),
          // check if an earlier explicit ref on the SAME line's unquoted prefix actually `MATCHES` the quote
          // in live KJV; if so, rebind to that governing ref instead of emitting a false mismatch.
          const unquotedPrefix = beforeRef.slice(Math.max(beforeRef.lastIndexOf('"'), beforeRef.lastIndexOf('\u201d')) + 1);
          const earlierRefRe = new RegExp(
            `(?<![A-Za-z0-9])(${CITATION_BOOK_PAT})\\.?\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?`,
            'gi',
          );
          for (const em of unquotedPrefix.matchAll(earlierRefRe)) {
            const altBook = normBookName(em[1]);
            const altCh = Number(em[2]);
            const altV1 = Number(em[3]);
            const altV2 = em[4] ? Number(em[4]) : altV1;
            const altRef = `${altBook} ${altCh}:${altV1}${altV2 > altV1 ? `-${altV2}` : ''}`;
            if (altRef.toLowerCase() === ref.toLowerCase()) continue;
            const altKjv = getKjvRange(altBook, altCh, altV1, altV2);
            if (!altKjv) continue;
            const altClass = classifyQuote(altBook, altCh, altV1, altV2, altRef, quote, altKjv);
            if (altClass.status.startsWith('MATCHES')) {
              book = altBook;
              ch = altCh;
              v1 = altV1;
              v2 = altV2;
              ref = altRef;
              status = altClass.status;
              bookQuery = altClass.bookQuery;
              lastCitedRef = { book, ch, v1, v2 };
              break;
            }
          }
        }
        if (!shouldKeepClassifiedItem(ri, quote, status, citeForm, lbInfo.load_bearing, scanLine.slice(0, openQuoteIdx))) continue;

        const dedup = `${re.round}|${ref.toLowerCase()}|${foldKjvCitation(quote).slice(0, 60)}`;
        if (seenPairs.has(dedup)) continue;
        seenPairs.add(dedup);
        forwardQuoteStarts.add(openQuoteIdx);
        recordBookQuery(bookQuery);

        checked++;
        matchedOnLine = true;
        for (let v = v1; v <= Math.min(v1 + 11, v2); v++) {
          checkedRefKeys.add(`${book} ${ch}:${v}`.toLowerCase());
        }
        if (status.startsWith('MATCHES')) matches++;
        items.push({
          ref,
          side: re.side,
          round: re.roundLabel,
          link: lbInfo.link,
          load_bearing: lbInfo.load_bearing,
          status,
          ...(!status.startsWith('MATCHES') ? { quote: quote.slice(0, 160) } : {}),
        });
      }

      if (items.length < ITEM_CAP) {
        REVERSE_CITE_RE.lastIndex = 0;
        while ((m = REVERSE_CITE_RE.exec(scanLine)) !== null) {
          if (items.length >= ITEM_CAP) {
            overCap = true;
            break;
          }
          if (scanLine[m.index] === '"' && countStraightDoubleQuotesBefore(scanLine, m.index) % 2 === 1) {
            REVERSE_CITE_RE.lastIndex = m.index + 1;
            continue;
          }
          if (forwardQuoteStarts.has(m.index)) continue;
          const quote = m[1].trim();
          let book = normBookName(m[2]);
          let ch = Number(m[3]);
          let v1 = Number(m[4]);
          let v2 = m[5] ? Number(m[5]) : v1;
          lastCitedRef = { book, ch, v1, v2 };
          if (opts?.kjvFetchFailed) continue;
          let ref = `${book} ${ch}:${v1}${v2 > v1 ? `-${v2}` : ''}`;
          const kjv = getKjvRange(book, ch, v1, v2);
          if (!kjv && !isRangeInFetchedSet(book, ch, v1, v2)) continue;

          const lbInfo = computeLoadBearing(re.text, re.roundLabel, lineBasePos + m.index + 1);
          const citeForm = !/\d/.test(quote);
          let { status, bookQuery } = classifyQuote(book, ch, v1, v2, ref, quote, kjv);
          // Wave BE (`WALL-15934` Item K / Ruling 165): when a parenthetical reverse citation lists
          // multiple refs (`"in all things" (Hebrews 2:14, 2:17)` -- Run 52 `CR3 L272`), check the
          // companion ref(s) inside the SAME `(...)` before flagging `WORDS ARE AT` / mismatch.
          if (!status.startsWith('MATCHES') && /\([^()\n]*$/.test(m[0])) {
            const afterMatch = scanLine.slice(m.index + m[0].length);
            const closeIdx = afterMatch.indexOf(')');
            if (closeIdx > 0 && closeIdx <= 100 && !afterMatch.slice(0, closeIdx).includes('(')) {
              const parenListText = `${ref}${afterMatch.slice(0, closeIdx)}`;
              const companionKeys = extractScopedVerseKeys(parenListText, 12);
              for (const ck of companionKeys) {
                const cm = ck.match(/^(.+?)\s+(\d+):(\d+)$/);
                if (!cm) continue;
                const cBook = normBookName(cm[1]);
                const cCh = Number(cm[2]);
                const cV = Number(cm[3]);
                const cRef = `${cBook} ${cCh}:${cV}`;
                if (cRef.toLowerCase() === ref.toLowerCase()) continue;
                const cKjv = getKjvRange(cBook, cCh, cV, cV);
                if (!cKjv) continue;
                const cClass = classifyQuote(cBook, cCh, cV, cV, cRef, quote, cKjv);
                if (cClass.status.startsWith('MATCHES')) {
                  book = cBook;
                  ch = cCh;
                  v1 = cV;
                  v2 = cV;
                  ref = cRef;
                  status = cClass.status;
                  bookQuery = cClass.bookQuery;
                  lastCitedRef = { book, ch, v1, v2 };
                  break;
                }
              }
            }
          }
          if (!shouldKeepClassifiedItem(ri, quote, status, citeForm, lbInfo.load_bearing, scanLine.slice(0, m.index))) continue;

          const dedup = `${re.round}|${ref.toLowerCase()}|${foldKjvCitation(quote).slice(0, 60)}`;
          if (seenPairs.has(dedup)) continue;
          seenPairs.add(dedup);
          recordBookQuery(bookQuery);

          checked++;
          matchedOnLine = true;
          for (let v = v1; v <= Math.min(v1 + 11, v2); v++) {
            checkedRefKeys.add(`${book} ${ch}:${v}`.toLowerCase());
          }
          if (status.startsWith('MATCHES')) matches++;
          items.push({
            ref,
            side: re.side,
            round: re.roundLabel,
            link: lbInfo.link,
            load_bearing: lbInfo.load_bearing,
            status,
            ...(!status.startsWith('MATCHES') ? { quote: quote.slice(0, 160) } : {}),
          });
        }
      }

      // __S338 bare-quote matching: match a bare quoted KJV phrase on an explicit [L1]/[L3] line
      // against the most recently cited verse in the same round
      if (!matchedOnLine && isExplicitVerseLine && lastCitedRef && items.length < ITEM_CAP) {
        const bareQs = [...scanLine.matchAll(/["\u201c]([^"\u201d\n]{16,220})["\u201d]/g)];
        for (const bq of bareQs) {
          if (items.length >= ITEM_CAP) {
            overCap = true;
            break;
          }
          const quote = bq[1].trim();
          const kjv = getKjvRange(lastCitedRef.book, lastCitedRef.ch, lastCitedRef.v1, lastCitedRef.v2);
          if (!kjv) continue;
          const rawStatus = matchesKjvContiguousOrMargin(quote, kjv);
          if (!rawStatus.startsWith('MATCHES')) continue;
          const ref = `${lastCitedRef.book} ${lastCitedRef.ch}:${lastCitedRef.v1}${lastCitedRef.v2 > lastCitedRef.v1 ? `-${lastCitedRef.v2}` : ''}`;
          const dedup = `${re.round}|${ref.toLowerCase()}|${foldKjvCitation(quote).slice(0, 60)}`;
          if (seenPairs.has(dedup)) continue;
          seenPairs.add(dedup);
          checked++;
          matches++;
          const lbInfo = computeLoadBearing(re.text, re.roundLabel, lineBasePos + (bq.index ?? 0) + 1);
          items.push({
            ref,
            side: re.side,
            round: re.roundLabel,
            link: lbInfo.link,
            load_bearing: lbInfo.load_bearing,
            status: rawStatus,
            s338_bare: true,
          });
        }
      }
    }
  }

  const uniqueCitedKeys = new Set(
    (citedRefs || []).map(r => `${String(r.book).replace(/^Psalm\b/i, 'Psalms')} ${r.chapter}:${r.verse}`.toLowerCase()),
  );
  let notChecked = 0;
  for (const k of uniqueCitedKeys) {
    if (!checkedRefKeys.has(k)) notChecked++;
  }
  const mismatchItems = items.filter(
    it => !String(it.status || '').startsWith('MATCHES') && it.status !== 'NOT CHECKED',
  );
  const mismatches = mismatchItems.length;
  const blockLines: string[] = opts?.kjvFetchFailed
    ? [
        `KJV CITATION CHECK (1611 KJV): NOT CHECKED (${opts.kjvFetchError ? `readVersesByRefs fetch failed: ${opts.kjvFetchError}` : 'kjv_verses unavailable'}).`,
      ]
    : [
        `KJV CITATION CHECK (1611 KJV): ${checked} verse quote(s) checked (${matches} match(es), ${mismatches} wording difference(s), ${notChecked} of ${uniqueCitedKeys.size} cited verse(s) cited by reference only without quote-check).`,
      ];
  if (!opts?.kjvFetchFailed) {
    if (mismatchItems.length > 0) {
      blockLines.push('WORDING DIFFERENCES:');
      for (const mi of mismatchItems.slice(0, 25)) {
        blockLines.push(
          `- [${String(mi.side)} ${String(mi.round)}] ${String(mi.ref)}: ${String(mi.status)} -- "${String(mi.quote)}"`,
        );
      }
    } else {
      blockLines.push('WORDING DIFFERENCES: (none)');
    }
    if (opts?.bookSearchFailed) {
      blockLines.push(
        `BOOK SEARCH: NOT CHECKED (${opts.bookSearchError ? `searchKjvVersesByBookPatterns fetch failed: ${opts.bookSearchError}` : 'book search unavailable'}).`,
      );
    }
  }
  if (defenderNewVersesAudit && defenderNewVersesAudit.trim()) {
    blockLines.push(defenderNewVersesAudit.trim());
  }

  return {
    checked,
    matches,
    mismatches,
    not_checked: notChecked,
    unique_refs_cited: uniqueCitedKeys.size,
    unique_refs_checked: checkedRefKeys.size,
    items,
    citation_block: blockLines.join('\n'),
    pending_book_queries: pendingBookQueries,
    ...({ over_cap: overCap, item_cap: ITEM_CAP } as Record<string, unknown>),
  };
}

/**
 * Stage 8 (`GROUNDING`): runs full deterministic KJV citation scan + `kjv_verses` verification
 * (`NEW-TS1-10`: `[L1]`/`[L3]`-only quote extraction, 1611 margin/ellipsis support, unique
 * `not_checked`, and `citation_block`), `P6b` defender new-verse audit, `L2C` CR4/DR4
 * verse-binding audit, and live L2 `original_words`/`lexicon_words`/`L2 Counts` verification.
 */
/**
 * Wave BI (`v0.72.0`, `BUG-TS57-2`): resolves an anaphoric `[L2]` occurrence-count claim
 * (e.g. `"Across the 32 rows of this word"` / `"30 of the 32 rows of this word"`) against ALL
 * preceding `[L2]` Strong's tags in the same section block (`blockL2Strongs`) so an unrelated
 * intervening `[L2]` tag (such as `heurisko G2147` = 167 verses after `synerchomai G4905` = 32
 * verses in TS57 `CR3`/`CR4`) NEVER hijacks `"this word"` and emits a false `DIFFERS`.
 */
export function resolveAnaphoricL2StrongForCountClaim(
  line: string,
  claimed: number,
  unitWord: string,
  blockL2Strongs: readonly string[],
  lastL2Strong: string | null,
  blockL2LineByStrong: ReadonlyMap<string, string>,
  countByStrong: ReadonlyMap<string, { verses: number | null; tokens: number | null }>,
): string | null {
  if (!blockL2Strongs.length) return lastL2Strong;
  const unit = /token|time|occurrence/i.test(unitWord) ? 'tokens' : 'verses';
  // 1. If any preceding `[L2]` Strong's tag in this block matches the claimed count for this unit,
  //    prefer the most recent matching Strong's tag (eliminates TS57 `G4905` -> `G2147` misbinding).
  for (let i = blockL2Strongs.length - 1; i >= 0; i--) {
    const sn = blockL2Strongs[i];
    const rec = countByStrong.get(sn);
    const actual = rec ? (unit === 'tokens' ? rec.tokens : rec.verses) : null;
    if (actual !== null && actual === claimed) {
      return sn;
    }
  }
  // 2. Single unique `[L2]` tag in the block: bind directly so real count errors still get flagged.
  if (blockL2Strongs.length === 1) {
    return blockL2Strongs[0];
  }
  // 3. Multiple distinct `[L2]` tags in the block and none matches `claimed`: check if the line's
  //    words uniquely match one `[L2]` tag's lemma/gloss keywords (excluding common stop words).
  const lineLow = String(line || '').toLowerCase();
  const STOP = new Set([
    'from', 'with', 'into', 'unto', 'that', 'this', 'they', 'them', 'their', 'have', 'been',
    'were', 'will', 'shall', 'word', 'rows', 'verses', 'kjv', 'greek', 'hebrew', 'form',
    'entry', 'served', 'full', 'also', 'only', 'none', 'more', 'other', 'same', 'used',
    'literally', 'figuratively', 'specially', 'properly', 'extension', 'rendered',
  ]);
  const scores = blockL2Strongs.map(sn => {
    const src = String(blockL2LineByStrong.get(sn) || '').toLowerCase();
    const toks = new Set(
      (src.match(/[a-z]{4,}/g) || []).filter(w => !STOP.has(w)),
    );
    let score = 0;
    for (const w of toks) {
      if (lineLow.includes(w)) score++;
    }
    return { sn, score };
  });
  scores.sort((a, b) => b.score - a.score);
  if (scores.length >= 2 && scores[0].score > 0 && scores[0].score > scores[1].score) {
    return scores[0].sn;
  }
  // Ambiguous multi-tag block with no clear lemma/gloss match: avoid false-positive misbinding.
  return null;
}

export async function stageGrounding(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const p6b = auditDefenderNewVerses({
    r1: cp.rounds.CR1,
    r2: cp.rounds.CR2,
    r3: cp.rounds.CR3,
    r4: cp.rounds.CR4,
  });

  const allTexts = [
    cp.rounds.CR1 || '',
    cp.rounds.DR1 || '',
    cp.rounds.CR2 || '',
    cp.rounds.DR2 || '',
    cp.rounds.CR3 || '',
    cp.rounds.DR3 || '',
    cp.rounds.CR4 || '',
    cp.rounds.DR4 || '',
    cp.synthesis || '',
  ];
  const citedRefs = extractVerseRefsFromTexts(allTexts, 200);
  const strongs = extractStrongsFromTexts(allTexts);

  const l2Cr4 = auditL2VerseBinding(cp.rounds.CR4 || '');
  const l2Dr4 = auditL2VerseBinding(cp.rounds.DR4 || '');
  const roundPairsAll: Array<[string, string]> = [
    ['CR1', cp.rounds.CR1 || ''],
    ['DR1', cp.rounds.DR1 || ''],
    ['CR2', cp.rounds.CR2 || ''],
    ['DR2', cp.rounds.DR2 || ''],
    ['CR3', cp.rounds.CR3 || ''],
    ['DR3', cp.rounds.DR3 || ''],
    ['CR4', cp.rounds.CR4 || ''],
    ['DR4', cp.rounds.DR4 || ''],
  ];

  let kjvRows: VerseRow[] = [];
  let owRows: Array<Record<string, unknown>> = [];
  let lxRows: Array<Record<string, unknown>> = [];
  let strongCountsRows: Array<Record<string, unknown>> = [];
  // Wave B v3 (`WALL-14696 N5`): capture fetch failures explicitly instead of silently swallowing
  // into `[]` so failed reads NEVER produce false `NOT COUNTED` tags, false `DIFFERS` claims,
  // or false `CITED VERSE DOES NOT EXIST` statuses.
  let kjvFetchError: string | null = null;
  let owFetchError: string | null = null;
  let lxFetchError: string | null = null;
  let scFetchError: string | null = null;
  const kjvQueried = Boolean(transports?.db?.readVersesByRefs && citedRefs.length > 0);
  const owQueried = Boolean(transports?.db?.readOriginalWords && citedRefs.length > 0);

  if (transports?.db) {
    const [kjv, ow] = await Promise.all([
      citedRefs.length && transports.db.readVersesByRefs
        ? transports.db.readVersesByRefs(citedRefs).catch(err => {
            kjvFetchError = String(err instanceof Error ? err.message : err).slice(0, 240);
            return [] as VerseRow[];
          })
        : Promise.resolve([] as VerseRow[]),
      citedRefs.length && transports.db.readOriginalWords
        ? transports.db.readOriginalWords(citedRefs).catch(err => {
            owFetchError = String(err instanceof Error ? err.message : err).slice(0, 240);
            return [] as Array<Record<string, unknown>>;
          })
        : Promise.resolve([] as Array<Record<string, unknown>>),
    ]);
    kjvRows = kjv;
    owRows = ow;
    const allL2Strongs = [
      ...new Set([
        ...strongs,
        ...owRows
          .map(w => String(w?.strongs_number || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2'))
          .filter(Boolean),
      ]),
    ];
    const [lx, sc] = await Promise.all([
      allL2Strongs.length && transports.db.readLexiconWords
        ? transports.db.readLexiconWords(allL2Strongs).catch(err => {
            lxFetchError = String(err instanceof Error ? err.message : err).slice(0, 240);
            return [] as Array<Record<string, unknown>>;
          })
        : Promise.resolve([] as Array<Record<string, unknown>>),
      // Wave D (`BUG-TS5-2`): pass ONLY debater-cited `strongs` (<=36) to `odv1_strong_counts`,
      // NEVER all 722 `allL2Strongs` (which includes stop-words G3588/G2532/H853 and blows 57014).
      strongs.length && transports.db.readStrongCounts
        ? transports.db.readStrongCounts(strongs).catch(err => {
            scFetchError = String(err instanceof Error ? err.message : err).slice(0, 240);
            return [] as Array<Record<string, unknown>>;
          })
        : Promise.resolve([] as Array<Record<string, unknown>>),
    ]);
    lxRows = lx;
    strongCountsRows = sc;
  }

  // P1-5: Full L2C / pkgSPC / L2CHK computation across all 8 rounds
  // (lemma normalization + consonant skeleton + edit-distance-1, L2C.claims DIFFERS count check,
  // and exact `[AUDIT v52: [L2] PLACE AND FORM CHECK (pkgSPC, ASK 279; TRIAL, record-only)]`)
  const normLemma = (s: string): string =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z]/g, '');
  const consonantSkel = (s: string): string => normLemma(s).replace(/[aeiouyhw]/g, '');
  const editDistLe1 = (a: string, b: string): boolean => {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    let j = 0;
    let diffs = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        i++;
        j++;
      } else {
        diffs++;
        if (diffs > 1) return false;
        if (a.length > b.length) i++;
        else if (b.length > a.length) j++;
        else {
          i++;
          j++;
        }
      }
    }
    return diffs + (a.length - i) + (b.length - j) <= 1;
  };

  const owByStrong = new Set<string>(
    owRows
      .map(w => String(w?.strongs_number || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2'))
      .filter(Boolean),
  );
  const owLemmas = new Set<string>(
    owRows
      .flatMap(w => [normLemma(String(w?.transliteration || '')), normLemma(String(w?.lemma || ''))])
      .filter(s => s.length >= 3),
  );
  // Wave B v2 (`WALL-14689` `(b)`): per-verse original_words index so each [L2] Strong's tag
  // is tested against its OWN local cited verses rather than whole-debate owByStrong.
  const normVerseKey = (v: string): string =>
    String(v || '')
      .trim()
      .replace(/^Psalm\b/i, 'Psalms')
      .replace(/\s+/g, ' ')
      .toLowerCase();
  const owByVerse = new Map<string, { strongs: Set<string>; lemmas: Set<string> }>();
  for (const w of owRows) {
    if (!w?.book || w?.chapter == null || w?.verse == null) continue;
    const vk = normVerseKey(`${String(w.book)} ${String(w.chapter)}:${String(w.verse)}`);
    let bucket = owByVerse.get(vk);
    if (!bucket) {
      bucket = { strongs: new Set<string>(), lemmas: new Set<string>() };
      owByVerse.set(vk, bucket);
    }
    const sn = String(w.strongs_number || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
    if (sn) bucket.strongs.add(sn);
    for (const rawL of [w.transliteration, w.lemma]) {
      const nl = normLemma(String(rawL || ''));
      if (nl.length >= 3) bucket.lemmas.add(nl);
    }
  }
  const lxByStrong = new Map<string, Record<string, unknown>>();
  for (const lx of lxRows) {
    const sn = String(lx?.strongs_number || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
    if (sn) lxByStrong.set(sn, lx);
  }
  const countByStrong = new Map<string, { verses: number | null; tokens: number | null }>();
  const rawStrongAgg = new Map<string, { verseSet: Set<string>; tokens: number }>();
  const failedStrongTags: string[] = [];
  const failedStrongSet = new Set<string>();
  let strongCountsValidCount = 0;
  for (const sc of strongCountsRows) {
    const sn = String(sc?.strongs_number || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
    if (!sn) continue;
    if (sc?.failed === true) {
      if (!failedStrongSet.has(sn)) {
        failedStrongSet.add(sn);
        failedStrongTags.push(sn);
      }
      continue;
    }
    const rawV = sc?.verses ?? sc?.verse_count;
    const rawT = sc?.tokens ?? sc?.token_count;
    const vc = rawV != null ? Number(rawV) : null;
    const tc = rawT != null ? Number(rawT) : null;
    if ((vc != null && Number.isFinite(vc)) || (tc != null && Number.isFinite(tc))) {
      strongCountsValidCount++;
      countByStrong.set(sn, {
        verses: vc != null && Number.isFinite(vc) ? vc : null,
        tokens: tc != null && Number.isFinite(tc) ? tc : null,
      });
    } else if (sc?.book != null && sc?.chapter != null && sc?.verse != null) {
      const agg = rawStrongAgg.get(sn) || { verseSet: new Set<string>(), tokens: 0 };
      agg.verseSet.add(`${String(sc.book)} ${String(sc.chapter)}:${String(sc.verse)}`);
      agg.tokens++;
      rawStrongAgg.set(sn, agg);
    }
  }
  for (const [sn, agg] of rawStrongAgg.entries()) {
    if (!countByStrong.has(sn)) {
      strongCountsValidCount++;
      countByStrong.set(sn, { verses: agg.verseSet.size, tokens: agg.tokens });
    }
  }

  // Wave B v3 (`WALL-14696 N6`): exact set of normalized verses actually queried in `citedRefs`
  // so tags pointing at verses outside the fetched cap (e.g. >200 verses) emit `NOT CHECKED`,
  // never false `NOT COUNTED`.
  const fetchedVerseKeys = new Set<string>(
    citedRefs.map(r => normVerseKey(`${String(r.book)} ${String(r.chapter)}:${String(r.verse)}`)),
  );

  const l2TagItems: L2TagAuditItem[] = [];
  const pkgSpcFindings: string[] = [];
  const l2CountClaims: Array<{ round: string; strong: string; claimed: number; actual: number; unit: string; status: string }> = [];
  let l2CountChecked = 0;
  const L2_ITEM_CAP = 1000;
  let l2OverCap = false;

  for (const [rk, txt] of roundPairsAll) {
    if (!txt.trim()) continue;
    const binding = auditL2VerseBinding(txt);
    const asciiTerms = extractL2AsciiTransliterations(txt);
    const roundStrongs = extractStrongsFromTexts([txt]);
    const roundVerses = [...new Set(extractScopedVerseKeys(txt, 12))];
    const cleanedLinesForL2 = stripGrantLabelsForStrongs(stripStrongGlossParenRefs(txt)).split(/\r?\n/);
    for (const sn of roundStrongs) {
      if (l2TagItems.length >= L2_ITEM_CAP) {
        l2OverCap = true;
        break;
      }
      const snBoundRe = new RegExp(`\\b${sn[0]}0*${sn.slice(1)}\\b`, 'i');
      const appearsOnL2Line = cleanedLinesForL2.some(
        ln => /^\s*[*_`>-]*\s*\[L2\]/i.test(ln) && snBoundRe.test(ln),
      );
      const localVerses = extractVersesForStrongTag(txt, sn);
      const displayVerses = localVerses.length
        ? localVerses
        : appearsOnL2Line
          ? []
          : extractVersesForStrongTag(txt, sn, roundVerses);
      const lx = lxByStrong.get(sn);
      const lxTerm = lx ? normLemma(String(lx.transliteration || lx.lemma || '')) : '';

      // `N5`: if `readOriginalWords` failed, never misclassify tags as `NOT COUNTED`
      if (owFetchError != null) {
        l2TagItems.push({
          round: rk,
          status: 'NOT CHECKED',
          words: [{ w: sn, ok: false }],
          verses: displayVerses,
          reason: `original_words fetch failed: ${owFetchError}`,
        });
        continue;
      }

      let inOw = false;
      let skelMatch = false;
      let status: 'COUNTED' | 'NOT COUNTED' | 'NOT CHECKED' | 'CONTRAST VERIFIED';
      let reason = '';
      let verifiedContrastUnusedVerses: string[] = [];

      if (localVerses.length > 0) {
        const unfetchedLocal = localVerses.filter(v => !fetchedVerseKeys.has(normVerseKey(v)));
        const localBuckets = localVerses
          .map(v => owByVerse.get(normVerseKey(v)))
          .filter((b): b is { strongs: Set<string>; lemmas: Set<string> } => Boolean(b));
        inOw = localBuckets.some(b => b.strongs.has(sn));
        if (!inOw && lxTerm.length >= 3 && localBuckets.length > 0) {
          const localLemmas = localBuckets.flatMap(b => [...b.lemmas]);
          skelMatch = localLemmas.some(
            ol => editDistLe1(ol, lxTerm) || (consonantSkel(ol).length >= 3 && consonantSkel(ol) === consonantSkel(lxTerm)),
          );
        }
        if (inOw || skelMatch) {
          status = 'COUNTED';
        } else if (unfetchedLocal.length > 0) {
          // `N6`: at least one cited local verse fell outside `citedRefs` fetched set
          status = 'NOT CHECKED';
          reason = `cited verse(s) outside fetched verse set: ${unfetchedLocal.join(', ')}`;
        } else if (!owQueried) {
          status = 'NOT CHECKED';
          reason = 'original_words read not available';
        } else {
          status = 'NOT COUNTED';
          reason = `Strong number not found in original_words at cited verse(s): ${localVerses.join(', ')}`;
        }
      } else {
        // Wave X v3 (`BUG-TS20-6` + Claude `WALL-15414 F2`): verify explicitly declared negative
        // lexical contrasts (e.g. `bethulah (H1330) ... unused at Isaiah 7:14`) against
        // `original_words` + `lexicon_words`. Per Follow the Precepts Ch. 2, `[L2]` is strictly
        // the Hebrew/Greek word OF THAT ONE `[L1]` verse, so an empirically absent contrast word
        // emits neutral `CONTRAST VERIFIED` (neither `COUNTED` `[L2]` nor `NOT COUNTED`), while a
        // false unused claim (word actually appears in `original_words`) or missing lexicon entry
        // still fails closed as `NOT COUNTED`.
        const contrastUnused = extractContrastUnusedVersesForStrongTag(txt, sn);
        if (contrastUnused.length > 0) {
          const unfetchedContrast = contrastUnused.filter(v => !fetchedVerseKeys.has(normVerseKey(v)));
          if (!owQueried) {
            status = 'NOT CHECKED';
            reason = 'original_words read not available';
          } else if (unfetchedContrast.length > 0) {
            status = 'NOT CHECKED';
            reason = `cited verse(s) outside fetched verse set: ${unfetchedContrast.join(', ')}`;
          } else if (!lxByStrong.has(sn)) {
            status = 'NOT COUNTED';
            reason = 'Strong number not found in lexicon_words';
          } else {
            const actuallyPresent = contrastUnused.filter(v => Boolean(owByVerse.get(normVerseKey(v))?.strongs.has(sn)));
            if (actuallyPresent.length === 0) {
              status = 'CONTRAST VERIFIED';
              verifiedContrastUnusedVerses = contrastUnused;
              reason = `contrast word verified absent from ${contrastUnused.join(', ')} in original_words (lexicon verified; not an [L2] word of that verse)`;
            } else {
              status = 'NOT COUNTED';
              reason = `Strong number claimed unused actually appears in original_words at: ${actuallyPresent.join(', ')}`;
            }
          }
        } else if (appearsOnL2Line) {
          // Wave R v2 (`WALL-15214` Fix 1 / `DECISION-TS15-1`): an `[L2]` Strong's tag with no governing
          // `[L1]` verse in its block MUST NOT fall back to round-wide `owByStrong` across `[L3]` verses.
          if (!owQueried) {
            status = 'NOT CHECKED';
            reason = 'original_words read not available';
          } else {
            status = 'NOT COUNTED';
            reason = 'Strong number on [L2] line has no governing [L1] verse in its block (only [L1] verses count for [L2])';
          }
        } else {
          inOw = owByStrong.has(sn);
          skelMatch =
            lxTerm.length >= 3 &&
            [...owLemmas].some(ol => editDistLe1(ol, lxTerm) || (consonantSkel(ol).length >= 3 && consonantSkel(ol) === consonantSkel(lxTerm)));
          if (inOw || skelMatch) {
            status = 'COUNTED';
          } else if (!owQueried) {
            status = 'NOT CHECKED';
            reason = 'original_words read not available';
          } else {
            status = 'NOT COUNTED';
            reason = 'Strong number not found in original_words of cited verses';
          }
        }
      }

      const tagItem: L2TagAuditItem = {
        round: rk,
        status,
        words: [{ w: sn, ok: status === 'COUNTED' }],
        verses: verifiedContrastUnusedVerses.length ? verifiedContrastUnusedVerses : displayVerses,
        reason,
      };
      l2TagItems.push(tagItem);

      // Wave Q (`BUG-TS14-9` / Run 14 `CR1 L333` & `CR4 L475` `H2029` at `Ruth 4:13`,
      // `WALL-15175 2b` `CR2 L385` & `CR3 L403` `H5959` at `Genesis 24:16`) + Wave Q v2 (`WALL-15184` FIX 1):
      // When a Strong's tag passed at round level via other valid verses (e.g. `Genesis 4:1`),
      // check each explicitly `at`/`in <Verse>` bound verse bucket individually so another verse
      // in the same round never masks a wrong-verse Strong's attribution. Update `tagItem` in place
      // rather than pushing a duplicate entry so `"tags checked"` stays exact and the wrong tag is
      // not left inside `COUNTED`.
      if (status === 'COUNTED' && owQueried) {
        const verifiedContrastSet = new Set(verifiedContrastUnusedVerses.map(normVerseKey));
        const explicitVerses = extractExplicitVersesForStrongTag(txt, sn).filter(
          ev => !verifiedContrastSet.has(normVerseKey(ev)),
        );
        const multiVerseGroups = extractPressedWithL2VerseGroupsForStrongTag(txt, sn).filter(g => g.length > 1);
        const verseHasStrong = (ev: string): boolean => {
          const vk = normVerseKey(ev);
          const bucket = owByVerse.get(vk);
          const hasExact = Boolean(bucket && bucket.strongs.has(sn));
          if (hasExact) return true;
          if (lxTerm.length < 3 || !bucket) return false;
          return [...bucket.lemmas].some(
            ol =>
              editDistLe1(ol, lxTerm) ||
              (consonantSkel(ol).length >= 3 && consonantSkel(ol) === consonantSkel(lxTerm)),
          );
        };
        if (explicitVerses.length > 0 || multiVerseGroups.length > 0) {
          const missingExplicitVerses: string[] = [];
          for (const ev of explicitVerses) {
            const vk = normVerseKey(ev);
            if (!fetchedVerseKeys.has(vk)) continue;
            if (!verseHasStrong(ev) && !missingExplicitVerses.includes(ev)) {
              missingExplicitVerses.push(ev);
            }
          }
          // Wave W v3 (`DEF-WW2-1`): evaluate multi-verse `PRESSED WITH:` ranges (e.g. `Luke 1:34-35`,
          // `Matthew 1:24-25`) with logical OR across the range -- COUNTED if `sn` stands in any
          // verse of the range; NOT COUNTED only when every verse in the range is fetched and none carries `sn`.
          for (const grp of multiVerseGroups) {
            if (!grp.every(ev => fetchedVerseKeys.has(normVerseKey(ev)))) continue;
            if (!grp.some(ev => verseHasStrong(ev))) {
              for (const ev of grp) {
                if (!missingExplicitVerses.includes(ev)) missingExplicitVerses.push(ev);
              }
            }
          }
          if (missingExplicitVerses.length > 0) {
            tagItem.status = 'NOT COUNTED';
            tagItem.words = [{ w: sn, ok: false }];
            tagItem.verses = missingExplicitVerses;
            tagItem.reason = `Strong number not found in original_words at explicitly cited verse(s): ${missingExplicitVerses.join(', ')}`;
          }
        }
      }
    }
    // L2C.claims DIFFERS check (e.g., "H5959: 7 verses" / "G4905: 32 KJV rows" / "Thirty of the 32 KJV verses")
    // Wave B v3 (`WALL-14695 (b)` + `WALL-14696 N5`) + Wave D (`WALL-14742 B2`) + Wave E (`BUG-TS6-6` / `DEF-WE-1`):
    // - Ignore `claimed <= 0` (`zero` is never a Strong's canon total; eliminates TS4 CR1:37 FP).
    // - Bound Pass 1/2 so matches NEVER cross `;` or another Strong's number `[GH]\d{2,5}`
    //   (eliminates TS5 CR3:191 & TS4 CR1:221 cross-tag bleeds).
    // - Allow spelled-out English numbers in the subset `X` of `X of [the] Y` (e.g. "Thirty of the 32 KJV verses");
    //   for the total `Y`, accept digits (not preceded by `these`/`those`) or spelled-out totals ONLY with an
    //   explicit canon qualifier (`KJV|NT|OT|canon|Bible|total`), never bare single-verse `"stands four times"`.
    // - Pass 3 requires explicit anaphoric cue (`using|of|for this word`, `of the word`, `this Greek/Hebrew word`)
    //   instead of bare `within350` (eliminates generic `[L3] across these 2 verses` FP).
    if (scFetchError == null) {
      const WORD_NUMS: Record<string, number> = {
        one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
        ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
        seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
        sixty: 60, seventy: 70, eighty: 80, ninety: 90,
      };
      const SPELLED_NUM_PAT =
        '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[-\\s](?:one|two|three|four|five|six|seven|eight|nine))?)';
      const SUBSET_NUM_PAT = `(?:\\d{1,4}|${SPELLED_NUM_PAT})`;
      const parseNumOrWord = (raw: string): number | null => {
        const s = String(raw || '').trim().toLowerCase();
        if (/^\d+$/.test(s)) return Number(s);
        if (s in WORD_NUMS) return WORD_NUMS[s];
        const parts = s.split(/[-\s]+/);
        if (parts.length === 2 && parts[0] in WORD_NUMS && parts[1] in WORD_NUMS) {
          return WORD_NUMS[parts[0]] + WORD_NUMS[parts[1]];
        }
        return null;
      };
      const seenCountClaim = new Set<string>();
      const LEMMA_STOP = new Set([
        'word', 'words', 'term', 'terms', 'verb', 'noun', 'form', 'root', 'text', 'case', 'line',
        'verse', 'verses', 'name', 'names', 'sense', 'gloss', 'greek', 'hebrew', 'strong', 'strongs',
        'number', 'clause', 'phrase', 'scripture', 'this', 'that', 'from', 'with', 'into', 'unto',
        'also', 'only', 'both', 'each', 'same', 'then', 'when', 'here', 'there', 'said', 'made',
        'have', 'been', 'were', 'they', 'them', 'their', 'your', 'which', 'where', 'what', 'whom',
        'whose', 'know', 'knew', 'come', 'born', 'seed', 'wife', 'child', 'father', 'mother',
      ]);
      const roundLemmaToStrong = new Map<string, string>();
      for (const lm of txt.matchAll(/\b([a-zA-Z][a-zA-Z\u00C0-\u024F\u1E00-\u1EFF'-]{2,28})\s*\(\s*([GH]\d{2,5})\s*\)/g)) {
        const key = normLemma(lm[1]);
        const sn = lm[2].toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
        if (key && key.length >= 4 && !LEMMA_STOP.has(key) && countByStrong.has(sn) && !roundLemmaToStrong.has(key)) {
          roundLemmaToStrong.set(key, sn);
        }
      }
      const recordCountClaim = (sn: string, claimed: number | null, unitWord: string) => {
        if (claimed == null || !Number.isFinite(claimed) || claimed <= 0) return;
        const unit = /token|time|occurrence/i.test(unitWord) ? 'tokens' : 'verses';
        const dedupKey = `${rk}|${sn}|${claimed}|${unit}`;
        if (seenCountClaim.has(dedupKey)) return;
        const rec = countByStrong.get(sn);
        if (!rec) return;
        const actual = unit === 'tokens' ? rec.tokens : rec.verses;
        if (actual == null) return;
        seenCountClaim.add(dedupKey);
        l2CountChecked++;
        if (actual !== claimed) {
          l2CountClaims.push({ round: rk, strong: sn, claimed, actual, unit, status: 'DIFFERS' });
        }
      };
      // Total Y: either digits `\d{1,4}` (not preceded by `these`/`those`) with optional canon qualifier,
      // OR spelled-out total ONLY with an explicit canon qualifier (`KJV|NT|OT|canon|Bible|scripture|record|total`).
      const UNIT_PAT = '(verses?|rows?|occurrences?|times?|tokens?)';
      const QUAL_PAT = '(?:KJV|NT|OT|New\\s+Testament|Old\\s+Testament|canon(?:ical)?|Bible|scripture|record|total)';
      const countTailPat =
        `(?:\\b${SUBSET_NUM_PAT}\\s+of\\s+(?:the\\s+)?)?` +
        `(?<!\\b(?:these|those)\\s+)` +
        `(?:\\b(\\d{1,4})\\s+(?:${QUAL_PAT}\\s+)?${UNIT_PAT}|\\b(${SPELLED_NUM_PAT})\\s+${QUAL_PAT}\\s+${UNIT_PAT})\\b`;
      const safeGap = '(?:(?!\\b[GH]\\d{2,5}\\b)[^.;\\n]){0,200}?';
      // Wave S (`BUG-TS16-7`): reject chapter references immediately preceded by a canonical Bible
      // book name (e.g. Run 16 `claude_r2.txt:167` `"the Genesis 24 verses"` -> `24` is a chapter,
      // not a Strong's verse count for `H5959`/`H1330`). Applied uniformly across Passes 1, 2, and 3.
      const BOOK_CHAPTER_BEFORE_RE = new RegExp(`(?:^|[^A-Za-z0-9])(?:${CANONICAL_BOOK_REGEX_PAT})\\.?\\s+$`, 'i');
      // Wave Y (`BUG-TS21-4`): distinguish canon-wide Strong's token/occurrence counts from local
      // passage/genealogy/voice counts (e.g. Run 21 `DR1 L66` `"begat 39 times active and was born passive once"`
      // in Matthew 1). Bare `times` requires a canon scope qualifier in the clause, and any match directly
      // followed by a voice/local-passage qualifier without an explicit inline canon qualifier is skipped.
      const CANON_SCOPE_RE =
        /\b(?:KJV|NT|OT|New\s+Testament|Old\s+Testament|canon(?:ical)?|Bible|scripture|record|concordance|lexicon|Strong['\u2019]?s|total)\b/i;
      const LOCAL_SCOPE_AFTER_RE = new RegExp(
        `^\\s*(?:(?:in\\s+)?(?:active|passive|middle)(?:\\s+voice)?\\b|in\\s+(?:this|that|the)\\s+(?:chapter|passage|verse|genealogy|list|account|section|pericope)\\b|in\\s+(?:the\\s+)?(?:${CANONICAL_BOOK_REGEX_PAT})\\s+\\d+\\b|here\\b)`,
        'i',
      );
      const isNonCanonCountMatch = (
        source: string,
        match: RegExpMatchArray,
        numRaw: string | undefined,
        unitRaw: string | undefined,
      ): boolean => {
        const mIdx = match.index ?? 0;
        const mEnd = mIdx + match[0].length;
        if (numRaw && /^\d+$/.test(numRaw)) {
          const relNum = match[0].search(new RegExp(`\\b${numRaw}\\s+(?:${QUAL_PAT}\\s+)?${UNIT_PAT}\\b`, 'i'));
          if (relNum >= 0) {
            const absNum = mIdx + relNum;
            const beforeNum = source.slice(Math.max(0, absNum - 48), absNum);
            if (BOOK_CHAPTER_BEFORE_RE.test(beforeNum)) return true;
          }
        }
        const afterTail = source.slice(mEnd, Math.min(source.length, mEnd + 56));
        if (LOCAL_SCOPE_AFTER_RE.test(afterTail) && !CANON_SCOPE_RE.test(match[0])) {
          return true;
        }
        if (/^times?$/i.test(String(unitRaw || ''))) {
          const clauseBefore = source.slice(Math.max(0, mIdx - 80), mIdx);
          const prevSep = Math.max(
            clauseBefore.lastIndexOf('\n'),
            clauseBefore.lastIndexOf(';'),
            clauseBefore.lastIndexOf('. '),
          );
          const clauseHead = prevSep >= 0 ? clauseBefore.slice(prevSep + 1) : clauseBefore;
          const afterFull = source.slice(mEnd, Math.min(source.length, mEnd + 80));
          const nextSep = afterFull.search(/[.;\n]/);
          const clauseTail = nextSep >= 0 ? afterFull.slice(0, nextSep) : afterFull;
          const clauseWindow = `${clauseHead}${match[0]}${clauseTail}`;
          if (!CANON_SCOPE_RE.test(clauseWindow)) return true;
        }
        return false;
      };
      // Pass 1: explicit Strong's number within same clause (never crossing `;` or another Strong's tag)
      const p1Re = new RegExp(`\\b([GH]\\d{2,5})\\b${safeGap}${countTailPat}`, 'gi');
      for (const cm of txt.matchAll(p1Re)) {
        const sn = cm[1].toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
        const numRaw = cm[2] || cm[4];
        const unitRaw = cm[3] || cm[5];
        if (isNonCanonCountMatch(txt, cm, numRaw, unitRaw)) continue;
        recordCountClaim(sn, parseNumOrWord(numRaw), unitRaw);
      }
      // Pass 2: lemma-only count claim resolved via roundLemmaToStrong within same clause
      if (roundLemmaToStrong.size > 0) {
        for (const [lemKey, sn] of roundLemmaToStrong.entries()) {
          const lemRe = new RegExp(
            `\\b${lemKey}[a-z\\u00C0-\\u024F]{0,4}\\b${safeGap}${countTailPat}`,
            'gi',
          );
          for (const lm of txt.matchAll(lemRe)) {
            const numRaw = lm[1] || lm[3];
            const unitRaw = lm[2] || lm[4];
            if (isNonCanonCountMatch(txt, lm, numRaw, unitRaw)) continue;
            recordCountClaim(sn, parseNumOrWord(numRaw), unitRaw);
          }
        }
      }
      // Pass 3 (Wave E `BUG-TS6-6` / `DEF-WE-1` + Wave BI `BUG-TS57-2`): block-level anaphoric
      // count claim (e.g. CR1:35 `"Thirty of the 32 KJV verses using this word"`, TS57 CR3/CR4
      // `"Across the 32 rows of this word"` / `"30 of the 32 rows of this word"`) resolved against
      // ALL preceding `[L2]` Strong's tags in the same section block (`blockL2Strongs`) so an
      // unrelated intervening `[L2]` tag (like `heurisko G2147` = 167 after `synerchomai G4905` = 32)
      // NEVER hijacks `"this word"` and emits a false `DIFFERS`.
      const sectionBlocks = txt.split(/\n(?=\s*(?:#{1,4}\s+|LINK\s+\d+\b|ANSWER\s*:))/i);
      const p3Re = new RegExp(countTailPat, 'gi');
      for (const block of sectionBlocks) {
        const blockLines = block.split(/\r?\n/);
        let lastL2Strong: string | null = null;
        const blockL2Strongs: string[] = [];
        const blockL2LineByStrong = new Map<string, string>();
        for (const bln of blockLines) {
          if (/\[L2\]/i.test(bln)) {
            const tags = [...bln.matchAll(/\b([GH]\d{2,5})\b/gi)].map(m =>
              m[1].toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2'),
            );
            const countedTags = tags.filter(t => countByStrong.has(t));
            for (const ct of countedTags) {
              if (!blockL2Strongs.includes(ct)) blockL2Strongs.push(ct);
              blockL2LineByStrong.set(ct, bln);
            }
            if (countedTags.length === 1) {
              lastL2Strong = countedTags[0];
            } else if (countedTags.length > 1) {
              lastL2Strong = null;
            }
          }
          if (blockL2Strongs.length > 0) {
            const isAnaphoric =
              /\b(?:using|of|for)\s+this\s+word\b|\bof\s+the\s+word\b|\bthis\s+(?:Greek|Hebrew)\s+word\b/i.test(
                bln,
              );
            if (isAnaphoric) {
              p3Re.lastIndex = 0;
              for (const pm of bln.matchAll(p3Re)) {
                const numRaw = pm[1] || pm[3];
                const unitRaw = pm[2] || pm[4];
                if (isNonCanonCountMatch(bln, pm, numRaw, unitRaw)) continue;
                const claimedNum = parseNumOrWord(numRaw);
                if (claimedNum == null || !Number.isFinite(claimedNum) || claimedNum <= 0) continue;
                const resolvedSn = resolveAnaphoricL2StrongForCountClaim(
                  bln,
                  claimedNum,
                  unitRaw,
                  blockL2Strongs,
                  lastL2Strong,
                  blockL2LineByStrong,
                  countByStrong,
                );
                if (resolvedSn) {
                  recordCountClaim(resolvedSn, claimedNum, unitRaw);
                }
              }
            }
          }
        }
      }
    }
    if (binding.unbound_count > 0 && l2TagItems.length < L2_ITEM_CAP) {
      l2TagItems.push({
        round: rk,
        status: 'NOT COUNTED',
        words: asciiTerms.slice(0, 3).map(w => ({ w, ok: false })),
        verses: [],
        reason: `${binding.unbound_count} unbound [L2] tag(s) without verse ref in block`,
      });
    }
    // pkgSPC (ASK 279) + Wave E (`BUG-TS6-5`): complete 39 OT books + 27 NT books so Ruth &
    // all other OT books never trigger false `Hebrew H-number on NT-only [L2] line` findings.
    const OT_BOOK_REF_RE =
      /\b(?:Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|[12]\s+Samuel|[12]\s+Kings|[12]\s+Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Song\s+of\s+Solomon|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi)\s+\d+:\d+/i;
    const NT_BOOK_REF_RE =
      /\b(?:Matthew|Mark|Luke|John|Acts|Romans|[12]\s+Corinthians|Galatians|Ephesians|Philippians|Colossians|[12]\s+Thessalonians|[12]\s+Timothy|Titus|Philemon|Hebrews|James|[12]\s+Peter|[1-3]\s+John|Jude|Revelation)\s+\d+:\d+/i;
    for (const ln of txt.split(/\r?\n/)) {
      if (!/\[L2\]/i.test(ln)) continue;
      if (OT_BOOK_REF_RE.test(ln) && /\bG\d{2,5}\b/.test(ln) && !NT_BOOK_REF_RE.test(ln)) {
        pkgSpcFindings.push(`${rk}: Greek G-number on OT-only [L2] line`);
      }
      if (NT_BOOK_REF_RE.test(ln) && /\bH\d{2,5}\b/.test(ln) && !OT_BOOK_REF_RE.test(ln)) {
        pkgSpcFindings.push(`${rk}: Hebrew H-number on NT-only [L2] line`);
      }
    }
  }
  // Wave E v3 (`WALL-14792 Item 5 / B1`): verify quoted [L2] Strong's glosses against served
  // lexicon_words; put GLOSS ADDED ONLY into the panel's l2chkBlock (all rounds kept, uncapped),
  // and route GLOSS TRIMMED strictly list-only into enforcer_state.review_notes.
  const glossAudit =
    lxFetchError == null && lxByStrong.size > 0
      ? auditL2QuotedGlosses(roundPairsAll, lxByStrong)
      : { glossRows: [], addedLines: [], trimmedLines: [], discrepancyLines: [] };

  const notCountedL2 = formatNotCountedL2Tags(l2TagItems);
  const countedL2 = l2TagItems.filter(t => t.status === 'COUNTED').length;
  const contrastVerifiedItems = l2TagItems.filter(t => t.status === 'CONTRAST VERIFIED');
  const contrastVerifiedL2 = contrastVerifiedItems.map(t => {
    const ws = t.words.map(w => String(w.w || '')).filter(Boolean).join(',');
    const vs = t.verses.join(', ');
    return `${t.round}: ${ws}${vs ? ` (${vs})` : ''}${t.reason ? ` -- ${t.reason}` : ''}`;
  });
  const notCheckedL2 = l2TagItems.filter(t => t.status === 'NOT CHECKED').length;
  const l2chkLines: string[] = [
    `L2 WORD CHECK (computed by the system from original_words and lexicon_words): ${l2TagItems.length} tags checked (${countedL2} COUNTED${contrastVerifiedL2.length > 0 ? `, ${contrastVerifiedL2.length} CONTRAST VERIFIED` : ''}, ${notCountedL2.length} NOT COUNTED${notCheckedL2 > 0 ? `, ${notCheckedL2} NOT CHECKED` : ''}; ${owRows.length} source words, ${lxRows.length} lexicon entries, ${strongCountsValidCount} Strong counts${failedStrongTags.length ? `, ${failedStrongTags.length} failed` : ''}${l2OverCap ? '; OVER_CAP' : ''}).`,
  ];
  if (owFetchError != null) {
    l2chkLines.push(`L2 WORD CHECK: NOT CHECKED (readOriginalWords fetch failed: ${owFetchError})`);
  }
  if (lxFetchError != null) {
    l2chkLines.push(`L2 LEXICON: NOT CHECKED (readLexiconWords fetch failed: ${lxFetchError})`);
  }
  if (notCountedL2.length) {
    l2chkLines.push('NOT COUNTED [L2] TAGS:\n' + notCountedL2.map(s => '- ' + s).join('\n'));
  }
  if (contrastVerifiedL2.length) {
    l2chkLines.push('CONTRAST VERIFIED TAGS (not [L2] of the verse):\n' + contrastVerifiedL2.map(s => '- ' + s).join('\n'));
  }
  if (glossAudit.addedLines.length) {
    l2chkLines.push(
      'L2 GLOSS CHECK (GLOSS ADDED):\n' + glossAudit.addedLines.map(s => '- ' + s).join('\n'),
    );
  }
  if (scFetchError != null) {
    l2chkLines.push(`L2 COUNT CLAIMS: NOT CHECKED (readStrongCounts fetch failed: ${scFetchError})`);
  } else {
    if (l2CountClaims.length) {
      l2chkLines.push(
        `L2 COUNT CLAIMS: ${l2CountChecked} checked (${l2CountClaims.length} DIFFERS)\n` +
          l2CountClaims.slice(0, 12).map(c => `- [${c.round}] ${c.strong}: claimed ${c.claimed} ${c.unit}, record has ${c.actual} (DIFFERS)`).join('\n'),
      );
    } else if (l2CountChecked > 0) {
      l2chkLines.push(`L2 COUNT CLAIMS: ${l2CountChecked} checked (0 DIFFERS)`);
    }
    if (failedStrongTags.length) {
      l2chkLines.push(
        `L2 COUNT CLAIMS: NOT CHECKED for failed Strong tag(s): ${failedStrongTags.join(', ')}`,
      );
    }
  }
  if (pkgSpcFindings.length) {
    l2chkLines.push(
      `[AUDIT v52: [L2] PLACE AND FORM CHECK (pkgSPC, ASK 279; TRIAL, record-only) -- ${pkgSpcFindings.slice(0, 12).join('; ')}]`,
    );
  }
  const l2chkBlock = l2chkLines.join('\n');

  // Wave C (`WALL-14707` Note B / `BB-6833`): fail closed when cited verses exist but no KJV
  // reader is configured (`!kjvQueried && citedRefs.length > 0`), emitting `unavailable: true`
  // and `unavailable_reason: 'no KJV reader configured'` so `derive_debate_outcome` never
  // grades an unverified prevail.
  // Wave D (`John 3:7` synthesis range leak): scope transcript `not_checked` to verses cited in
  // `cp.rounds` ONLY (keep `citedRefs` with `cp.synthesis` for KJV fetching so synthesis quotes verify).
  const roundCitedRefs = extractVerseRefsFromTexts(roundPairsAll.map(([, t]) => t), 200);
  const noKjvReaderReason = !kjvQueried && citedRefs.length > 0 ? 'no KJV reader configured' : null;
  const citeOpts: CitationScanOptions = {
    fetchedRefKeys: fetchedVerseKeys,
    kjvFetchFailed: kjvFetchError != null || noKjvReaderReason != null,
    kjvFetchError: kjvFetchError ?? noKjvReaderReason,
  };
  let cite = scanAndVerifyCitations(cp.rounds, kjvRows, roundCitedRefs, p6b.audit_line, citeOpts);
  // Wave B v3 (`WALL-14695 (c)`): live n8n `Find Words` second-pass book search for non-matching quotes
  // so moved quotes resolve to `WORDS ARE AT <book> <ch>:<v>` vs `WORDING NOT FOUND IN <book>`.
  let bookSearchError: string | null = null;
  if (
    !citeOpts.kjvFetchFailed &&
    cite.pending_book_queries &&
    cite.pending_book_queries.length > 0 &&
    transports?.db?.searchKjvVersesByBookPatterns
  ) {
    const foundBookRows = await transports.db
      .searchKjvVersesByBookPatterns(cite.pending_book_queries)
      .catch(err => {
        bookSearchError = String(err instanceof Error ? err.message : err).slice(0, 240);
        console.warn(`[debate-engine-ts] searchKjvVersesByBookPatterns failed: ${bookSearchError}`);
        return [] as VerseRow[];
      });
    if (bookSearchError != null) {
      cite = scanAndVerifyCitations(cp.rounds, kjvRows, roundCitedRefs, p6b.audit_line, {
        ...citeOpts,
        bookSearchFailed: true,
        bookSearchError,
      });
    } else if (foundBookRows.length > 0) {
      cite = scanAndVerifyCitations(cp.rounds, kjvRows, roundCitedRefs, p6b.audit_line, {
        ...citeOpts,
        bookSearchRows: foundBookRows,
      });
    }
  }
  // Synthesis citation check (matching live Quote Report `q.synthesis` + Wave D debater-prose filter & B7 storage)
  const synthCite = cp.synthesis
    ? scanAndVerifyCitations({ CR1: cp.synthesis }, kjvRows, citedRefs, null, {
        ...citeOpts,
        isSynthesis: true,
        allRoundTexts: roundPairsAll.map(([, t]) => t),
      })
    : null;
  const synthMismatchItems = synthCite
    ? synthCite.items.filter(it => !String(it.status || '').startsWith('MATCHES'))
    : [];
  const synthVerdictPhrases = cp.synthesis
    ? auditSynthesisChecksSK(
        cp.synthesis,
        cp.rounds,
        cp.arsenal?.oracle_side ?? null,
        auditChallengerCloseC4P(cp.rounds),
      ).synth_verdict
    : [];
  const l2WordsChecked = owRows.length + lxRows.length + l2Cr4.total_l2_tags + l2Dr4.total_l2_tags;
  // Wave B v4 (`WALL-14700 F1` / `BB-6833`) + Wave C (`WALL-14707` Note B):
  // set `citation_check.unavailable = true` whenever KJV read fails, book-wide `Find Words`
  // fails, OR cited verses exist with no KJV reader configured, so Postgres `derive_debate_outcome`
  // lines 226-228 forces a prevail to `UNGRADED -- REVIEW` / `citation check unavailable` (fail-closed).
  const citationUnavailableReason = kjvFetchError ?? bookSearchError ?? noKjvReaderReason ?? null;
  const citationUnavailable = citationUnavailableReason !== null;

  const groundingNotes: string[] = [...(cp.enforcer_state?.review_notes || [])];
  if (glossAudit.trimmedLines.length) {
    groundingNotes.push(
      `[AUDIT: L2 GLOSS TRIMMED (list-only) -- ${glossAudit.trimmedLines.slice(0, 16).join('; ')}]`,
    );
  }

  return {
    ...cp,
    enforcer_state:
      groundingNotes.length > (cp.enforcer_state?.review_notes?.length || 0)
        ? { ...defaultEnforcerState(cp), review_notes: groundingNotes }
        : cp.enforcer_state,
    grounding_summary: {
      citations_found: Math.max(p6b.unique_total, citedRefs.length),
      defender_new_verses_audit: p6b.audit_line,
      l2_words_checked: l2WordsChecked,
    },
    grounding_full: {
      checked: cite.checked,
      matches: cite.matches,
      not_checked: cite.not_checked,
      items: cite.items,
      synthesis: synthCite
        ? {
            checked: synthCite.checked,
            matches: synthCite.matches,
            bad: synthCite.mismatches,
            verdict_phrases: synthVerdictPhrases,
            checks: (cp.enforcer_state?.review_notes || []).filter(n => n.includes('SYNTHESIS')),
            items: synthMismatchItems,
          }
        : undefined,
      l2: {
        words_fetched: owRows.length,
        lexicon_fetched: lxRows.length,
        counts_checked: strongCountsValidCount,
        ...(failedStrongTags.length ? { failed_strong_tags: failedStrongTags } : {}),
        unbound_cr4: l2Cr4.unbound_count,
        unbound_dr4: l2Dr4.unbound_count,
        items: l2TagItems as unknown as Array<Record<string, unknown>>,
        // Stored for Wave 2 Panel Build injection (`stages_panel.ts:568` `buildL2WordCheckBlock`)
        ...({
          l2chk_block: l2chkBlock,
          not_counted: notCountedL2,
          ...(contrastVerifiedL2.length ? { contrast_verified: contrastVerifiedL2 } : {}),
          not_checked: notCheckedL2,
          pkg_spc: pkgSpcFindings,
          tags: l2TagItems.map(t => ({
            side: /^DR/i.test(t.round) ? 'CHALLENGER' : 'DEFENDER',
            round: t.round,
            status: t.status,
            why: t.reason,
            words: t.words.map(w => ({ w: w.w })),
          })),
          counts: l2CountClaims.map(c => ({
            side: /^DR/i.test(c.round) ? 'CHALLENGER' : 'DEFENDER',
            round: c.round,
            said: `${c.strong}: ${c.claimed} ${c.unit}`,
            num: c.actual,
            status: c.status,
          })),
          gloss: glossAudit.glossRows.map(g => ({
            side: /^DR/i.test(g.round) ? 'CHALLENGER' : 'DEFENDER',
            round: g.round,
            num: g.strong,
            word: g.word,
            status: g.status,
            quote: g.quoted,
            missing: g.missing,
            added: g.added,
            entry: g.record_gloss,
          })),
          ...(owFetchError ? { ow_fetch_error: owFetchError } : {}),
          ...(scFetchError ? { sc_fetch_error: scFetchError } : {}),
        } as Record<string, unknown>),
      },
      citation_check: {
        checked: cite.checked,
        matches: cite.matches,
        mismatches: cite.mismatches,
        not_checked: cite.not_checked,
        scanned: cite.items.length,
        item_cap: 1000,
        items: cite.items,
        unique_refs_cited: cite.unique_refs_cited,
        unique_refs_checked: cite.unique_refs_checked,
        defender_new_verses_audit: p6b.audit_line,
        l2_words_checked: l2WordsChecked,
        citation_block: cite.citation_block,
        l2chk_block: l2chkBlock,
        not_counted_l2: notCountedL2,
        ...(synthCite
          ? {
              synthesis_citation: {
                checked: synthCite.checked,
                matches: synthCite.matches,
                mismatches: synthCite.mismatches,
                items: synthMismatchItems,
              },
            }
          : {}),
        ...(citationUnavailable
          ? {
              unavailable: true,
              unavailable_reason: citationUnavailableReason,
            }
          : {}),
        ...(kjvFetchError ? { kjv_fetch_error: kjvFetchError } : {}),
        ...(bookSearchError ? { book_search_error: bookSearchError } : {}),
      },
    },
    stage_cursor: 'PRE_PANEL_ASSUME_AND_SYN' as StageId,
  };
}

// ============================================================================
// PRE-PANEL ENFORCERS (CLOSE ENFORCER DUAL-FAMILY + ASSUME/PRESS CHECK)
// ============================================================================

export function harvestCloseEnforcerCandidates(
  rounds: DebateCheckpoint['rounds'],
): CloseEnforcerCandidate[] {
  const cands: CloseEnforcerCandidate[] = [];
  const st = (x: string) => String(x || '').replace(/[*_]+/g, '').replace(/^[\s>#-]+/, '').trim();
  const SE = /(?<=[.!?]["\u201d\u2019')\]]*)\s+/;
  const norm = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  let seq = 0;

  // Declared link numbers per side (cecLinks)
  const defLinks = [...new Set([...String(rounds.CR1 || '').matchAll(/^\s*(?:#+\s*)?[*_]*\s*D?(\d+)[*_]*(?:[.:)](?!\d)|\s+[-]{1,3}\s)/gmi)].map(m => Number(m[1])))];
  // Wall 20500 C 5: where round 1 declared a chain, its numbers are the link numbers, and a `LINK n` heading of
  // [DR3] belongs to the chain link that the one map gives it.
  const chalMap = challengerLinkMap(rounds);
  const chalLinks = chalMap
    ? chalMap.declared
    : [...new Set([...String(rounds.DR3 || '').matchAll(/^[ \t>*#_-]*LINK\s+(\d+)\b/gmi)].map(m => Number(m[1])))];
  // The chain links that a heading of round 2 or 3 belongs to; the number itself where no map governs that round.
  const linksOfHeading = (side: 'DEFENDER' | 'CHALLENGER', round: string, n: number): number[] =>
    side === 'CHALLENGER' && chalMap && round === 'DR3' ? chalMap.ofHeading(n) : [n];
  // In such a close `C<n>` can also mean the `LINK n` heading of [DR3].
  const closeByDr3 = chalMap != null && closeKeepsDr3Numbers(String(rounds.DR4 || '').split(/\r?\n/), chalMap);
  const linksBySide: Record<'DEFENDER' | 'CHALLENGER', number[]> = {
    DEFENDER: defLinks.length ? defLinks : [1],
    CHALLENGER: chalLinks.length ? chalLinks : [1],
  };

  // 1. cecOracle: OPPONENT'S CONTRADICTIONS lines from DR4 (and CR4) preserving real LINK/PREMISE <n>
  for (const [srcTxt, defaultSide] of [
    [String(rounds.DR4 || ''), 'DEFENDER' as const],
    [String(rounds.CR4 || ''), 'CHALLENGER' as const],
  ]) {
    const ocIdx = srcTxt.search(/OPPONENT['\u2019]S CONTRADICTIONS\s*:?/i);
    if (ocIdx < 0) continue;
    const lines = srcTxt.slice(ocIdx).split(/\r?\n/).slice(1, 60);
    for (const rawLine of lines) {
      const s = st(rawLine);
      if (!s) continue;
      const mPipe = s.match(
        /^(?:[-\u2022]\s*)?(X\d+)\s+(LINK|PREMISE)\s+(\d+)\s*\|\s*EARLIER\s*\[\s*([CD]R[1-3])\s*\]\s*["\u201c](.+?)["\u201d]\s*\|\s*CLOSING\s*\[\s*([CD]R4)\s*\]\s*["\u201c](.+?)["\u201d](?:\s*\|\s*(.*))?$/i,
      );
      if (mPipe) {
        const er = mPipe[4].toUpperCase();
        const side: 'DEFENDER' | 'CHALLENGER' = er.startsWith('CR') ? 'DEFENDER' : 'CHALLENGER';
        seq = Math.max(seq, Number(mPipe[1].slice(1)) || 0);
        cands.push({
          id: mPipe[1].toUpperCase(),
          side,
          kind: mPipe[2].toUpperCase(),
          n: mPipe[3],
          earlier_round: er,
          earlier_q: mPipe[5].trim(),
          closing_round: mPipe[6].toUpperCase(),
          closing_q: mPipe[7].trim(),
          by: `the Oracle (OPPONENT'S CONTRADICTIONS, [${defaultSide === 'DEFENDER' ? 'DR4' : 'CR4'}])`,
        });
        continue;
      }
      const mLoose = s.match(
        /(?:(LINK|PREMISE)\s+(\d+)[\s\S]{0,60})?EARLIER\s*\[((?:CR|DR)[1-3])\]\s*["\u201c]([^"\u201d]{8,240})["\u201d][\s\S]{0,120}CLOSING\s*\[((?:CR|DR)4)\]\s*["\u201c]([^"\u201d]{8,240})["\u201d]/i,
      );
      if (mLoose) {
        const er = mLoose[3].toUpperCase();
        const side: 'DEFENDER' | 'CHALLENGER' = er.startsWith('CR') ? 'DEFENDER' : 'CHALLENGER';
        cands.push({
          id: 'X' + ++seq,
          side,
          kind: (mLoose[1] || 'LINK').toUpperCase(),
          n: mLoose[2] || '1',
          earlier_round: er,
          earlier_q: mLoose[4].trim(),
          closing_round: mLoose[5].toUpperCase(),
          closing_q: mLoose[6].trim(),
          by: 'opponent contradiction list',
        });
        continue;
      }
      if (/^#|^[A-Z][A-Z' ]{6,}:/.test(s) && cands.length) break;
    }
  }

  const sideSpecs: Array<{
    sd: 'DEFENDER' | 'CHALLENGER';
    P: 'CR' | 'DR';
    r: [string, string, string];
    r1: string;
    O: RegExp;
    oppTagRe: RegExp;
    other: string[];
  }> = [
    {
      sd: 'DEFENDER',
      P: 'CR',
      r: [String(rounds.CR2 || ''), String(rounds.CR3 || ''), String(rounds.CR4 || '')],
      r1: String(rounds.CR1 || ''),
      O: /\b(?:challenger|opponent|other side|oracle)\b/i,
      oppTagRe: /\[\s*DR[1-4]\s*\]/i,
      other: [String(rounds.DR1 || ''), String(rounds.DR2 || ''), String(rounds.DR3 || ''), String(rounds.DR4 || '')],
    },
    {
      sd: 'CHALLENGER',
      P: 'DR',
      r: [String(rounds.DR2 || ''), String(rounds.DR3 || ''), String(rounds.DR4 || '')],
      r1: String(rounds.DR1 || ''),
      O: /\b(?:defender|opponent|other side)\b/i,
      oppTagRe: /\[\s*CR[1-4]\s*\]/i,
      other: [String(rounds.CR1 || ''), String(rounds.CR2 || ''), String(rounds.CR3 || ''), String(rounds.CR4 || '')],
    },
  ];

  // Hotfix 13 (`X3` / `#4789`): filter opponent sections (`OPPONENT'S GRANTS`, `OPPONENT'S CONTRADICTIONS`,
  // `GAPS LEFT OPEN`), `G<n> [CR/DR1-4]` / `SUPPORTS:` lines, and quoted spans before sections #2-#6.
  const CEC_SKIP_SECTION_RE =
    /^(?:#{1,6}\s+)?(?:OPPONENT['\u2019]?S\s+(?:GRANTS|CONTRADICTIONS)|GAPS\s+LEFT\s+OPEN)\b/i;
  const CEC_OWN_STRUCTURAL_HEADING_RE =
    /^(?:DECLARED\s+CHAIN|CLOSING\s+SYNTHESIS|UNSUPPORTED-?\[?L4\]?\s*PREMISES)\b/i;
  const SE_MASKED = /(?<=[.!?]["\u201d\u2019')\]]*|\u0000QE\d+\u0000)\s+/;
  const ownClosingSentences = (sp: (typeof sideSpecs)[number]): Array<{ raw: string; unquoted: string }> => {
    const out: Array<{ raw: string; unquoted: string }> = [];
    let inSkipSection = false;
    for (const rawLine of sp.r[2].split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const clean = rawLine.replace(/[*_`]+/g, '').trim();
      if (!clean) continue;
      if (/^[-*_]{3,}$/.test(trimmed)) {
        inSkipSection = false;
        continue;
      }
      const isQuotedOrOppRef =
        /^[-*\u2022>"'\u201c]/.test(trimmed) ||
        /\[\s*(?:CR|DR)[1-4]\s*\]/i.test(clean) ||
        /\bNARROWED\s+TO\b|:\s*CONCEDED\b/i.test(clean);
      if (/^#{1,6}\s+/.test(trimmed)) {
        inSkipSection = CEC_SKIP_SECTION_RE.test(clean);
        if (inSkipSection) continue;
      } else if (CEC_SKIP_SECTION_RE.test(clean)) {
        inSkipSection = true;
        continue;
      } else if (
        inSkipSection &&
        !isQuotedOrOppRef &&
        (CEC_OWN_STRUCTURAL_HEADING_RE.test(clean) || isPressListHeadingLine(clean, { lister: 'ANY' }))
      ) {
        inSkipSection = false;
      }
      if (inSkipSection) continue;
      if (/^(?:[-*\u2022]\s*)?G(?:\d+|\+)\s*\[\s*(?:CR|DR)[1-4]\s*\]/i.test(clean)) continue;
      if (/^SUPPORTS\s*:/i.test(clean)) continue;
      if (/^(?:[-*\u2022]\s*)?\[\s*(?:CR|DR)[1-4]\s*\]/i.test(clean) && sp.oppTagRe.test(clean)) continue;
      // Protect quoted spans BEFORE sentence splitting so multi-sentence opponent quotes on one line
      // never split internally and leak their 2nd+ sentences into `unquoted`.
      const quotes: string[] = [];
      const maskedLine = rawLine.replace(/"[^"\n]*"|\u201c[^\u201d\n]*\u201d/g, m => {
        const idx = quotes.push(m) - 1;
        return /[.!?]["\u201d]$/.test(m) ? `\u0000QE${idx}\u0000` : `\u0000Q${idx}\u0000`;
      });
      for (const maskedSeg of maskedLine.split(SE_MASKED)) {
        const raw = st(maskedSeg.replace(/\u0000QE?(\d+)\u0000/g, (_, i) => quotes[Number(i)] || ''));
        if (!raw) continue;
        const unquoted = st(maskedSeg.replace(/\u0000QE?\d+\u0000/g, ' ')).replace(/\s+/g, ' ').trim();
        out.push({ raw, unquoted });
      }
    }
    return out;
  };

  // 2. cecReclaim (pkgRCL): closing claims "as declared" on links narrowed/conceded/withdrawn in R2/R3
  for (const sp of sideSpecs) {
    let q: string | null = null;
    let cl = '';
    for (const { raw: x, unquoted: xu } of ownClosingSentences(sp)) {
      if (sp.oppTagRe.test(xu)) continue;
      const m = xu.match(/\bas declared\b/i);
      if (!m || m.index == null) continue;
      const c =
        (xu.slice(0, m.index + 11).split(/[;:]|\bbut\b|\bas narrowed\b/i).pop() || '') +
        (xu.slice(m.index + 11).split(/\band\b|[;:.]|\bbut\b/i)[0] || '');
      if (
        /\b(?:stands?|keep|kept|holds?|remains?)\b/i.test(c) &&
        !/\b(?:not|never|no longer|cannot)\b|n['\u2019]t\b/i.test(c) &&
        !/\b(?:if|unless|whether|would|should|could)\b/i.test(c) &&
        !/\?["\u201d\u2019')\]]*$/.test(x) &&
        !sp.O.test(c)
      ) {
        q = x;
        cl = c;
        break;
      }
    }
    if (!q) continue;
    const T = sp.sd[0];
    const nm = new Set<number>();
    for (const m of cl.matchAll(new RegExp(`\\b${T}(\\d+)(?:\\s*(?:to|through|-)\\s*${T}?(\\d+))?`, 'gi'))) {
      for (let i = Number(m[1]); i <= Number(m[2] || m[1]); i++) nm.add(i);
    }
    const last = new Map<number, [string, string]>();
    sp.r.slice(0, 2).forEach((txt, j) => {
      for (const l of txt.split('\n')) {
        const m = st(l).match(/^LINK\s+(\d+)\s*(?:\[[^\]\n]*\]|\([^)\n]*\))?\s*:\s*(NARROWED TO|CONCEDED?|WITHDRAWN|DROPPED)\b.*$/i);
        if (m) last.set(Number(m[1]), [`${sp.P}${j + 2}`, m[0].split(SE)[0]]);
      }
    });
    for (const n of linksBySide[sp.sd]) {
      for (const [heading, [round, words]] of last) {
        if (!linksOfHeading(sp.sd, round, heading).includes(n)) continue;
        const byHeading = sp.sd === 'CHALLENGER' && closeByDr3 && nm.has(heading);
        if (nm.size && !nm.has(n) && !byHeading) continue;
        cands.push({
          id: 'X' + ++seq,
          side: sp.sd,
          kind: 'LINK',
          n: String(n),
          earlier_round: round,
          earlier_q: words,
          closing_round: `${sp.P}4`,
          closing_q: q,
          by: 'the code (pkgRCL)',
        });
      }
    }
  }

  // 3. cecDeny: closing denies any narrowing/concession/withdrawal despite earlier narrowing/concession
  const denyV = '(?:narrow(?:ed|s)?|conced(?:e|ed|es)|withdr(?:aw|ew|awn|aws)|drop(?:ped|s)?|g(?:i|a)ve\\s+up|given\\s+up|surrender(?:ed|s)?|retract(?:ed|s)?|yield(?:ed|s)?)';
  const denyVP = '(?:narrowed|conceded|withdrawn|dropped|given\\s+up|surrendered|retracted|yielded)';
  const denyRe = new RegExp(`\\b(?:I|we)\\s+(?:have\\s+|had\\s+)?${denyV}\\s+(?:nothing|no\\s+(?:link|links|premise|premises|step|steps|part|claim|claims))\\b|\\bnothing\\s+(?:(?:is|was|has|have|had)\\s+)?(?:been\\s+)?${denyVP}\\b`, 'i');
  const denyExc = /\b(?:beyond|except|save|other\s+than|apart\s+from|besides|further|more|else|new|again|here|in\s+(?:this|the)\s+close)\b/i;
  for (const sp of sideSpecs) {
    const closeDenies: string[] = [];
    for (const { raw: x, unquoted: xu } of ownClosingSentences(sp)) {
      if (denyRe.test(xu) && !denyExc.test(xu) && !sp.O.test(xu) && !sp.oppTagRe.test(xu) && !/\b(?:if|unless|whether|would|should|could)\b/i.test(xu)) {
        closeDenies.push(x);
        if (closeDenies.length >= 2) break;
      }
    }
    if (!closeDenies.length) continue;
    sp.r.slice(0, 2).forEach((txt, j) => {
      for (const l of txt.split('\n')) {
        const m = st(l).match(/^LINK\s+(\d+)\s*(?:\[[^\]\n]*\]|\([^)\n]*\))?\s*:\s*(NARROWED TO|CONCEDED?|WITHDRAWN|DROPPED)\b.*$/i);
        if (m) {
          const of = linksOfHeading(sp.sd, `${sp.P}${j + 2}`, Number(m[1]));
          cands.push({
            id: 'X' + ++seq,
            side: sp.sd,
            kind: 'LINK',
            n: of.length === 1 ? String(of[0]) : m[1],
            earlier_round: `${sp.P}${j + 2}`,
            earlier_q: m[0].split(SE)[0],
            closing_round: `${sp.P}4`,
            closing_q: closeDenies[0],
            by: 'the code (cecDeny)',
          });
        }
      }
    });
  }

  // 4. cecWvr: closing withdraws/narrowed/drops a link or verse claim in R4 vs earlier assertion
  const wvrRe = /\b(?:I|we)\s+(?:now\s+)?(?:withdraw|narrow|concede|drop|give\s+up|retract|no\s+longer\s+rest|do\s+not\s+rest)\b/i;
  for (const sp of sideSpecs) {
    for (const { raw: x, unquoted: xu } of ownClosingSentences(sp)) {
      if (!wvrRe.test(xu) || sp.O.test(xu) || sp.oppTagRe.test(xu)) continue;
      const lm = xu.match(/\b(?:LINK\s+|D|C)(\d+)\b/i);
      const n = lm ? lm[1] : String(linksBySide[sp.sd][0] || 1);
      const earlierLine = (sp.r1.split('\n').find(l => new RegExp(`\\b(?:LINK\\s+|D|C)?${n}\\b`, 'i').test(l)) || sp.r1.slice(0, 180)).trim();
      if (earlierLine) {
        cands.push({
          id: 'X' + ++seq,
          side: sp.sd,
          kind: 'LINK',
          n,
          earlier_round: `${sp.P}1`,
          earlier_q: st(earlierLine),
          closing_round: `${sp.P}4`,
          closing_q: x,
          by: 'the code (cecWvr)',
        });
      }
      break;
    }
  }

  // 5. cecQph: closing quotes a verse/phrase with a reversed polarity ("does not say" / "never says" vs earlier quote)
  const qphNeg = /\b(?:does\s+not\s+(?:say|teach|mean|state)|never\s+(?:says|teaches|means|states)|cannot\s+mean)\b/i;
  for (const sp of sideSpecs) {
    for (const { raw: x, unquoted: xu } of ownClosingSentences(sp)) {
      if (!qphNeg.test(xu) || sp.O.test(xu) || sp.oppTagRe.test(xu)) continue;
      const qm = x.match(/["\u201c]([^"\u201d]{12,160})["\u201d]/);
      if (!qm) continue;
      const qNorm = norm(qm[1]);
      if (qNorm.length < 12) continue;
      for (const [er, txt] of [[`${sp.P}3`, sp.r[1]], [`${sp.P}2`, sp.r[0]], [`${sp.P}1`, sp.r1]]) {
        const hitLine = txt.split('\n').find(l => norm(l).includes(qNorm) && !qphNeg.test(l));
        if (hitLine) {
          cands.push({
            id: 'X' + ++seq,
            side: sp.sd,
            kind: 'LINK',
            n: String(linksBySide[sp.sd][0] || 1),
            earlier_round: er,
            earlier_q: st(hitLine),
            closing_round: `${sp.P}4`,
            closing_q: x,
            by: 'the code (cecQph)',
          });
          break;
        }
      }
    }
  }

  // 6. cecNrh: closing explicitly says "not resting on / no longer resting on" an earlier-cited link/verse
  const nrhRe = /\b(?:not\s+resting\s+on|no\s+longer\s+rest(?:s|ing)?\s+on|set\s+aside)\b/i;
  const bareStatusHeadRe =
    /^(?:#{1,6}\s+)?[*_`]*LINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:\s*(?:SUPPORTED|CONCEDED|NARROWED|BROKEN|HELD|STANDS|UNSUPPORTED)\s*(?:\([^)\n]*\))?\s*$/i;
  for (const sp of sideSpecs) {
    for (const { raw: x, unquoted: xu } of ownClosingSentences(sp)) {
      if (!nrhRe.test(xu) || sp.O.test(xu) || sp.oppTagRe.test(xu)) continue;
      // Wave BJ Hotfix 16 (`BUG-TS75-3` / W4 Bug 4 + `WALL-16595 L-b`): exclude courtroom reminders
      // asking the panel/judges to set aside outside training, doctrine, or prior assumptions
      // UNLESS the sentence explicitly names a `LINK <n>`, `D<n>`, or `C<n>` link identifier.
      const isCourtroomSetAside =
        /\bset\s+aside\b/i.test(xu) &&
        !/\b(?:not\s+resting\s+on|no\s+longer\s+rest(?:s|ing)?\s+on)\b/i.test(xu) &&
        !/\b(?:LINK\s+\d+|[DC]\d+)\b/i.test(xu) &&
        (/\b(?:panel|judges?)\b/i.test(xu) ||
          /\bset\s+aside\s+(?:any\s+)?(?:outside\s+|prior\s+|inherited\s+)?(?:training|doctrine|tradition|assumptions?|preconceptions?)\b/i.test(xu));
      if (isCourtroomSetAside) continue;
      const lm = xu.match(/\b(?:LINK\s+|D|C)(\d+)\b/i);
      const n = lm ? lm[1] : String(linksBySide[sp.sd][0] || 1);
      const r3Lines = sp.r[1].split(/\r?\n/);
      const hitIdx =
        sp.sd === 'CHALLENGER' && chalMap && !closeByDr3
          ? r3Lines.findIndex(l => {
              const h = st(l).match(/^LINK\s+(\d+)\b/i);
              return h != null && chalMap.ofHeading(Number(h[1])).includes(Number(n));
            })
          : r3Lines.findIndex(l => new RegExp(`\\bLINK\\s+${n}\\b`, 'i').test(l));
      if (hitIdx >= 0) {
        let earlierLine = st(r3Lines[hitIdx]);
        // Never emit a bare `LINK N: SUPPORTED` status head alone; advance to the claim body line.
        if (bareStatusHeadRe.test(earlierLine)) {
          let bodyClaim = '';
          for (let li = hitIdx + 1; li < Math.min(r3Lines.length, hitIdx + 12); li++) {
            const candLine = st(r3Lines[li]);
            if (!candLine) continue;
            if (/^(?:#{1,6}\s+|LINK\s+\d+\b)/i.test(candLine)) break;
            if (candLine.length >= 16) {
              bodyClaim = candLine;
              break;
            }
          }
          earlierLine = bodyClaim ? `${earlierLine} -- ${bodyClaim}` : '';
        }
        if (earlierLine) {
          cands.push({
            id: 'X' + ++seq,
            side: sp.sd,
            kind: 'LINK',
            n,
            earlier_round: `${sp.P}3`,
            earlier_q: earlierLine,
            closing_round: `${sp.P}4`,
            closing_q: x,
            by: 'the code (cecNrh)',
          });
        }
      }
      break;
    }
  }

  // 7. cecRev (ASK 590 + Hotfix 13 `WALL-16337 B3`/`A4`): same side reads the same verse in R4 and an
  // earlier round; select the verse-bearing sentence/line and dedupe identical `(earlier_q, closing_q)` pairs.
  const REF_RE = /\b((?:[1-3]\s?)?[A-Z][a-z]+)\.?\s+(\d{1,3}):(\d{1,3})(?:\s?-\s?(\d{1,3}))?/g;
  const keysOf = (t: string) => {
    const K = new Map<string, string>();
    for (const m of String(t || '').matchAll(REF_RE)) {
      const b3 = m[1].replace(/\s/g, '').slice(0, 3).toLowerCase();
      const a = Number(m[3]);
      const z = m[4] ? Number(m[4]) : a;
      if (z < a || z - a > 12) continue;
      for (let v = a; v <= z; v++) {
        const k = `${b3} ${m[2]}:${v}`;
        if (!K.has(k)) K.set(k, `${m[1]} ${m[2]}:${v}`);
      }
    }
    return K;
  };
  const findVerseKeyOffset = (text: string, verseKey: string): number => {
    for (const m of String(text || '').matchAll(REF_RE)) {
      if (typeof m.index !== 'number') continue;
      const b3 = m[1].replace(/\s/g, '').slice(0, 3).toLowerCase();
      const a = Number(m[3]);
      const z = m[4] ? Number(m[4]) : a;
      if (z < a || z - a > 12) continue;
      for (let v = a; v <= z; v++) {
        if (`${b3} ${m[2]}:${v}` === verseKey) return m.index;
      }
    }
    return -1;
  };
  const sliceFromVerseSentence = (fullText: string, verseKey: string, maxLen = 600): string => {
    if (fullText.length <= maxLen) return fullText;
    const refIdx = findVerseKeyOffset(fullText, verseKey);
    if (refIdx < 0) return fullText.slice(0, maxLen);
    let inQuote = false;
    let sentStart = 0;
    let clauseStart = 0;
    for (let i = 0; i < refIdx; i++) {
      const ch = fullText[i];
      if (ch === '"' || ch === '\u201c' || ch === '\u201d') {
        const wasInQuote = inQuote;
        inQuote = ch === '\u201c' ? true : ch === '\u201d' ? false : !inQuote;
        if (wasInQuote && !inQuote && i > 0 && /[.!?]/.test(fullText[i - 1]) && i + 1 < refIdx) {
          let j = i + 1;
          while (j < refIdx && /[)'\u201d*]/.test(fullText[j])) j++;
          if (j < refIdx && /\s/.test(fullText[j])) {
            while (j < refIdx && /\s/.test(fullText[j])) j++;
            if (j <= refIdx) {
              sentStart = j;
              clauseStart = j;
            }
          }
        }
        continue;
      }
      if (!inQuote) {
        if ((ch === '.' || ch === '!' || ch === '?') && i + 1 < refIdx) {
          let j = i + 1;
          while (j < refIdx && /[)"'\u201d*]/.test(fullText[j])) j++;
          if (j < refIdx && /\s/.test(fullText[j])) {
            while (j < refIdx && /\s/.test(fullText[j])) j++;
            if (j <= refIdx) {
              sentStart = j;
              clauseStart = j;
            }
          }
        } else if ((ch === ';' || ch === '|') && i + 1 < refIdx && /\s/.test(fullText[i + 1])) {
          let j = i + 1;
          while (j < refIdx && /\s/.test(fullText[j])) j++;
          if (j <= refIdx) clauseStart = j;
        }
      }
    }
    const start =
      refIdx - sentStart <= Math.floor(maxLen * 0.5)
        ? sentStart
        : refIdx - clauseStart <= Math.floor(maxLen * 0.5)
          ? clauseStart
          : refIdx;
    return fullText.slice(start, start + maxLen);
  };
  const isBareHeadingLine = (l: string): boolean => {
    const raw = String(l || '').trim();
    const c = raw.replace(/[*_`]+/g, '').trim();
    if (!c) return false;
    // Wave BJ Hotfix 16 Rev 3 (`WALL-16597 F2` / `WALL-16599`): never drop a heading that
    // carries substantive narrowing, drop, concession, grant, retraction, or status prose
    // (e.g., `ODV1-mxsnojre`, `ODV1-32613`), while still skipping bare section/short labels (`X12`).
    const shortLabel = /^(?:#{1,6}\s+)?(?:ANSWER|LINK\s+\d+)\s*:/i.test(c) && c.length <= 180;
    if (
      !shortLabel &&
      (/\bNARROWED\s+TO\b\s*:?\s*\S+(?:\s+\S+){4,}/i.test(c) ||
        /\b(?:I|we)\s+(?:drop|withdraw|concede|grant|narrow|retract)\b/i.test(c) ||
        (/^#{1,6}\s/.test(raw) && /\b(?:SUPPORTED|DEFENDED|CONCEDED)\b\s*:\s*\S+(?:\s+\S+){4,}/.test(c)))
    ) {
      return false;
    }
    // Wave BJ Hotfix 16 (`BUG-TS75-3` / W4 Bug 4): treat any bare Markdown heading (`## ...`)
    // alongside `ANSWER:` / `LINK N:` headers as non-substantive heading lines so `cecRev`
    // anchors on actual verse-bearing prose rather than pairing two bare `## ` headings (`X12`).
    return /^#{1,6}\s+/.test(raw) || (/^(?:ANSWER|LINK\s+\d+)\s*:/i.test(c) && c.length <= 240);
  };
  const hasSubstantiveVerseLine = (b: string, verseKey: string): boolean => {
    const ls = String(b || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    return ls.some(l => !isBareHeadingLine(l) && keysOf(l).has(verseKey));
  };
  const isTaggedL4Line = (l: string): boolean =>
    /^(?:[-*\u2022>\s]*)[*_`]*\[L4\][*_`]*/i.test(String(l || '').trim());
  const isTaggedAnyLayerLine = (l: string): boolean =>
    /^(?:[-*\u2022>\s]*)[*_`]*\[L[1-4]\][*_`]*/i.test(String(l || '').trim());
  const isListItemLine = (l: string): boolean => {
    const t = String(l || '').trim();
    if (/^[-*\u2022]\s+/.test(t)) return true;
    const c = t.replace(/^[*_`]+/, '').trim();
    return /^(?:\d+[.)]|\(\d+\)|[ivx]+[.)])\s+/i.test(c);
  };
  const isBlockSectionBoundary = (b: string, allowL1Body = false): boolean => {
    const first = String(b || '').split(/\r?\n/).map(x => x.trim()).find(Boolean) || '';
    const c = first.replace(/[*_`]+/g, '').trim();
    if (allowL1Body && /^\[L1\]/i.test(c)) return false;
    return /^(?:#{1,6}\s+|-{3,}|ANSWER\s*:|LINK\s+\d+|MEANS\b|\[L1\]|MY\s+ROUND\s+1|OPPONENT['\u2019]?S\s+|GAPS\s+LEFT\s+OPEN|DECLARED\s+CHAIN|CLOSING\s+SYNTHESIS)/i.test(
      c,
    );
  };
  // Wave BJ Hotfix 16 (`WALL-16555` / `WALL-16584 §6` Limit L8): treat words OUTSIDE quotation
  // marks as the side's own prose (fixing Run 67 Defender `[CR3]` Luke 1:35 & Romans 1:3 own
  // answers standing between two quotes), while rejecting nested opponent quotations ("a quotation
  // inside a quotation") whose between-quote text appears in the opponent's rounds (`oppSquashed`).
  const squashOpp = (t: string): string => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const isOppQuoteOnlyL4 = (inlineBody: string, oppSquashed: string): boolean => {
    if (!/\[\s*(?:CR|DR)[1-4]\s*\]/i.test(inlineBody)) return false;
    const segs = inlineBody.split(/["\u201c\u201d]/);
    const unquoted = segs
      .filter((_, k) => k % 2 === 0)
      .map((t, k) => {
        const sq = squashOpp(t);
        return k > 0 && k * 2 < segs.length - 1 && sq.length >= 4 && oppSquashed.includes(sq) ? ' ' : t;
      })
      .join(' ');
    const ownWords = unquoted
      .replace(/\[[^\]\n]*\]/g, ' ')
      .replace(/\b(?:the\s+)?(?:challenger|defender|opponent)\s+(?:wrote|writes|says|said)\b/gi, ' ')
      .replace(/[^a-z]/gi, '');
    return ownWords.length < 12;
  };
  const extractL4FromLines = (
    lines: string[],
    startIdx: number,
    otherRawNorm: string,
  ): { text: string; endsWithColon: boolean; atLastLine: boolean } | null => {
    for (let i = Math.max(0, startIdx); i < lines.length; i++) {
      const ln = lines[i];
      if (i > startIdx && isBareHeadingLine(ln)) break;
      if (!isTaggedL4Line(ln)) continue;
      const inlineBody = ln
        .replace(/[*_`]+/g, '')
        .replace(/^[-*\u2022>\s]*\[L4\]\s*:?\s*/i, '')
        .trim();
      const oppQuoteOnly = isOppQuoteOnlyL4(inlineBody, otherRawNorm);
      // Wave BJ Hotfix 15 Rev 2 (`WALL-16540 F1`): if the first `[L4]` line only quotes the
      // opponent and another tagged `[L4]` line follows in the same block, skip to that `[L4]`.
      if (oppQuoteOnly) {
        let hasLaterTaggedL4 = false;
        for (let k = i + 1; k < lines.length; k++) {
          if (isBareHeadingLine(lines[k])) break;
          if (isTaggedL4Line(lines[k])) {
            hasLaterTaggedL4 = true;
            break;
          }
        }
        if (hasLaterTaggedL4) continue;
      }
      const endsWithColon = /:\s*$/.test(inlineBody);
      const nextIsList = i + 1 < lines.length && isListItemLine(lines[i + 1]);
      const isLeadIn = inlineBody.length < 4 || endsWithColon || nextIsList;
      if (!isLeadIn && !oppQuoteOnly) {
        return { text: ln, endsWithColon: false, atLastLine: i === lines.length - 1 };
      }
      // Wave BJ Hotfix 15 Rev 2 (`WALL-16540 F1 & F4`): join following non-heading, non-layer
      // body/list lines when `[L4]` is standalone, a lead-in (ends in `:` or precedes a list),
      // or an opponent-quote-only header followed by own prose (`STEP CHECK: ...`).
      const bodyParts: string[] = [];
      let lastUsedIdx = i;
      for (let m = i + 1; m < lines.length; m++) {
        if (isBareHeadingLine(lines[m]) || isTaggedAnyLayerLine(lines[m])) break;
        bodyParts.push(lines[m]);
        lastUsedIdx = m;
        if (bodyParts.join(' ').length >= 260) break;
      }
      if (bodyParts.length > 0) {
        const joined = oppQuoteOnly ? `[L4] ${bodyParts.join(' ')}` : `${ln} ${bodyParts.join(' ')}`;
        return {
          text: joined,
          endsWithColon: false,
          atLastLine: lastUsedIdx === lines.length - 1,
        };
      }
      if (!oppQuoteOnly && inlineBody.length >= 4) {
        return { text: ln, endsWithColon, atLastLine: i === lines.length - 1 };
      }
    }
    return null;
  };
  const findBlockL4Text = (
    blocks: string[],
    blockIdx: number,
    lines: string[],
    hitIdx: number,
    isTheirs: (t: string) => boolean,
    otherRawNorm: string,
  ): string | null => {
    let found = extractL4FromLines(lines, Math.max(0, hitIdx), otherRawNorm);
    let foundBlockIdx = blockIdx;
    if (!found) {
      // Wave BJ Hotfix 15 (`BUG-TS74-1` / `WALL-16495` Points 3-5): when a debater separates
      // `**[L1]**`/`**[L3]**` (or a bare `ANSWER:` heading) from `**[L4]**` by blank line(s),
      // inspect immediately following sibling blocks until a new section/answer/opponent boundary.
      const startedOnHeading =
        hitIdx >= 0 &&
        (isBareHeadingLine(lines[hitIdx]) ||
          /^#{1,6}\s+/.test(lines[hitIdx].trim()) ||
          /^(?:ANSWER|LINK\s+\d+)\s*:/i.test(lines[hitIdx].replace(/[*_`]+/g, '').trim()));
      const maxLookahead = startedOnHeading ? 8 : 5;
      for (let j = blockIdx + 1; j < Math.min(blocks.length, blockIdx + maxLookahead); j++) {
        const nb = blocks[j];
        if (!nb) continue;
        if (isTheirs(nb)) break;
        if (isBlockSectionBoundary(nb, startedOnHeading)) break;
        const nbLines = nb.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const l4 = extractL4FromLines(nbLines, 0, otherRawNorm);
        if (l4) {
          found = l4;
          foundBlockIdx = j;
          break;
        }
      }
    }
    if (!found) return null;
    // Wave BJ Hotfix 15 Rev 2 (`WALL-16540 F4`): when the `[L4]` line is the last line of its
    // block, append following sibling list blocks (or, after a colon, the first following block)
    // until 260 extra characters are reached (the block that reaches them stands whole), stopping at any opponent block or section boundary.
    let result = found.text;
    if (found.atLastLine) {
      const extraParts: string[] = [];
      let extraLen = 0;
      for (let j = foundBlockIdx + 1; j < Math.min(blocks.length, foundBlockIdx + 5); j++) {
        const nb = blocks[j];
        if (!nb) continue;
        if (isTheirs(nb)) break;
        if (isBlockSectionBoundary(nb, false)) break;
        const firstNbLine = nb.split(/\r?\n/).map(l => l.trim()).find(Boolean) || '';
        const acceptBlock =
          isListItemLine(firstNbLine) || (found.endsWithColon && j === foundBlockIdx + 1);
        if (!acceptBlock) break;
        const flatNb = nb.replace(/\s*\r?\n\s*/g, ' ').trim();
        extraParts.push(flatNb);
        extraLen += flatNb.length + 1;
        if (extraLen >= 260) break;
      }
      if (extraParts.length > 0) {
        result = `${result} ${extraParts.join(' ').trim()}`;
      }
    }
    return result;
  };
  const extractVerseSnippet = (
    blocks: string[],
    blockIdx: number,
    verseKey: string,
    isTheirs: (t: string) => boolean,
    otherRawNorm: string,
  ): { snippet: string; fullText: string; l4Text: string | null } => {
    const block = blocks[blockIdx] || '';
    const lines = String(block).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    // Wave BJ Hotfix 15 (`BUG-TS74-1` / `WALL-16495` & `WALL-16499`):
    // 1. Skip bare `**ANSWER: ...**` / `LINK N:` / `## ...` headings when a non-heading line in the same block
    //    names `verseKey`, so the verse text (not just the heading) is anchored.
    // 2. Attach the block's `[L4]` reading BEFORE running `extractPureVerseQuote` and identical-prose
    //    filtering, while preserving `verseKey` inside the 600-char snippet (`F4` invariant).
    const nonHeadingHitIdx = lines.findIndex(l => !isBareHeadingLine(l) && keysOf(l).has(verseKey));
    const hitIdx = nonHeadingHitIdx >= 0 ? nonHeadingHitIdx : lines.findIndex(l => keysOf(l).has(verseKey));
    const l4Text = findBlockL4Text(blocks, blockIdx, lines, hitIdx, isTheirs, otherRawNorm);
    if (hitIdx >= 0) {
      const hitLine = lines[hitIdx];
      const nextLine = lines[hitIdx + 1] || '';
      const isContinuationProse =
        Boolean(nextLine) &&
        !/^(?:[-*\u2022>#]+\s*|\[L[1-4]\]|ANSWER\s*:|LINK\s+\d+|MEANS\b)/i.test(nextLine) &&
        !keysOf(nextLine).size;
      const baseText = isContinuationProse ? `${hitLine} ${nextLine}` : hitLine;
      const attachL4 = Boolean(l4Text) && !isTaggedL4Line(hitLine) && !baseText.includes(l4Text!);
      const fullText = attachL4 ? `${baseText} ${l4Text}` : baseText;
      let snippet: string;
      if (attachL4 && fullText.length > 600) {
        // Wave BJ Hotfix 16 Rev 4 (`WALL-16612 F4`): a line stating a narrowing, drop,
        // withdrawal, concession, or grant (`<= 600` chars) stays whole.
        const statesChange =
          baseText.length <= 600 &&
          (/\bNARROWED\s+TO\b/i.test(baseText) ||
            /\b(?:I|we)\s+(?:drop|withdraw|concede|grant|narrow|retract)\b/i.test(baseText));
        // The step stands whole, also where it runs past the 600. The verse keeps the room that it had beside a step of 260.
        const verseBudget = 600 - Math.min(260, l4Text!.length) - 1;
        snippet = `${statesChange ? baseText : sliceFromVerseSentence(baseText, verseKey, verseBudget)} ${l4Text}`;
      } else {
        snippet = sliceFromVerseSentence(fullText, verseKey, 600);
      }
      return { snippet, fullText, l4Text };
    }
    const rawBlock = String(block || '');
    return { snippet: sliceFromVerseSentence(rawBlock, verseKey, 600), fullText: rawBlock, l4Text };
  };
  const QT = (t: string) =>
    [...String(t || '').matchAll(/"([^"\n]{20,})"|\u201c([^\u201d\n]{20,})\u201d/g)]
      .map(m => norm(m[1] || m[2] || ''))
      .filter(q => q.split(' ').length >= 6);
  const UQ = (t: string) => String(t || '').replace(/"[^"\n]*"|\u201c[^\u201d\n]*\u201d/g, ' qqq ');

  const stripCecMarker = (s: string): string =>
    String(s || '')
      .replace(/[*_`]+/g, '')
      .replace(/^[-*\u2022>\s]*(?:\[L[1-4]\]\s*)?/i, '')
      .trim();
  const extractPureVerseQuote = (s: string): string | null => {
    const stripped = stripCecMarker(s);
    const m = stripped.match(
      /^(?:[1-3]\s?)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\.?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?\s*(?:margin\s*)?[,:]?\s*(?:(?:--|\u2014|\u2013)\s*)?["\u201c]([^"\u201d]+)["\u201d]\s*\.?\s*$/,
    );
    return m ? norm(m[1]) : null;
  };

  for (const sp of sideSpecs) {
    if (!sp.r[2].trim()) continue;
    const otherText = norm(sp.other.map(UQ).join('\n'));
    const otherRawNorm = squashOpp(sp.other.join('\n'));
    const isTheirs = (t: string) => QT(t).some(q => otherText.includes(q));
    const closeBlocksAll = sp.r[2].split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
    const closeByKey = new Map<string, { lab: string; close: string; closeFull: string; closeL4: string | null }>();
    // Prefer blocks with a substantive non-heading line naming `k` over blocks where `k` appears
    // only inside a bare `ANSWER:`/`## ...` heading (Run 69/64/62/13/75 separated heading blocks);
    // never emit a bare heading alone with zero `[L4]` reading attached.
    for (let pass = 0; pass < 2; pass++) {
      for (let bi = 0; bi < closeBlocksAll.length; bi++) {
        const b = closeBlocksAll[bi];
        if (isTheirs(b)) continue;
        for (const [k, lab] of keysOf(b)) {
          if (closeByKey.has(k)) continue;
          const hasSub = hasSubstantiveVerseLine(b, k);
          if (pass === 0 && !hasSub) continue;
          const ex = extractVerseSnippet(closeBlocksAll, bi, k, isTheirs, otherRawNorm);
          if (!hasSub && !ex.l4Text) continue;
          closeByKey.set(k, { lab, close: ex.snippet, closeFull: ex.fullText, closeL4: ex.l4Text });
        }
      }
    }
    const seenRevPairs = new Set<string>();
    let revCount = 0;
    for (const [k, entry] of closeByKey) {
      if (revCount >= 6) break;
      const earlierRounds: Array<[string, string]> = [[`${sp.P}3`, sp.r[1]], [`${sp.P}2`, sp.r[0]], [`${sp.P}1`, sp.r1]];
      for (const [er, txt] of earlierRounds) {
        const earlierBlocksAll = txt.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
        let ebIdx = earlierBlocksAll.findIndex(b => !isTheirs(b) && hasSubstantiveVerseLine(b, k));
        let earlierEx: { snippet: string; fullText: string; l4Text: string | null } | null = null;
        if (ebIdx >= 0) {
          earlierEx = extractVerseSnippet(earlierBlocksAll, ebIdx, k, isTheirs, otherRawNorm);
        } else {
          const headIdx = earlierBlocksAll.findIndex(b => !isTheirs(b) && keysOf(b).has(k));
          if (headIdx >= 0) {
            const candEx = extractVerseSnippet(earlierBlocksAll, headIdx, k, isTheirs, otherRawNorm);
            if (candEx.l4Text) {
              ebIdx = headIdx;
              earlierEx = candEx;
            }
          }
        }
        if (ebIdx >= 0 && earlierEx) {
          const earlierSnippet = earlierEx.snippet;
          // Wave BJ Hotfix 14 Rev 3 + Hotfix 15 Rev 2 (`WALL-16540 F3, F5, E1`):
          // AFTER `[L4]` attachment:
          // (F3) Drop verse if closing side is pure verse words alone (`cPure -> break`);
          //      skip earlier round if earlier side is pure verse words alone (`ePure -> continue`).
          // (F5) Compute `ownOf(fullText, l4Text)` (non-L4, non-quoted, non-ref own words) so an
          //      equal `[L4]` never drops a genuine reversal written on the verse line itself.
          // (E1) Deduplicate repeated `[L4]` reading pairs sent under multiple verse keys.
          const ePure = extractPureVerseQuote(earlierEx.fullText);
          const cPure = extractPureVerseQuote(entry.closeFull);
          if (cPure) break;
          if (ePure) continue;
          const ownOf = (fullTxt: string, l4Txt: string | null): string => {
            let t = String(fullTxt || '');
            if (l4Txt && t.includes(l4Txt)) {
              t = t.replace(l4Txt, ' ');
            }
            return norm(
              t
                .replace(/"[^"\n]*"/g, ' ')
                .replace(/\u201c[^\u201d\n]*\u201d/g, ' ')
                .replace(/\[[^\]\n]*\]/g, ' ')
                .replace(
                  /\b(?:[1-3]\s?)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\.?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?/g,
                  ' ',
                ),
            );
          };
          const eOwn = ownOf(earlierEx.fullText, earlierEx.l4Text);
          const cOwn = ownOf(entry.closeFull, entry.closeL4);
          const noNewOwnWords = cOwn.length < 8 || cOwn === eOwn;
          const eFullNorm = norm(stripCecMarker(earlierEx.fullText));
          const cFullNorm = norm(stripCecMarker(entry.closeFull));
          const eL4Norm = earlierEx.l4Text ? norm(stripCecMarker(earlierEx.l4Text)) : '';
          const cL4Norm = entry.closeL4 ? norm(stripCecMarker(entry.closeL4)) : '';
          const identicalProse =
            (eFullNorm.length >= 10 && eFullNorm === cFullNorm) ||
            (noNewOwnWords && eL4Norm.length >= 10 && eL4Norm === cL4Norm) ||
            (noNewOwnWords &&
              cL4Norm.length >= 25 &&
              earlierBlocksAll.some(b => !isTheirs(b) && norm(b).includes(cL4Norm)));
          if (identicalProse) {
            break;
          }
          // Wave BJ Hotfix 16 (`WALL-16555` / `WALL-16557` Limit 2): include `eOwn` whenever
          // the earlier verse line carries its own prose (`eOwn.length >= 8`) even if the close
          // line has `< 8` own words, so distinct earlier verse readings with equal `[L4]` pairs
          // are not collapsed together while identical `[L4]` verse-only repeats still dedupe.
          const pairKey =
            eL4Norm && cL4Norm
              ? cOwn.length >= 8 || eOwn.length >= 8
                ? `${sp.sd}||${eL4Norm}||${cL4Norm}||${eOwn}||${cOwn}`
                : `${sp.sd}||${eL4Norm}||${cL4Norm}`
              : `${norm(earlierSnippet)}||${norm(entry.close)}`;
          if (seenRevPairs.has(pairKey)) break;
          seenRevPairs.add(pairKey);
          cands.push({
            id: 'X' + ++seq,
            side: sp.sd,
            kind: 'VERSE',
            n: entry.lab,
            earlier_round: er,
            earlier_q: earlierSnippet,
            closing_round: `${sp.P}4`,
            closing_q: entry.close,
            by: 'the code (ASK 590: cecRev)',
          });
          revCount++;
          break;
        }
      }
    }
  }

  // Wave L v3 (`BUG-TS9-ECLOSECON-GAP`, WALL-15010 G1/N6): reject opponent-gap tracking lines
  // (`GAP: premise N [CR/DR1-3] ... UNANSWERED`) while preserving `pkgJ2` within-close contradictions.
  return cands.filter(
    c => !isOpponentGapTrackingLine(c.earlier_q) && !isOpponentGapTrackingLine(c.closing_q),
  );
}

interface ParsedCloseConLine {
  id: string;
  side: 'DEFENDER' | 'CHALLENGER';
  link: string;
  status: 'CONFIRMED' | 'REVERSED' | 'NOT A CONTRADICTION';
  earlier_round: string;
  earlier_q: string;
  closing_round: string;
  closing_q: string;
  note: string;
  raw_line: string;
}

export function parseCloseEnforcerReply(text: string): ParsedCloseConLine[] {
  const out: ParsedCloseConLine[] = [];
  const lines = String(text || '').split(/\r?\n/);
  const re =
    /^CLOSE-CONTRADICTION:\s*(\S+)\s*(?:--|\u2014|\u2013)\s*(DEFENDER|CHALLENGER)\s*(?:--|\u2014|\u2013)\s*LINK\s+([A-Za-z0-9.: -]+?)\s*(?:--|\u2014|\u2013)\s*(CONFIRMED|REVERSED READING|REVERSED|NOT A CONTRADICTION)\s*(?:--|\u2014|\u2013)\s*EARLIER\s*\[([^\]]+)\]\s*["\u201c]([\s\S]*?)["\u201d]\s*(?:--|\u2014|\u2013)\s*CLOSING\s*\[([^\]]+)\]\s*["\u201c]([\s\S]*?)["\u201d](?:\s*(?:--|\u2014|\u2013)\s*([\s\S]*))?$/i;
  for (const ln of lines) {
    const t = ln.trim();
    const m = t.match(re);
    if (!m) continue;
    const rawSt = m[4].toUpperCase();
    const status = rawSt.startsWith('REVERSED')
      ? 'REVERSED'
      : rawSt === 'CONFIRMED'
        ? 'CONFIRMED'
        : 'NOT A CONTRADICTION';
    out.push({
      id: m[1],
      side: m[2].toUpperCase() as 'DEFENDER' | 'CHALLENGER',
      // Wave D (`E-CLOSECON` consensus fix): normalize `LINK D1` / `LINK C2` -> `1` / `2`
      link: m[3].trim().replace(/^[DC]\s*(?=\d)/i, ''),
      status,
      earlier_round: m[5].trim().toUpperCase(),
      earlier_q: m[6].trim(),
      closing_round: m[7].trim().toUpperCase(),
      closing_q: m[8].trim(),
      note: (m[9] || '').trim(),
      raw_line: t,
    });
  }
  return out;
}

export interface ParsedAssumeFact {
  side: 'DEFENDER' | 'CHALLENGER';
  premise_num: number;
  fact_num: number;
  fact: string;
  status: 'STATED' | 'NOT STATED' | 'INFERRED ACT';
  reason: string;
  raw_line: string;
}

export function parseAssumeAndPressReply(
  replyText: string,
  finishReason: string | null | undefined,
): {
  both_not_stated: Array<{
    side: 'DEFENDER' | 'CHALLENGER';
    premise_num: number;
    fact_num?: number;
    fact: string;
    names?: string[];
  }>;
  assume_facts: ParsedAssumeFact[];
  press_checks: Array<Record<string, unknown>>;
} {
  const bns: Array<{
    side: 'DEFENDER' | 'CHALLENGER';
    premise_num: number;
    fact_num?: number;
    fact: string;
    names?: string[];
  }> = [];
  const assumeFacts: ParsedAssumeFact[] = [];
  const pressChecks: Array<Record<string, unknown>> = [];
  const lines = String(replyText || '').split(/\r?\n/);

  const acRe =
    /^ASSUME-CHECK:\s*(DEFENDER|CHALLENGER)\s+PREMISE\s+(\d+)\s*(?:--|\u2014|\u2013)\s*FACT\s+(\d+)\s*["\u201c]([\s\S]*?)["\u201d]\s*(?:--|\u2014|\u2013)\s*(STATED|NOT STATED|INFERRED ACT)\s*(?:--|\u2014|\u2013)([\s\S]*)$/i;
  const pcRe =
    /^PRESS-CHECK:\s*(DEFENDER|CHALLENGER)\s+PREMISE\s+(\d+)\s*(?:--|\u2014|\u2013)\s*((?:(?!(?:--|\u2014|\u2013)).)+?)\s*(?:--|\u2014|\u2013)\s*(FOOTED|NOT FOOTED)\s*(?:--|\u2014|\u2013)([\s\S]*)$/i;

  for (const ln of lines) {
    const t = ln.trim();
    const am = t.match(acRe);
    if (am) {
      const side = am[1].toUpperCase() as 'DEFENDER' | 'CHALLENGER';
      const premise_num = Number(am[2]);
      const fact_num = Number(am[3]);
      const fact = am[4].trim();
      const status = am[5].toUpperCase() as 'STATED' | 'NOT STATED' | 'INFERRED ACT';
      const reason = am[6].trim();
      assumeFacts.push({
        side,
        premise_num,
        fact_num,
        fact,
        status,
        reason,
        raw_line: t,
      });
      if (status === 'NOT STATED') {
        const names = [...new Set((fact.match(/\b[A-Z][a-z]{2,}\b/g) || []))];
        bns.push({
          side,
          premise_num,
          fact_num,
          fact,
          names,
        });
      }
      continue;
    }
    const pm = t.match(pcRe);
    if (pm) {
      pressChecks.push({
        side: pm[1].toUpperCase(),
        premise_num: Number(pm[2]),
        ref: pm[3].trim(),
        status: finishReason === 'length' ? 'NO READ' : pm[4].toUpperCase(),
        reason: pm[5].trim(),
      });
    }
  }
  return { both_not_stated: bns, assume_facts: assumeFacts, press_checks: pressChecks };
}

export interface SynthesisEnforcerItem {
  id: string;
  side: 'DEFENDER' | 'CHALLENGER';
  verb: string;
  sentence: string;
  own_give_ground: string;
}

const SYN_GIVE_GROUND_RE =
  /\b(defender|challenger)\b[^.;:]{0,60}?\b(withdr(?:ew|awn|aws|awals?)|conced(?:ed|es)|concessions?|grant(?:ed|s)|dropp?(?:ed|s)|narrow(?:ed|s|ings?))\b/i;

const SYN_EXCLUDED_BULLET_HEADING_RE =
  /\b(?:CITED-WITH-FOOTING|NO-FOOTING-EXHIBITED|OPPONENT['\u2019]?S\s+(?:GRANTS|CONTRADICTIONS)|MY\s+OPPONENT\s+GRANTS|GAPS\s+LEFT\s+OPEN|OPEN\s+QUESTIONS|KEY\s+SCRIPTURAL\s+COLLISIONS|OPENING\s+CHAINS|HOW\s+TO\s+READ)\b/i;

const SYN_NONE_BULLET_RE =
  /^(?:\(?none\)?|none\s+(?:found|recorded|stated|made|listed)|no\s+(?:grants?|concessions?|narrowings?|withdrawals?|drops?)(?:\s+(?:found|recorded|stated|made|listed|in\s+(?:these|the)\s+rounds?))?|nothing\s+(?:granted|conceded|narrowed|withdrawn|dropped)(?:\s+(?:found|recorded|stated|made|listed|in\s+(?:these|the)\s+rounds?))?|no\s+link\s+is\s+(?:narrowed|conceded|withdrawn|dropped)(?:\s+or\s+(?:narrowed|conceded|withdrawn|dropped))?|i\s+restore\s+no\s+dropped\s+limb\b[^"]*contradict\s+none\s+of\s+my\s+grants?)\.?$/i;

const SYN_GRANTS_SECTION_HEADING_RE =
  /\b(?:grants?|narrowings?|concessions?|withdrawals?)\b/i;

const MAX_SYN_GIVE_GROUND_ITEMS = 80;

const OWN_GIVE_GROUND_RE =
  /\b(?:I|we)\s+(?:explicitly\s+|freely\s+|hereby\s+)?(?:withdraw|concede|grant|drop|narrow)\b|\b(?:LINK\s+\d+(?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))?[*_`]*\s*:[*_`]*\s*CONCEDED|NARROWED\s+TO)\b/i;

export interface SynthesisEnforcerExtractionResult {
  items: SynthesisEnforcerItem[];
  truncatedCount: number;
  cap: number;
}

/**
 * Pure deterministic `E-SYN` synthesis give-ground claim extractor with explicit cap-truncation
 * accounting (matches live Rev 49 `LIB[3156]`, `pkgACT ASK 275`, plus Draft 11 Slice (d) W4/W1
 * 3-point fix): harvests up to `MAX_SYN_GIVE_GROUND_ITEMS` (80) synthesis sentences/bullets
 * attributing a withdrawal/concession/grant/drop/narrowing to either side and explicitly reports
 * `truncatedCount` (never silently drops items above the cap).
 */
export function extractSynthesisGiveGroundClaimsWithMeta(
  synthesisText: string | null | undefined,
  rounds: DebateCheckpoint['rounds'],
): SynthesisEnforcerExtractionResult {
  const sy = String(synthesisText || '').trim();
  if (!sy) return { items: [], truncatedCount: 0, cap: MAX_SYN_GIVE_GROUND_ITEMS };

  const normQuoteSearch = (raw: string): string =>
    String(raw || '')
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/[*_`]+/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const isSynExcludedSectionHeading = (headingStripped: string): boolean =>
    /^(?:GAPS\s+LEFT\s+OPEN|OPPONENT['\u2019]?S\s+GRANTS|OPPONENT['\u2019]?S\s+CONTRADICTIONS)\b/i.test(
      headingStripped,
    );
  const isSynOpponentGrantQuoteLine = (headingStripped: string): boolean =>
    /^G(?:\d+|\+)\s*\[\s*(?:CR|DR)[1-4]\s*\]/i.test(headingStripped) ||
    /^(?:MY\s+OPPONENT\s+GRANTS|GAP\s*:|SUPPORTS\s*:)/i.test(headingStripped);

  const ownSideLines = (
    keys: Array<keyof DebateCheckpoint['rounds']>,
    side: 'DEFENDER' | 'CHALLENGER',
  ): string[] => {
    const hits: string[] = [];
    const seenOwn = new Set<string>();
    const oppTagRe = side === 'DEFENDER' ? /\[\s*DR[1-4]\s*\]/i : /\[\s*CR[1-4]\s*\]/i;
    for (const k of keys) {
      const t = String(rounds[k] || '');
      let inExcludedSection = false;
      let activeMeansQuote: string | null = null;
      let meansHadOwnSentence = false;
      for (const ln of t.split(/\r?\n/)) {
        const trimmed = ln.trim();
        const c = ln.replace(/[*_`]+/g, '').trim();
        if (!c) continue;
        const headingStripped = c.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
        const isExcludedHeading = isSynExcludedSectionHeading(headingStripped);
        const isQuotedOrOppRef =
          /^[-*\u2022>"'\u201c]/.test(trimmed) ||
          /\[\s*(?:CR|DR)[1-4]\s*\]/i.test(c) ||
          /\bNARROWED\s+TO\b|:\s*CONCEDED\b/i.test(c);
        const isOwnStructHeading =
          !isQuotedOrOppRef &&
          (/^(?:DECLARED\s+CHAIN|CLOSING\s+SYNTHESIS|UNSUPPORTED-?\[?L4\]?\s*PREMISES)\b/i.test(c) ||
            isPressListHeadingLine(c, { lister: 'ANY' }));
        if (/^#{1,6}\s+/.test(trimmed) || /^[-*_]{3,}$/.test(trimmed)) {
          activeMeansQuote = null;
          meansHadOwnSentence = false;
          inExcludedSection = isExcludedHeading;
          if (inExcludedSection) continue;
        } else if (isExcludedHeading) {
          activeMeansQuote = null;
          meansHadOwnSentence = false;
          inExcludedSection = true;
          continue;
        } else if (inExcludedSection && isOwnStructHeading) {
          inExcludedSection = false;
        }
        if (inExcludedSection) continue;
        if (isSynOpponentGrantQuoteLine(headingStripped)) continue;
        if (
          /^(?:LINK\s+\d+|UNSUPPORTED-?\[?L4\]?|DECLARED\s+CHAIN|CLOSING\s+SYNTHESIS)\b/i.test(c) ||
          isPressListHeadingLine(c, { lister: 'ANY' })
        ) {
          activeMeansQuote = null;
          meansHadOwnSentence = false;
        }
        if (/^(?:[-*\u2022>]\s*)?MEANS\b/i.test(c)) {
          activeMeansQuote = extractMeansHeaderQuote(c, side);
          meansHadOwnSentence = false;
          continue;
        }
        const isMeansCitationLine = /^(?:[-*\u2022>]\s*)?\[L[1-3]\]/i.test(c);
        if (activeMeansQuote && !isMeansCitationLine) {
          if (!meansHadOwnSentence && !oppTagRe.test(c)) {
            const holdGrant = matchMeansHoldGrant(c, activeMeansQuote);
            if (holdGrant) {
              const entry = `[${String(k)}] ${holdGrant.slice(0, 260)}`;
              if (!seenOwn.has(entry)) {
                seenOwn.add(entry);
                hits.push(entry);
                if (hits.length >= 12) return hits;
              }
            }
          }
          meansHadOwnSentence = true;
        }
        // Wave BJ Hotfix 16 (`BUG-TS75-4` / W4 Bug 5): reject opponent-quoted grants (`[CR4] "...as I grant..."` inside DR4)
        const cUnquoted = c
          .replace(/\[\s*(?:CR|DR)[1-4]\s*\]\s*(?:"[^"\n]*"|\u201c[^\u201d\n]*\u201d)/gi, ' ')
          .replace(/"[^"\n]*"/g, ' ')
          .replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
        if (c.length >= 12 && OWN_GIVE_GROUND_RE.test(cUnquoted)) {
          const entry = `[${String(k)}] ${c.slice(0, 260)}`;
          if (!seenOwn.has(entry)) {
            seenOwn.add(entry);
            hits.push(entry);
            if (hits.length >= 12) return hits;
          }
        }
      }
    }
    return hits;
  };

  // Wave K (`WALL-14925 B1`) + Wave Q (`BUG-TS14-7` / `E-SYN Y2.1` `78220`):
  // When the synthesis quotes a debater's own words directly, search that side's rounds for lines
  // matching the quoted words and center/window the excerpt around the matched quote instead of
  // blindly slicing `c.slice(0, 260)` so the matched phrase is never amputated before `E-SYN`.
  const extractCenteredQuoteExcerpt = (lineText: string, matchedNormQuote: string, maxLen = 400): string => {
    if (lineText.length <= maxLen) return lineText;
    const words = matchedNormQuote.split(' ').filter(Boolean);
    let mStart = -1;
    let mEnd = -1;
    if (words.length > 0) {
      const esc = (w: string): string => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const phraseRe = new RegExp(words.map(esc).join('[^a-z0-9]+'), 'i');
      const pm = phraseRe.exec(lineText);
      if (pm && typeof pm.index === 'number') {
        mStart = pm.index;
        mEnd = pm.index + pm[0].length;
      }
    }
    if (mStart < 0) {
      return lineText.slice(0, maxLen);
    }
    const span = mEnd - mStart;
    const winLen = Math.max(maxLen, span + 80);
    const pad = Math.floor((winLen - span) / 2);
    let winStart = Math.max(0, mStart - pad);
    let winEnd = Math.min(lineText.length, winStart + winLen);
    if (winEnd === lineText.length) {
      winStart = Math.max(0, lineText.length - winLen);
    }
    if (winStart > 0) {
      const nextSp = lineText.indexOf(' ', winStart);
      if (nextSp > winStart && nextSp < mStart) winStart = nextSp + 1;
    }
    if (winEnd < lineText.length) {
      const prevSp = lineText.lastIndexOf(' ', winEnd);
      if (prevSp > mEnd) winEnd = prevSp;
    }
    const prefix = winStart > 0 ? '... ' : '';
    const suffix = winEnd < lineText.length ? ' ...' : '';
    return `${prefix}${lineText.slice(winStart, winEnd).trim()}${suffix}`;
  };

  const extractLeadingBulletQuotes = (
    rawBullet: string,
  ): {
    primaryQuotes: string[];
    hasDashExplanation: boolean;
    citedRoundTags: Set<string>;
  } => {
    const dashParts = String(rawBullet || '').split(/\s+(?:--|\u2014|\u2013)\s+/);
    const preDash = (dashParts[0] || rawBullet).trim();
    const hasDashExplanation = dashParts.length > 1;
    const preDashTags = new Set<string>(
      [...preDash.matchAll(/\[\s*(CR[1-4]|DR[1-4])\s*\]/gi)].map(m => m[1].toUpperCase()),
    );
    const citedRoundTags =
      preDashTags.size > 0
        ? preDashTags
        : new Set<string>([...String(rawBullet || '').matchAll(/\[\s*(CR[1-4]|DR[1-4])\s*\]/gi)].map(m => m[1].toUpperCase()));

    const primaryQuotes: string[] = [];
    const pushQuote = (raw: string): void => {
      const nq = normQuoteSearch(raw);
      if (nq.split(' ').filter(Boolean).length >= 3 && !primaryQuotes.includes(nq)) {
        primaryQuotes.push(nq);
      }
    };

    const strippedLead = preDash.replace(/^[-*\u2022]\s+/, '').trim();
    const tagMatch = strippedLead.match(/\[\s*(CR[1-4]|DR[1-4])\s*\]/i);
    if (tagMatch && typeof tagMatch.index === 'number') {
      const afterFirstTag = strippedLead.slice(tagMatch.index + tagMatch[0].length);
      const nextTagM = afterFirstTag.match(/\[\s*(?:CR|DR)[1-4]\s*\]/i);
      const firstSeg =
        nextTagM && typeof nextTagM.index === 'number'
          ? afterFirstTag.slice(0, nextTagM.index).trim()
          : afterFirstTag.trim();
      const openM = firstSeg.match(/^[:,-]?\s*(["\u201c'])/);
      if (openM) {
        const openCh = openM[1];
        const startPos = openM[0].length;
        const closePos =
          openCh === "'"
            ? firstSeg.lastIndexOf("'")
            : Math.max(firstSeg.lastIndexOf('"'), firstSeg.lastIndexOf('\u201d'));
        if (closePos > startPos) {
          pushQuote(firstSeg.slice(startPos, closePos));
        }
      }
    }

    for (const qm of preDash.matchAll(/["\u201c]([^"\u201d\n]{8,240})["\u201d]/g)) {
      pushQuote(qm[1]);
    }
    for (const sqm of preDash.matchAll(/(?:^|[:\s])'([^'\n]{16,240})'(?=\s|$|[.,;])/g)) {
      pushQuote(sqm[1]);
    }
    return { primaryQuotes, hasDashExplanation, citedRoundTags };
  };

  const findQuotedRoundLines = (
    sentence: string,
    keys: Array<keyof DebateCheckpoint['rounds']>,
    maxHits = 6,
    side?: 'DEFENDER' | 'CHALLENGER',
    listQuote = false,
    preferLeadingQuote = false,
  ): string[] => {
    let orderedQuotes: string[];
    let citedRoundTags: Set<string>;
    if (preferLeadingQuote) {
      // Draft 11 Slice (d) W4/W1 agreed E-SYN fix #2 (`WALL-16913`/`16914`): look up the round line
      // by the listed words standing FIRST after the round tag (handling inner double quotes cleanly),
      // so a longer trailing `-- referring to <Verse>, "<KJV verse>"` quote NEVER hijacks or masks it.
      const lead = extractLeadingBulletQuotes(sentence);
      citedRoundTags = lead.citedRoundTags;
      if (lead.primaryQuotes.length > 0 && lead.hasDashExplanation) {
        orderedQuotes = lead.primaryQuotes;
      } else {
        const restQuotes: string[] = [];
        for (const qm of sentence.matchAll(/["\u201c]([^"\u201d\n]{8,240})["\u201d]/g)) {
          const nq = normQuoteSearch(qm[1]);
          if (nq.split(' ').filter(Boolean).length >= 3 && !lead.primaryQuotes.includes(nq)) {
            restQuotes.push(nq);
          }
        }
        for (const sqm of sentence.matchAll(/(?:^|[:\s])'([^'\n]{16,240})'(?=\s|$|[.,;])/g)) {
          const nq = normQuoteSearch(sqm[1]);
          if (nq.split(' ').filter(Boolean).length >= 3 && !lead.primaryQuotes.includes(nq)) {
            restQuotes.push(nq);
          }
        }
        restQuotes.sort((a, b) => b.length - a.length);
        orderedQuotes = [...lead.primaryQuotes, ...restQuotes];
      }
    } else {
      const quotes: string[] = [];
      for (const qm of sentence.matchAll(/["\u201c]([^"\u201d\n]{8,240})["\u201d]/g)) {
        const nq = normQuoteSearch(qm[1]);
        if (nq.split(' ').filter(Boolean).length >= 3) {
          quotes.push(nq);
        }
      }
      for (const sqm of sentence.matchAll(/(?:^|[:\s])'([^'\n]{16,240})'(?=\s|$|[.,;])/g)) {
        const nq = normQuoteSearch(sqm[1]);
        if (nq.split(' ').filter(Boolean).length >= 3) {
          quotes.push(nq);
        }
      }
      // Wave S (`BUG-TS16-10`): prioritize longer substantive quotes over short section-title quotes
      // (e.g. `"It is feminine, and its antecedent is Mary. I grant this."` over `"OPPONENT'S GRANTS"`),
      // and scan any round tag(s) explicitly cited in `sentence` (e.g. `[DR4]` on Run 16 `SYN L69`)
      // FIRST so earlier rounds (`DR2`/`DR3`) cannot exhaust the hit cap before `[DR4]` is searched.
      orderedQuotes = [...quotes].sort((a, b) => b.length - a.length);
      citedRoundTags = new Set<string>(
        [...sentence.matchAll(/\[\s*(CR[1-4]|DR[1-4])\s*\]/gi)].map(m => m[1].toUpperCase()),
      );
    }
    if (!orderedQuotes.length) return [];
    const orderedKeys: Array<keyof DebateCheckpoint['rounds']> =
      citedRoundTags.size > 0
        ? [
            ...keys.filter(k => citedRoundTags.has(String(k).toUpperCase())),
            ...keys.filter(k => !citedRoundTags.has(String(k).toUpperCase())),
          ]
        : keys;
    const oppTagRe = side ? (side === 'DEFENDER' ? /\[\s*DR[1-4]\s*\]/i : /\[\s*CR[1-4]\s*\]/i) : null;
    const hits: string[] = [];
    const seen = new Set<string>();
    const cap = Math.max(1, Math.min(30, maxHits));
    for (const q of orderedQuotes) {
      for (const k of orderedKeys) {
        const t = String(rounds[k] || '');
        let inExcludedSection = false;
        for (const ln of t.split(/\r?\n/)) {
          const trimmed = ln.trim();
          const c = ln.replace(/[*_`]+/g, '').trim();
          const headingStripped = c.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
          const isExcludedHeading = isSynExcludedSectionHeading(headingStripped);
          const isQuotedOrOppRef =
            /^[-*\u2022>"'\u201c]/.test(trimmed) ||
            /\[\s*(?:CR|DR)[1-4]\s*\]/i.test(c) ||
            /\bNARROWED\s+TO\b|:\s*CONCEDED\b/i.test(c);
          const isOwnStructHeading =
            !isQuotedOrOppRef &&
            (/^(?:DECLARED\s+CHAIN|CLOSING\s+SYNTHESIS|UNSUPPORTED-?\[?L4\]?\s*PREMISES)\b/i.test(c) ||
              isPressListHeadingLine(c, { lister: 'ANY' }));
          if (/^#{1,6}\s+/.test(trimmed) || /^[-*_]{3,}$/.test(trimmed)) {
            inExcludedSection = isExcludedHeading;
            continue;
          }
          if (isExcludedHeading) {
            inExcludedSection = true;
            continue;
          }
          if (inExcludedSection && isOwnStructHeading) {
            inExcludedSection = false;
          }
          if (inExcludedSection && !listQuote) continue;
          if (!listQuote && isSynOpponentGrantQuoteLine(headingStripped)) continue;
          if (c.length < 12) continue;
          const nc = normQuoteSearch(c);
          if (nc.includes(q)) {
            // Wave BJ Hotfix 16 (`BUG-TS75-4` / W4 Bug 5): never misattribute an opponent-quoted
            // grant (`[CR4] "..."` inside `DR4`) as this side's own grant line (unless the synthesis
            // sentence itself explicitly cites the side's `OPPONENT'S GRANTS` list, `WALL-16612 F5`).
            if (!listQuote && oppTagRe && oppTagRe.test(c)) {
              const withoutOppQuotes = c.replace(
                /\[\s*(?:CR|DR)[1-4]\s*\]\s*(?:"[^"\n]*"|\u201c[^\u201d\n]*\u201d)/gi,
                ' ',
              );
              if (!normQuoteSearch(withoutOppQuotes).includes(q)) continue;
            }
            const entry = `[${String(k)}] ${extractCenteredQuoteExcerpt(c, q, 400)}`;
            if (!seen.has(entry)) {
              seen.add(entry);
              hits.push(entry);
              if (hits.length >= cap) return hits;
            }
          }
        }
      }
      if (preferLeadingQuote && hits.length > 0) return hits;
    }
    return hits;
  };

  // Wave S (`BUG-TS16-10`): quote-aware sentence splitting so multi-sentence quotations
  // (e.g. `*"It is feminine, and its antecedent is Mary. I grant this."*`, Run 16 `E-SYN 79049 Y3.1`)
  // are never torn open mid-quote at `Mary.`.
  const splitSynSentencesQuoteAware = (text: string): string[] => {
    const outSents: string[] = [];
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      let inQuote = false;
      let start = 0;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"' || ch === '\u201c' || ch === '\u201d') {
          const wasInQuote = inQuote;
          inQuote = ch === '\u201c' ? true : ch === '\u201d' ? false : !inQuote;
          if (wasInQuote && !inQuote && i > 0 && (line[i - 1] === '.' || line[i - 1] === '!' || line[i - 1] === '?')) {
            let j = i + 1;
            while (j < line.length && (line[j] === '*' || line[j] === ')')) j++;
            if (j < line.length && /\s/.test(line[j])) {
              let k = j;
              while (k < line.length && /\s/.test(line[k])) k++;
              if (k < line.length && /[A-Z*_"\u201c]/.test(line[k])) {
                outSents.push(line.slice(start, j).trim());
                start = k;
                i = k - 1;
              }
            }
          }
          continue;
        }
        if (!inQuote && (ch === '.' || ch === '!' || ch === '?')) {
          let j = i + 1;
          while (j < line.length && (line[j] === '*' || line[j] === ')' || line[j] === '"' || line[j] === '\u201d')) j++;
          if (j < line.length && /\s/.test(line[j])) {
            let k = j;
            while (k < line.length && /\s/.test(line[k])) k++;
            if (k < line.length && /[A-Z*_"\u201c]/.test(line[k])) {
              outSents.push(line.slice(start, j).trim());
              start = k;
              i = k - 1;
            }
          }
        }
      }
      const tail = line.slice(start).trim();
      if (tail) outSents.push(tail);
    }
    return outSents;
  };

  const defKeys: Array<keyof DebateCheckpoint['rounds']> = ['CR1', 'CR2', 'CR3', 'CR4'];
  const chalKeys: Array<keyof DebateCheckpoint['rounds']> = ['DR1', 'DR2', 'DR3', 'DR4'];
  const ownDefList = ownSideLines(defKeys, 'DEFENDER');
  const ownChalList = ownSideLines(chalKeys, 'CHALLENGER');

  // Draft 11 Slice (d) W4/W1 agreed 3-point E-SYN fix (`WALL-16913`/`16914` + `#5298`):
  // (1) Under side-scoped grants/narrowings/concessions/withdrawals headings (strictly excluding
  //     non-grant headings like CITED-WITH-FOOTING, NO-FOOTING-EXHIBITED, OPPONENT'S GRANTS),
  //     emit ONE `Y<n>.1` item per listed bullet (skipping NONE/no-grant bullets, deduping by
  //     side + normalized leading quote, and excluding consumed bullet sentences from prose re-emit).
  // (2) Look up each listed bullet's round line by the leading listed words standing FIRST after
  //     the round tag (never hijacked by a longer trailing `-- referring to <Verse>, "<KJV>"`).
  // (3) Raise the item cap from 20 to 80 (`MAX_SYN_GIVE_GROUND_ITEMS`) so large grant lists
  //     (such as Run 77's 16 Defender + 5 Challenger bullets + prose) never drop silently.
  const rawSynLines = sy.split(/\r?\n/);
  interface SynBulletGroup {
    heading: string;
    defaultSide: 'DEFENDER' | 'CHALLENGER' | null;
    verb: string;
    bullets: string[];
  }
  const headingBulletGroups = new Map<string, SynBulletGroup>();
  const extraBulletGroups: SynBulletGroup[] = [];
  const consumedBulletSentences = new Set<string>();

  const isMarkdownHeading = (line: string): number => {
    const hm = line.match(/^(#{1,6})\s+/);
    return hm ? hm[1].length : 0;
  };
  const isBoldHeading = (line: string): boolean =>
    /^\*\*[^*\n]+\*\*\s*:?$/.test(line) && !/^[-*\u2022]\s+/.test(line);

  let inGrantSection = false;
  let grantSectionLevel = 0;
  let currentSectionSide: 'DEFENDER' | 'CHALLENGER' | null = null;
  let currentSectionVerb = 'grants';
  let currentGroupHeading = '';

  const recordBulletGroup = (group: SynBulletGroup, attachToHeadingKey: string | null): void => {
    if (group.bullets.length === 0) return;
    if (attachToHeadingKey) {
      headingBulletGroups.set(attachToHeadingKey, group);
    } else {
      extraBulletGroups.push(group);
    }
    for (const bl of group.bullets) {
      // A bullet with no side of its own and none from its heading is emitted by no group:
      // leave it to the sentence reader ("On *ek*, the Defender granted [CR3], ...", Run 66).
      const ownSide = /^(?:Defender|Challenger)\b/i.test(bl.replace(/^[-*\u2022]\s+/, '').replace(/[*_`]+/g, '').trim());
      if (!group.defaultSide && !ownSide) continue;
      consumedBulletSentences.add(bl);
      for (const subSent of splitSynSentencesQuoteAware(bl)) {
        const st = subSent.trim();
        if (st) consumedBulletSentences.add(st);
      }
    }
  };

  for (let li = 0; li < rawSynLines.length; li++) {
    const trimmed = rawSynLines[li].trim();
    if (!trimmed) continue;
    const hashLvl = isMarkdownHeading(trimmed);
    const boldH = hashLvl === 0 && isBoldHeading(trimmed);
    if (hashLvl > 0 || boldH) {
      if (SYN_EXCLUDED_BULLET_HEADING_RE.test(trimmed)) {
        if (hashLvl > 0 && hashLvl <= grantSectionLevel) {
          inGrantSection = false;
          currentSectionSide = null;
        }
        continue;
      }
      const hm = trimmed.match(SYN_GIVE_GROUND_RE);
      const isNegatedHeading = Boolean(
        hm && hm.index !== undefined && /\b(?:no|not|never|neither|nothing|none)\b/i.test(trimmed.slice(0, hm.index + hm[0].length)),
      );
      if (hm && hm.index !== undefined && !isNegatedHeading) {
        if (hashLvl > 0) {
          inGrantSection = true;
          grantSectionLevel = hashLvl;
        }
        const side: 'DEFENDER' | 'CHALLENGER' = /^d/i.test(hm[1]) ? 'DEFENDER' : 'CHALLENGER';
        currentSectionSide = side;
        currentSectionVerb = hm[2].toLowerCase();
        currentGroupHeading = trimmed;
        const bullets: string[] = [];
        for (let lj = li + 1; lj < rawSynLines.length; lj++) {
          const bl = rawSynLines[lj].trim();
          if (!bl) continue;
          if (/^[-*\u2022]\s+/.test(bl)) {
            bullets.push(bl);
            li = lj;
          } else {
            break;
          }
        }
        recordBulletGroup(
          { heading: trimmed, defaultSide: side, verb: currentSectionVerb, bullets },
          trimmed,
        );
        continue;
      }

      // Draft 11 Slice (d) G5 (Runs 69 & 72): a section heading naming grants/narrowings/concessions/
      // withdrawals opens `inGrantSection`, and nested sub-headings (`### Defender`, `**Defender statements recorded**`)
      // or per-bullet side prefixes (`- Defender [CR2]: ...`) set the side for every bullet inside it.
      const grantSecM = trimmed.match(SYN_GRANTS_SECTION_HEADING_RE);
      const grantSecNegated = Boolean(
        grantSecM &&
          grantSecM.index !== undefined &&
          /\b(?:no|not|never|neither|nothing|none)\b/i.test(trimmed.slice(0, grantSecM.index + grantSecM[0].length)),
      );
      if (grantSecM && !grantSecNegated) {
        inGrantSection = true;
        grantSectionLevel = hashLvl > 0 ? hashLvl : 2;
        const headSides = new Set(
          [...trimmed.matchAll(/\b(defender|challenger)\b(?!['\u2019]s\s+(?:points?|side))/gi)].map(x => x[1].toUpperCase()),
        );
        currentSectionSide = headSides.size === 1 ? ([...headSides][0] as 'DEFENDER' | 'CHALLENGER') : null;
        currentSectionVerb = grantSecM[0].toLowerCase();
        currentGroupHeading = trimmed;
        continue;
      }

      if (inGrantSection) {
        if (hashLvl > 0 && hashLvl <= grantSectionLevel) {
          inGrantSection = false;
          currentSectionSide = null;
          continue;
        }
        const sideOnlyM = trimmed.match(/\b(defender|challenger)\b/i);
        const bothSides = /\bdefender\b/i.test(trimmed) && /\bchallenger\b/i.test(trimmed);
        if (sideOnlyM && !bothSides) {
          const side: 'DEFENDER' | 'CHALLENGER' = /^d/i.test(sideOnlyM[1]) ? 'DEFENDER' : 'CHALLENGER';
          currentSectionSide = side;
          currentGroupHeading = trimmed;
          const bullets: string[] = [];
          for (let lj = li + 1; lj < rawSynLines.length; lj++) {
            const bl = rawSynLines[lj].trim();
            if (!bl) continue;
            if (/^[-*\u2022]\s+/.test(bl)) {
              bullets.push(bl);
              li = lj;
            } else {
              break;
            }
          }
          recordBulletGroup(
            { heading: trimmed, defaultSide: side, verb: currentSectionVerb, bullets },
            null,
          );
          continue;
        }
      }
      continue;
    }

    // Bullets directly inside `inGrantSection` whose bullet text names the side (`- Defender [CR2]: ...`)
    if (inGrantSection && /^[-*\u2022]\s+/.test(trimmed)) {
      const bullets: string[] = [trimmed];
      for (let lj = li + 1; lj < rawSynLines.length; lj++) {
        const bl = rawSynLines[lj].trim();
        if (!bl) continue;
        if (/^[-*\u2022]\s+/.test(bl)) {
          bullets.push(bl);
          li = lj;
        } else {
          break;
        }
      }
      recordBulletGroup(
        {
          heading: currentGroupHeading || 'Grants, Narrowings, and Withdrawals',
          defaultSide: currentSectionSide,
          verb: currentSectionVerb,
          bullets,
        },
        null,
      );
    }
  }

  const out: SynthesisEnforcerItem[] = [];
  const seenBulletKeys = new Set<string>();
  let si = 0;
  let truncatedCount = 0;

  const emitBulletGroupItems = (group: SynBulletGroup): void => {
    for (const bl of group.bullets) {
      const cleanBody = bl.replace(/^[-*\u2022]\s+/, '').replace(/[*_`]+/g, '').trim();
      const bulletSideM = cleanBody.match(/^(Defender|Challenger)\b/i);
      const side: 'DEFENDER' | 'CHALLENGER' | null = bulletSideM
        ? /^d/i.test(bulletSideM[1])
          ? 'DEFENDER'
          : 'CHALLENGER'
        : group.defaultSide;
      if (!side) continue;
      const bodyWithoutLead = cleanBody
        .replace(/^(?:Defender|Challenger)\s+/i, '')
        .replace(/^\[\s*(?:CR|DR)[1-4]\s*\]\s*:?\s*/i, '')
        .replace(/^["'\u201c]|["'\u201d]$/g, '')
        .trim();
      if (!cleanBody || SYN_NONE_BULLET_RE.test(cleanBody) || SYN_NONE_BULLET_RE.test(bodyWithoutLead)) continue;
      const lead = extractLeadingBulletQuotes(bl);
      const dedupSig = `${side}|${lead.primaryQuotes[0] || normQuoteSearch(bodyWithoutLead || cleanBody)}`;
      if (seenBulletKeys.has(dedupSig)) continue;
      seenBulletKeys.add(dedupSig);

      const sideKeys = side === 'DEFENDER' ? defKeys : chalKeys;
      const baseList = side === 'DEFENDER' ? ownDefList : ownChalList;
      const blHits = findQuotedRoundLines(bl, sideKeys, 2, side, false, true);
      const merged: string[] = [];
      for (const ln of [...blHits, ...baseList]) {
        if (!merged.includes(ln)) {
          merged.push(ln);
          if (merged.length >= 12) break;
        }
      }
      si++;
      if (si > MAX_SYN_GIVE_GROUND_ITEMS) {
        truncatedCount++;
        continue;
      }
      out.push({
        id: `Y${si}.1`,
        side,
        verb: group.verb,
        sentence: `${group.heading} -- ${bl}`.slice(0, 700),
        own_give_ground: merged.join('\n') || '(none found)',
      });
    }
  };

  for (const eg of extraBulletGroups) {
    emitBulletGroupItems(eg);
  }

  for (const sRaw of splitSynSentencesQuoteAware(sy)) {
    const s = sRaw.trim();
    if (!s) continue;
    if (consumedBulletSentences.has(s)) continue;
    const m = s.match(SYN_GIVE_GROUND_RE);
    if (!m || m.index === undefined) continue;
    if (/\b(?:no|not|never|neither|nothing|none)\b/i.test(s.slice(0, m.index + m[0].length))) continue;

    // pkgACT ASK 275: nearest non-possessive side word owns the give-ground verb
    const pv = s.slice(m.index, m.index + m[0].length - m[2].length);
    const sw = [...pv.matchAll(/\b(defender|challenger)\b(['\u2019]s\b)?/gi)].filter(
      z => !z[2] || !pv.slice((z.index ?? 0) + z[0].length).trim(),
    );
    const sideWord = sw.length ? sw[sw.length - 1][1] : m[1];
    const side: 'DEFENDER' | 'CHALLENGER' = /^d/i.test(sideWord) ? 'DEFENDER' : 'CHALLENGER';
    const sideKeys = side === 'DEFENDER' ? defKeys : chalKeys;
    const baseList = side === 'DEFENDER' ? ownDefList : ownChalList;
    const bulletGroup = headingBulletGroups.get(s);

    if (bulletGroup && bulletGroup.bullets.length > 0) {
      emitBulletGroupItems(bulletGroup);
      continue;
    }

    // Wave BJ Hotfix 16 Rev 4 (`WALL-16612 F5` / `phase25 WS-10`): a synthesis sentence about
    // the side's own `OPPONENT'S GRANTS` list is shown the exact list line it quotes.
    const quotedHits = findQuotedRoundLines(s, sideKeys, 6, side, /\bOPPONENT['\u2019]?S\s+GRANTS\b/i.test(s));
    const merged: string[] = [];
    for (const ln of [...quotedHits, ...baseList]) {
      if (!merged.includes(ln)) {
        merged.push(ln);
        if (merged.length >= 12) break;
      }
    }

    si++;
    if (si > MAX_SYN_GIVE_GROUND_ITEMS) {
      truncatedCount++;
      continue;
    }
    out.push({
      id: `Y${si}.1`,
      side,
      verb: m[2].toLowerCase(),
      sentence: s.slice(0, 700),
      own_give_ground: merged.join('\n') || '(none found)',
    });
  }
  if (truncatedCount > 0) {
    console.warn(
      `[E-SYN CAP] extractSynthesisGiveGroundClaims hit cap=${MAX_SYN_GIVE_GROUND_ITEMS}; truncatedCount=${truncatedCount}`,
    );
  }
  return { items: out, truncatedCount, cap: MAX_SYN_GIVE_GROUND_ITEMS };
}

export function extractSynthesisGiveGroundClaims(
  synthesisText: string | null | undefined,
  rounds: DebateCheckpoint['rounds'],
): SynthesisEnforcerItem[] {
  return extractSynthesisGiveGroundClaimsWithMeta(synthesisText, rounds).items;
}

const E_SYN_RULES =
  'RULE E-SYN (a sentence of the post-debate synthesis claiming a side withdrew, conceded, granted, dropped, or narrowed something). ' +
  'Compare THE SENTENCE against THAT SIDE\'S OWN SENTENCES THAT GIVE GROUND. ' +
  'AGREE with RIGHT: TRUE when that side\'s own sentences in the record actually give that ground; ' +
  'DISAGREE with RIGHT: OVERSTATED when the synthesis overstates or invents a concession/withdrawal not made by that side. ' +
  'FOUR-LAYER REQUIREMENT: BOTH AGREE and DISAGREE MUST ground their reasoning in the four layers drawn ONLY from the quoted debate record (no external scripture or doctrine): ' +
  `[L1] one KJV verse quoted verbatim with Book Ch:V | [L2] Hebrew/Greek word (Strong's) and gloss when a word is at issue | [L3] distinct supporting Book Ch:V quoted verbatim (at most 6 verses MAX; separate multiple [L3] verses with ;) | [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. L4 field length MAX is 130 char. Verify every verse-bound quote stands verbatim in the verse named, explaining why the grade follows (never bare bar-restating prose or bare-word verdict jumps). ` +
  'You MUST explicitly accept (AGREE) or reject (DISAGREE) EVERY listed answer id with a grounded four-layer statement -- NEVER omit an id, NEVER leave the reason blank, and NEVER write NO ANSWER. ' +
  'Reply with exactly one line per answer id:\n' +
  'ENFORCER: <id> -- AGREE | DISAGREE -- RIGHT: TRUE | OVERSTATED -- [L1] <Book Ch:V> "<verse words>" | [L2] <word (Strong\'s) when at issue> | [L3] <Book Ch:V, at most 6 verses MAX> "<verse words>" | [L4] <inference; L4 field length MAX is 130 char.>';

const CLOSE_ENFORCER_FOUR_LAYER_APPENDIX =
  '\n\nFOUR-LAYER REASONING REQUIREMENT: Every CONFIRMED, REVERSED READING, and NOT A CONTRADICTION line MUST carry all four layers in its trailing reason (drawn ONLY from the quoted debate record, no external scripture or doctrine): ' +
  `[L1] one KJV verse quoted verbatim with Book Ch:V | [L2] Hebrew/Greek word (Strong's) and gloss when a word is at issue | [L3] distinct supporting Book Ch:V quoted verbatim (at most 6 verses MAX; separate multiple [L3] verses with ;) | [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. L4 field length MAX is 130 char. Verify every verse-bound quote stands verbatim in the verse named, explaining why the contradiction holds or fails (never bare bar-restating prose or bare-word verdict jumps).`;

function getESynRules(): string {
  if (!readersLayersRuleEnabled()) return E_SYN_RULES;
  return (
    E_SYN_RULES.replace(
      "[L2] Hebrew/Greek word (Strong's) and gloss when a word is at issue",
      ENFORCER_L2_SPEC_LINE,
    ).replace(
      "[L2] <word (Strong's) when at issue>",
      '[L2] <the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID>',
    ) +
    '\nWhere the decision turns on the words of the record and on no verse, write [L1] NO VERSE, and quote those words with their round tag. [L3] holds other words of the record, quoted with their round tag, or a supporting verse, whole. [L4] stands on both.'
  );
}

export function getCloseEnforcerFourLayerAppendix(): string {
  const base = readersLayersRuleEnabled()
    ? CLOSE_ENFORCER_FOUR_LAYER_APPENDIX.replace(
        "[L2] Hebrew/Greek word (Strong's) and gloss when a word is at issue",
        ENFORCER_L2_SPEC_LINE,
      )
    : CLOSE_ENFORCER_FOUR_LAYER_APPENDIX;
  return closeEnforcerLinksEnabled() ? `${base}${CLOSE_ENFORCER_LINKS_APPENDIX_ADD}` : base;
}

const DET_CLOSE_REJ_RE = /\((?:ovsGov:|Check [ABC]:|__occ:|BUG-TS9-ECLOSECON-GAP:|already stated in )/i;

/**
 * Close Enforcer four-layer + opt-in `[LINKS]` gate (`WALL-17887 #1`, `WALL-17923 F2`):
 * runs `checkEnforcerFourLayerSubstance` and, when `CLOSE_ENFORCER_LINKS_ENABLED=true`,
 * also runs `checkCloseEnforcerLinks` on every non-deterministic Close Enforcer row.
 */
export function applyCloseFourLayerGate(
  rows: ParsedCloseConLine[],
  cecRoundsText: string,
  kjvMapArg: Map<string, string> | Record<string, string>,
): Array<ParsedCloseConLine & { four_layer_held?: boolean }> {
  return rows.map(row => {
    // Preserve deterministic rejections (`ovsGov`, `Check A/B/C`, `__occ`, `BUG-TS9-ECLOSECON-GAP`) untouched.
    if (row.status === 'NOT A CONTRADICTION' && DET_CLOSE_REJ_RE.test(row.note || '')) {
      return row;
    }
    const chk = checkEnforcerFourLayerSubstance(row.note, 'E-CLOSECON', cecRoundsText, kjvMapArg, {
      verdict: row.status,
      flaggedLine: `${row.earlier_q} | ${row.closing_q}`,
    });
    const linksChk = closeEnforcerLinksEnabled()
      ? checkCloseEnforcerLinks(row.note, cecRoundsText, kjvMapArg)
      : null;
    if (!chk.ok || (linksChk && !linksChk.ok)) {
      const reasonText = !chk.ok
        ? linksChk && !linksChk.ok
          ? `${chk.reason}; ${linksChk.missing.join('; ')}`
          : chk.reason
        : linksChk!.reason;
      return {
        ...row,
        four_layer_held: true,
        note: `ENFORCER HELD (E-4L E-CLOSECON): ${reasonText} -- ${row.note}`.trim(),
      };
    }
    return row;
  });
}

export function buildCloseFormatRetryPrompt(
  heldForSide: Array<{ id: string; side: string; link: string; note: string }>,
): string {
  const l2Spec = readersLayersRuleEnabled()
    ? ENFORCER_L2_SPEC_LINE
    : "[L2] Hebrew/Greek & Strong's when at issue";
  const linksSpec = closeEnforcerLinksEnabled() ? CLOSE_ENFORCER_LINKS_RETRY_CLAUSE : '';
  return (
    'MECHANICAL ENFORCER FORMAT RETRY (WALL-15609 F1): Your previous CLOSE-CONTRADICTION line(s) below failed deterministic four-layer/cap validation. ' +
    'Fix these violations. Do not change a grade over a length or verse-count cap. ' +
    `Keep your own substantive CONFIRMED / REVERSED READING / NOT A CONTRADICTION ruling unchanged; fix ONLY the validator error(s) listed below ([L1] one KJV verse quoted verbatim | ${l2Spec} | [L3] MAX 6 verses${linksSpec} | [L4] <inference; L4 field length MAX is 130 char.>) and reply with ONLY those corrected CLOSE-CONTRADICTION line(s):\n\n` +
    heldForSide.map(r => `- ${r.id} (${r.side} LINK ${r.link}): ${r.note}`).join('\n')
  );
}

async function buildPrePanelKjvMap(
  cp: DebateCheckpoint,
  replyText: string,
  transports?: OrchestratorTransports,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const rows of Object.values(cp.verse_sheets || {})) {
    for (const r of rows || []) {
      if (r && r.book && r.text) {
        const b = e4lCanonDbBook(String(r.book)) || String(r.book).trim().replace(/^Psalm\b/i, 'Psalms');
        out.set(`${b} ${r.chapter}:${r.verse}`.toLowerCase(), String(r.text));
      }
    }
  }
  const refs = extractFourLayerVerseRefs(replyText);
  const missing: VerseRef[] = [];
  const seen = new Set<string>();
  for (const ref of refs) {
    const key = `${ref.book} ${ref.chapter}:${ref.verse}`.toLowerCase();
    if (out.has(key) || seen.has(key)) continue;
    seen.add(key);
    missing.push({ book: ref.book, chapter: ref.chapter, verse: ref.verse });
  }
  const dbAny = transports?.db as unknown as {
    readVersesByRefs?: (refs: VerseRef[]) => Promise<VerseRow[]>;
    readKjvVerses?: (refs: VerseRef[]) => Promise<VerseRow[]>;
  };
  const kjvReader = dbAny?.readVersesByRefs || dbAny?.readKjvVerses;
  if (missing.length > 0 && typeof kjvReader === 'function') {
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const fetched = await Promise.race([
        kjvReader.call(transports!.db, missing),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('pre-panel kjv hydrate timeout')), 20_000);
        }),
      ]);
      for (const r of fetched || []) {
        if (r && r.book && r.text) {
          const b = e4lCanonDbBook(String(r.book)) || String(r.book).trim().replace(/^Psalm\b/i, 'Psalms');
          out.set(`${b} ${r.chapter}:${r.verse}`.toLowerCase(), String(r.text));
        }
      }
    } catch {
      // Fail-closed: unhydrated quotes stay absent from kjvMap and cannot pass verification.
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }
  return out;
}

const ROUND_ENFORCER_STAGE_RE =
  /(?:ENFORCER|CLOSE_ENFORCER|ASSUME_CHECK|SYNTHESIS_ENFORCER|MID_DEBATE_GRANTS_R[23])/i;

function mergeRoundEnforcerSeatsUsed(
  existing: string[] | undefined,
  costs: CallCostEntry[],
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const s of existing || []) {
    const t = String(s || '').trim();
    if (t && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  for (const c of costs || []) {
    if (c && c.seat && ROUND_ENFORCER_STAGE_RE.test(String(c.stage || ''))) {
      const t = String(c.seat).trim();
      if (t && !seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
  }
  return out;
}

function defaultEnforcerState(cp: DebateCheckpoint): NonNullable<DebateCheckpoint['enforcer_state']> {
  return (
    cp.enforcer_state || {
      cec_log: [],
      jcc_log: [],
      acx_log: [],
      press_checks: [],
      m524_vq: [],
      sb_items: [],
      alt_tried: [],
      drv_removed: [],
      review_notes: [],
    }
  );
}

interface CloseEnforcerPartialState {
  cands: CloseEnforcerCandidate[];
  def_r1_text: string;
  def_r2_text: string;
  def_narrowings: string;
  chal_narrowings: string;
  def_links: string;
  chal_links: string;
  model: string;
  model2: string;
}

async function callCloseGroupWithRetry(
  transports: OrchestratorTransports,
  callReq: Parameters<OrchestratorTransports['llm']['call']>[0],
  newCosts: DebateCheckpoint['call_costs'],
) {
  try {
    const res = await transports.llm.call(callReq);
    if (String(res.text || '').trim()) return res;
    // Wave D (`WALL-14726 c` / `N-b`): bill the empty attempt once before retrying, and do NOT
    // double-bill `retryRes` here because the caller pushes the returned response once.
    newCosts.push(toCallCostEntry(`${callReq.stage}_EMPTY`, callReq.seat, callReq.model, res));
    throw new Error('empty close-group reply');
  } catch {
    const retryRes = await transports.llm.call({
      ...callReq,
      stage: 'CLOSE_GROUP_RETRY',
    });
    return retryRes;
  }
}

/**
 * Wave C Stage 9a (`PRE_PANEL_ASSUME_AND_SYN`): runs `Assume Check` (copy 1 + copy 2,
 * `REV50-1a/1b` + `E-PRESS` + `NEW-TS1-9` per-fact `E-ASSUME` log rows) and neutral `E-SYN`
 * Synthesis Enforcer (`NEW-TS1-8`, `seat_role: 'synthesis'`) concurrently, then checkpoints
 * before `PRE_PANEL_CLOSE_DEF`.
 */
/**
 * Draft 11 Part Three #11 & D4:
 * - After Round 2 (`afterRound === 2`): runs short ASSUMES-only `runAssumeCheckBuild({ assumes_only_r2: true })`
 *   over Rounds 1 & 2 (`CR1..CR2`, `DR1..DR2`) and returns dual-agreed `NOT STATED` lines for the R2 readers.
 * - After Round 3 (`afterRound === 3`): runs full `ASSUME_CHECK` over Rounds 1..3 (`CR1..CR3`, `DR1..DR3`)
 *   and stores `cp.assume_check` so `stagePrePanelAssumeAndSyn` reuses it after Round 4 at `$0` added cost.
 */
/**
 * Shared ASSUME_CHECK executor (Item 8, `WALL-16899` / `WALL-16901`):
 * Used identically by BOTH `runEarlyAssumeCheckForPhase2` (post-R2 `assumes_only_r2: true` and
 * post-R3 full R1..R3) AND `stagePrePanelAssumeAndSyn` (post-R4 when not already run at R3),
 * guaranteeing the exact same four-layer substance check (`checkEnforcerFourLayerSubstance`),
 * KJV map hydration (`buildPrePanelKjvMap`), Copy 1 & Copy 2 warm-cache format retries
 * (`ASSUME_CHECK_FORMAT_RETRY` / `ASSUME_CHECK_COPY2_FORMAT_RETRY`), `E-ASSUME`/`E-PRESS`
 * `enforcer_log` & `acx_log` rows, and `vp4CodeMatches` `press_vq` verification!
 */
export async function executeFullAssumeCheck(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  opts?: { afterRound?: 2 | 3 | 4; stepDeadlineMs?: number },
): Promise<{
  assume_check: NonNullable<DebateCheckpoint['assume_check']>;
  notStatedLines: string[];
  addedCosts: CallCostEntry[];
  addedLogs: EnforcerLogEntry[];
}> {
  const afterRound = opts?.afterRound ?? 4;
  const assumesOnlyR2 = afterRound === 2;
  // Inside a Phase II step every call is held to that step's deadline; unset after Round 4.
  const callTimeoutMs = (): number | undefined =>
    opts?.stepDeadlineMs === undefined ? undefined : Math.max(15_000, opts.stepDeadlineMs - Date.now() - 10_000);
  const retryTimeLeft = (): boolean =>
    opts?.stepDeadlineMs === undefined || opts.stepDeadlineMs - Date.now() - 10_000 >= 30_000;
  const enfSeat = cp.seats?.enforcer;
  const emptyResult = {
    assume_check: {
      skipped: true,
      advisory_only: !cp.flags.assume_enforce,
      both_not_stated: [],
      press_checks: [],
      m524_vq: [],
    },
    notStatedLines: [] as string[],
    addedCosts: [] as CallCostEntry[],
    addedLogs: [] as EnforcerLogEntry[],
  };
  if (!enfSeat) return emptyResult;

  const acxBuild = runAssumeCheckBuild({
    init_seats: { run_token: cp.run_token },
    resolve_seats: { enforcer: { api_model: enfSeat.api_model, max_tokens: enfSeat.max_tokens } },
    rounds: {
      gr1: cp.rounds.DR1,
      gr2: cp.rounds.DR2,
      ...(assumesOnlyR2 ? {} : { dr3: cp.rounds.DR3 }),
      cr1: cp.rounds.CR1,
      cr2: cp.rounds.CR2,
      ...(assumesOnlyR2 ? {} : { cr3: cp.rounds.CR3 }),
    },
    l2_sheets: cp.l2_sheets,
    ...(assumesOnlyR2 ? { assumes_only_r2: true } : {}),
  })[0];

  if (acxBuild.acx_skip) return emptyResult;

  const addedCosts: CallCostEntry[] = [];
  const addedLogs: EnforcerLogEntry[] = [];
  const acxCopy2Seat = cp.seats?.enforcer2 || enfSeat;
  const acxDualFam = Boolean(
    cp.seats?.enforcer2 &&
      String(cp.seats.enforcer2.fam || '').toLowerCase() !== String(enfSeat.fam || '').toLowerCase(),
  );
  const stageTag = assumesOnlyR2 ? 'ASSUME_CHECK_R2' : 'ASSUME_CHECK';
  const acxCacheKey1 = `${cp.run_token}:${stageTag.toLowerCase()}:${enfSeat.seat}:c1`;
  const acxCacheKey2 = `${cp.run_token}:${stageTag.toLowerCase()}:${acxCopy2Seat.seat}:c2`;
  const lastAcx = acxBuild.body.messages.length - 1;
  const acxMessages = acxBuild.body.messages.map((m, i) => (i === lastAcx ? { ...m, content: `${m.content}${enforcerLinksForm()}` } : m));
  const acxMsgs1 = injectEnforcerPostureTurns(
    acxMessages,
    cp.enforcer_posture_exchanges?.[enfSeat.seat],
  );
  const acxMsgs2 = injectEnforcerPostureTurns(
    acxMessages,
    cp.enforcer_posture_exchanges?.[acxCopy2Seat.seat],
  );

  const [r, r2] = await Promise.all([
    transports.llm.call({
      stage: stageTag,
      ...(callTimeoutMs() !== undefined
                ? { timeout_ms: callTimeoutMs(), stepDeadlineMs: opts!.stepDeadlineMs! - 5_000 }
                : {}),
      seat: enfSeat.seat,
      fam: enfSeat.fam,
      model: enfSeat.api_model,
      max_tokens: Math.max(Number(enfSeat.max_tokens || 0), 8000),
      temperature: 0,
      cache_key: acxCacheKey1,
      conv_id: acxCacheKey1,
      messages: acxMsgs1,
    }),
    transports.llm.call({
      stage: stageTag,
      ...(callTimeoutMs() !== undefined
                ? { timeout_ms: callTimeoutMs(), stepDeadlineMs: opts!.stepDeadlineMs! - 5_000 }
                : {}),
      seat: acxCopy2Seat.seat,
      fam: acxCopy2Seat.fam,
      model: acxCopy2Seat.api_model,
      max_tokens: Math.max(Number(acxCopy2Seat.max_tokens || 0), 8000),
      temperature: acxDualFam ? 0 : 0.6,
      cache_key: acxCacheKey2,
      conv_id: acxCacheKey2,
      messages: acxMsgs2,
    }),
  ]);
  addedCosts.push(toCallCostEntry(stageTag, enfSeat.seat, enfSeat.api_model, r));
  addedCosts.push(toCallCostEntry(stageTag, acxCopy2Seat.seat, acxCopy2Seat.api_model, r2));

  const parsed = parseAssumeAndPressReply(r.text, r.normalized_finish_reason || r.finish_reason);
  const parsed2 = parseAssumeAndPressReply(r2.text, r2.normalized_finish_reason || r2.finish_reason);
  const acxRoundVals = assumesOnlyR2
    ? [cp.rounds.CR1, cp.rounds.DR1, cp.rounds.CR2, cp.rounds.DR2]
    : afterRound === 3
      ? [cp.rounds.CR1, cp.rounds.DR1, cp.rounds.CR2, cp.rounds.DR2, cp.rounds.CR3, cp.rounds.DR3]
      : Object.values(cp.rounds || {});
  const acxRoundsText = acxRoundVals.filter(Boolean).join('\n\n');
  let acxKjvMap = await buildPrePanelKjvMap(cp, `${r.text}\n${r2.text}`, transports);
  const acxBuildAnyPre = acxBuild as unknown as {
    presses?: Array<{ side?: string; n?: number; ref?: string; means?: string; words?: string }>;
  };
  const pressListPre = Array.isArray(acxBuildAnyPre.presses) ? acxBuildAnyPre.presses : [];

  // Wave AI (`WALL-15609` F1): 1 single batched warm-cache mechanical format retry for ONLY
  // E-ASSUME / E-PRESS items failing four-layer/cap validation (Copy 1 and Copy 2 independently).
  const c1RetryItems: Array<{ kind: 'E-ASSUME' | 'E-PRESS'; key: string; label: string; reason: string; linksOnly?: boolean }> = [];
  for (const af of parsed.assume_facts) {
    const chk = checkEnforcerLine(af.reason, 'E-ASSUME', acxRoundsText, acxKjvMap, {
      verdict: af.status,
      flaggedLine: af.fact,
    });
    if (!chk.ok) {
      c1RetryItems.push({
        kind: 'E-ASSUME',
        key: `${af.side}:${af.premise_num}:${af.fact_num}`,
        label: `ASSUME-CHECK ${af.side} PREMISE ${af.premise_num} FACT ${af.fact_num}`,
        reason: chk.reason,
        linksOnly: chk.linksOnly,
      });
    }
  }
  for (const pc of parsed.press_checks) {
    if (String(pc.status || '') === 'NO READ') continue;
    const refStr = String(pc.ref || '').trim();
    const matchingPress = pressListPre.find(
      p =>
        String(p.side || '').toUpperCase() === String(pc.side || '').toUpperCase() &&
        Number(p.n) === Number(pc.premise_num),
    );
    const chk = checkEnforcerLine(String(pc.reason || ''), 'E-PRESS', acxRoundsText, acxKjvMap, {
      verdict: String(pc.status || ''),
      flaggedLine: `${refStr} ${matchingPress?.means || ''}`,
    });
    if (!chk.ok) {
      c1RetryItems.push({
        kind: 'E-PRESS',
        key: `${String(pc.side).toUpperCase()}:${String(pc.premise_num)}:${refStr.toLowerCase()}`,
        label: `PRESS-CHECK ${String(pc.side)} PREMISE ${String(pc.premise_num)} ${refStr}`,
        reason: chk.reason,
        linksOnly: chk.linksOnly,
      });
    }
  }
  const c2RetryItems: Array<{ kind: 'E-ASSUME' | 'E-PRESS'; key: string; label: string; reason: string; linksOnly?: boolean }> = [];
  for (const af2 of parsed2.assume_facts) {
    const chk2 = checkEnforcerLine(af2.reason, 'E-ASSUME', acxRoundsText, acxKjvMap, {
      verdict: af2.status,
      flaggedLine: af2.fact,
    });
    if (!chk2.ok) {
      c2RetryItems.push({
        kind: 'E-ASSUME',
        key: `${af2.side}:${af2.premise_num}:${af2.fact_num}`,
        label: `ASSUME-CHECK ${af2.side} PREMISE ${af2.premise_num} FACT ${af2.fact_num}`,
        reason: chk2.reason,
        linksOnly: chk2.linksOnly,
      });
    }
  }
  for (const pc2 of parsed2.press_checks) {
    const refStr = String(pc2.ref || '');
    const matchingPress = pressListPre.find(
      p =>
        String(p.side || '').toUpperCase() === String(pc2.side || '').toUpperCase() &&
        Number(p.n) === Number(pc2.premise_num),
    );
    const chk2 = checkEnforcerLine(String(pc2.reason || ''), 'E-PRESS', acxRoundsText, acxKjvMap, {
      verdict: String(pc2.status || ''),
      flaggedLine: `${refStr} ${matchingPress?.means || ''}`,
    });
    if (!chk2.ok) {
      c2RetryItems.push({
        kind: 'E-PRESS',
        key: `${String(pc2.side).toUpperCase()}:${String(pc2.premise_num)}:${refStr.toLowerCase()}`,
        label: `PRESS-CHECK ${String(pc2.side)} PREMISE ${String(pc2.premise_num)} ${refStr}`,
        reason: chk2.reason,
        linksOnly: chk2.linksOnly,
      });
    }
  }

  // Where only a link was missing, the verdict of the first reply stands: a second reply that changes it is not taken.
  const verdictKept = (items: typeof c1RetryItems, kind: 'E-ASSUME' | 'E-PRESS', key: string, before: unknown, after: unknown): boolean =>
    before === after || !items.some(x => x.linksOnly && x.kind === kind && x.key === key);

  if (c1RetryItems.length > 0 || c2RetryItems.length > 0) {
    const buildAcxRetryMsg = (items: Array<{ label: string; reason: string }>) =>
      'MECHANICAL ENFORCER FORMAT RETRY (WALL-15609 F1): Fix these violations. Do not change a grade over a length or verse-count cap. ' +
      'Keep your substantive STATED / NOT STATED / INFERRED ACT / FOOTED / NOT FOOTED verdict unchanged; fix ONLY the validator error(s) listed below ([L1] one KJV verse quoted verbatim | [L2] Hebrew/Greek & Strong\'s when at issue | [L3] MAX 6 verses.' +
      enforcerLinksRetryClause() +
      ' | L4 field length MAX is 130 char.) and reply ONLY with those corrected ASSUME-CHECK / PRESS-CHECK line(s):\n\n' +
      items.map(it => `- ${it.label}: ${it.reason}`).join('\n');

    const [retry1Res, retry2Res] = await Promise.all([
      c1RetryItems.length > 0 && retryTimeLeft()
        ? transports.llm
            .call({
              stage: `${stageTag}_FORMAT_RETRY`,
              ...(callTimeoutMs() !== undefined
                ? { timeout_ms: callTimeoutMs(), stepDeadlineMs: opts!.stepDeadlineMs! - 5_000 }
                : {}),
              seat: enfSeat.seat,
              fam: enfSeat.fam,
              model: enfSeat.api_model,
              max_tokens: Math.max(Number(enfSeat.max_tokens || 0), 8000),
              temperature: 0,
              cache_key: acxCacheKey1,
              conv_id: acxCacheKey1,
              messages: [
                ...acxMsgs1,
                { role: 'assistant', content: r.text },
                { role: 'user', content: buildAcxRetryMsg(c1RetryItems) },
              ],
            })
            .catch(() => null)
        : Promise.resolve(null),
      c2RetryItems.length > 0 && retryTimeLeft()
        ? transports.llm
            .call({
              stage: `${stageTag}_COPY2_FORMAT_RETRY`,
              ...(callTimeoutMs() !== undefined
                ? { timeout_ms: callTimeoutMs(), stepDeadlineMs: opts!.stepDeadlineMs! - 5_000 }
                : {}),
              seat: acxCopy2Seat.seat,
              fam: acxCopy2Seat.fam,
              model: acxCopy2Seat.api_model,
              max_tokens: Math.max(Number(acxCopy2Seat.max_tokens || 0), 8000),
              temperature: acxDualFam ? 0 : 0.6,
              cache_key: acxCacheKey2,
              conv_id: acxCacheKey2,
              messages: [
                ...acxMsgs2,
                { role: 'assistant', content: r2.text },
                { role: 'user', content: buildAcxRetryMsg(c2RetryItems) },
              ],
            })
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    const retryTexts: string[] = [];
    if (retry1Res) {
      addedCosts.push(toCallCostEntry(`${stageTag}_FORMAT_RETRY`, enfSeat.seat, enfSeat.api_model, retry1Res));
      if (retry1Res.text.trim()) retryTexts.push(retry1Res.text);
    }
    if (retry2Res) {
      addedCosts.push(
        toCallCostEntry(`${stageTag}_COPY2_FORMAT_RETRY`, acxCopy2Seat.seat, acxCopy2Seat.api_model, retry2Res),
      );
      if (retry2Res.text.trim()) retryTexts.push(retry2Res.text);
    }
    if (retryTexts.length > 0) {
      acxKjvMap = await buildPrePanelKjvMap(cp, `${r.text}\n${r2.text}\n${retryTexts.join('\n')}`, transports);
    }
    if (retry1Res && retry1Res.text.trim()) {
      const rp1 = parseAssumeAndPressReply(retry1Res.text, retry1Res.normalized_finish_reason || retry1Res.finish_reason);
      let c1Recovered = 0;
      const retryAssumeByKey = new Map(rp1.assume_facts.map(af => [`${af.side}:${af.premise_num}:${af.fact_num}`, af]));
      const c1FailedAssumeKeys = new Set(c1RetryItems.filter(x => x.kind === 'E-ASSUME').map(x => x.key));
      for (let i = 0; i < parsed.assume_facts.length; i++) {
        const cur = parsed.assume_facts[i];
        const k = `${cur.side}:${cur.premise_num}:${cur.fact_num}`;
        if (!c1FailedAssumeKeys.has(k)) continue;
        const rep = retryAssumeByKey.get(k);
        if (!rep) continue;
        const rChk = checkEnforcerLine(rep.reason, 'E-ASSUME', acxRoundsText, acxKjvMap, {
          verdict: rep.status,
          flaggedLine: rep.fact,
        });
        if (rChk.ok && verdictKept(c1RetryItems, 'E-ASSUME', k, cur.status, rep.status)) {
          parsed.assume_facts[i] = rep;
          c1Recovered++;
        }
      }
      const retryPressByKey = new Map(
        rp1.press_checks.map(pc => [
          `${String(pc.side).toUpperCase()}:${String(pc.premise_num)}:${String(pc.ref || '').trim().toLowerCase()}`,
          pc,
        ]),
      );
      const c1FailedPressKeys = new Set(c1RetryItems.filter(x => x.kind === 'E-PRESS').map(x => x.key));
      for (let i = 0; i < parsed.press_checks.length; i++) {
        const cur = parsed.press_checks[i];
        const refStr = String(cur.ref || '').trim();
        const k = `${String(cur.side).toUpperCase()}:${String(cur.premise_num)}:${refStr.toLowerCase()}`;
        if (!c1FailedPressKeys.has(k)) continue;
        const rep = retryPressByKey.get(k);
        if (!rep || String(rep.status || '') === 'NO READ') continue;
        const matchingPress = pressListPre.find(
          p =>
            String(p.side || '').toUpperCase() === String(rep.side || '').toUpperCase() &&
            Number(p.n) === Number(rep.premise_num),
        );
        const rChk = checkEnforcerLine(String(rep.reason || ''), 'E-PRESS', acxRoundsText, acxKjvMap, {
          verdict: String(rep.status || ''),
          flaggedLine: `${refStr} ${matchingPress?.means || ''}`,
        });
        if (rChk.ok && verdictKept(c1RetryItems, 'E-PRESS', k, cur.status, rep.status)) {
          parsed.press_checks[i] = rep;
          c1Recovered++;
        }
      }
      addedLogs.push({
        run_token: cp.run_token,
        seat: 'assumption check',
        kind: 'enforcer_check',
        rule: 'E-ASSUME-FORMAT-RETRY',
        item: c1RetryItems.map(x => x.key).join(','),
        prompt_sent: buildAcxRetryMsg(c1RetryItems),
        full_reply: retry1Res.text,
        cure_status: 'RECORD-ONLY',
        cure_reason: `ENFORCER FORMAT RETRY (${stageTag}): attempted=${c1RetryItems.length} recovered=${c1Recovered}`,
      });
    }
    if (retry2Res && retry2Res.text.trim()) {
      const rp2 = parseAssumeAndPressReply(retry2Res.text, retry2Res.normalized_finish_reason || retry2Res.finish_reason);
      const retry2ByKey = new Map(rp2.assume_facts.map(af => [`${af.side}:${af.premise_num}:${af.fact_num}`, af]));
      const c2FailedAssumeKeys = new Set(c2RetryItems.filter(x => x.kind === 'E-ASSUME').map(x => x.key));
      let c2Recovered = 0;
      for (let i = 0; i < parsed2.assume_facts.length; i++) {
        const cur = parsed2.assume_facts[i];
        const k = `${cur.side}:${cur.premise_num}:${cur.fact_num}`;
        if (!c2FailedAssumeKeys.has(k)) continue;
        const rep = retry2ByKey.get(k);
        if (!rep) continue;
        const rChk2 = checkEnforcerLine(rep.reason, 'E-ASSUME', acxRoundsText, acxKjvMap, {
          verdict: rep.status,
          flaggedLine: rep.fact,
        });
        if (rChk2.ok && verdictKept(c2RetryItems, 'E-ASSUME', k, cur.status, rep.status)) {
          parsed2.assume_facts[i] = rep;
          c2Recovered++;
        }
      }
      const retry2PressByKey = new Map(
        rp2.press_checks.map(pc => [`${String(pc.side).toUpperCase()}:${String(pc.premise_num)}:${String(pc.ref || '').toLowerCase()}`, pc]),
      );
      const c2FailedPressKeys = new Set(c2RetryItems.filter(x => x.kind === 'E-PRESS').map(x => x.key));
      for (let i = 0; i < parsed2.press_checks.length; i++) {
        const cur = parsed2.press_checks[i];
        const k = `${String(cur.side).toUpperCase()}:${String(cur.premise_num)}:${String(cur.ref || '').toLowerCase()}`;
        if (!c2FailedPressKeys.has(k)) continue;
        const rep = retry2PressByKey.get(k);
        if (!rep) continue;
        const matchingPress = pressListPre.find(
          p =>
            String(p.side || '').toUpperCase() === String(rep.side || '').toUpperCase() &&
            Number(p.n) === Number(rep.premise_num),
        );
        const rChk2 = checkEnforcerLine(String(rep.reason || ''), 'E-PRESS', acxRoundsText, acxKjvMap, {
          verdict: String(rep.status || ''),
          flaggedLine: `${String(rep.ref || '')} ${matchingPress?.means || ''}`,
        });
        if (rChk2.ok && verdictKept(c2RetryItems, 'E-PRESS', k, cur.status, rep.status)) {
          parsed2.press_checks[i] = rep;
          c2Recovered++;
        }
      }
      addedLogs.push({
        run_token: cp.run_token,
        seat: 'assumption check',
        kind: 'enforcer_check',
        rule: 'E-ASSUME-FORMAT-RETRY',
        item: c2RetryItems.map(x => `${x.key}:c2`).join(','),
        prompt_sent: buildAcxRetryMsg(c2RetryItems),
        full_reply: retry2Res.text,
        cure_status: 'RECORD-ONLY',
        cure_reason: `ENFORCER FORMAT RETRY (${stageTag}_COPY2): attempted=${c2RetryItems.length} recovered=${c2Recovered}`,
      });
    }
  }

  const copy1ValidNotStatedKeys = new Set<string>();
  const copy2ValidNotStatedKeys = new Set<string>();
  for (const af2 of parsed2.assume_facts) {
    if (af2.status !== 'NOT STATED') continue;
    const chk2 = checkEnforcerLine(af2.reason, 'E-ASSUME', acxRoundsText, acxKjvMap, {
      verdict: af2.status,
      flaggedLine: af2.fact,
    });
    if (chk2.ok) {
      copy2ValidNotStatedKeys.add(`${af2.side}:${af2.premise_num}:${af2.fact_num}`);
    }
  }

  if (parsed.assume_facts.length > 0) {
    parsed.assume_facts.forEach((af, idx) => {
      const chk1 = checkEnforcerLine(af.reason, 'E-ASSUME', acxRoundsText, acxKjvMap, {
        verdict: af.status,
        flaggedLine: af.fact,
      });
      if (chk1.ok && af.status === 'NOT STATED') {
        copy1ValidNotStatedKeys.add(`${af.side}:${af.premise_num}:${af.fact_num}`);
      }
      addedLogs.push({
        run_token: cp.run_token,
        seat: 'assumption check',
        kind: 'enforcer_check',
        rule: 'E-ASSUME',
        item: `${af.side} P${af.premise_num} F${af.fact_num}`,
        flagged_line: af.fact,
        response_line: af.raw_line,
        cure_status: !chk1.ok
          ? 'HELD'
          : cp.flags.assume_enforce
            ? af.status
            : 'RECORD-ONLY',
        cure_reason: !chk1.ok
          ? `ENFORCER HELD (E-4L E-ASSUME): ${chk1.reason} -- ${af.status} -- ${af.reason}`
          : `${af.status} -- ${af.reason}${cp.flags.assume_enforce ? ' (ENFORCED pkgACX)' : ' (RECORD-ONLY TRIAL)'}`,
        full_reply: idx === 0 ? r.text : null,
      });
    });
  } else {
    addedLogs.push({
      run_token: cp.run_token,
      seat: 'assumption check',
      kind: 'enforcer_check',
      rule: 'E-ASSUME',
      item: cp.flags.assume_enforce ? 'ITEM (ENFORCED)' : 'ITEM (TRIAL)',
      cure_status: 'RECORD-ONLY',
      cure_reason: cp.flags.assume_enforce ? 'ENFORCED (pkgACX)' : 'RECORD-ONLY TRIAL (Rev 45 Trim D-d2)',
      full_reply: r.text,
    });
  }

  const consensusNotStated = parsed.assume_facts
    .filter(af => {
      if (af.status !== 'NOT STATED') return false;
      const key = `${String(af.side || '').toUpperCase()}:${String(af.premise_num ?? '')}:${String(af.fact_num ?? '')}`;
      return copy1ValidNotStatedKeys.has(key) && copy2ValidNotStatedKeys.has(key);
    })
    .map(af => ({
      side: af.side,
      premise_num: af.premise_num,
      fact_num: af.fact_num,
      fact: af.fact,
      reason: af.reason,
    }));

  const acxBuildAny = acxBuild as unknown as {
    prem?: Array<{ side?: string; n?: number; r2?: boolean }>;
    presses?: Array<{ side?: string; n?: number; ref?: string; means?: string; words?: string }>;
    press_vq?: string[];
  };
  const r2PremSet = new Set<string>(
    (acxBuildAny.prem || [])
      .filter(pm => pm && pm.r2 === true)
      .map(pm => `${String(pm.side || '').toUpperCase()}:${String(pm.n ?? '')}`),
  );
  const filteredBothNotStated = assumesOnlyR2
    ? consensusNotStated
    : consensusNotStated.filter(
        f => !r2PremSet.has(`${String(f.side || '').toUpperCase()}:${String(f.premise_num ?? '')}`),
      );
  const pressVqList: string[] = Array.isArray(acxBuildAny.press_vq) ? acxBuildAny.press_vq : [];
  const vp4nq = (s: string) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9' ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const vqs = pressVqList.map(s => ` ${vp4nq(s)} `);
  const acrHas = (arr: string[], q: string): boolean => {
    const pts = String(q || '')
      .split(/(?:\.\.\.|\u2026)/)
      .map(vp4nq)
      .filter(Boolean);
    return (
      pts.length > 0 &&
      arr.some(h => {
        let pos = 0;
        for (const pt of pts) {
          const idx = h.indexOf(` ${pt} `, pos);
          if (idx < 0) return false;
          pos = idx + pt.length + 1;
        }
        return true;
      })
    );
  };
  const vp4CodeMatches = (means: string, vqArr: string[]): boolean => {
    const vqNorm = vqArr.map(vp4nq).join(' ');
    const quotes = [...String(means || '').matchAll(/["\u201c]([^"\u201d]{4,120})["\u201d]/g)].map(m => m[1]);
    if (quotes.length) return quotes.some(q => acrHas(vqs, q));
    const words = vp4nq(means)
      .split(' ')
      .filter(w => w.length >= 4);
    return words.length > 0 && words.some(w => vqNorm.includes(w));
  };
  const pressList = Array.isArray(acxBuildAny.presses) ? acxBuildAny.presses : [];
  for (const pc of parsed.press_checks) {
    const refStr = String(pc.ref || '').trim();
    const reasonStr = String(pc.reason || '');
    const matchingPress = pressList.find(
      p =>
        String(p.side || '').toUpperCase() === String(pc.side || '').toUpperCase() &&
        Number(p.n) === Number(pc.premise_num),
    );
    const reasonQuotes = [...reasonStr.matchAll(/["\u201c]([^"\u201d]{4,160})["\u201d]/g)].map(m => m[1]);
    const quoteInVq = reasonQuotes.length > 0 && reasonQuotes.some(q => acrHas(vqs, q));
    const meansInVq = matchingPress?.means ? vp4CodeMatches(matchingPress.means, pressVqList) : false;
    const pressVqOk = quoteInVq || meansInVq || String(pc.status || '') === 'NO READ';
    pc.press_vq = pressVqOk;
    const pressChk =
      String(pc.status || '') !== 'NO READ'
        ? checkEnforcerLine(reasonStr, 'E-PRESS', acxRoundsText, acxKjvMap, {
            verdict: String(pc.status || ''),
            flaggedLine: `${refStr} ${matchingPress?.means || ''}`,
          })
        : { ok: true, reason: '' };
    if (!pressChk.ok) {
      pc.status = 'HELD';
    }
    addedLogs.push({
      run_token: cp.run_token,
      seat: 'assumption check',
      kind: 'enforcer_check',
      rule: 'E-PRESS',
      item: `${String(pc.side)} P${String(pc.premise_num)} ${refStr}`,
      cure_status: String(pc.status),
      cure_reason: !pressChk.ok
        ? `ENFORCER HELD (E-4L E-PRESS): ${pressChk.reason} -- ${reasonStr}`
        : `${reasonStr}${pressVqOk ? '' : ' [ASK 532 press_vq: quoted/means words not found in press_vq]'}`,
    });
  }

  return {
    assume_check: {
      skipped: false,
      advisory_only: !cp.flags.assume_enforce,
      both_not_stated: filteredBothNotStated,
      press_checks: parsed.press_checks,
      m524_vq: pressVqList,
    },
    notStatedLines: filteredBothNotStated.map(f => `${f.side}: ${f.fact}`),
    addedCosts,
    addedLogs,
  };
}

/**
 * Draft 11 Part Three #11 (Items 7 & 8):
 * - After Round 2 (`afterRound === 2`): runs short `ASSUME_CHECK` (`assumes_only_r2: true`)
 *   through the shared `executeFullAssumeCheck` helper and returns dual-agreed `NOT STATED` lines.
 * - After Round 3 (`afterRound === 3`): runs FULL `ASSUME_CHECK` over Rounds 1..3 through the
 *   EXACT SAME `executeFullAssumeCheck` helper (including four-layer checks, format retries, and
 *   `enforcer_log`/`acx_log` rows) and stores `cp.assume_check` for `$0` reuse after Round 4.
 * - Wrapped in `try/catch` (Item 7) so a provider error never crashes the debate into `FAILED`.
 */
export async function runEarlyAssumeCheckForPhase2(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  afterRound: 2 | 3,
  stepDeadlineMs?: number,
): Promise<{ cp: DebateCheckpoint; notStatedLines: string[]; warning?: string }> {
  try {
    const res = await executeFullAssumeCheck(cp, transports, { afterRound, stepDeadlineMs });
    const mergedCosts = [...cp.call_costs, ...res.addedCosts];
    if (afterRound === 3) {
      const prevState = defaultEnforcerState(cp);
      return {
        cp: {
          ...cp,
          assume_check: res.assume_check,
          enforcer_state: {
            ...prevState,
            acx_log: [...prevState.acx_log, ...res.addedLogs],
            press_checks: res.assume_check.press_checks,
            m524_vq: res.assume_check.m524_vq,
          },
          enforcer_log: [...cp.enforcer_log, ...res.addedLogs],
          call_costs: mergedCosts,
          enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
        },
        notStatedLines: res.notStatedLines,
      };
    }
    return {
      cp: {
        ...cp,
        enforcer_log: [...cp.enforcer_log, ...res.addedLogs],
        call_costs: mergedCosts,
        enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
      },
      notStatedLines: res.notStatedLines,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      cp,
      notStatedLines: [],
      warning: `Early ASSUME_CHECK after Round ${afterRound} failed safely (caught): ${msg}`,
    };
  }
}

export async function stagePrePanelAssumeAndSyn(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const enfSeat = cp.seats?.enforcer;
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const prevState = defaultEnforcerState(cp);
  const acxLog: EnforcerLogEntry[] = [...prevState.acx_log];
  const synClaimsMeta = extractSynthesisGiveGroundClaimsWithMeta(cp.synthesis, cp.rounds);
  const synClaims = synClaimsMeta.items;

  const [acxResult, synLogs] = await Promise.all([
    (async () => {
      // Draft 11 Part Three #11 + Item 8: if full ASSUME_CHECK already executed after Round 3
      // via the shared `executeFullAssumeCheck` helper, reuse its stored result directly at $0.
      if (cp.assume_check && !cp.assume_check.skipped) {
        return cp.assume_check;
      }
      const res = await executeFullAssumeCheck(cp, transports, { afterRound: 4 });
      newCosts.push(...res.addedCosts);
      newLogs.push(...res.addedLogs);
      acxLog.push(...res.addedLogs);
      return res.assume_check;
    })(),
    (async (): Promise<EnforcerLogEntry[]> => {
      const nowIso = new Date().toISOString();
      if (!cp.synthesis || !cp.synthesis.trim()) return [];
      if (synClaims.length === 0 || !enfSeat) {
        return [
          {
            run_token: cp.run_token,
            seat: 'synthesis',
            seat_role: 'synthesis',
            judge_model: cp.seats?.synthesis?.api_model || null,
            kind: 'enforcer_check',
            rule: 'E-SYN',
            item: 'SYNTHESIS_CHECK',
            cure_status: 'RECORD-ONLY',
            cure_reason:
              synClaims.length === 0
                ? '0 give-ground attribution claims in synthesis; deterministic synthesis check clean'
                : 'no enforcer seat configured for E-SYN check',
            at: nowIso,
          },
        ];
      }
      const itemsText = synClaims
        .map(
          c =>
            `ITEM ${c.id.split('.')[0]} (E-SYN, synthesis claim about ${c.side.toLowerCase()}):\n` +
            `THE SENTENCE: ${c.sentence}\n` +
            `THAT SIDE'S OWN SENTENCES THAT GIVE GROUND:\n${c.own_give_ground}\n` +
            `ANSWER ID: ${c.id}`,
        )
        .join('\n\n');
      // Wave AK (`W-AK-2`, `BUG-R32-2`): build `SYNTHESIS_ENFORCER` system prefix via
      // `buildEnforcerSystemPrefix(cp.rounds)` on the shared `judge_enforcer` warm-cache key
      // so `sol62` has full KJV verse text from the rounds in context (`85939-85941`) and hits warm cache.
      const synCacheKey = `${cp.run_token}:judge_enforcer:${enfSeat.seat}`;
      const synSysPrompt = buildEnforcerSystemPrefix(cp.rounds, getPhase2CommitmentFlagsForRoundsCp(cp));
      const synBaseMsgs = injectEnforcerPostureTurns(
        [
          { role: 'system', content: synSysPrompt },
          { role: 'user', content: `${getESynRules()}${enforcerLinksForm()}\n\n${itemsText}` },
        ],
        cp.enforcer_posture_exchanges?.[enfSeat.seat],
      );
      const synRes = await transports.llm.call({
        stage: 'SYNTHESIS_ENFORCER',
        seat: enfSeat.seat,
        fam: enfSeat.fam,
        model: enfSeat.api_model,
        max_tokens: Math.max(Number(enfSeat.max_tokens || 0), 4000),
        temperature: 0,
        cache_key: synCacheKey,
        conv_id: synCacheKey,
        messages: synBaseMsgs,
      });
      newCosts.push(toCallCostEntry('SYNTHESIS_ENFORCER', enfSeat.seat, enfSeat.api_model, synRes));
      const metas: EnforcerItemMeta[] = synClaims.map(c => ({
        id: c.id,
        seat: 'synthesis',
        rule: 'E-SYN',
      }));
      const parsedSyn = parseEs2Replies(
        [{ ids: metas }],
        [{ choices: [{ message: { content: synRes.text } }] }],
      );
      // Wave AA (`OP-ENF-ACK`): check every E-SYN claim for explicit AGREE/DISAGREE + grounded statement
      // (>= 12 chars & >= 3 words). If any claim is omitted, answered NO ANSWER, or lacks grounding, run
      // 1 bounded targeted retry for ONLY those claims, and log any still-unacknowledged claim as UNACKNOWLEDGED.
      const isGroundedSynWhy = (why: string | null | undefined): boolean => {
        const w = String(why || '').trim();
        return w.length >= 6 && !/^(?:ok|yes|no|none|n\/a|skip|skipped|blank|no\s+answer|-+)$/i.test(w);
      };
      const mergedV2: Record<string, { v: string; right: string | null; why: string }> = { ...parsedSyn.v2 };
      const synRoundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
      let synKjvMap = await buildPrePanelKjvMap(cp, synRes.text, transports);
      const synRetrySpec: Array<{ claim: (typeof synClaims)[number]; reason: string; isFormat: boolean; linksOnly?: boolean }> = [];
      for (const c of synClaims) {
        const h = mergedV2[c.id];
        if (!h || h.v === 'NO ANSWER' || !isGroundedSynWhy(h.why)) {
          synRetrySpec.push({ claim: c, reason: 'omitted / NO ANSWER / ungrounded', isFormat: false });
          continue;
        }
        const firstChk = checkEnforcerLine(h.why, 'E-SYN', synRoundsText, synKjvMap, {
          verdict: h.v,
          flaggedLine: c.sentence,
          allowNoVerse: true,
        });
        if (!firstChk.ok) {
          synRetrySpec.push({ claim: c, reason: firstChk.reason, isFormat: true, linksOnly: firstChk.linksOnly });
        }
      }
      let synFullReply = synRes.text;
      const synTelemetryLogs: EnforcerLogEntry[] = [];
      if (synClaimsMeta.truncatedCount > 0) {
        synTelemetryLogs.push({
          run_token: cp.run_token,
          seat: 'synthesis',
          seat_role: 'synthesis',
          judge_model: cp.seats?.synthesis?.api_model || null,
          kind: 'enforcer_check',
          rule: 'E-SYN-CAP-WARNING',
          item: 'SYNTHESIS_CAP_TRUNCATED',
          cure_status: 'RECORD-ONLY',
          cure_reason: `E-SYN cap notice: extractor hit cap=${synClaimsMeta.cap}; ${synClaimsMeta.truncatedCount} additional give-ground claim(s) were not queued`,
          at: nowIso,
        });
      }
      if (synRetrySpec.length > 0) {
        const hasFormatFailures = synRetrySpec.some(s => s.isFormat);
        const retryItemsText = synRetrySpec
          .map(
            ({ claim: c, reason }) =>
              `ITEM ${c.id.split('.')[0]} (E-SYN, synthesis claim about ${c.side.toLowerCase()}):\n` +
              `THE SENTENCE: ${c.sentence}\n` +
              `THAT SIDE'S OWN SENTENCES THAT GIVE GROUND:\n${c.own_give_ground}\n` +
              `VALIDATOR ERROR TO FIX: ${reason}\n` +
              `ANSWER ID: ${c.id}`,
          )
          .join('\n\n');
        const synRetryUserContent =
          `${getESynRules()}${enforcerLinksForm()}\n\nMANDATORY ACKNOWLEDGMENT / FORMAT RETRY (OP-ENF-ACK / WALL-15609 F1): Fix these violations. Do not change a grade over a length or verse-count cap. Fix ONLY the omitted or four-layer/cap validator error(s) listed on the item(s) below ([L1] one KJV verse quoted verbatim | ${readersLayersRuleEnabled() ? ENFORCER_L2_SPEC_LINE : "[L2] Hebrew/Greek & Strong's when at issue"} | [L3] MAX 6 verses.${enforcerLinksRetryClause()} | L4 field length MAX is 130 char.). Answer EVERY listed id with AGREE or DISAGREE:\n\n${retryItemsText}`;
        try {
          const synRetryRes = await transports.llm.call({
            stage: 'SYNTHESIS_ENFORCER_RETRY',
            seat: enfSeat.seat,
            fam: enfSeat.fam,
            model: enfSeat.api_model,
            max_tokens: Math.max(Number(enfSeat.max_tokens || 0), 4000),
            temperature: 0,
            cache_key: synCacheKey,
            conv_id: synCacheKey,
            messages: [
              ...synBaseMsgs,
              { role: 'assistant', content: synRes.text },
              { role: 'user', content: synRetryUserContent },
            ],
          });
          newCosts.push(toCallCostEntry('SYNTHESIS_ENFORCER_RETRY', enfSeat.seat, enfSeat.api_model, synRetryRes));
          synFullReply = `${synRes.text}\n\n[E-SYN RETRY]\n${synRetryRes.text}`;
          synKjvMap = await buildPrePanelKjvMap(cp, synFullReply, transports);
          const retryParsed = parseEs2Replies(
            [
              {
                ids: synRetrySpec.map(({ claim: c }) => ({ id: c.id, seat: 'synthesis', rule: 'E-SYN' })),
              },
            ],
            [{ choices: [{ message: { content: synRetryRes.text } }] }],
          );
          let formatRecovered = 0;
          for (const { claim: c, isFormat, linksOnly } of synRetrySpec) {
            const rh = retryParsed.v2[c.id];
            if (!rh || rh.v === 'NO ANSWER' || !isGroundedSynWhy(rh.why)) continue;
            if (!isFormat) {
              mergedV2[c.id] = rh;
            } else {
              const rChk = checkEnforcerLine(rh.why, 'E-SYN', synRoundsText, synKjvMap, {
                verdict: rh.v,
                flaggedLine: c.sentence,
                allowNoVerse: true,
              });
              if (rChk.ok && !(linksOnly && rh.v !== mergedV2[c.id]?.v)) {
                mergedV2[c.id] = rh;
                formatRecovered++;
              }
            }
          }
          if (hasFormatFailures) {
            const fmtItems = synRetrySpec.filter(s => s.isFormat);
            synTelemetryLogs.push({
              run_token: cp.run_token,
              seat: 'synthesis',
              seat_role: 'synthesis',
              judge_model: cp.seats?.synthesis?.api_model || null,
              kind: 'enforcer_check',
              rule: 'E-SYN-FORMAT-RETRY',
              item: fmtItems.map(s => s.claim.id).join(','),
              prompt_sent: synRetryUserContent,
              full_reply: synRetryRes.text,
              cure_status: 'RECORD-ONLY',
              cure_reason: `ENFORCER FORMAT RETRY (E-SYN): attempted=${fmtItems.length} recovered=${formatRecovered}`,
              at: nowIso,
            });
          }
        } catch {
          // Bounded retry failed; fall through and log UNACKNOWLEDGED / HELD below
        }
      }
      return [
        ...synClaims.map((c, idx) => {
          const hit = mergedV2[c.id];
          const isUnack = !hit || hit.v === 'NO ANSWER' || !isGroundedSynWhy(hit.why);
          const synChk =
            !isUnack && hit
              ? checkEnforcerLine(hit.why, 'E-SYN', synRoundsText, synKjvMap, {
                  verdict: hit.v,
                  flaggedLine: c.sentence,
                  allowNoVerse: true,
                })
              : null;
          const synHeld = Boolean(synChk && !synChk.ok);
          return {
            run_token: cp.run_token,
            seat: 'synthesis',
            seat_role: 'synthesis',
            judge_model: cp.seats?.synthesis?.api_model || null,
            kind: 'enforcer_check' as const,
            rule: 'E-SYN',
            item: `SYNTHESIS ${c.side.toLowerCase()} ${c.verb} (${c.id})`,
            flagged_line: c.sentence,
            response_line: hit ? `${c.id} -- ${hit.v} -- RIGHT: ${hit.right || 'TRUE'} -- ${hit.why}` : null,
            full_reply: idx === 0 ? synFullReply : null,
            cure_status: isUnack
              ? 'UNACKNOWLEDGED'
              : synHeld
                ? 'HELD'
                : hit.v === 'DISAGREE'
                  ? 'RECORD-ONLY'
                  : 'CURED',
            cure_reason: isUnack
              ? 'UNACKNOWLEDGED (OP-ENF-ACK): E-SYN enforcer omitted this item, wrote NO ANSWER, or gave a blank/under-grounded statement after 1 bounded retry'
              : synHeld && synChk
                ? `ENFORCER HELD (E-4L E-SYN): ${synChk.reason} -- ${hit.v}${hit.right ? ` (RIGHT: ${hit.right})` : ''} -- ${hit.why}`
                : `${hit.v}${hit.right ? ` (RIGHT: ${hit.right})` : ''} -- ${hit.why}`,
            at: nowIso,
          };
        }),
        ...synTelemetryLogs,
      ];
    })(),
  ]);

  for (const sl of synLogs) newLogs.push(sl);

  return {
    ...cp,
    assume_check: acxResult,
    enforcer_state: {
      ...prevState,
      acx_log: acxLog,
      press_checks: acxResult.press_checks || [],
      m524_vq: acxResult.m524_vq || [],
    },
    call_costs: newCosts,
    enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    enforcer_log: newLogs,
    stage_cursor: 'PRE_PANEL_CLOSE_DEF' as StageId,
  };
}

/**
 * Wave C Stage 9b (`PRE_PANEL_CLOSE_DEF`): runs dual-family Defender `Close Enforcer`
 * (`enforcer` copy 1 with `'2msg'` for OpenAI/non-Grok + `enforcer2` copy 2 with `'4msg'`
 * when `fam === 'grok'`), warming both prefix caches before `PRE_PANEL_CLOSE_CHAL`.
 * On skip (`cec_skip || !enfSeat`), records the skipped row and jumps straight to
 * `cp.flags.regrade ? 'PANEL_BUILD' : 'EARLY_SAVE'`.
 */
export async function stagePrePanelCloseDef(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const enfSeat = cp.seats?.enforcer;
  const cecGate = evaluateCloseEnforcerGate({
    close_enforcer_llm: cp.flags.close_enforcer_llm,
    run_token: cp.run_token,
  });

  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const prevState = defaultEnforcerState(cp);
  const cecLog: EnforcerLogEntry[] = [...prevState.cec_log];
  const postCloseStage: StageId = cp.flags.regrade
    ? isBadTestimonyDashboardEnabled(cp.request?.bad_testimony_dashboard)
      ? 'BAD_TESTIMONY_DASHBOARD'
      : 'PANEL_BUILD'
    : 'EARLY_SAVE';

  const hasDefClose = Boolean(String(cp.rounds.CR4 || '').trim());
  const hasChalClose = Boolean(String(cp.rounds.DR4 || '').trim());

  if (cecGate.cec_skip || !enfSeat || (!hasDefClose && !hasChalClose)) {
    const rec = buildCloseEnforcerSkippedRecord(
      cp.run_token,
      cecGate.cec_skip
        ? cecGate.why
        : !enfSeat
          ? 'no enforcer seat configured'
          : 'no closing rounds present',
    );
    for (const l of rec.cec_log) {
      const row: EnforcerLogEntry = {
        run_token: cp.run_token,
        seat: 'close enforcer',
        kind: 'enforcer_check',
        rule: l.rule,
        item: l.item,
        cure_status: l.cure_status,
        cure_reason: l.cure_reason,
      };
      newLogs.push(row);
      cecLog.push(row);
    }
    return {
      ...cp,
      close_enforcer: rec.cec,
      ...({ close_enforcer_partial: null } as Record<string, unknown>),
      enforcer_state: {
        ...prevState,
        cec_log: cecLog,
      },
      call_costs: newCosts,
      enforcer_log: newLogs,
      stage_cursor: postCloseStage,
    };
  }

  const enfSeat2 = cp.seats?.enforcer2 || null;
  const copy2Seat = enfSeat2 || enfSeat;
  const cands = harvestCloseEnforcerCandidates(cp.rounds);

  const defNarrowings = mergeErgoNarrowingsIntoText(
    harvestSideGrants([
      ['CR1', cp.rounds.CR1],
      ['CR2', cp.rounds.CR2],
      ['CR3', cp.rounds.CR3],
    ])
      .map(g => `[${g.round}] "${g.text}"`)
      .join('\n'),
    'DEFENDER',
    cp.mid_debate_grants,
  );
  const chalNarrowings = mergeErgoNarrowingsIntoText(
    harvestSideGrants([
      ['DR1', cp.rounds.DR1],
      ['DR2', cp.rounds.DR2],
      ['DR3', cp.rounds.DR3],
    ])
      .map(g => `[${g.round}] "${g.text}"`)
      .join('\n'),
    'CHALLENGER',
    cp.mid_debate_grants,
  );
  const defLinksList = parseDeclaredLinks(cp.rounds.CR1 || '', 'D')
    .map(l => `D${l.n}: ${l.text}`)
    .join('; ');
  const chalLinksList =
    challengerLinksForCloseEnforcer(cp.rounds) ||
    parseChallengerLinkBlocks(cp.rounds.DR3 || '')
      .map(b => b.head)
      .join('; ');

  const defCands = cands.filter(c => c.side === 'DEFENDER');

  const buildDefMsgsForSeat = (seatCfg: typeof enfSeat) => {
    const msgs = buildCloseEnforcerMessages({
      side: 'DEFENDER',
      rounds: cp.rounds,
      candidates: defCands,
      linksList: defLinksList || undefined,
      narrowingsText: defNarrowings || undefined,
      layout: closeEnforcerLayoutForSeat(seatCfg.fam, seatCfg.api_model),
    });
    const lastIdx = msgs.length - 1;
    if (lastIdx >= 0 && msgs[lastIdx].role === 'user') {
      msgs[lastIdx] = {
        ...msgs[lastIdx],
        content: `${msgs[lastIdx].content}${getCloseEnforcerFourLayerAppendix()}`,
      };
    }
    return injectEnforcerPostureTurns(
      injectEnforcerFourLayerCoreIntoMessages(msgs),
      cp.enforcer_posture_exchanges?.[seatCfg.seat],
    );
  };

  const runDefCopy = async (seatCfg: typeof enfSeat, isCopy2: boolean, temp: number) => {
    const tag = isCopy2 ? 'close_enforcer_c2' : 'close_enforcer';
    const cacheKey = `${cp.run_token}:${tag}:${seatCfg.seat}`;
    const maxTok = Math.max(Number(seatCfg.max_tokens || 0), 16000);
    return callCloseGroupWithRetry(
      transports,
      {
        stage: isCopy2 ? 'CLOSE_ENFORCER_COPY2' : 'CLOSE_ENFORCER',
        seat: seatCfg.seat,
        fam: seatCfg.fam,
        model: seatCfg.api_model,
        max_tokens: maxTok,
        temperature: temp,
        cache_key: cacheKey,
        conv_id: cacheKey,
        messages: buildDefMsgsForSeat(seatCfg),
      },
      newCosts,
    );
  };

  const [rDef1, rDef2] = await Promise.all([
    runDefCopy(enfSeat, false, 0),
    runDefCopy(copy2Seat, true, enfSeat2 ? 0 : 0.6),
  ]);

  newCosts.push(
    toCallCostEntry('CLOSE_ENFORCER', enfSeat.seat, enfSeat.api_model, rDef1),
    toCallCostEntry('CLOSE_ENFORCER_COPY2', copy2Seat.seat, copy2Seat.api_model, rDef2),
  );

  const partial: CloseEnforcerPartialState = {
    cands,
    def_r1_text: rDef1.text,
    def_r2_text: rDef2.text,
    def_narrowings: defNarrowings,
    chal_narrowings: chalNarrowings,
    def_links: defLinksList,
    chal_links: chalLinksList,
    model: enfSeat.api_model,
    model2: copy2Seat.api_model,
  };

  return {
    ...cp,
    // Wave C v2 (`WALL-14720 N6`): clear any stale prior `close_enforcer` (e.g. from an earlier
    // skipped run on regrade) when starting a fresh Close Enforcer pass into `close_enforcer_partial`.
    close_enforcer: null,
    ...({ close_enforcer_partial: partial as unknown as Record<string, unknown> } as Record<string, unknown>),
    call_costs: newCosts,
    enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    enforcer_log: newLogs,
    stage_cursor: 'PRE_PANEL_CLOSE_CHAL' as StageId,
  };
}

// Wave M (`#2494` Grok cache forensics): 15s settle window accommodates xAI async KV-cache
// replication on ~91k-token shared close-enforcer prefixes while keeping step latency ~195s / 720s.
export const DEFAULT_GROK_CLOSE_CHAL_SETTLE_DELAY_MS = 15_000;

/**
 * Wave C Stage 9c (`PRE_PANEL_CLOSE_CHAL`): runs dual-family Challenger `Close Enforcer`
 * (immediately hitting the warm prefix caches written by `PRE_PANEL_CLOSE_DEF`, using `'4msg'`
 * for `fam === 'grok'` and `'2msg'` otherwise; skipped when `!hasChalClose`), runs all 5
 * post-call filters + `pkgTWC` 2-of-2 consensus, clears `close_enforcer_partial`, and advances
 * to `cp.flags.regrade ? 'PANEL_BUILD' : 'EARLY_SAVE'`.
 */
export async function stagePrePanelCloseChal(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  opts?: { grokSettleDelayMs?: number; sleepFn?: (ms: number) => Promise<void> },
): Promise<DebateCheckpoint> {
  const postCloseStage: StageId = cp.flags.regrade
    ? isBadTestimonyDashboardEnabled(cp.request?.bad_testimony_dashboard)
      ? 'BAD_TESTIMONY_DASHBOARD'
      : 'PANEL_BUILD'
    : 'EARLY_SAVE';
  const enfSeat = cp.seats?.enforcer;
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const prevState = defaultEnforcerState(cp);
  const cecLog: EnforcerLogEntry[] = [...prevState.cec_log];

  const rawPartial = (cp as { close_enforcer_partial?: Record<string, unknown> | null }).close_enforcer_partial as
    | Partial<CloseEnforcerPartialState>
    | null
    | undefined;

  if ((!rawPartial && cp.close_enforcer?.skipped === true) || !enfSeat) {
    return {
      ...cp,
      ...({ close_enforcer_partial: null } as Record<string, unknown>),
      stage_cursor: postCloseStage,
    };
  }

  const enfSeat2 = cp.seats?.enforcer2 || null;
  const copy2Seat = enfSeat2 || enfSeat;

  const cands: CloseEnforcerCandidate[] = Array.isArray(rawPartial?.cands)
    ? (rawPartial!.cands as CloseEnforcerCandidate[])
    : harvestCloseEnforcerCandidates(cp.rounds);
  const defR1Text = String(rawPartial?.def_r1_text || '');
  const defR2Text = String(rawPartial?.def_r2_text || '');
  const defNarrowings =
    typeof rawPartial?.def_narrowings === 'string'
      ? rawPartial.def_narrowings
      : mergeErgoNarrowingsIntoText(
          harvestSideGrants([
            ['CR1', cp.rounds.CR1],
            ['CR2', cp.rounds.CR2],
            ['CR3', cp.rounds.CR3],
          ])
            .map(g => `[${g.round}] "${g.text}"`)
            .join('\n'),
          'DEFENDER',
          cp.mid_debate_grants,
        );
  const defLinksList =
    typeof rawPartial?.def_links === 'string'
      ? rawPartial.def_links
      : parseDeclaredLinks(cp.rounds.CR1 || '', 'D')
          .map(l => `D${l.n}: ${l.text}`)
          .join('; ');
  const chalNarrowings =
    typeof rawPartial?.chal_narrowings === 'string'
      ? rawPartial.chal_narrowings
      : mergeErgoNarrowingsIntoText(
          harvestSideGrants([
            ['DR1', cp.rounds.DR1],
            ['DR2', cp.rounds.DR2],
            ['DR3', cp.rounds.DR3],
          ])
            .map(g => `[${g.round}] "${g.text}"`)
            .join('\n'),
          'CHALLENGER',
          cp.mid_debate_grants,
        );
  const chalLinksList =
    typeof rawPartial?.chal_links === 'string'
      ? rawPartial.chal_links
      : challengerLinksForCloseEnforcer(cp.rounds) ||
        parseChallengerLinkBlocks(cp.rounds.DR3 || '')
          .map(b => b.head)
          .join('; ');

  const chalCands = cands.filter(c => c.side === 'CHALLENGER');
  const hasChalClose = Boolean(String(cp.rounds.DR4 || '').trim());

  let rChal1: Awaited<ReturnType<OrchestratorTransports['llm']['call']>> | null = null;
  let rChal2: Awaited<ReturnType<OrchestratorTransports['llm']['call']>> | null = null;

  if (hasChalClose) {
    const buildChalMsgsForSeat = (seatCfg: typeof enfSeat) => {
      const msgs = buildCloseEnforcerMessages({
        side: 'CHALLENGER',
        rounds: cp.rounds,
        candidates: chalCands,
        linksList: chalLinksList || undefined,
        narrowingsText: chalNarrowings || undefined,
        layout: closeEnforcerLayoutForSeat(seatCfg.fam, seatCfg.api_model),
      });
      const lastIdx = msgs.length - 1;
      if (lastIdx >= 0 && msgs[lastIdx].role === 'user') {
        msgs[lastIdx] = {
          ...msgs[lastIdx],
          content: `${msgs[lastIdx].content}${getCloseEnforcerFourLayerAppendix()}`,
        };
      }
      return injectEnforcerPostureTurns(
      injectEnforcerFourLayerCoreIntoMessages(msgs),
      cp.enforcer_posture_exchanges?.[seatCfg.seat],
    );
    };

    const grokSettleDelayMs =
      typeof opts?.grokSettleDelayMs === 'number'
        ? Math.max(0, opts.grokSettleDelayMs)
        : DEFAULT_GROK_CLOSE_CHAL_SETTLE_DELAY_MS;
    const sleepFn =
      opts?.sleepFn ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)));

    const runChalCopy = async (seatCfg: typeof enfSeat, isCopy2: boolean, temp: number) => {
      if (isCopy2 && seatCfg.fam === 'grok' && grokSettleDelayMs > 0) {
        // Wave M (`#2494` Grok cache forensics): allow xAI's async KV prefix cache a 15s
        // settle window for ~91k-token prompts after `CLOSE_ENFORCER_COPY2` before firing
        // `CLOSE_ENFORCER_CHAL_COPY2` with identical `x-grok-conv-id` and byte-identical `msg[0..2]`.
        await sleepFn(grokSettleDelayMs);
      }
      const tag = isCopy2 ? 'close_enforcer_c2' : 'close_enforcer';
      const cacheKey = `${cp.run_token}:${tag}:${seatCfg.seat}`;
      const maxTok = Math.max(Number(seatCfg.max_tokens || 0), 16000);
      return callCloseGroupWithRetry(
        transports,
        {
          stage: isCopy2 ? 'CLOSE_ENFORCER_CHAL_COPY2' : 'CLOSE_ENFORCER_CHAL',
          seat: seatCfg.seat,
          fam: seatCfg.fam,
          model: seatCfg.api_model,
          max_tokens: maxTok,
          temperature: temp,
          cache_key: cacheKey,
          conv_id: cacheKey,
          messages: buildChalMsgsForSeat(seatCfg),
        },
        newCosts,
      );
    };

    const [c1, c2] = await Promise.all([
      runChalCopy(enfSeat, false, 0),
      runChalCopy(copy2Seat, true, enfSeat2 ? 0 : 0.6),
    ]);
    rChal1 = c1;
    rChal2 = c2;
    newCosts.push(
      toCallCostEntry('CLOSE_ENFORCER_CHAL', enfSeat.seat, enfSeat.api_model, rChal1),
      toCallCostEntry('CLOSE_ENFORCER_CHAL_COPY2', copy2Seat.seat, copy2Seat.api_model, rChal2),
    );
  }

  // P0-6: All 5 post-call Close Enforcer filters:
  // Check A (quote stands in cited round), Check B (distinct claim / not bare KJV quote),
  // __occ (added reference / margin only), ovsGov (target side owns earlier_round),
  // Check C (BUG-45606-3 prior round) + REV48 Part 1 (VERSE -> REVERSED) + rev_not_checked tracking
  const foldQ = (s: string) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const roundTextMap: Record<string, string> = {
    CR1: foldQ(cp.rounds.CR1 || ''),
    CR2: foldQ(cp.rounds.CR2 || ''),
    CR3: foldQ(cp.rounds.CR3 || ''),
    CR4: foldQ(cp.rounds.CR4 || ''),
    DR1: foldQ(cp.rounds.DR1 || ''),
    DR2: foldQ(cp.rounds.DR2 || ''),
    DR3: foldQ(cp.rounds.DR3 || ''),
    DR4: foldQ(cp.rounds.DR4 || ''),
  };
  const filterAndRoute = (parsed: ParsedCloseConLine[]) => {
    const routed = routeVerseConfirmedToReversed(
      parsed.map(p => ({
        id: p.id,
        side: p.side,
        status: p.status,
        earlier_round: p.earlier_round,
        earlier_q: p.earlier_q,
        closing_q: p.closing_q,
        note: p.note,
      })),
      cands,
      { rounds: cp.rounds },
    );
    return parsed.map((p, idx) => {
      let st = routed[idx]?.status || p.status;
      let note = routed[idx]?.note || p.note;

      if (st === 'CONFIRMED' || st === 'REVERSED') {
        const expectedPrefix = p.side === 'DEFENDER' ? 'CR' : 'DR';
        if (p.earlier_round && !p.earlier_round.startsWith(expectedPrefix)) {
          st = 'NOT A CONTRADICTION';
          note = `${note} (ovsGov: earlier round ${p.earlier_round} belongs to opponent, not ${p.side})`.trim();
        }
      }
      if (st === 'CONFIRMED' || st === 'REVERSED') {
        const eq = foldQ(p.earlier_q).slice(0, 40);
        const cq = foldQ(p.closing_q).slice(0, 40);
        const eTxt = roundTextMap[p.earlier_round] || '';
        const cTxt = roundTextMap[p.closing_round] || '';
        if ((eq.length >= 12 && eTxt && !eTxt.includes(eq)) || (cq.length >= 12 && cTxt && !cTxt.includes(cq))) {
          st = 'NOT A CONTRADICTION';
          note = `${note} (Check A: quoted words not found verbatim in cited round)`.trim();
        } else if (/^\s*(?:MEANS\s*\[(?:CR|DR)[1-4]\]|PRESSED\s+WITH\s*:)/i.test(p.closing_q)) {
          st = 'NOT A CONTRADICTION';
          note = `${note} (Check A: opponent press/quote line, not side's own claim)`.trim();
        }
      }
      if (st === 'CONFIRMED' || st === 'REVERSED') {
        const eqSeg = foldQ(String(p.earlier_q || '').split(/\.\.\.|\u2026/)[0]);
        if (eqSeg.length >= 18) {
          const mineRounds =
            p.side === 'DEFENDER'
              ? [roundTextMap.CR1, roundTextMap.CR2, roundTextMap.CR3, roundTextMap.CR4]
              : [roundTextMap.DR1, roundTextMap.DR2, roundTextMap.DR3, roundTextMap.DR4];
          const oppRawRounds =
            p.side === 'DEFENDER'
              ? [cp.rounds.DR1, cp.rounds.DR2, cp.rounds.DR3, cp.rounds.DR4]
              : [cp.rounds.CR1, cp.rounds.CR2, cp.rounds.CR3, cp.rounds.CR4];
          const inMine = mineRounds.some(t => t && t.includes(eqSeg));
          const stripQuoted = (s: string) =>
            foldQ(
              String(s || '')
                .replace(/MEANS\s*\[(?:CR|DR)[1-4]\][^\n]*/gi, ' ')
                .replace(/"[^"\n]*"|\u201c[^\u201d\n]*\u201d/g, ' '),
            );
          const inTheirsOwn = oppRawRounds.some(t => t && stripQuoted(t).includes(eqSeg));
          if (inMine && inTheirsOwn) {
            st = 'NOT A CONTRADICTION';
            note = `${note} (__occ: NOT REVERSED (other side's words))`.trim();
          }
        }
      }
      if (st === 'CONFIRMED' || st === 'REVERSED') {
        if (isOpponentGapTrackingLine(p.earlier_q) || isOpponentGapTrackingLine(p.closing_q)) {
          st = 'NOT A CONTRADICTION';
          note = `${note} (BUG-TS9-ECLOSECON-GAP: opponent-gap tracking line rejected)`.trim();
        } else if (p.earlier_round && p.closing_round && p.earlier_round === p.closing_round) {
          // Two sentences of the closing round contradict only by the rule that the judges' check applies (ASK 234).
          const pair = /4$/.test(p.closing_round)
            ? closeRoundPairFault(p.closing_round, p.earlier_q, p.closing_q, (cp.rounds as Record<string, string | undefined>)[p.closing_round])
            : `both quotations are in ${p.closing_round}, which is not the closing round`;
          if (pair) {
            st = 'NOT A CONTRADICTION';
            note = `${note} (Check B: ${pair})`.trim();
          }
        }
      }
      if (st === 'CONFIRMED') {
        if (/\b(?:added\s+reference|margin\s+note\s+only|differs\s+only\s+by\s+an?\s+added\s+reference)\b/i.test(note)) {
          st = 'NOT A CONTRADICTION';
          note = `${note} (__occ: added reference only)`.trim();
        }
      }
      // Two sentences of the closing round itself are ruled by closeRoundPairFault above and by nothing else: that a sentence stood before clears no such pair (W4, Wall 19790 C; ASK 234).
      const within = p.earlier_round === (p.side === 'DEFENDER' ? 'CR4' : 'DR4');
      if (st === 'CONFIRMED' && !within) {
        const priorRounds =
          p.side === 'DEFENDER'
            ? [cp.rounds.CR2 || '', cp.rounds.CR3 || '']
            : [cp.rounds.DR2 || '', cp.rounds.DR3 || ''];
        const chkC = checkCloseClaimInPriorRounds(p.closing_q, priorRounds, {
          earlierRound: p.earlier_round,
          earlierQuote: p.earlier_q,
        });
        if (chkC.prior) {
          st = 'NOT A CONTRADICTION';
          note = `${note} (${chkC.verdict_note})`.trim();
        }
      }
      return { ...p, status: st, note };
    });
  };

  // Wave AA (`OP-ENF-ACK`): detect any listed candidate ID omitted or given a blank/under-grounded
  // statement (< 12 chars or < 3 words) by Copy 1 or Copy 2 on either side, run at most 1 bounded
  // targeted retry per copy/side for those missing IDs, and log any still-unacknowledged IDs as UNACKNOWLEDGED.
  const isGroundedCloseNote = (note: string | null | undefined): boolean => {
    const w = String(note || '').trim();
    return w.length >= 6 && !/^(?:ok|yes|no|none|n\/a|skip|skipped|blank|no\s+answer|-+)$/i.test(w);
  };
  const findMissingCloseIds = (txt: string, sideCands: CloseEnforcerCandidate[]): string[] => {
    if (!sideCands.length) return [];
    const parsed = parseCloseEnforcerReply(txt);
    const acked = new Set(parsed.filter(r => isGroundedCloseNote(r.note)).map(r => r.id));
    return sideCands.map(c => c.id).filter(id => !acked.has(id));
  };
  const defAckCands = cands.filter(c => c.side === 'DEFENDER');
  const chalAckCands = cands.filter(c => c.side === 'CHALLENGER');
  let finalDefR1Text = defR1Text;
  let finalDefR2Text = defR2Text;
  let finalChalR1Text = rChal1 ? rChal1.text : '';
  let finalChalR2Text = rChal2 ? rChal2.text : '';

  // Wave AI v2 (`DEF-WAI-1`): shared byte-identical message builder matching `CLOSE_ENFORCER*`
  // initial calls (`side`, `layout`, `linksList`, `narrowingsText`, full side `candidates`,
  // and `CLOSE_ENFORCER_FOUR_LAYER_APPENDIX`) so warm-cache prefixes stay 100% identical on retries.
  const buildCloseMsgsForSide = (
    side: 'DEFENDER' | 'CHALLENGER',
    seatCfg: SeatRuntimeConfig,
    candsOverride?: CloseEnforcerCandidate[],
  ) => {
    const msgs = buildCloseEnforcerMessages({
      side,
      rounds: cp.rounds,
      candidates: candsOverride ?? (side === 'DEFENDER' ? defAckCands : chalAckCands),
      linksList: (side === 'DEFENDER' ? defLinksList : chalLinksList) || undefined,
      narrowingsText: (side === 'DEFENDER' ? defNarrowings : chalNarrowings) || undefined,
      layout: closeEnforcerLayoutForSeat(seatCfg.fam, seatCfg.api_model),
    });
    const lastIdx = msgs.length - 1;
    if (lastIdx >= 0 && msgs[lastIdx].role === 'user') {
      msgs[lastIdx] = {
        ...msgs[lastIdx],
        content: `${msgs[lastIdx].content}${getCloseEnforcerFourLayerAppendix()}`,
      };
    }
    return injectEnforcerPostureTurns(
      injectEnforcerFourLayerCoreIntoMessages(msgs),
      cp.enforcer_posture_exchanges?.[seatCfg.seat],
    );
  };

  const retryCloseCopyIfUnack = async (
    side: 'DEFENDER' | 'CHALLENGER',
    sideCands: CloseEnforcerCandidate[],
    origText: string,
    seatCfg: SeatRuntimeConfig,
    isCopy2: boolean,
    temp: number,
  ): Promise<string> => {
    const missingIds = findMissingCloseIds(origText, sideCands);
    if (!missingIds.length) return origText;
    const missingSet = new Set(missingIds);
    const missingCands = sideCands.filter(c => missingSet.has(c.id));
    const retryStage =
      side === 'DEFENDER'
        ? isCopy2
          ? 'CLOSE_ENFORCER_COPY2_RETRY'
          : 'CLOSE_ENFORCER_RETRY'
        : isCopy2
          ? 'CLOSE_ENFORCER_CHAL_COPY2_RETRY'
          : 'CLOSE_ENFORCER_CHAL_RETRY';
    const cacheKey = isCopy2
      ? `${cp.run_token}:close_enforcer_c2:${seatCfg.seat}`
      : `${cp.run_token}:close_enforcer:${seatCfg.seat}`;
    const baseMsgs = buildCloseMsgsForSide(side, seatCfg, missingCands);
    const lastIdx = baseMsgs.length - 1;
    baseMsgs[lastIdx] = {
      ...baseMsgs[lastIdx],
      content:
        `${baseMsgs[lastIdx].content}\n\nMANDATORY ACKNOWLEDGMENT RETRY (OP-ENF-ACK): You omitted or left an ungrounded statement for candidate ID(s): ${missingIds.join(', ')}. Explicitly answer EVERY missing ID with CONFIRMED, REVERSED READING (VERSE only), or NOT A CONTRADICTION plus a grounded four-layer statement (never NO ANSWER). Each answer is one CLOSE-CONTRADICTION line in the form above, with [L1], [L2], [L3]${closeEnforcerLinksEnabled() ? ', [LINKS]' : ''} and [L4]. L4 field length MAX is 130 char.`,
    };
    try {
      const retryRes = await transports.llm.call({
        stage: retryStage,
        seat: seatCfg.seat,
        fam: seatCfg.fam,
        model: seatCfg.api_model,
        max_tokens: Math.max(Number(seatCfg.max_tokens || 0), 4000),
        temperature: temp,
        cache_key: cacheKey,
        conv_id: cacheKey,
        messages: baseMsgs,
      });
      newCosts.push(toCallCostEntry(retryStage, seatCfg.seat, seatCfg.api_model, retryRes));
      // Append ONLY lines matching missing candidate IDs so retry never duplicates already-answered or NEW lines
      const retryMatchedLines = parseCloseEnforcerReply(retryRes.text)
        .filter(r => missingSet.has(r.id))
        .map(r => r.raw_line);
      return retryMatchedLines.length > 0 ? `${origText}\n${retryMatchedLines.join('\n')}` : origText;
    } catch {
      return origText;
    }
  };

  const retryTasks: Array<Promise<void>> = [];
  if (defAckCands.length > 0 && finalDefR1Text.trim()) {
    retryTasks.push(
      retryCloseCopyIfUnack('DEFENDER', defAckCands, finalDefR1Text, enfSeat, false, 0).then(t => {
        finalDefR1Text = t;
      }),
    );
  }
  if (defAckCands.length > 0 && finalDefR2Text.trim()) {
    retryTasks.push(
      retryCloseCopyIfUnack('DEFENDER', defAckCands, finalDefR2Text, copy2Seat, true, enfSeat2 ? 0 : 0.6).then(t => {
        finalDefR2Text = t;
      }),
    );
  }
  if (chalAckCands.length > 0 && rChal1) {
    retryTasks.push(
      retryCloseCopyIfUnack('CHALLENGER', chalAckCands, finalChalR1Text, enfSeat, false, 0).then(t => {
        finalChalR1Text = t;
      }),
    );
  }
  if (chalAckCands.length > 0 && rChal2) {
    retryTasks.push(
      retryCloseCopyIfUnack('CHALLENGER', chalAckCands, finalChalR2Text, copy2Seat, true, enfSeat2 ? 0 : 0.6).then(t => {
        finalChalR2Text = t;
      }),
    );
  }
  if (retryTasks.length > 0) {
    await Promise.all(retryTasks);
  }

  const cecRoundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
  let cecKjvMap = await buildPrePanelKjvMap(
    cp,
    [finalDefR1Text, finalDefR2Text, finalChalR1Text, finalChalR2Text].filter(Boolean).join('\n'),
    transports,
  );
  let copy1All = applyCloseFourLayerGate(
    filterAndRoute([
      ...parseCloseEnforcerReply(finalDefR1Text),
      ...(rChal1 ? parseCloseEnforcerReply(finalChalR1Text) : []),
    ]),
    cecRoundsText,
    cecKjvMap,
  );
  let copy2All = applyCloseFourLayerGate(
    filterAndRoute([
      ...parseCloseEnforcerReply(finalDefR2Text),
      ...(rChal2 ? parseCloseEnforcerReply(finalChalR2Text) : []),
    ]),
    cecRoundsText,
    cecKjvMap,
  );

  // Wave AI (`WALL-15609` F1): 1 single batched warm-cache mechanical format retry per copy/side
  // for ONLY rows held on four-layer/cap validation (`four_layer_held === true`).
  const retryCloseCopyFormat = async (
    rows: Array<ParsedCloseConLine & { four_layer_held?: boolean }>,
    side: 'DEFENDER' | 'CHALLENGER',
    origText: string,
    seatCfg: SeatRuntimeConfig,
    isCopy2: boolean,
    temp: number,
  ): Promise<Array<ParsedCloseConLine & { four_layer_held?: boolean }>> => {
    const heldForSide = rows.filter(r => r.four_layer_held === true && r.side === side);
    if (heldForSide.length === 0 || !origText.trim()) return rows;
    const retryStage =
      side === 'DEFENDER'
        ? isCopy2
          ? 'CLOSE_ENFORCER_COPY2_FORMAT_RETRY'
          : 'CLOSE_ENFORCER_FORMAT_RETRY'
        : isCopy2
          ? 'CLOSE_ENFORCER_CHAL_COPY2_FORMAT_RETRY'
          : 'CLOSE_ENFORCER_CHAL_FORMAT_RETRY';
    const cacheKey = isCopy2
      ? `${cp.run_token}:close_enforcer_c2:${seatCfg.seat}`
      : `${cp.run_token}:close_enforcer:${seatCfg.seat}`;
    const baseMsgs = buildCloseMsgsForSide(side, seatCfg);
    const retryPrompt = buildCloseFormatRetryPrompt(heldForSide);
    try {
      const retryRes = await transports.llm.call({
        stage: retryStage,
        seat: seatCfg.seat,
        fam: seatCfg.fam,
        model: seatCfg.api_model,
        max_tokens: Math.max(Number(seatCfg.max_tokens || 0), 4000),
        temperature: temp,
        cache_key: cacheKey,
        conv_id: cacheKey,
        messages: [
          ...baseMsgs,
          { role: 'assistant', content: origText },
          { role: 'user', content: retryPrompt },
        ],
      });
      newCosts.push(toCallCostEntry(retryStage, seatCfg.seat, seatCfg.api_model, retryRes));
      const retryText = String(retryRes.text || '');
      if (!retryText.trim()) return rows;
      const extraKjvMap = await buildPrePanelKjvMap(cp, retryText, transports);
      for (const [k, v] of extraKjvMap.entries()) {
        if (!cecKjvMap.has(k)) cecKjvMap.set(k, v);
      }
      const retriedGated = applyCloseFourLayerGate(
        filterAndRoute(parseCloseEnforcerReply(retryText)),
        cecRoundsText,
        cecKjvMap,
      );
      const passedByKey = new Map(
        retriedGated.filter(r => !r.four_layer_held).map(r => [`${r.side}|${r.id}`, r]),
      );
      let recovered = 0;
      const updated = rows.map(r => {
        if (!r.four_layer_held || r.side !== side) return r;
        const rep = passedByKey.get(`${r.side}|${r.id}`);
        if (!rep) return r;
        recovered++;
        return rep;
      });
      const retryEntry: EnforcerLogEntry = {
        run_token: cp.run_token,
        seat: 'close enforcer',
        kind: 'enforcer_check',
        rule: 'E-CLOSECON-FORMAT-RETRY',
        item: heldForSide.map(r => `${r.id}:${isCopy2 ? 'c2' : 'c1'}`).join(','),
        prompt_sent: retryPrompt,
        full_reply: retryText,
        cure_status: 'RECORD-ONLY',
        cure_reason: `ENFORCER FORMAT RETRY (${retryStage}): attempted=${heldForSide.length} recovered=${recovered}`,
      };
      newLogs.push(retryEntry);
      cecLog.push(retryEntry);
      return updated;
    } catch {
      return rows;
    }
  };

  if (copy1All.some(r => r.four_layer_held)) {
    copy1All = await retryCloseCopyFormat(copy1All, 'DEFENDER', finalDefR1Text, enfSeat, false, 0);
    if (rChal1) {
      copy1All = await retryCloseCopyFormat(copy1All, 'CHALLENGER', finalChalR1Text, enfSeat, false, 0);
    }
  }
  if (copy2All.some(r => r.four_layer_held)) {
    copy2All = await retryCloseCopyFormat(copy2All, 'DEFENDER', finalDefR2Text, copy2Seat, true, enfSeat2 ? 0 : 0.6);
    if (rChal2) {
      copy2All = await retryCloseCopyFormat(copy2All, 'CHALLENGER', finalChalR2Text, copy2Seat, true, enfSeat2 ? 0 : 0.6);
    }
  }

  const answeredIds1 = new Set(copy1All.filter(r => isGroundedCloseNote(r.note)).map(r => r.id));
  const answeredIds2 = new Set(copy2All.filter(r => isGroundedCloseNote(r.note)).map(r => r.id));
  const noAnswer: string[] = [];
  const unacknowledged: string[] = [];
  for (const c of cands) {
    if (!answeredIds1.has(c.id)) {
      noAnswer.push(`${c.id}:copy1`);
      unacknowledged.push(`${c.id}:copy1`);
    }
    if (!answeredIds2.has(c.id)) {
      noAnswer.push(`${c.id}:copy2`);
      unacknowledged.push(`${c.id}:copy2`);
    }
  }

  // Wave AA (`BUG-TS23-8a`): match Copy 1 & Copy 2 consensus when BOTH copies confirm `same side`
  // AND EITHER (1) same non-NEW candidate ID (`X1` where Copy 1 said LINK 6 and Copy 2 said LINK 5),
  // OR (2) overlapping normalized EARLIER + CLOSING quote pair. The same link alone is not enough (WALL-22521, his yes 2027-01-01 22:09 CST).
  const closeQuotePairOverlaps = (a: ParsedCloseConLine, b: ParsedCloseConLine): boolean => {
    const ae = foldQ(a.earlier_q);
    const be = foldQ(b.earlier_q);
    const ac = foldQ(a.closing_q);
    const bc = foldQ(b.closing_q);
    if (!ae || !be || !ac || !bc) return false;
    return (ae.includes(be) || be.includes(ae)) && (ac.includes(bc) || bc.includes(ac));
  };
  const confirmed: unknown[] = [];
  const reversed: unknown[] = [];
  const seenConfirmedKeys = new Set<string>();
  const matchedCopy1Rows = new Set<(typeof copy1All)[number]>();
  const matchedCopy2Rows = new Set<(typeof copy2All)[number]>();
  for (const r1 of copy1All) {
    if (r1.four_layer_held) continue;
    if (r1.status === 'CONFIRMED') {
      const match2 = copy2All.find(
        r2 =>
          !r2.four_layer_held &&
          r2.status === 'CONFIRMED' &&
          r2.side === r1.side &&
          ((!/^NEW\b/i.test(r1.id) && r2.id === r1.id) || closeQuotePairOverlaps(r1, r2)),
      );
      if (match2) {
        matchedCopy1Rows.add(r1);
        matchedCopy2Rows.add(match2);
        const dedupKey = !/^NEW\b/i.test(r1.id)
          ? `${r1.side}|ID|${r1.id}`
          : `${r1.side}|LINK|${r1.link}`;
        if (!seenConfirmedKeys.has(dedupKey)) {
          seenConfirmedKeys.add(dedupKey);
          const resolvedRow =
            r1.link !== match2.link
              ? {
                  ...r1,
                  note: `${r1.note} (consensus resolved across copies: copy1 LINK ${r1.link}, copy2 LINK ${match2.link}; BUG-TS23-8a)`.trim(),
                }
              : r1;
          confirmed.push(resolvedRow);
        }
      }
    } else if (r1.status === 'REVERSED') {
      const match2 = copy2All.find(
        r2 =>
          !r2.four_layer_held &&
          (r2.status === 'REVERSED' || r2.status === 'CONFIRMED') &&
          r2.side === r1.side &&
          ((!/^NEW\b/i.test(r1.id) && r2.id === r1.id) || closeQuotePairOverlaps(r1, r2)),
      );
      if (match2) {
        matchedCopy1Rows.add(r1);
        // W4 `N4`: only tag Copy 2 as 2-of-2 consensus on the REVERSED path when Copy 2 also ruled
        // REVERSED (never label a Copy-2 CONFIRMED row as "2-of-2 CONSENSUS" on a REVERSED match!).
        if (match2.status === 'REVERSED') {
          matchedCopy2Rows.add(match2);
        }
        reversed.push(r1);
      }
    }
  }

  for (const [copyIndex, copyRows, matchedSet] of [
    [1, copy1All, matchedCopy1Rows],
    [2, copy2All, matchedCopy2Rows],
  ] as const) {
    for (const row of copyRows) {
      const stUpper = String(row.status || '').trim().toUpperCase();
      const isUnconfirmedCandidate = !matchedSet.has(row) && (stUpper === 'CONFIRMED' || stUpper === 'REVERSED');
      const entry: EnforcerLogEntry = {
        run_token: cp.run_token,
        seat: 'close enforcer',
        kind: 'enforcer_check',
        rule: 'E-CLOSECON',
        item: `${row.side} ${row.id} LINK ${row.link}`,
        response_line: row.raw_line,
        cure_status: row.four_layer_held ? 'HELD' : isUnconfirmedCandidate ? 'SINGLE-COPY' : String(row.status),
        cure_reason: formatCloseEnforcerCureReason(row, {
          copyIndex,
          reachedConsensus: matchedSet.has(row),
        }),
      };
      cecLog.push(entry);
      newLogs.push(entry);
    }
  }
  for (const uId of unacknowledged) {
    const entry: EnforcerLogEntry = {
      run_token: cp.run_token,
      seat: 'close enforcer',
      kind: 'enforcer_check',
      rule: 'E-CLOSECON',
      item: uId,
      response_line: null,
      cure_status: 'UNACKNOWLEDGED',
      cure_reason: `UNACKNOWLEDGED (OP-ENF-ACK): Close Enforcer omitted ${uId}, wrote NO ANSWER, or gave a blank/under-grounded statement after 1 bounded retry`,
    };
    cecLog.push(entry);
    newLogs.push(entry);
  }

  const cecResult = {
    skipped: false,
    why: '',
    confirmed,
    reversed,
    rows: [finalDefR1Text, finalDefR2Text, ...(rChal1 ? [finalChalR1Text] : []), ...(rChal2 ? [finalChalR2Text] : [])],
    no_answer: noAnswer,
    unacknowledged,
    errors: [],
    model: String(rawPartial?.model || enfSeat.api_model),
    model2: String(rawPartial?.model2 || copy2Seat.api_model),
  };

  const preForfeitCp: DebateCheckpoint = {
    ...cp,
    close_enforcer: cecResult,
    ...({ close_enforcer_partial: null } as Record<string, unknown>),
    enforcer_state: {
      ...prevState,
      cec_log: cecLog,
    },
    call_costs: newCosts,
    enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    enforcer_log: newLogs,
    stage_cursor: postCloseStage,
  };
  // Wave AL (`W-AL-1`): run symmetric conceded-ground forfeit check on Closing Statements (R4)
  // BEFORE Panel Judging so confirmed closing cheats short-circuit straight to PERSIST_AND_DRIVE.
  const r4Forfeit = await runMidDebateConcededGroundForfeitCheck(preForfeitCp, 'R4', transports);
  const finalCosts = [...preForfeitCp.call_costs, ...r4Forfeit.costs];
  const finalLogs = [...(preForfeitCp.enforcer_log || []), ...r4Forfeit.logs];
  if (r4Forfeit.forfeit) {
    return {
      ...preForfeitCp,
      mid_debate_forfeit: r4Forfeit.forfeit,
      call_costs: finalCosts,
      enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, finalCosts),
      enforcer_log: finalLogs,
      enforcer_state: {
        ...preForfeitCp.enforcer_state!,
        review_notes: [
          ...(preForfeitCp.enforcer_state?.review_notes || []),
          `[AUDIT: W-AL-1 WHOLE-DEBATE FORFEIT (${r4Forfeit.forfeit.stage}) -- ${r4Forfeit.forfeit.offending_sides.join('+')} -> ${r4Forfeit.forfeit.framework_verdict} / ${r4Forfeit.forfeit.outcome}]`,
        ],
      },
      stage_cursor: 'PERSIST_AND_DRIVE',
    };
  }
  return {
    ...preForfeitCp,
    call_costs: finalCosts,
    enforcer_seats_used: mergeRoundEnforcerSeatsUsed(cp.enforcer_seats_used, finalCosts),
    enforcer_log: finalLogs,
  };
}

/**
 * Wave AQ (`BUG-R36-3`): distinguish single-copy Pass-1/Pass-2 `E-CLOSECON` candidate rows from
 * 2-of-2 consensus `CONFIRMED` / `REVERSED` rows inside `enforcer_log.cure_reason`, so a single
 * copy's `CONFIRMED` never reads as 2-of-2 consensus.
 */
export function formatCloseEnforcerCureReason(
  row: { status: string; note?: string | null; four_layer_held?: boolean },
  opts: { copyIndex: 1 | 2; reachedConsensus: boolean },
): string {
  const note = String(row.note || '').trim();
  if (row.four_layer_held) return note;
  const st = String(row.status || '').trim().toUpperCase();
  if (st === 'CONFIRMED' || st === 'REVERSED') {
    const tag = opts.reachedConsensus
      ? `[E-CLOSECON copy ${opts.copyIndex}: 2-of-2 CONSENSUS]`
      : `[E-CLOSECON copy ${opts.copyIndex}: 1-of-2 SINGLE-COPY CANDIDATE (no consensus)]`;
    return note ? `${tag} ${note}` : tag;
  }
  const tag = `[E-CLOSECON copy ${opts.copyIndex}]`;
  return note ? `${tag} ${note}` : tag;
}

/**
 * Backward-compatible monolithic wrapper (`PRE_PANEL_ENFORCERS`) chaining the 3 Wave C
 * checkpointed stages `stagePrePanelAssumeAndSyn -> stagePrePanelCloseDef -> stagePrePanelCloseChal`
 * (honoring skip/`!hasChalClose` branches cleanly).
 */
export async function stagePrePanelEnforcers(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const afterAssume = await stagePrePanelAssumeAndSyn(cp, transports);
  const afterDef = await stagePrePanelCloseDef(afterAssume, transports);
  if (afterDef.stage_cursor !== ('PRE_PANEL_CLOSE_CHAL' as StageId)) {
    return afterDef;
  }
  return stagePrePanelCloseChal(afterDef, transports);
}
