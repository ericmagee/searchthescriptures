/**
 * Whether the ASSUMES of a ground (c) names an act that the side infers, a begetting or a knowing: the rule says that such an act is never an
 * ASSUMES (Walls 21748 B 2, 21753, 21759, 21761 D). The words read are the acts themselves and no person of any debate. Nothing here
 * changes a grade; each seat has its own words and its own setting.
 */
import { givenFactLack } from './given_fact.ts';
import type { LedgerLinkEntry, LedgerSide } from './verdict_ledger.ts';

/** "Begotten of the line of ..." tells a house, not the act. */
const OF_A_HOUSE = /\b(?:begotten|born)\s+(?:of|in|into|from)\s+(?:the\s+)?(?:[\w'\u2019]+\s+){0,2}(?:house|line|lineage|seed|tribe|family|stock)\b/gi;
const MATE = '(?:her|a\\s+man|any\\s+man|no\\s+man|not\\s+(?:a|any)\\s+man|(?:his|her|the)\\s+(?:espoused\\s+)?(?:wife|husband))\\b';
/** Any name, but not a verse, a thing of that person, or a person known as something. */
const NAME = "[A-Z][a-z]+\\b(?!['\\u2019]s|\\s+\\d|\\s+(?:as|by|for|to\\s+be)\\b)";
const ACTS = [
  /\b(?:beg[ae]t(?:s|ting)?|begot(?:ten)?)\b/i,
  new RegExp(`\\b(?:knew|knows?|known|knowing)\\s+(?:not\\s+)?${MATE}`, 'i'),
  new RegExp(`\\b(?:[Kk]new|[Kk]nows?|[Kk]nown|[Kk]nowing)\\s+(?:not\\s+)?${NAME}`),
  new RegExp(`\\b(?:been|was|not)\\s+known\\s+(?:of|by)\\s+(?:${MATE}|man\\b|${NAME})`),
  /\b(?:a|an|any|no|the|that|this|such|prior|earlier|inferred)\s+knowing\b(?!\s+(?:that|the|how|what|why)\b)/i,
  /\b(?:went|go|goes|gone|going)\s+in\s+(?:un)?to\s+(?!the\b)/i,
  /^(?![\s\S]*\bangel\b)[\s\S]*\bcame\s+in\s+unto\b/i,
  new RegExp(`\\b(?:lay|lain|lie)\\s+with\\s+(?:him\\b|${MATE}|[A-Z][a-z]+)`),
  /\bunion\s+(?:of|with|between)\b/i,
  /\bact\s+(?:between|of\s+[^.;:]{1,40}?\bwith)\b/i,
];
export const namesInferredAct = (assumes: string): boolean => {
  const said = assumes.replace(OF_A_HOUSE, ' ');
  return ACTS.some(act => act.test(said));
};

/** The links of one side graded "UNFOOTED_L4" on ground (c) whose ASSUMES names such an act. */
export const inferredActLinks = (links: readonly LedgerLinkEntry[] | null | undefined, side: LedgerSide): string[] =>
  (links || []).flatMap(l => {
    if (l?.side !== side || l.status !== 'UNFOOTED_L4' || l.not_entered_no_layers || givenFactLack(side, l.reason) === null) return [];
    const assumes = /\bASSUMES\s*:([\s\S]*?)(?:\bROWS\s+GIVE\s*:|$)/i.exec(String(l.reason ?? '').replace(/[*_`]/g, ''));
    return assumes && namesInferredAct(assumes[1]) ? [l.id.trim().toUpperCase()] : [];
  });
