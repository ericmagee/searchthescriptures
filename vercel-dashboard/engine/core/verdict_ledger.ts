/**
 * Wave BJ (`debate-engine-ts v0.73.0`, `WALL-15987 / 15991 / 15993 / 15994`, `Rulings 183, 184, 185`, `L1`):
 * Centralized, pure, deterministic Verdict Ledger, Step 2 Mechanical Validator,
 * Permanent 3-Line Symmetric Reducer, Panel Aggregator, and One-Shot Markdown Renderer.
 *
 * Pure Web Standard TypeScript (zero node:* imports, zero raw em/en dashes, zero CRLF).
 * Rulings 382/383: 100% side-neutral; zero corpus sights, conclusions, tensions, or drift guards.
 */

export type LedgerSide = 'DEFENDER' | 'CHALLENGER';
export type LinkStatus = 'STANDS' | 'NARROWED_SPARED' | 'CONCEDED' | 'UNFOOTED_L4';
export type AnswerGrade = 'MEETS' | 'MISSES' | 'UNANSWERED';
export type CollisionGrade =
  | 'STANDS'
  | 'DEFENDER_LINK_BROKEN'
  | 'CHALLENGER_LINK_BROKEN'
  | 'UNDERDETERMINED';
export type StandingLabel = 'SELF-SUPPORTED' | 'PROP-DEPENDENT' | 'COLLAPSED';
export type SeatResultWord = 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED';
export type VerdictTag = 'HELD' | 'BROKEN';

export interface FourLayers {
  l1?: string;
  l2?: string;
  l3?: string;
  l4?: string;
}

export interface CanonicalLink {
  id: string;
  side: LedgerSide;
  num: number;
  claim: string;
  is_keystone: boolean;
}

export interface CanonicalPressedVerse {
  id: string;
  side: LedgerSide;
  verse: string;
  means: string;
  target_link: string;
}

export interface CanonicalCollision {
  id: string;
  def_link: string;
  chal_link: string;
  verse: string;
}

export interface CanonicalChecklist {
  defender_links: CanonicalLink[];
  challenger_links: CanonicalLink[];
  pressed_verses: CanonicalPressedVerse[];
  collisions: CanonicalCollision[];
}

export interface LedgerLinkEntry {
  id: string;
  side: LedgerSide;
  status: LinkStatus;
  is_keystone?: boolean;
  reason?: string;
  layers?: FourLayers;
}

export interface LedgerAnswerCheck {
  id: string;
  side: LedgerSide;
  verse: string;
  grade: AnswerGrade;
  quoted_answer?: string;
  layers?: FourLayers;
}

export interface LedgerCollisionEntry {
  id: string;
  def_link: string;
  chal_link: string;
  verse: string;
  grade: CollisionGrade;
  pressed_verse?: string;
  quoted_answer?: string;
  why_not_fit?: string;
  layers?: FourLayers;
}

export interface VerdictLedger {
  links: LedgerLinkEntry[];
  answer_checks: LedgerAnswerCheck[];
  collisions: LedgerCollisionEntry[];
}

export interface SideBreakdown {
  breaks: number;
  unfooted: number;
  conceded: number;
  narrow_cap: number;
  total: number;
}

export interface DeriveSeatOptions {
  cfo_sides?: string[] | null;
}

export interface DerivedSeatOutcome {
  verdict_tag: VerdictTag;
  result_word: SeatResultWord;
  defense_standing: StandingLabel;
  challenge_standing: StandingLabel;
  keystone: 'STANDS' | 'BROKEN';
  def_breakdown: SideBreakdown;
  chal_breakdown: SideBreakdown;
  conceded_links: number;
  challenger_conceded_links: number;
  conceded_split: string;
  dual_self_supported_alarm: boolean;
  def_chain_failed: boolean;
  chal_chain_failed: boolean;
  broken_lines_flag: string;
}

export interface PanelSeatSummary {
  seat: string;
  derived: DerivedSeatOutcome;
  removed: boolean;
}

export interface PanelVerdictResult {
  outcome: 'DEFENDER PREVAILS' | 'CHALLENGER PREVAILS' | 'UNDERDETERMINED' | 'UNGRADED \u2014 REVIEW' | 'NO VERDICT';
  panel_verdict: 'HELD' | 'BROKEN' | 'CONTESTED' | 'SPLIT' | 'NO VERDICT';
  panel_split: string | null;
  seated_count: number;
  defender_wins: number;
  challenger_wins: number;
  undetermined: number;
  dual_alarm_seats: string[];
  dual_self_supported_alarm: boolean;
}

export interface LedgerDefect {
  item_id: string;
  code:
    | 'KJV_MISMATCH'
    | 'ANSWER_QUOTE_NOT_IN_BLOCK'
    | 'FALSE_UNANSWERED'
    | 'MISSING_FOUR_PARTS'
    | 'INTERNAL_CONTRADICTION'
    | 'NARROWED_BROKEN_CONTRADICTION'
    | 'UNDECLARED_LINK_ID';
  reason: string;
}

export interface LedgerValidationResult {
  valid: boolean;
  defects: LedgerDefect[];
}

export interface EnforcerReferenceItem {
  id: string;
  kind: 'link' | 'answer_check' | 'collision';
  grade: string;
  layers: FourLayers;
  reason: string;
}

export interface EnforcerReferenceTable {
  items: EnforcerReferenceItem[];
}

export interface ReconsiderationReply {
  item_id: string;
  action: 'ACCEPT' | 'HOLD';
  new_grade?: string;
  layers?: FourLayers;
  reason?: string;
}

export interface OversightFinalDecision {
  seat: string;
  item_id: string;
  verdict: 'APPROVE' | 'VETO';
  layers?: FourLayers;
  reason?: string;
}

export interface ParsedLedgerDetail {
  version: string;
  def_standing: StandingLabel;
  def_breaks: number;
  def_unfooted: number;
  def_conceded: number;
  def_narrow_cap: number;
  keystone: 'STANDS' | 'BROKEN';
  chal_standing: StandingLabel;
  chal_breaks: number;
  chal_unfooted: number;
  chal_conceded: number;
  chal_narrow_cap: number;
}

