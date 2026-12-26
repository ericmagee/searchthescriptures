/**
 * A collision left UNDERDETERMINED without the parts that Commitment 7 asks for goes back once, for either side
 * (W4's list, section 6). The pressed link, its laid answer and the pressing side's meaning are printed under it.
 * No grade is named as the wanted one and none is changed by code; after the one send-back the sheet stands as given.
 */
import { answerBlocks, formatReconPrints, linkBlocks, type ReconPrint } from './recon_shown.ts';
import { linkWordsMissingLines } from './link_words.ts';
import { judgesNewSignedWordsEnabled } from './signed_words.ts';
import { checksAt } from './two_questions.ts';
import type { CanonicalChecklist, DerivedSeatOutcome, LedgerCollisionEntry, LedgerDefect, LedgerSide, VerdictLedger } from './verdict_ledger.ts';

const id = (x: unknown): string => String(x ?? '').trim().toUpperCase();
const words = (s: string): string => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();
const LAYER = '(?:\\[?L[1-3]\\b|layers?\\b|lexicon|cross-?references?\\b|Hebrew|Greek)';
const DECIDES = '(?:decid|settl|exclud|resolv|determin|choos|rul(?:e|es|ing)\\b|shows?\\b|shown|stat(?:e|es|ed)\\b|names?\\b|says?\\b|tells?\\b|laid|given|found|decisive)';
const LACKS = '(?:missing|lack(?:s|ing)?|absent|wanting|silent|needed|needs?)';
/** A lower layer named as missing, or as one that does not decide; a "no" that stands near a layer word is not enough. */
const NAMES_MISSING_LAYER = new RegExp(
  [
    `\\b${LACKS}\\b[^.;]{0,60}${LAYER}`,
    `${LAYER}[^.;]{0,60}\\b${LACKS}\\b`,
    `\\b(?:no|neither|nor|without)\\b[^.;]{0,60}${LAYER}[^.;]{0,60}\\b${DECIDES}`,
    `${LAYER}[^.;]{0,60}(?:\\b(?:not|cannot|neither|never)\\b|n't\\b)[^.;]{0,40}\\b${DECIDES}`,
  ].join('|'),
  'i',
);

/** What an open grade still lacks: the pressed verse quoted, in two words or more, and the lower layer that is missing. Both meanings may rest on the same words (Wall 19404 B). Read in `reason` alone, where the page orders them. */
export function openGradeLacks(c: LedgerCollisionEntry, verseText: string): string[] {
  const said = String(c.reason ?? '');
  const QUOTED = /["\u201C]([^"\u201C\u201D\n]+)["\u201D]/g;
  const verse = ` ${words(verseText)} `;
  const quotes = [...said.matchAll(QUOTED)].map(m => words(m[1])).filter(q => q.includes(' ') && (!verse.trim() || verse.includes(` ${q} `)));
  return [...(quotes.length > 0 ? [] : ['the words of the pressed verse']), ...(NAMES_MISSING_LAYER.test(said.replace(QUOTED, ' ')) ? [] : ['the missing layer'])];
}

