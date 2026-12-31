/**
 * The keystone statement (Wall 19049 C, YES by W3 and W4; sizes 19041 B). Before a judge grades a keystone, it sets the
 * words of that side beside each verse on which the other side footed its own keystone, and beside its own grants.
 * One rule for both sides. Code prints the lines and checks the quotes; it gives and changes no grade.
 */
import { extractAllCanonicalKjvRefs } from './panel_pipeline.ts';
import { buildGrantsLists } from './panel_artifacts.ts';
import { grantFootingOn, grantFootingWords, grantOfLine, grantsWithoutTakenBack, notOnThePoint, anyGrantFootingOn } from './grant_footing.ts';
import type { CanonicalChecklist, LedgerSide } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;

export function keystoneStatementEnabled(): boolean {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return /^(?:1|true|yes|on)$/i.test(String(env?.KEYSTONE_STATEMENT_ENABLED ?? '').trim());
}

/** Word for word from Wall 19049 C. */
export const KEYSTONE_STATEMENT =
  'Before you grade a keystone, take each verse printed beside it, on which the other side footed its own keystone, and each printed grant of this side that is on the point of the debate, by its G number. Where no printed grant is on that point, write NO GRANT. For each, quote the words of this side, from any round and not withdrawn, that show how its keystone agrees with it, and under them the lower layers this side laid for those words, [L1], [L2] and [L3], in that block or in the round it refers to. Several verses under [L3] are one layer. Words that only set the two side by side do not show how they agree. To say that the other side\'s step is not shown does not show how this side\'s keystone agrees with its own grant. A verse that only states the line again, or the keystone again, is no footing for how they agree. "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference." Where the words do not stand so, write NO FOOTING. Where there are no words, write NONE. You supply nothing yourself (Commitment 2).';

export interface KeystoneLines {
  id: string;
  side: LedgerSide;
  claim: string;
  /** The verses on which the other side footed its own keystone, from its Round 1 chain. */
  verses: string[];
  grants: Array<{ id: string; round: string; sentence: string }>;
}

/** One entry of the list a judge gives with its keystone link. */
export interface KeystoneEntry {
  line: string;
  words: string;
  /** The lower layers laid for the words, or null where the judge writes NO FOOTING. */
  footing: { l1: string; l2: string; l3: string; /** Why a grant is not on the point of the debate; only where the words of that seat ask for it. */ l4?: string } | null;
}

const versesOf = (s: string): string[] => extractAllCanonicalKjvRefs(s).map(r => `${r.book} ${r.chapter}:${r.verse}`);

