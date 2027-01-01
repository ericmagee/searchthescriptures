/**
 * The texts a debater is given beside its pages. Each of the four seats has its own file of fixed text (the operator, 12-29-2026,
 * 13:35 CST); this file only finds the file of a seat and sets the matter of the debate into the named places.
 */
import * as oracleChallenger from '../prompts/oracle_challenger_added_texts.ts';
import * as oracleDefender from '../prompts/oracle_defender_added_texts.ts';
import * as plainChallenger from '../prompts/plain_challenger_added_texts.ts';
import * as plainDefender from '../prompts/plain_defender_added_texts.ts';

type SharedKey = Extract<keyof typeof plainDefender.ADDED_TEXTS, keyof typeof oracleChallenger.ADDED_TEXTS & keyof typeof plainChallenger.ADDED_TEXTS & keyof typeof oracleDefender.ADDED_TEXTS>;
type OwnKey = Exclude<keyof typeof oracleChallenger.ADDED_TEXTS | keyof typeof oracleDefender.ADDED_TEXTS | keyof typeof plainChallenger.ADDED_TEXTS | keyof typeof plainDefender.ADDED_TEXTS, SharedKey>;
/** Texts that every seat has, and texts that only some seats have. */
export type AddedTexts = Record<SharedKey, string> & Partial<Record<OwnKey, string>>;

const isOracle = (profile: string): boolean => profile === 'oracle' || profile === 'oracle_full';
const fileOf = (side: 'defender' | 'challenger', profile: string) =>
  side === 'defender' ? (isOracle(profile) ? oracleDefender : plainDefender) : isOracle(profile) ? oracleChallenger : plainChallenger;

export const addedTextsOf = (side: 'defender' | 'challenger', profile: string): AddedTexts => fileOf(side, profile).ADDED_TEXTS;

const on = (name: string): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name] ?? '').trim());

/** The Oracle as Challenger reads how one entered line is narrowed: its own text and its own setting. */
export const cureLineChallengerEnabled = (): boolean => on('CURE_LINE_CHALLENGER_ENABLED');

/** The Oracle as Defender reads how one entered line is narrowed: its own text and its own setting. */
export const cureLineDefenderEnabled = (): boolean => on('CURE_LINE_DEFENDER_ENABLED');

/** The texts of a seat for its rounds: the head of the open entries is one of the two whole texts in the seat's file. */
export const roundTextsOf = (side: 'defender' | 'challenger', profile: string): AddedTexts =>
  side === 'challenger' && isOracle(profile) && cureLineChallengerEnabled()
    ? { ...addedTextsOf(side, profile), OPEN_ENTRIES: oracleChallenger.OPEN_ENTRIES_WITH_CURE_LINE }
    : side === 'defender' && isOracle(profile) && cureLineDefenderEnabled()
      ? { ...addedTextsOf(side, profile), OPEN_ENTRIES: oracleDefender.OPEN_ENTRIES_WITH_CURE_LINE }
      : addedTextsOf(side, profile);

/** Sets each named place once. A name with no value stops the page. */
export function setIn(text: string, places: Record<string, string>): string {
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (_, name: string) => {
    if (places[name] === undefined) throw new Error(`ADDED TEXTS: no value for {{${name}}}`);
    return places[name];
  });
}

/** A text that only some seats have. */
export function ownText(texts: AddedTexts, key: OwnKey): string {
  const t = texts[key];
  if (t === undefined) throw new Error(`ADDED TEXTS: this seat has no ${key}`);
  return t;
}

/** The standing page of a round with the rule on bad testimony, before the anchor that ends the Oracle's page. */
export function standingPageWithRules(page: string, side: 'defender' | 'challenger', profile: string, roundKey: string, anchor: string): string {
  const { ADDED_TEXTS, ROUNDS_WITHOUT_DD2 } = fileOf(side, profile);
  const texts: AddedTexts = ADDED_TEXTS;
  const rules = ROUNDS_WITHOUT_DD2.includes(roundKey) ? ownText(texts, 'STANDING_RULES_PAGE_WITHOUT_DD2') : texts.STANDING_RULES;
  const end = `\n\n${anchor}`;
  return isOracle(profile) && page.endsWith(end) ? `${page.slice(0, -end.length)}\n\n${rules}${end}` : `${page}\n\n${rules}`;
}