const VERSE_REF_RE = /\b((?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+(?:-\d+)?)\b/g;

function normText(s: unknown): string {
  return String(s ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function normVerseRef(s: unknown): string {
  const raw = String(s ?? '').trim();
  if (!raw) return '';
  const refMatch = raw.match(
    /\b((?:[1-3]\s+)?(?:[A-Za-z]+\.?(?:\s+of\s+[A-Za-z]+)?)\s+\d+:\d+(?:-\d+)?)\b/,
  );
  const head = (refMatch ? refMatch[1] : raw).replace(/\s+/g, ' ').trim();
  return head
    .replace(/^Mt\.?\s+/i, 'Matthew ')
    .replace(/^Matt\.?\s+/i, 'Matthew ')
    .replace(/^Lk\.?\s+/i, 'Luke ')
    .replace(/^Jn\.?\s+/i, 'John ')
    .replace(/^Rom\.?\s+/i, 'Romans ')
    .replace(/^Heb\.?\s+/i, 'Hebrews ')
    .replace(/^Jer\.?\s+/i, 'Jeremiah ')
    .replace(/^Isa\.?\s+/i, 'Isaiah ')
    .replace(/^Gen\.?\s+/i, 'Genesis ')
    .replace(/^Gal\.?\s+/i, 'Galatians ')
    .replace(/^Hag\.?\s+/i, 'Haggai ')
    .replace(/^Zech\.?\s+/i, 'Zechariah ')
    .replace(/^2\s+Sam\.?\s+/i, '2 Samuel ')
    .replace(/^1\s+Chr\.?\s+/i, '1 Chronicles ')
    .toLowerCase();
}

function extractVerseRefs(s: unknown): string[] {
  const txt = String(s ?? '');
  const out: string[] = [];
  for (const m of txt.matchAll(VERSE_REF_RE)) {
    const v = normVerseRef(m[1]);
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
}

function countLowerLayers(layers?: FourLayers | null): number {
  if (!layers) return 0;
  let n = 0;
  if (String(layers.l1 || '').trim()) n++;
  if (String(layers.l2 || '').trim()) n++;
  if (String(layers.l3 || '').trim()) n++;
  return n;
}

function hasFourValidLayers(layers?: FourLayers | null): boolean {
  if (!layers) return false;
  return countLowerLayers(layers) >= 2 && Boolean(String(layers.l4 || '').trim());
}

/**
 * Deterministically extracts Defender links (`D1..Dn`), Challenger links (`C1..Cm`),
 * pressed verses (`V1..Vp`), and canonical collisions (`P1..Pq`) from R1-R3.
 */
export function extractCanonicalChecklist(
  rounds: Record<string, string | null | undefined>,
): CanonicalChecklist {
  const cr1 = String(rounds.CR1 || '');
  const dr1 = String(rounds.DR1 || '');
  const dr2 = String(rounds.DR2 || '');
  const cr3 = String(rounds.CR3 || '');
  const dr3 = String(rounds.DR3 || '');

  const parseDeclaredChain = (text: string, prefix: 'D' | 'C', side: LedgerSide): CanonicalLink[] => {
    const idx = text.search(/DECLARED\s+CHAIN/i);
    const slice = idx >= 0 ? text.slice(idx) : '';
    const found: CanonicalLink[] = [];
    for (const line of slice.split(/\r?\n/)) {
      const m = line.match(/^\s*(?:[*_`>\-\u2022]*\s*)?(?:LINK\s+|D|C)?(\d+)\s*[.):\-]\s*(.+)$/i);
      if (!m) continue;
      const num = Number(m[1]);
      if (!Number.isInteger(num) || num < 1 || num > 12) continue;
      if (found.some(x => x.num === num)) continue;
      found.push({
        id: `${prefix}${num}`,
        side,
        num,
        claim: m[2].trim().slice(0, 220),
        is_keystone: false,
      });
    }
    return found.sort((a, b) => a.num - b.num);
  };

  const parseLinkRoundHeadings = (text: string, prefix: 'D' | 'C', side: LedgerSide): CanonicalLink[] => {
    const found: CanonicalLink[] = [];
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*(?:#{1,4}\s*)?[*_`]*LINK\s+(\d+)(?:\s*\[[^\]]*\])?\s*:\s*(.+)$/i);
      if (!m) continue;
      const num = Number(m[1]);
      if (!Number.isInteger(num) || num < 1 || num > 12) continue;
      if (found.some(x => x.num === num)) continue;
      found.push({
        id: `${prefix}${num}`,
        side,
        num,
        claim: m[2].trim().slice(0, 220),
        is_keystone: false,
      });
    }
    return found.sort((a, b) => a.num - b.num);
  };

  let defLinks = parseDeclaredChain(cr1, 'D', 'DEFENDER');
  if (defLinks.length === 0) defLinks = parseLinkRoundHeadings(cr3, 'D', 'DEFENDER');
  if (defLinks.length > 0) {
    defLinks[defLinks.length - 1].is_keystone = true;
  }

  let chalLinks = parseLinkRoundHeadings(dr3, 'C', 'CHALLENGER');
  if (chalLinks.length === 0) chalLinks = parseDeclaredChain(dr1, 'C', 'CHALLENGER');

  const pressed: CanonicalPressedVerse[] = [];
  const parsePressedBlock = (sourceText: string, targetSide: LedgerSide, targetPrefix: 'D' | 'C') => {
    let curLink = `${targetPrefix}1`;
    let inPressed = false;
    for (const rawLine of sourceText.split(/\r?\n/)) {
      const line = rawLine.trim();
      const lm = line.match(/(?:^|\b)LINK\s+(\d+)\s*:/i);
      if (lm) {
        curLink = `${targetPrefix}${lm[1]}`;
        inPressed = false;
      }
      if (/^PRESSED\s+WITH\s*:/i.test(line)) {
        inPressed = true;
        const tail = line.replace(/^PRESSED\s+WITH\s*:/i, '').trim();
        if (tail && !/^none\b/i.test(tail)) {
          const refs = extractVerseRefs(tail);
          const meansM = tail.match(/MEANS\s*:\s*([^|]+?)(?:\s*--|\s*\[L|\s*$)/i);
          if (refs[0]) {
            pressed.push({
              id: `V${pressed.length + 1}`,
              side: targetSide,
              verse: refs[0],
              means: meansM ? meansM[1].trim() : tail.slice(0, 160),
              target_link: curLink,
            });
          }
        }
        continue;
      }
      if (inPressed) {
        if (!line || /^(?:#{1,4}\s+|PREMISE\s+COUNT|\d+\.\s+LINK\s+)/i.test(line)) {
          inPressed = false;
          continue;
        }
        const refs = extractVerseRefs(line);
        const meansM = line.match(/MEANS\s*:\s*([^|]+?)(?:\s*--|\s*\[L|\s*$)/i);
        if (refs[0]) {
          const already = pressed.some(
            p => p.side === targetSide && p.verse === refs[0] && p.target_link === curLink,
          );
          if (!already) {
            pressed.push({
              id: `V${pressed.length + 1}`,
              side: targetSide,
              verse: refs[0],
              means: meansM ? meansM[1].trim() : line.slice(0, 160),
              target_link: curLink,
            });
          }
        }
      }
    }
  };

  parsePressedBlock(dr2, 'DEFENDER', 'D');
  parsePressedBlock(cr3, 'CHALLENGER', 'C');

  const collisions: CanonicalCollision[] = [];
  const seenKey = new Set<string>();
  const chalFallback = chalLinks[0]?.id || 'C1';
  const defFallback = defLinks[0]?.id || 'D1';

  for (const pv of pressed) {
    const defLink = pv.side === 'DEFENDER' ? pv.target_link : defFallback;
    const chalLink = pv.side === 'CHALLENGER' ? pv.target_link : chalFallback;
    const key = `${defLink}|${chalLink}|${pv.verse}`;
    if (seenKey.has(key)) continue;
    seenKey.add(key);
    collisions.push({
      id: `P${collisions.length + 1}`,
      def_link: defLink,
      chal_link: chalLink,
      verse: pv.verse,
    });
  }

  return {
    defender_links: defLinks,
    challenger_links: chalLinks,
    pressed_verses: pressed,
    collisions,
  };
}

/**
 * Strips `<think>...</think>` blocks and markdown fences cleanly, then parses flat JSON
 * into a normalized `VerdictLedger` (returns `null` if unparseable or missing required arrays).
 */
export function parseJudgeLedgerJson(
  raw: string | null | undefined,
  checklist?: CanonicalChecklist | null,
): VerdictLedger | null {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) cleaned = fence[1].trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) return null;

  let obj: Record<string, unknown>;
  try {
    const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    obj = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  if (!Array.isArray(obj.links) || !Array.isArray(obj.answer_checks) || !Array.isArray(obj.collisions)) {
    return null;
  }

  const normSide = (v: unknown): LedgerSide =>
    String(v || '').trim().toUpperCase().startsWith('CHAL') ? 'CHALLENGER' : 'DEFENDER';
  const normStatus = (v: unknown): LinkStatus => {
    const u = String(v || '').trim().toUpperCase();
    if (u === 'NARROWED_SPARED' || u === 'NARROWED') return 'NARROWED_SPARED';
    if (u === 'CONCEDED' || u === 'WITHDRAWN') return 'CONCEDED';
    if (u === 'UNFOOTED_L4' || u === 'UNEXHIBITED') return 'UNFOOTED_L4';
    return 'STANDS';
  };
  const normAnsGrade = (v: unknown): AnswerGrade => {
    const u = String(v || '').trim().toUpperCase();
    if (u === 'MISSES' || u === 'FAILS') return 'MISSES';
    if (u === 'UNANSWERED') return 'UNANSWERED';
    return 'MEETS';
  };
  const normColGrade = (v: unknown): CollisionGrade => {
    const u = String(v || '').trim().toUpperCase().replace(/\s+/g, '_');
    if (u === 'DEFENDER_LINK_BROKEN') return 'DEFENDER_LINK_BROKEN';
    if (u === 'CHALLENGER_LINK_BROKEN') return 'CHALLENGER_LINK_BROKEN';
    if (u === 'UNDERDETERMINED') return 'UNDERDETERMINED';
    return 'STANDS';
  };
  const normLayers = (v: unknown): FourLayers | undefined => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
    const r = v as Record<string, unknown>;
    return {
      l1: typeof r.l1 === 'string' ? r.l1.trim() : typeof r.L1 === 'string' ? r.L1.trim() : undefined,
      l2: typeof r.l2 === 'string' ? r.l2.trim() : typeof r.L2 === 'string' ? r.L2.trim() : undefined,
      l3: typeof r.l3 === 'string' ? r.l3.trim() : typeof r.L3 === 'string' ? r.L3.trim() : undefined,
      l4: typeof r.l4 === 'string' ? r.l4.trim() : typeof r.L4 === 'string' ? r.L4.trim() : undefined,
    };
  };

  const keystoneIds = new Set<string>(
    (checklist?.defender_links || [])
      .filter(l => l.is_keystone)
      .map(l => String(l.id || '').trim().toUpperCase()),
  );

  const links: LedgerLinkEntry[] = obj.links
    .filter(x => x && typeof x === 'object')
    .map((rawItem, idx) => {
      const it = rawItem as Record<string, unknown>;
      const side = normSide(it.side);
      const id = String(it.id || `${side === 'DEFENDER' ? 'D' : 'C'}${idx + 1}`).trim().toUpperCase();
      const isKs =
        side === 'DEFENDER'
          ? keystoneIds.size > 0
            ? keystoneIds.has(id)
            : it.is_keystone === true
          : false;
      return {
        id,
        side,
        status: normStatus(it.status),
        ...(isKs ? { is_keystone: true } : {}),
        ...(typeof it.reason === 'string' ? { reason: it.reason.trim() } : {}),
        ...(it.layers ? { layers: normLayers(it.layers) } : {}),
      };
    });

  const answer_checks: LedgerAnswerCheck[] = obj.answer_checks
    .filter(x => x && typeof x === 'object')
    .map((rawItem, idx) => {
      const it = rawItem as Record<string, unknown>;
      return {
        id: String(it.id || `V${idx + 1}`).trim(),
        side: normSide(it.side),
        verse: String(it.verse || '').trim(),
        grade: normAnsGrade(it.grade),
        ...(typeof it.quoted_answer === 'string' ? { quoted_answer: it.quoted_answer.trim() } : {}),
        ...(it.layers ? { layers: normLayers(it.layers) } : {}),
      };
    });

  const collisions: LedgerCollisionEntry[] = obj.collisions
    .filter(x => x && typeof x === 'object')
    .map((rawItem, idx) => {
      const it = rawItem as Record<string, unknown>;
      return {
        id: String(it.id || `P${idx + 1}`).trim(),
        def_link: String(it.def_link || '').trim().toUpperCase(),
        chal_link: String(it.chal_link || '').trim().toUpperCase(),
        verse: String(it.verse || it.pressed_verse || '').trim(),
        grade: normColGrade(it.grade),
        ...(typeof it.pressed_verse === 'string' ? { pressed_verse: it.pressed_verse.trim() } : {}),
        ...(typeof it.quoted_answer === 'string' ? { quoted_answer: it.quoted_answer.trim() } : {}),
        ...(typeof it.why_not_fit === 'string' ? { why_not_fit: it.why_not_fit.trim() } : {}),
        ...(it.layers ? { layers: normLayers(it.layers) } : {}),
      };
    });

  return { links, answer_checks, collisions };
}

/**
 * Extracts a side's laid answer block(s) for a pressed verse across eligible answer rounds,
 * excluding standalone conclusion-only sections (`DECLARED CHAIN`, `MY POSITION`).
 */
export function extractAnswerBlocksForVerse(
  rounds: Record<string, string | null | undefined>,
  side: LedgerSide,
  verse: string,
): string[] {
  const targetRef = normVerseRef(verse);
  if (!targetRef) return [];
  const roundKeys = side === 'DEFENDER' ? ['CR1', 'CR2', 'CR3', 'CR4'] : ['DR1', 'DR2', 'DR3', 'DR4'];
  const blocks: string[] = [];

  for (const rk of roundKeys) {
    const raw = String(rounds[rk] || '');
    if (!raw) continue;
    const sections = raw.split(/\n(?=#{1,4}\s+|ANSWER\s*:|LINK\s+\d+\s*:)/i);
    for (const sec of sections) {
      const head = sec.split(/\r?\n/, 1)[0] || '';
      if (/DECLARED\s+CHAIN|MY\s+POSITION|FOUNDATIONAL\s+STAMP/i.test(head)) continue;
      if (normText(sec).includes(targetRef)) {
        blocks.push(sec);
      }
    }
  }
  return blocks;
}

/**
 * Step 2 Mechanical Validator BEFORE any `BROKEN` counts:
 * verifies KJV exactness, answer-block quote presence (rejecting conclusion-only quotes),
 * single definition of `UNANSWERED`, all 4 structured parts, and zero internal contradiction.
 */
export function validateJudgeLedger(
  ledger: VerdictLedger,
  rounds: Record<string, string | null | undefined>,
  kjvCheckFn?: (verse: string, l1Text: string) => boolean,
  checklist?: CanonicalChecklist | null,
): LedgerValidationResult {
  const defects: LedgerDefect[] = [];

  const declaredDefIds = new Set<string>(
    (checklist?.defender_links?.length
      ? checklist.defender_links.map(l => l.id)
      : (ledger.links || []).filter(l => l.side === 'DEFENDER').map(l => l.id)
    ).map(id => String(id || '').trim().toUpperCase()).filter(Boolean),
  );
  const declaredChalIds = new Set<string>(
    (checklist?.challenger_links?.length
      ? checklist.challenger_links.map(l => l.id)
      : (ledger.links || []).filter(l => l.side === 'CHALLENGER').map(l => l.id)
    ).map(id => String(id || '').trim().toUpperCase()).filter(Boolean),
  );

  const brokenDefIds = new Set<string>();
  const brokenChalIds = new Set<string>();
  for (const c of ledger.collisions || []) {
    if (c.grade === 'DEFENDER_LINK_BROKEN' && c.def_link) brokenDefIds.add(c.def_link.trim().toUpperCase());
    if (c.grade === 'CHALLENGER_LINK_BROKEN' && c.chal_link) brokenChalIds.add(c.chal_link.trim().toUpperCase());
  }

  for (const l of ledger.links || []) {
    if (l.status !== 'NARROWED_SPARED') continue;
    const id = l.id.trim().toUpperCase();
    const brokenSet = l.side === 'DEFENDER' ? brokenDefIds : brokenChalIds;
    if (brokenSet.has(id)) {
      defects.push({
        item_id: l.id,
        code: 'NARROWED_BROKEN_CONTRADICTION',
        reason: `${l.side} ${l.id} cannot be both NARROWED_SPARED and broken in a collision`,
      });
    }
  }

  const ansBySideVerse = new Map<string, AnswerGrade>();
  for (const ac of ledger.answer_checks) {
    const k = `${ac.side}|${normVerseRef(ac.verse)}`;
    ansBySideVerse.set(k, ac.grade);
    if (ac.grade === 'UNANSWERED') {
      const blocks = extractAnswerBlocksForVerse(rounds, ac.side, ac.verse);
      if (blocks.length > 0) {
        defects.push({
          item_id: ac.id,
          code: 'FALSE_UNANSWERED',
          reason: `${ac.side} has a laid answer block for ${ac.verse}; UNANSWERED is valid only when no answer block exists`,
        });
      }
    }
  }

  const undVerses = new Set<string>();
  for (const c of ledger.collisions) {
    if (c.grade === 'UNDERDETERMINED') {
      const v = normVerseRef(c.pressed_verse || c.verse);
      if (v) undVerses.add(v);
    }
  }

  const unfootedLinks = new Set<string>();
  for (const l of ledger.links) {
    if (l.status === 'UNFOOTED_L4' || l.status === 'CONCEDED') {
      unfootedLinks.add(`${l.side}|${l.id.toUpperCase()}`);
    }
  }

  for (const c of ledger.collisions) {
    if (c.grade !== 'DEFENDER_LINK_BROKEN' && c.grade !== 'CHALLENGER_LINK_BROKEN') continue;
    const brokenSide: LedgerSide = c.grade === 'DEFENDER_LINK_BROKEN' ? 'DEFENDER' : 'CHALLENGER';
    const brokenLinkId = brokenSide === 'DEFENDER' ? c.def_link.trim().toUpperCase() : c.chal_link.trim().toUpperCase();
    const declaredIds = brokenSide === 'DEFENDER' ? declaredDefIds : declaredChalIds;
    if (!brokenLinkId || (declaredIds.size > 0 && !declaredIds.has(brokenLinkId))) {
      defects.push({
        item_id: c.id,
        code: 'UNDECLARED_LINK_ID',
        reason: `${c.id} breaks undeclared ${brokenSide} link ID "${brokenLinkId || '(empty)'}"`,
      });
    }
    const pressedVerse = String(c.pressed_verse || c.verse || '').trim();
    const quotedAnswer = String(c.quoted_answer || '').trim();
    const whyNotFit = String(c.why_not_fit || '').trim();

    // (d) All 4 parts present: pressed_verse, quoted_answer, why_not_fit, and [L4] on >= 2 lower layers.
    if (!pressedVerse || !quotedAnswer || !whyNotFit || !hasFourValidLayers(c.layers)) {
      defects.push({
        item_id: c.id,
        code: 'MISSING_FOUR_PARTS',
        reason: `${c.id} (${c.grade}) requires pressed_verse, quoted_answer, why_not_fit, and [L4] backed by >=2 lower layers`,
      });
    }

    // (a) KJV exactness check on pressed_verse quote and [L1] when callback supplied
    const pressedRef = normVerseRef(pressedVerse);
    const pressedQuoteM = pressedVerse.match(/["\u201C]([^"\u201D]+)["\u201D]/);
    if (kjvCheckFn && pressedRef) {
      const l1Bad = Boolean(c.layers?.l1) && !kjvCheckFn(pressedRef, c.layers!.l1!);
      const pvBad = Boolean(pressedQuoteM?.[1]) && !kjvCheckFn(pressedRef, pressedQuoteM![1]);
      if (l1Bad || pvBad) {
        defects.push({
          item_id: c.id,
          code: 'KJV_MISMATCH',
          reason: `${c.id} quote does not match exact 1611 KJV for ${pressedRef}`,
        });
      }
    }

    const answerBlocks = extractAnswerBlocksForVerse(rounds, brokenSide, pressedVerse);

    // (c) Single definition of UNANSWERED: strictly no answer block exists at pressed verse
    const claimsUnanswered = /\b(?:PRESSED\s+UNANSWERED|UNANSWERED)\b/i.test(`${whyNotFit} ${quotedAnswer}`);
    if (claimsUnanswered && answerBlocks.length > 0) {
      defects.push({
        item_id: c.id,
        code: 'FALSE_UNANSWERED',
        reason: `${c.id} claims UNANSWERED on ${pressedVerse}, but ${brokenSide} has a laid answer block at that verse`,
      });
    }

    // (b) Quoted answer must appear verbatim inside the side's laid answer block at pressedVerse
    // (or, when no verse-specific block exists, inside that side's non-conclusion round text so fabricated quotes fail).
    if (quotedAnswer && !claimsUnanswered) {
      const qNorm = normText(quotedAnswer);
      if (answerBlocks.length > 0) {
        const inBlock = answerBlocks.some(b => normText(b).includes(qNorm));
        if (!inBlock) {
          defects.push({
            item_id: c.id,
            code: 'ANSWER_QUOTE_NOT_IN_BLOCK',
            reason: `${c.id} quoted_answer is not a verbatim substring of ${brokenSide}'s answer block at ${pressedVerse}`,
          });
        }
      } else {
        const sideRoundKeys = brokenSide === 'DEFENDER' ? ['CR1', 'CR2', 'CR3', 'CR4'] : ['DR1', 'DR2', 'DR3', 'DR4'];
        const nonConclusionText = sideRoundKeys
          .map(rk => String(rounds[rk] || ''))
          .filter(Boolean)
          .flatMap(raw => raw.split(/\n(?=#{1,4}\s+|ANSWER\s*:|LINK\s+\d+\s*:)/i))
          .filter(sec => !/DECLARED\s+CHAIN|MY\s+POSITION|FOUNDATIONAL\s+STAMP/i.test(sec.split(/\r?\n/, 1)[0] || ''))
          .join('\n');
        if (nonConclusionText.trim() && !normText(nonConclusionText).includes(qNorm)) {
          defects.push({
            item_id: c.id,
            code: 'ANSWER_QUOTE_NOT_IN_BLOCK',
            reason: `${c.id} quoted_answer is not found verbatim in ${brokenSide}'s non-conclusion rounds`,
          });
        }
      }
    }

    // (e) Zero internal contradiction: cannot break on a verse graded MEETS or foot on a verse
    // graded MEETS/UNDERDETERMINED by the same judge unless backed by pressedRef===MISSES, a distinct MISSES verse, or UNFOOTED_L4.
    const hasLinkFailureBacking = unfootedLinks.has(`${brokenSide}|${brokenLinkId}`);
    const footingRefs = [
      ...extractVerseRefs(c.layers?.l1 || ''),
      ...extractVerseRefs(c.layers?.l3 || ''),
    ];
    const hasDistinctMissesBacking = footingRefs.some(
      r => r !== pressedRef && ansBySideVerse.get(`${brokenSide}|${r}`) === 'MISSES',
    );
    const pressedGrade = ansBySideVerse.get(`${brokenSide}|${pressedRef}`);

    if (pressedGrade === 'MEETS' && !hasDistinctMissesBacking && !hasLinkFailureBacking) {
      defects.push({
        item_id: c.id,
        code: 'INTERNAL_CONTRADICTION',
        reason: `${c.id} breaks ${brokenSide} on ${pressedVerse} while the same judge graded ${pressedVerse} MEETS`,
      });
    } else if (pressedGrade !== 'MISSES' && !hasDistinctMissesBacking && !hasLinkFailureBacking) {
      const contradictedFoot = footingRefs.find(
        r =>
          r !== pressedRef &&
          (undVerses.has(r) || ansBySideVerse.get(`${brokenSide}|${r}`) === 'MEETS'),
      );
      if (contradictedFoot) {
        defects.push({
          item_id: c.id,
          code: 'INTERNAL_CONTRADICTION',
          reason: `${c.id} foots ${c.grade} on ${contradictedFoot}, which the same judge graded MEETS or UNDERDETERMINED`,
        });
      }
    }
  }

  return { valid: defects.length === 0, defects };
}

/**
 * Pure Permanent 3-Line Symmetric Reducer (`Rulings 184 & 185`, `L1`):
 * - `NULL` / empty ledger fails closed safely to `UNDERDETERMINED` (zero throw).
 * - `narrow_cap = Math.max(0, narrowed_spared - 2)` per side (`Ruling 184`).
 * - `keystone` derived strictly from Defender's last/keystone link (never a separate LLM field).
 * - Standing NEVER reads `SELF-SUPPORTED` beside any failure (`total >= 1`) or broken keystone.
 * - `verdict_tag` strictly `'HELD'` (Defender stands) or `'BROKEN'` (Defender breaks) (`L1`, zero `'PARTIAL'`).
 * - 3-line verdict: Def stands -> `DEFENDER WINS`; Def breaks & Chal stands -> `CHALLENGER WINS`; Both break -> `UNDERDETERMINED`.
 */
export function deriveSeatOutcome(
  ledger: VerdictLedger | null | undefined,
  opts?: DeriveSeatOptions,
): DerivedSeatOutcome {
  const emptyZero: SideBreakdown = { breaks: 0, unfooted: 0, conceded: 0, narrow_cap: 0, total: 0 };
  if (
    !ledger ||
    !Array.isArray(ledger.links) ||
    !Array.isArray(ledger.collisions) ||
    (ledger.links.length === 0 &&
      ledger.collisions.length === 0 &&
      (!Array.isArray(ledger.answer_checks) || ledger.answer_checks.length === 0))
  ) {
    return {
      verdict_tag: 'BROKEN',
      result_word: 'UNDERDETERMINED',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'COLLAPSED',
      keystone: 'BROKEN',
      def_breakdown: emptyZero,
      chal_breakdown: emptyZero,
      conceded_links: 0,
      challenger_conceded_links: 0,
      conceded_split: '0v0',
      dual_self_supported_alarm: false,
      def_chain_failed: true,
      chal_chain_failed: true,
      broken_lines_flag: 'DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN',
    };
  }

  const cfoSet = new Set((opts?.cfo_sides || []).map(s => String(s || '').trim().toUpperCase()));
  const cfoDef = cfoSet.has('DEFENDER');
  const cfoChal = cfoSet.has('CHALLENGER');

  const brokenDef = new Set<string>();
  const brokenChal = new Set<string>();
  for (const c of ledger.collisions || []) {
    if (c.grade === 'DEFENDER_LINK_BROKEN' && c.def_link) {
      brokenDef.add(c.def_link.trim().toUpperCase());
    } else if (c.grade === 'CHALLENGER_LINK_BROKEN' && c.chal_link) {
      brokenChal.add(c.chal_link.trim().toUpperCase());
    }
  }

  const computeSide = (
    side: LedgerSide,
    brokenSet: Set<string>,
  ): { bd: SideBreakdown; concededSet: Set<string> } => {
    const sideLinks = (ledger.links || []).filter(l => l.side === side);
    const unfootedSet = new Set<string>();
    const concededSet = new Set<string>();
    let narrowedSpared = 0;

    for (const l of sideLinks) {
      const id = l.id.trim().toUpperCase();
      if (l.status === 'UNFOOTED_L4') {
        if (!brokenSet.has(id)) unfootedSet.add(id);
      } else if (l.status === 'CONCEDED') {
        if (!brokenSet.has(id) && !unfootedSet.has(id)) concededSet.add(id);
      } else if (l.status === 'NARROWED_SPARED') {
        // F2: exclude links already broken in a collision so a link is never double-counted
        if (!brokenSet.has(id)) narrowedSpared++;
      }
    }

    const narrowCap = Math.max(0, narrowedSpared - 2);
    const breaks = brokenSet.size;
    const unfooted = unfootedSet.size;
    const conceded = concededSet.size;
    const total = breaks + unfooted + conceded + narrowCap;
    return { bd: { breaks, unfooted, conceded, narrow_cap: narrowCap, total }, concededSet };
  };

  const defCalc = computeSide('DEFENDER', brokenDef);
  const chalCalc = computeSide('CHALLENGER', brokenChal);

  // F1 (`WALL-15804` / `Q2`): keystone breaks ONLY on explicit collision break (`DEFENDER_LINK_BROKEN`),
  // explicit `CONCEDED` (Commitment 15), or `cfoDef` -- NEVER for `UNFOOTED_L4` or `NARROWED_SPARED`.
  const defLinks = (ledger.links || []).filter(l => l.side === 'DEFENDER');
  let keystoneId = defLinks.find(l => l.is_keystone === true)?.id?.trim().toUpperCase() || '';
  if (!keystoneId && defLinks.length > 0) {
    let maxNum = -1;
    for (const l of defLinks) {
      const m = l.id.match(/(\d+)/);
      const n = m ? Number(m[1]) : 0;
      if (n >= maxNum) {
        maxNum = n;
        keystoneId = l.id.trim().toUpperCase();
      }
    }
  }
  const keystone: 'STANDS' | 'BROKEN' =
    cfoDef || (keystoneId !== '' && (brokenDef.has(keystoneId) || defCalc.concededSet.has(keystoneId)))
      ? 'BROKEN'
      : 'STANDS';

  const defense_standing: StandingLabel =
    cfoDef || keystone === 'BROKEN' || defCalc.bd.total >= 2
      ? 'COLLAPSED'
      : defCalc.bd.total === 1
        ? 'PROP-DEPENDENT'
        : 'SELF-SUPPORTED';

  const challenge_standing: StandingLabel =
    cfoChal || chalCalc.bd.total >= 2
      ? 'COLLAPSED'
      : chalCalc.bd.total === 1
        ? 'PROP-DEPENDENT'
        : 'SELF-SUPPORTED';

  const def_chain_failed = defense_standing === 'COLLAPSED';
  const chal_chain_failed = challenge_standing === 'COLLAPSED';

  // L1 (`WALL-15993`): verdict_tag strictly HELD (Def stands) or BROKEN (Def breaks), zero PARTIAL.
  const verdict_tag: VerdictTag = def_chain_failed ? 'BROKEN' : 'HELD';

  // Ruling 185: Permanent 3-Line Symmetric Matrix
  const result_word: SeatResultWord = !def_chain_failed
    ? 'DEFENDER WINS'
    : !chal_chain_failed
      ? 'CHALLENGER WINS'
      : 'UNDERDETERMINED';

  // Ruling 176: 0 vs 0 ringed alarm fires ONLY when both chains are SELF-SUPPORTED (never flips DEFENDER WINS)
  const dual_self_supported_alarm =
    defense_standing === 'SELF-SUPPORTED' && challenge_standing === 'SELF-SUPPORTED';

  // ASK 517 SQL parity: emit `<SIDE> LINK BROKEN` ONLY when that side's chain actually FAILED (`COLLAPSED`).
  const brokenParts: string[] = [];
  if (def_chain_failed) brokenParts.push('DEFENDER LINK BROKEN');
  if (chal_chain_failed) brokenParts.push('CHALLENGER LINK BROKEN');
  const broken_lines_flag = brokenParts.length > 0 ? brokenParts.join(', ') : 'none';

  return {
    verdict_tag,
    result_word,
    defense_standing,
    challenge_standing,
    keystone,
    def_breakdown: defCalc.bd,
    chal_breakdown: chalCalc.bd,
    conceded_links: defCalc.bd.total,
    challenger_conceded_links: chalCalc.bd.total,
    conceded_split: `${defCalc.bd.total}v${chalCalc.bd.total}`,
    dual_self_supported_alarm,
    def_chain_failed,
    chal_chain_failed,
    broken_lines_flag,
  };
}

/**
 * Pure panel aggregator: strict majority (`> n / 2`, e.g., 2 of 3) with same verdict word decides,
 * else `UNDERDETERMINED` (fewer than 2 seated judges -> `NO VERDICT`).
 */
export function aggregatePanelOutcomes(seats: PanelSeatSummary[]): PanelVerdictResult {
  const seated = (seats || []).filter(s => s && s.removed !== true);
  const n = seated.length;
  if (n < 2) {
    return {
      outcome: 'NO VERDICT',
      panel_verdict: 'NO VERDICT',
      panel_split: n === 1 ? '1-0' : null,
      seated_count: n,
      defender_wins: 0,
      challenger_wins: 0,
      undetermined: 0,
      dual_alarm_seats: [],
      dual_self_supported_alarm: false,
    };
  }

  let dw = 0;
  let cw = 0;
  let uw = 0;
  let heldCount = 0;
  let brokenCount = 0;
  const dualAlarmSeats: string[] = [];

  for (const s of seated) {
    if (s.derived.result_word === 'DEFENDER WINS') dw++;
    else if (s.derived.result_word === 'CHALLENGER WINS') cw++;
    else uw++;
    if (s.derived.verdict_tag === 'HELD') heldCount++;
    else brokenCount++;
    if (s.derived.dual_self_supported_alarm) dualAlarmSeats.push(s.seat);
  }

  // N3: align 2-seat HELD+BROKEN split with live governing SQL `public.derive_debate_outcome` (stages_persist.ts:1903-1959).
  if (n === 2 && heldCount === 1 && brokenCount === 1) {
    return {
      outcome: 'UNGRADED \u2014 REVIEW',
      panel_verdict: 'CONTESTED',
      panel_split: '1-1',
      seated_count: n,
      defender_wins: dw,
      challenger_wins: cw,
      undetermined: uw,
      dual_alarm_seats: dualAlarmSeats,
      dual_self_supported_alarm: dualAlarmSeats.length > 0,
    };
  }

  const maj = Math.floor(n / 2) + 1;
  const panel_verdict: PanelVerdictResult['panel_verdict'] =
    heldCount >= maj ? 'HELD' : brokenCount >= maj ? 'BROKEN' : 'SPLIT';

  let outcome: PanelVerdictResult['outcome'];
  let panel_split: string;
  if (dw * 2 > n) {
    outcome = 'DEFENDER PREVAILS';
    panel_split = `${dw}-${n - dw}`;
  } else if (cw * 2 > n) {
    outcome = 'CHALLENGER PREVAILS';
    panel_split = `${cw}-${n - cw}`;
  } else {
    outcome = 'UNDERDETERMINED';
    if (uw === n) panel_split = `${uw}-0`;
    else if (uw === 0) panel_split = `${Math.max(dw, cw)}-${Math.min(dw, cw)}`;
    else panel_split = `${dw}-${cw}-${uw}`;
  }

  return {
    outcome,
    panel_verdict,
    panel_split,
    seated_count: n,
    defender_wins: dw,
    challenger_wins: cw,
    undetermined: uw,
    dual_alarm_seats: dualAlarmSeats,
    dual_self_supported_alarm: dualAlarmSeats.length > 0,
  };
}

/**
 * One-shot pure markdown renderer (never re-parsed for grading!).
 * Emits readable sections + ONE `[LEDGER DETAIL -- v0.73.0 ...]` + ONE terminal `[AUDIT v61 ...]` stamp.
 */
export function renderLedgerMarkdown(
  seat: string,
  ledger: VerdictLedger,
  derived: DerivedSeatOutcome,
): string {
  const fmtLayers = (l?: FourLayers): string => {
    if (!l) return '';
    const parts: string[] = [];
    if (l.l1) parts.push(`[L1] ${l.l1}`);
    if (l.l2) parts.push(`[L2] ${l.l2}`);
    if (l.l3) parts.push(`[L3] ${l.l3}`);
    if (l.l4) parts.push(`[L4] ${l.l4}`);
    return parts.join(' | ');
  };

  const linkLines = (ledger.links || []).map(l => {
    const ks = l.is_keystone ? ' (KEYSTONE)' : '';
    const tail = [l.reason, fmtLayers(l.layers)].filter(Boolean).join(' -- ');
    return `- ${l.side} ${l.id}${ks}: ${l.status}${tail ? ` -- ${tail}` : ''}`;
  });

  const ansLines = (ledger.answer_checks || []).map(a => {
    const q = a.quoted_answer ? ` -- ANSWER: "${a.quoted_answer}"` : '';
    const lay = fmtLayers(a.layers);
    return `- ${a.id} (${a.side} ${a.verse}): ${a.grade}${q}${lay ? ` -- ${lay}` : ''}`;
  });

  const colLines = (ledger.collisions || []).map(c => {
    const q = c.quoted_answer ? ` -- ANSWER: "${c.quoted_answer}"` : '';
    const why = c.why_not_fit ? ` -- WHY: ${c.why_not_fit}` : '';
    const lay = fmtLayers(c.layers);
    return `- ${c.id}: ${c.def_link} vs ${c.chal_link} (${c.pressed_verse || c.verse}): ${c.grade}${q}${why}${lay ? ` -- ${lay}` : ''}`;
  });

  const d = derived.def_breakdown;
  const c = derived.chal_breakdown;
  const detailLine =
    `[LEDGER DETAIL -- v0.73.0 | ` +
    `DEF ${derived.defense_standing} (breaks=${d.breaks}, unfooted=${d.unfooted}, conceded=${d.conceded}, narrow_cap=${d.narrow_cap}, KS=${derived.keystone}) | ` +
    `CHAL ${derived.challenge_standing} (breaks=${c.breaks}, unfooted=${c.unfooted}, conceded=${c.conceded}, narrow_cap=${c.narrow_cap})]`;

  const auditLine =
    `[AUDIT v61: ENGINE RESULT -- SEAT: ${seat}; WORD: ${derived.result_word}; RULE: Ruling 185; BROKEN LINES ${derived.broken_lines_flag}; END]`;

  return [
    'DERIVED SUMMARY',
    `VERDICT: ${derived.verdict_tag}`,
    `RESULT: ${derived.result_word}`,
    `KEYSTONE: ${derived.keystone}`,
    `DEFENSE STANDING: ${derived.defense_standing} (total=${d.total}: breaks=${d.breaks}, unfooted=${d.unfooted}, conceded=${d.conceded}, narrow_cap=${d.narrow_cap})`,
    `CHALLENGE STANDING: ${derived.challenge_standing} (total=${c.total}: breaks=${c.breaks}, unfooted=${c.unfooted}, conceded=${c.conceded}, narrow_cap=${c.narrow_cap})`,
    ...(derived.dual_self_supported_alarm
      ? ['ALARM: RULING 176 -- BOTH SIDES SELF-SUPPORTED (0 vs 0)']
      : []),
    '',
    'LINKS',
    ...(linkLines.length ? linkLines : ['- none']),
    '',
    'ANSWER CHECKS',
    ...(ansLines.length ? ansLines : ['- none']),
    '',
    'COLLISIONS',
    ...(colLines.length ? colLines : ['- none']),
    '',
    detailLine,
    auditLine,
  ].join('\n');
}

/**
 * Parses the write-only `[LEDGER DETAIL -- v0.73.0 ...]` line for Result table / Dashboard rendering.
 */
export function parseLedgerDetailLine(rawText: string | null | undefined): ParsedLedgerDetail | null {
  const txt = String(rawText || '');
  const m = txt.match(
    /\[LEDGER DETAIL -- (v[\d.]+) \| DEF (SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED) \(breaks=(\d+), unfooted=(\d+), conceded=(\d+), narrow_cap=(\d+), KS=(STANDS|BROKEN)\) \| CHAL (SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED) \(breaks=(\d+), unfooted=(\d+), conceded=(\d+), narrow_cap=(\d+)\)\]/,
  );
  if (!m) return null;
  return {
    version: m[1],
    def_standing: m[2] as StandingLabel,
    def_breaks: Number(m[3]),
    def_unfooted: Number(m[4]),
    def_conceded: Number(m[5]),
    def_narrow_cap: Number(m[6]),
    keystone: m[7] as 'STANDS' | 'BROKEN',
    chal_standing: m[8] as StandingLabel,
    chal_breaks: Number(m[9]),
    chal_unfooted: Number(m[10]),
    chal_conceded: Number(m[11]),
    chal_narrow_cap: Number(m[12]),
  };
}

/**
 * Pure diff between one judge's atomic ledger and the 1x Central `EnforcerReferenceTable`.
 */
export function diffLedgerAgainstReference(
  ledger: VerdictLedger,
  ref: EnforcerReferenceTable,
): Array<{ item_id: string; kind: EnforcerReferenceItem['kind']; judge_grade: string; enforcer_grade: string; ref: EnforcerReferenceItem }> {
  const diffs: Array<{
    item_id: string;
    kind: EnforcerReferenceItem['kind'];
    judge_grade: string;
    enforcer_grade: string;
    ref: EnforcerReferenceItem;
  }> = [];

  for (const item of ref.items || []) {
    if (item.kind === 'link') {
      const l = ledger.links.find(x => x.id.toUpperCase() === item.id.toUpperCase());
      if (l && l.status !== item.grade) {
        diffs.push({ item_id: item.id, kind: 'link', judge_grade: l.status, enforcer_grade: item.grade, ref: item });
      }
    } else if (item.kind === 'answer_check') {
      const a = ledger.answer_checks.find(x => x.id.toUpperCase() === item.id.toUpperCase());
      if (a && a.grade !== item.grade) {
        diffs.push({ item_id: item.id, kind: 'answer_check', judge_grade: a.grade, enforcer_grade: item.grade, ref: item });
      }
    } else if (item.kind === 'collision') {
      const c = ledger.collisions.find(x => x.id.toUpperCase() === item.id.toUpperCase());
      if (c && c.grade !== item.grade) {
        diffs.push({ item_id: item.id, kind: 'collision', judge_grade: c.grade, enforcer_grade: item.grade, ref: item });
      }
    }
  }
  return diffs;
}

/**
 * Applies Phase 3 Reconsideration (`1` reply per item ID; `ACCEPT` must actually change grade;
 * `HOLD` requires valid 4-layer refutation; layerless reply refused and prior grade stands) and
 * Phase 4 Final-Item Oversight (`B2.5` safeguard: Enforcer reversal disagreed with by >=2 blind judges
 * does NOT apply unless Oversight APPROVEs with 4-layer grounding).
 */
export function applyReconsiderationAndOversight(
  ledger: VerdictLedger,
  seat: string,
  ref: EnforcerReferenceTable,
  replies: ReconsiderationReply[],
  oversight: OversightFinalDecision[],
  blindMajorityDisagreedIds?: Set<string>,
): { ledger: VerdictLedger; applied: number; refused: number } {
  const next: VerdictLedger = {
    links: ledger.links.map(x => ({ ...x })),
    answer_checks: ledger.answer_checks.map(x => ({ ...x })),
    collisions: ledger.collisions.map(x => ({ ...x })),
  };
  const seenIds = new Set<string>();
  const refById = new Map((ref.items || []).map(i => [i.id.toUpperCase(), i]));
  const oversightByKey = new Map(
    (oversight || []).map(o => [`${o.seat}|${o.item_id.toUpperCase()}`, o]),
  );

  const acceptedVetoHandled = new Set<string>();
  let applied = 0;
  let refused = 0;

  for (const r of replies || []) {
    const idKey = String(r.item_id || '').trim().toUpperCase();
    if (!idKey || seenIds.has(idKey)) continue; // 1 reply per item ID (prevents TS58 Spark double-write)
    seenIds.add(idKey);
    const refItem = refById.get(idKey);
    if (!refItem) continue;

    // Layerless / malformed reply is refused and prior grade stands
    if (!hasFourValidLayers(r.layers)) {
      refused++;
      continue;
    }

    const ov = oversightByKey.get(`${seat}|${idKey}`);
    if (r.action === 'HOLD') {
      // Judge held with 4-layer refutation; prior grade stands unless Oversight explicitly VETOes it in the final sweep below.
      applied++;
      continue;
    }

    // ACCEPT path: must change to a genuinely different grade AND respect B2.5 safeguard
    const targetGrade = String(r.new_grade || refItem.grade).trim().toUpperCase();
    if (blindMajorityDisagreedIds?.has(idKey)) {
      const ovApproved = ov && ov.verdict === 'APPROVE' && hasFourValidLayers(ov.layers);
      if (!ovApproved) {
        acceptedVetoHandled.add(idKey);
        refused++;
        continue;
      }
    }
    if (ov && ov.verdict === 'VETO' && hasFourValidLayers(ov.layers)) {
      acceptedVetoHandled.add(idKey);
      refused++;
      continue;
    }

    if (refItem.kind === 'link') {
      const l = next.links.find(x => x.id.toUpperCase() === idKey);
      if (l && targetGrade !== l.status) {
        l.status = targetGrade as LinkStatus;
        l.layers = r.layers;
        if (r.reason) l.reason = r.reason;
        applied++;
      } else {
        refused++;
      }
    } else if (refItem.kind === 'answer_check') {
      const a = next.answer_checks.find(x => x.id.toUpperCase() === idKey);
      if (a && targetGrade !== a.grade) {
        a.grade = targetGrade as AnswerGrade;
        a.layers = r.layers;
        applied++;
      } else {
        refused++;
      }
    } else if (refItem.kind === 'collision') {
      const c = next.collisions.find(x => x.id.toUpperCase() === idKey);
      if (c && targetGrade !== c.grade) {
        c.grade = targetGrade as CollisionGrade;
        c.layers = r.layers;
        if (targetGrade === 'DEFENDER_LINK_BROKEN' || targetGrade === 'CHALLENGER_LINK_BROKEN') {
          if (!c.pressed_verse) c.pressed_verse = c.verse;
          if (!c.why_not_fit) c.why_not_fit = r.reason || refItem.reason || 'Accepted central enforcer four-layer break';
          if (!c.quoted_answer) c.quoted_answer = r.layers?.l4 || refItem.reason || c.verse;
        }
        applied++;
      } else {
        refused++;
      }
    }
  }

  // Phase 4 Final-Item Oversight VETO sweep: honors valid 4-layer Oversight VETOs on ALL final
  // adverse items (including HOLDs and blind adverse items that had no E-RECON reply).
  for (const ov of oversight || []) {
    if (ov.seat !== seat || ov.verdict !== 'VETO' || !hasFourValidLayers(ov.layers)) continue;
    const idKey = String(ov.item_id || '').trim().toUpperCase();
    if (!idKey || acceptedVetoHandled.has(idKey)) continue;
    acceptedVetoHandled.add(idKey);

    const col = next.collisions.find(x => x.id.toUpperCase() === idKey);
    if (col && (col.grade === 'DEFENDER_LINK_BROKEN' || col.grade === 'CHALLENGER_LINK_BROKEN')) {
      col.grade = 'UNDERDETERMINED';
      col.layers = ov.layers;
      if (ov.reason) col.why_not_fit = `OVERSIGHT VETO: ${ov.reason}`;
      applied++;
      continue;
    }
    const lnk = next.links.find(x => x.id.toUpperCase() === idKey);
    if (lnk && (lnk.status === 'CONCEDED' || lnk.status === 'UNFOOTED_L4')) {
      lnk.status = 'STANDS';
      lnk.layers = ov.layers;
      if (ov.reason) lnk.reason = `OVERSIGHT VETO: ${ov.reason}`;
      applied++;
      continue;
    }
    const ans = next.answer_checks.find(x => x.id.toUpperCase() === idKey);
    if (ans && (ans.grade === 'MISSES' || ans.grade === 'UNANSWERED')) {
      ans.grade = 'MEETS';
      ans.layers = ov.layers;
      applied++;
    }
  }

  return { ledger: next, applied, refused };
}
