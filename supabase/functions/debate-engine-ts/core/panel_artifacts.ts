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

export interface PressedWitnessLedgerEntry {
  side: 'DEFENDER' | 'CHALLENGER';
  premise: number;
  link: number | null;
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

const BOOK_REF_SRC =
  '(?:[1-3]\\s)?(?:Song of Solomon|[A-Z][a-z]+(?:\\s+of\\s+[A-Z][a-z]+)?)\\s+\\d+:\\d+(?:\\s*[-\\u2013,]\\s*\\d+)*';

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

function extractPremiseChunks(roundText: string, side: 'DEFENDER' | 'CHALLENGER'): string[] {
  const t = String(roundText || '');
  const hx =
    side === 'CHALLENGER'
      ? /CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi
      : /UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi;
  let i = -1;
  for (const m of t.matchAll(hx)) {
    if (m.index != null) i = m.index;
  }
  if (i < 0) return [];
  let tail = t.slice(i);
  const stop = tail.search(/\n[ \t]*(?:PREMISE COUNT\s*:|---[ \t]*\n)/i);
  if (stop >= 0) tail = tail.slice(0, stop);

  return tail
    .split(/\n(?=\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:))/i)
    .reduce<{ p: string[]; f: boolean | null }>(
      (a, x, idx, A) => {
        const H = (y: string): boolean =>
          /^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:)/i.test(y) &&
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
}

/**
 * Builds the `PRESSED-WITNESS LEDGER` block for the neutral panel judge prompt.
 */
export function buildPressedWitnessLedger(
  rounds: Record<string, string | null | undefined>,
  opts?: { pressChecks?: Array<Record<string, unknown>> | null },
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

      const h = chunk.match(/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\s*)?\**\s*LINK\s+(\d+)\s*:/i);
      const link = h ? +h[1] : side === 'CHALLENGER' ? k + 1 : null;
      const premiseNum = k + 1;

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
    const n = Number(pc.premise ?? pc.n ?? 0);
    const r = String(pc.ref || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const v = String(pc.verdict || pc.status || '').toUpperCase();
    if (s && n && r && v) {
      pressCheckMap.set(`${s}:${n}:${r}`, v);
    }
  }

  const formatSide = (side: 'DEFENDER' | 'CHALLENGER', heading: string): string => {
    const list = entries.filter(e => e.side === side);
    if (!list.length) return `${heading}\n(none)`;
    const lines = list.map(e => {
      const linkStr = e.link != null ? ` (LINK ${e.link})` : '';
      const statusStr =
        e.status === 'OVER CAP'
          ? 'OVER CAP -- not a witness (ruling 393)'
          : e.status === 'PROVEN BY REFERENCE'
            ? `PROVEN BY REFERENCE ([${e.proven_in}])`
            : e.status === 'UNPROVEN'
              ? 'UNPROVEN -- not a witness (ruling 398)'
              : 'PROVEN';
      const pcStatus = pressCheckMap.get(`${e.side}:${e.premise}:${e.ref.toLowerCase()}`);
      const pcSuffix = pcStatus ? ` [E-PRESS: ${pcStatus}]` : '';
      const meansStr = e.means ? ` -- MEANS: "${e.means}"` : '';
      return `- Premise ${e.premise}${linkStr}: ${e.ref} -- ${statusStr}${pcSuffix}${meansStr}`;
    });
    return `${heading}\n${lines.join('\n')}`;
  };

  const defenderCount = entries.filter(e => e.side === 'DEFENDER').length;
  const challengerCount = entries.filter(e => e.side === 'CHALLENGER').length;

  const text = [
    'PRESSED-WITNESS LEDGER (computed from [DR2] and [CR3] PRESSED WITH lines; rulings 392, 393, 398, 399):',
    formatSide('DEFENDER', 'AGAINST THE DEFENDER (from [DR2]):'),
    formatSide('CHALLENGER', 'AGAINST THE CHALLENGER (from [CR3]):'),
  ].join('\n\n');

  return { text, defenderCount, challengerCount, entries };
}

/**
 * Extracts explicit grant, concession, or withdrawal sentences (`G1..Gn`) per side
 * across `CR1..CR4` (Defender) and `DR1..DR4` (Challenger).
 */
export function buildGrantsLists(
  rounds: Record<string, string | null | undefined>,
): GrantsListsResult {
  const grantRe =
    /\b(?:I|we)\s+(?:explicitly\s+|freely\s+|hereby\s+)?(?:grant|concede|withdraw|drop|yield)\b|\b(?:LINK\s+\d+\s*:\s*CONCEDED|I\s+concede\s+that|I\s+grant\s+that)\b/i;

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
      for (const rawLine of txt.split(/\r?\n/)) {
        const clean = rawLine.replace(/[*_`]+/g, '').trim();
        if (!clean || clean.length < 12) continue;
        // Skip prompt headings / boilerplate lines
        if (/^(?:UNSUPPORTED-L4|PRESSED WITH|GAPS LEFT OPEN|DECLARED CHAIN)/i.test(clean)) continue;
        const sentences = clean.split(/(?<=[.!?])\s+(?=[A-Z["\u201c])/);
        for (const sent of sentences) {
          const s = sent.trim();
          if (s.length < 12 || !grantRe.test(s)) continue;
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

  // 4. PRE-CHECK (UNIVERSAL TEST)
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
