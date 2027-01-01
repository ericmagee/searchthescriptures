/**
 * THE LOCK ON THE DEBATERS' PROMPTS. No setting turns it off.
 *
 * 1. Before the first call, and again before each round, each returned round and each resumed step, every fixed text must
 *    give the sha256 that prompts/prompt_sums.ts holds. If one does not, the debate stops, and the message names the file.
 * 2. The page as it is sent, after every later step, must be the fixed text of its seat with the matter of this debate at the
 *    named places, and nothing else. This is read once with marks for the matter before the first call, and again at each send.
 * The guards, sights and conclusions are matter: they are read from the corpus in each debate and are not held here
 * (operator, 2026-12-29 13:52 CST). The page is put together here on its own, not by the builder that it checks.
 */
import * as challengerPage from '../prompts/oracle_challenger_page.ts';
import * as defenderPage from '../prompts/oracle_defender_page.ts';
import * as defenderOtherPage from '../prompts/oracle_defender_page_other_topics.ts';
import * as challengerAdded from '../prompts/oracle_challenger_added_texts.ts';
import * as defenderAdded from '../prompts/oracle_defender_added_texts.ts';
import * as plainChallengerPage from '../prompts/plain_challenger_page.ts';
import * as plainChallengerAdded from '../prompts/plain_challenger_added_texts.ts';
import * as plainDefenderPage from '../prompts/plain_defender_page.ts';
import * as plainDefenderAdded from '../prompts/plain_defender_added_texts.ts';
import { PROMPT_SUMS, type LockedText } from '../prompts/prompt_sums.ts';
import { sha256Hex } from './contracts.ts';

type Message = { role: string; content: string };
type Texts = Record<string, unknown>;
export type OracleRound = 'C1' | 'C2' | 'C3' | 'C4' | 'D1' | 'D2' | 'D3' | 'D4';
export interface StandingMatter { dpos: string; cpos: string; guards: string; conclusions: string; tensions: string }
export interface RoundMatter {
  round: OracleRound;
  topic: string;
  dpos: string;
  cpos: string;
  /** The round of the other side that this round answers. */
  otherRound: string;
  /** Round 3 of the Challenger: the DECLARED CHAIN of its own Round 1. */
  ownChain?: string;
  verseSheet?: string;
  lexicalList?: string;
  extras?: Record<string, string | undefined>;
}
/** What the checkpoint keeps: the sums this debate began with, and the sum of the messages last sent for a round. */
export interface PromptLockRecord {
  sums: Record<string, string>;
  sent?: { round_key: string; sha256: string };
}

const FILES: Record<string, Texts> = {
  'prompts/oracle_challenger_page.ts': challengerPage,
  'prompts/oracle_defender_page.ts': defenderPage,
  'prompts/oracle_defender_page_other_topics.ts': defenderOtherPage,
  'prompts/oracle_challenger_added_texts.ts': challengerAdded,
  'prompts/oracle_defender_added_texts.ts': defenderAdded,
  'prompts/plain_challenger_page.ts': plainChallengerPage,
  'prompts/plain_challenger_added_texts.ts': plainChallengerAdded,
  'prompts/plain_defender_page.ts': plainDefenderPage,
  'prompts/plain_defender_added_texts.ts': plainDefenderAdded,
};

/** The same sum on every machine: a checkout with CRLF line ends gives the sum of the LF text. */
export const sumOf = (text: string): Promise<string> => sha256Hex(text.replace(/\r\n?/g, '\n'));
const stop = (what: string): never => {
  throw new Error(`PROMPT LOCK: ${what} The debate does not go on.`);
};

export async function checkFixedTexts(
  begun?: PromptLockRecord | null,
  files: Record<string, Texts> = FILES,
  held: LockedText[] = PROMPT_SUMS,
): Promise<PromptLockRecord> {
  const sums: Record<string, string> = {};
  for (const [file, texts] of Object.entries(files)) {
    for (const [name, value] of Object.entries(texts)) {
      // A function that sets the matter in is read by what it makes, in checkSentPage.
      if (value === undefined || typeof value === 'function') continue;
      // A list of texts is held whole, names and words.
      const text = typeof value === 'string' ? value : JSON.stringify(value);
      const row = held.find(h => h.file === file && h.name === name);
      if (!row) return stop(`${file}: ${name} has no stored sum.`);
      if ((await sumOf(text)) !== row.sha256) return stop(`${file}: ${name} was changed; it does not give its stored sum.`);
      sums[`${file} ${name}`] = row.sha256;
    }
  }
  for (const h of held) if (!(`${h.file} ${h.name}` in sums)) return stop(`${h.file}: ${h.name} is missing.`);
  for (const [name, sum] of Object.entries(begun?.sums || {})) {
    if (sums[name] !== sum) return stop(`${name} is not the text that this debate began with.`);
  }
  return { ...(begun || {}), sums };
}