export function openGradesWithoutTheirParts(
  collisions: LedgerCollisionEntry[],
  checklist: CanonicalChecklist | null | undefined,
  rounds: Record<string, string | null | undefined>,
  verseText: (ref: string) => string | null | undefined,
): LedgerDefect[] {
  if (!judgesNewSignedWordsEnabled()) return [];
  const back = (collisions || []).flatMap(c => {
    if (c.grade !== 'UNDERDETERMINED') return [];
    const listed = checklist?.collisions?.find(x => id(x.id) === id(c.id));
    const verses = listed?.verses?.length ? listed.verses : [listed?.verse || c.verse];
    const lacks = openGradeLacks(c, verses.map(v => verseText(v) || '').join(' ') || c.pressed_verse || '');
    if (lacks.length === 0) return [];
    const side: LedgerSide = listed?.target_side ?? c.target_side ?? (c.def_link ? 'DEFENDER' : 'CHALLENGER');
    return [{ c, lacks, side, verses, link: (side === 'DEFENDER' ? c.def_link || listed?.def_link : c.chal_link || listed?.chal_link) || '' }];
  });
  if (back.length === 0) return [];
  // One list for all of them, so that a block which stands under one item is named, not printed again, under the next.
  const prints: ReconPrint[] = back.flatMap(({ c, side, verses, link }) => {
    const item = { judge_grade: c.grade, enforcer_grade: '', sides: [side], lift: false };
    const presses = (checklist?.pressed_verses || []).filter(p => p.side === side && verses.some(v => id(v) === id(p.verse)));
    const laid = verses.flatMap(v => {
      const at = presses.filter(p => id(p.verse) === id(v));
      return at.length > 0 ? at.flatMap(p => answerBlocks(rounds, side, v, p.means)) : answerBlocks(rounds, side, v);
    });
    return [
      { ...item, item_id: `${id(c.id)} LINK`, kind: 'link' as const, means: [], blocks: checklist && link ? linkBlocks(rounds, checklist, link) : [] },
      {
        ...item,
        item_id: `${id(c.id)} ANSWER`,
        kind: 'collision' as const,
        means: presses.filter(p => p.means).map(p => ({ side, verse: p.verse, text: p.means! })),
        blocks: laid.filter((b, i) => laid.findIndex(x => x.round === b.round && x.text === b.text) === i),
      },
    ];
  });
  const printed = formatReconPrints(prints);
  return back.map(({ c, lacks, link }) => {
    const line = `COLLISION ${c.id}: you left it UNDERDETERMINED. Rule first which shown meaning the verse's own layers support: its words, the lexicon line quoted whole, its cross-references. If they support one, grade the link by that meaning. If they support both alike, quote the words of the pressed verse that support each and name the missing layer. The same words may stand for both meanings. Write the quotes and the missing layer in \`reason\`. The quotes stand whole; the rest of \`reason\` has its 160 characters.`;
    return {
      item_id: c.id,
      code: 'OPEN_WITHOUT_ITS_PARTS' as const,
      // The link and the answer checks are named here so that their grades are taken too, where the ruling changes them.
      reason: `${line} (LINK ${[link, ...checksAt(c, checklist)].join(', ')})`,
      send_line: line,
      parts_missing: lacks.join('; '),
      send_print: [printed.get(`${id(c.id)} LINK`), printed.get(`${id(c.id)} ANSWER`)].filter(Boolean).join('\n'),
    };
  });
}

/** Each open link by its cause: the judge left a collision open, or a grade is not there to read. It stands in the transcript; no model reads it. */
export function openLinkCauseLines(ledger: VerdictLedger | null | undefined, derived: DerivedSeatOutcome | null | undefined): string[] {
  if (!judgesNewSignedWordsEnabled() || !ledger || !derived) return [];
  return ([['Defender', derived.def_links_summary], ['Challenger', derived.chal_links_summary]] as const).flatMap(([side, summary]) => {
    const open = summary?.open_links || [];
    const left = open.filter(l => (ledger.collisions || []).some(c => c.grade === 'UNDERDETERMINED' && !c.not_entered_no_layers && id(side === 'Defender' ? c.def_link : c.chal_link) === id(l)));
    const noGrade = open.filter(l => !left.includes(l));
    return noGrade.length === 0 ? [] : [`- ${side} links open for want of a grade: ${noGrade.join(', ')}. Links that the judge left open: ${left.join(', ') || 'none'}.`];
  });
}

/** The mark on an open grade whose parts are still missing after the one return. It is stored and stands in the transcript; no model reads it. */
export const partsMissingLines = (collisions: LedgerCollisionEntry[] | null | undefined): string[] => [
  ...(collisions || []).filter(c => c.grade === 'UNDERDETERMINED' && c.parts_missing).map(c => `- Collision ${c.id} (${c.verse}): PARTS MISSING: ${c.parts_missing}`),
  ...linkWordsMissingLines(collisions),
];