/** Both keystones. Where the last line of a chain names no verse, the verses of the whole chain are taken (19043 B 1). */
export function keystoneLines(rounds: Rounds, checklist: CanonicalChecklist | null | undefined): KeystoneLines[] {
  if (!checklist) return [];
  const of = {
    DEFENDER: checklist.defender_links.find(l => l.is_keystone),
    CHALLENGER: checklist.challenger_links.find(l => l.is_keystone),
  };
  const footing = (side: LedgerSide): string[] => {
    const own = versesOf(of[side]?.claim || '');
    if (own.length > 0) return own;
    const r1 = String(rounds[side === 'DEFENDER' ? 'CR1' : 'DR1'] || '');
    // A head "against the declared chain" is on the other side's chain.
    const at = r1.search(/^(?![^\n]*\b(?:AGAINST|OPPONENT|PRESS))[\s#*_\d.)]*(?:MY\s+|OWN\s+)*DECLARED\s+CHAIN\b/im);
    return at < 0 ? [] : versesOf(r1.slice(at).trimStart().split(/\n(?=\s*#{1,6}\s)/)[0]);
  };
  const g = buildGrantsLists(rounds);
  return (['DEFENDER', 'CHALLENGER'] as const).flatMap(side => {
    const k = of[side];
    if (!k) return [];
    return [{
      id: k.id,
      side,
      claim: k.claim,
      verses: footing(side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER'),
      grants: (all => (grantFootingOn(side) ? grantsWithoutTakenBack(all, rounds, side) : all))(
        (side === 'DEFENDER' ? g.defenderGrants : g.challengerGrants).map(x => ({ id: x.id, round: x.round, sentence: x.sentence })),
      ),
    }];
  });
}

/** The list stands in the keystone's own entry, before its layers and its grade. */
const KEYSTONE_FORM =
  '{"id":"...","keystone_lines":[{"line":"Book Ch:V|G1|NO GRANT","words":"[ROUND] \\"...\\"|NONE","footing":{"l1":"...","l2":"...","l3":"..."}|"NO FOOTING"}],"layers":{...},"status":"...","reason":"..."}';
/** The same form where a grant can be off the point of the debate. */
const FORM_WITH_POINT = KEYSTONE_FORM.replace('|NONE"', '|NONE|NOT ON THE POINT"').replace('"l3":"..."}', '"l3":"...","l4":"<only where words reads NOT ON THE POINT>"}');

export function formatKeystoneLines(lines: KeystoneLines[]): string {
  return [
    KEYSTONE_STATEMENT,
    ...lines.map(k =>
      [
        `KEYSTONE ${k.id} (${k.side}): ${k.claim}`,
        `VERSES ON WHICH THE OTHER SIDE FOOTED ITS OWN KEYSTONE: ${k.verses.join('; ') || '(none found)'}`,
        'GRANTS OF THIS SIDE:',
        ...(k.grants.length > 0 ? k.grants.map(x => `${x.id} [${x.round}]: "${x.sentence}"`) : ['(none)']),
        ...(k.grants.length > 0 && grantFootingOn(k.side) ? [grantFootingWords(k.side).entry] : []),
      ].join('\n'),
    ),
    ...[true, false].flatMap(point => {
      const its = lines.filter(k => (k.grants.length > 0 && grantFootingOn(k.side)) === point);
      return its.length > 0 ? [`In \`links\`, for ${its.map(k => k.id).join(' and ')}: ${point ? FORM_WITH_POINT : KEYSTONE_FORM}`] : [];
    }),
  ].join('\n\n');
}

export function parseKeystoneEntries(raw: unknown): KeystoneEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(x => x && typeof x === 'object').map(x => {
    const f = x.footing && typeof x.footing === 'object' && !Array.isArray(x.footing) ? x.footing : null;
    const t = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
    return { line: t(x.line), words: t(x.words), footing: f ? { l1: t(f.l1), l2: t(f.l2), l3: t(f.l3), ...(t(f.l4) && anyGrantFootingOn() ? { l4: t(f.l4) } : {}) } : null };
  });
}

const plain = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/(?<=^|[^a-z0-9])'+|'+(?=[^a-z0-9]|$)/g, ' ')
    .replace(/[^a-z0-9']+/g, ' ')
    .trim();
const blank = (s: string): boolean => !s || /^(?:NOT LAID|NONE|N\/A|-+|\.+)\.?$/i.test(s);

export interface KeystoneFault {
  id: string;
  line: string;
  reason: string;
}

/** What code can check: every line has its entry, the words stand in that side's rounds, the layers were laid by it. */
export function keystoneFaults(
  links: Array<{ id: string; keystone_lines?: KeystoneEntry[] }>,
  lines: KeystoneLines[],
  rounds: Rounds,
): KeystoneFault[] {
  const faults: KeystoneFault[] = [];
  for (const k of lines) {
    const own = links.find(l => l.id.trim().toUpperCase() === k.id.toUpperCase())?.keystone_lines || [];
    const said = ['1', '2', '3', '4'].map(n => String(rounds[`${k.side === 'DEFENDER' ? 'CR' : 'DR'}${n}`] || '')).join('\n');
    const saidPlain = ` ${plain(said)} `;
    const laid = new Set(versesOf(said));
    const fault = (line: string, reason: string): void => void faults.push({ id: k.id, line, reason });
    if (own.length === 0) { fault('ALL', 'no list is given'); continue; }
    for (const v of k.verses) if (!own.some(e => versesOf(e.line).includes(v))) fault(v, 'no entry for this verse');
    const each = grantFootingOn(k.side);
    if (each) {
      const left = k.grants.filter(g => !own.some(e => grantOfLine(e.line) === g.id)).map(g => g.id);
      if (left.length > 0) fault(left.join(', '), `no entry for ${left.length > 1 ? 'these printed grants' : 'this printed grant'}. ${grantFootingWords(k.side).leftOut}`);
    } else if (k.grants.length > 0 && !own.some(e => /^NO GRANT\b/i.test(e.line) || k.grants.some(g => new RegExp(`\\b${g.id}\\b`, 'i').test(e.line)))) {
      fault('GRANTS', 'no entry for a grant, and NO GRANT is not written');
    }
    for (const e of own) {
      if (each && notOnThePoint(e.words)) {
        const f = e.footing;
        if (!f || !f.l1 || !f.l2 || !f.l3 || blank(f.l4 || '')) fault(e.line, 'NOT ON THE POINT is written without the four layers of that decision in `footing`');
        continue;
      }
      if (/^NO GRANT\b/i.test(e.line) || /^["'\s]*NONE\b/i.test(e.words)) continue;
      const quotes = [...e.words.matchAll(/["\u201C]([^"\u201C\u201D]+)["\u201D]/g)].map(m => m[1]);
      const given = (quotes.length > 0 ? quotes : [e.words.replace(/\[[CD]R[1-4]\]/gi, ' ')]).flatMap(q => q.split(/\[?\.\.\.\]?|\u2026/)).map(plain).filter(Boolean);
      if (given.length === 0) { fault(e.line, 'no words are quoted, and NONE is not written'); continue; }
      const missing = given.find(q => !saidPlain.includes(` ${q} `));
      if (missing) { fault(e.line, `the quoted words do not stand in the rounds of this side: "${missing.slice(0, 80)}"`); continue; }
      if (!e.footing) continue;
      const shown = [e.footing.l1, e.footing.l2, e.footing.l3].filter(x => !blank(x));
      if (shown.length < 2) { fault(e.line, 'fewer than two lower layers are shown, and NO FOOTING is not written'); continue; }
      const strange = versesOf(`${e.footing.l1}\n${e.footing.l3}`).find(v => !laid.has(v));
      if (strange) fault(e.line, `${strange} was not laid by this side`);
    }
  }
  return faults;
}