interface SeatText { standing: string; rounds: string[]; end: string; own: AddedTexts }
type AddedTexts = typeof challengerAdded.ADDED_TEXTS & typeof defenderAdded.ADDED_TEXTS;
const CHALLENGER: SeatText = {
  standing: challengerPage.CHALLENGER_STANDING_PAGE,
  rounds: [challengerPage.CHALLENGER_ROUND_1, challengerPage.CHALLENGER_ROUND_2, challengerPage.CHALLENGER_ROUND_3, challengerPage.CHALLENGER_ROUND_4],
  end: challengerPage.CHALLENGER_LAYERS_AT_THE_END,
  own: challengerAdded.ADDED_TEXTS as AddedTexts,
};
const DEFENDER: SeatText = {
  standing: defenderPage.DEFENDER_STANDING_PAGE,
  rounds: [defenderPage.DEFENDER_ROUND_1, defenderPage.DEFENDER_ROUND_2, defenderPage.DEFENDER_ROUND_3, defenderPage.DEFENDER_ROUND_4],
  end: defenderPage.DEFENDER_LAYERS_AT_THE_END,
  own: defenderAdded.ADDED_TEXTS as AddedTexts,
};
const DEFENDER_OTHER_TOPICS: SeatText = {
  standing: defenderOtherPage.DEFENDER_OTHER_STANDING_PAGE,
  rounds: [defenderOtherPage.DEFENDER_OTHER_ROUND_1, defenderOtherPage.DEFENDER_OTHER_ROUND_2, defenderOtherPage.DEFENDER_OTHER_ROUND_3, defenderOtherPage.DEFENDER_OTHER_ROUND_4],
  end: defenderOtherPage.DEFENDER_OTHER_LAYERS_AT_THE_END,
  own: defenderAdded.ADDED_TEXTS as AddedTexts,
};

const PLACE = /\{\{([A-Z0-9_]+)\}\}/;
/** The fixed text with the matter of the debate at its places; what is set in is not read for places. */
const withMatter = (fixed: string, matter: Record<string, string>): string =>
  fixed.split(PLACE).map((part, i) => (i % 2 === 0 ? part : part in matter ? matter[part] : stop(`the place {{${part}}} has no matter.`))).join('');

const CHAIN_HEAD = '\n\nYOUR OWN ROUND 1 DECLARED CHAIN ([DR1] -- defend YOUR own thesis and footing for each listed premise):\n';
function matterOf(p: RoundMatter): Record<string, string> {
  const ex = p.extras || {};
  const both = { TOPIC: p.topic, DPOS: p.dpos, G1CL: ex.g1cl || '', G1DECL: ex.g1decl || '', OWB: ex.owb || '' };
  if (p.round[0] === 'C') {
    return {
      ...both, CPOS: p.cpos, DEFENDER_ROUND: p.otherRound, OWN_CHAIN: p.ownChain ? CHAIN_HEAD + p.ownChain : '',
      PV: ex.pv || '', CV: ex.cv || '', PRESSES: ex.presses || '', CR3_AUDIT: ex.cr3_audit ? '\n\n' + ex.cr3_audit : '',
      OWN: ex.own || '', OGRB: ex.ogrb || '', OCB2: ex.ocb2 || '',
    };
  }
  const unnumbered = (list?: string): string => (list || '').replace(/\s*\((?:operator ruling 393|ruling 398)\)/gi, '');
  return { ...both, CHALLENGER_ROUND: p.otherRound, PV: unnumbered(ex.pv), CV: unnumbered(ex.cv), OPEN: ex.open || '', OGRB_D: ex.ogrb_d || '' };
}

function roundPage(text: SeatText, p: RoundMatter): string {
  const n = Number(p.round[1]);
  const grants = p.extras?.mdg && n >= 3 ? '\n\n' + p.extras.mdg : '';
  const page = (withMatter(text.rounds[n - 1], matterOf(p)) + grants).replace(/\n{3,}/g, '\n\n');
  return [page, p.verseSheet, text.end, p.lexicalList].filter(Boolean).join('\n\n');
}

const where = (page: string, right: string): string => {
  let i = 0;
  while (i < page.length && page[i] === right[i]) i++;
  return `at character ${i}, "${page.slice(i, i + 80).replace(/\s+/g, ' ')}" stands where "${right.slice(i, i + 80).replace(/\s+/g, ' ')}" belongs.`;
};

/** The list of open entries: the head, the entries (matter), the count, and in Round 4 the last sentence. */
function openEntriesHold(block: string, own: AddedTexts, round4: boolean): boolean {
  if (block === own.OPEN_ENTRIES_NONE) return true;
  const last = `\n${own.OPEN_ENTRIES_ROUND_4}`;
  if (!block.startsWith(`${own.OPEN_ENTRIES}\n`) || block.endsWith(last) !== round4) return false;
  const rest = round4 ? block.slice(0, -last.length) : block;
  const count = rest.slice(rest.lastIndexOf('\n') + 1);
  const { COUNT, LINKS } = { COUNT: /\d+/.exec(count)?.[0] || '', LINKS: /allowed\. (LINK .+?) (?:is|are) conceded/.exec(count)?.[1] || '' };
  return ['', own.OPEN_ENTRIES_NEXT_CONCEDES, own.OPEN_ENTRIES_LINK_CONCEDED, own.OPEN_ENTRIES_LINKS_CONCEDED].some(end => count === withMatter(own.OPEN_ENTRIES_COUNT + end, { COUNT, LINKS }));
}

/** The messages of a round of the Oracle, as they go out. */
export async function checkSentPage(sent: {
  messages: Message[];
  standing: StandingMatter;
  page: RoundMatter;
  /** The topic is the biological father. */
  fatherTopic: boolean;
  /** The rule on bad testimony stands on the page. */
  rule: boolean;
  openEntries?: string;
  /** The open entries of this side stand under the head that tells how one line is narrowed. */
  cureLine?: boolean;
}): Promise<string> {
  const { messages, page } = sent;
  const text = page.round[0] === 'C' ? CHALLENGER : sent.fatherTopic ? DEFENDER : DEFENDER_OTHER_TOPICS;
  const at = `ROUND_${page.round} of the Oracle as ${page.round[0] === 'C' ? 'Challenger' : 'Defender'}, the page as sent:`;
  if (messages.filter(m => m.role === 'system').length !== 1 || messages[0].role !== 'system') return stop(`${at} it has not one standing page, at its head.`);
  const system = messages[0].content;
  const standing = withMatter(text.standing, {
    DPOS: sent.standing.dpos, CPOS: sent.standing.cpos, GUARDS: sent.standing.guards, CONCLUSIONS: sent.standing.conclusions, TENSIONS: sent.standing.tensions,
  });
  // The rule on bad testimony is set in before the last paragraph of the standing page. A round without DD-2 has the rule that names none.
  const end = standing.lastIndexOf('\n\n');
  const rule = text.rounds[Number(page.round[1]) - 1].includes('DD-2. NO IN-ROUND CONCESSION.') ? text.own.STANDING_RULES : text.own.STANDING_RULES_PAGE_WITHOUT_DD2;
  const rightSystem = sent.rule ? `${standing.slice(0, end)}\n\n${rule}${standing.slice(end)}` : standing;
  if (system !== rightSystem) return stop(`${at} standing page, ${where(system, rightSystem)}`);
  if (messages[1]?.role !== 'user' || messages[1].content !== text.own.POSTURE) return stop(`${at} the posture is not the text of this seat.`);

  const last = messages[messages.length - 1];
  const entries = String(sent.openEntries || '').trim();
  const right = roundPage(text, page) + (entries ? '\n\n' + entries : '');
  if (last.role !== 'user' || last.content !== right) return stop(`${at} ${where(last.content, right)}`);
  const own = sent.cureLine ? { ...text.own, OPEN_ENTRIES: (text === CHALLENGER ? challengerAdded : defenderAdded).OPEN_ENTRIES_WITH_CURE_LINE } : text.own;
  if (entries && !openEntriesHold(entries, own, page.round[1] === '4')) return stop(`${at} the words around the open entries are not the text of this seat.`);
  return sumOfMessages(messages);
}

const sumOfMessages = (messages: Message[]): Promise<string> => sha256Hex(JSON.stringify(messages.map(m => [m.role, m.content])));

/** A returned round sends the same messages again, and then its note. */
export async function checkSentAgain(record: PromptLockRecord | null | undefined, roundKey: string, messages: Message[]): Promise<void> {
  if (record?.sent?.round_key !== roundKey || record.sent.sha256 !== (await sumOfMessages(messages))) stop(`ROUND_${roundKey}B: the page of the returned round is not the page that was sent first.`);
}
