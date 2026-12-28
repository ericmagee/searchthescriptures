/** The Challenger's link words (the operator's yes by card, 11:22 CST 12-28; Wall 20520 item 1): the approved file, item by item. */
import { readFileSync } from 'node:fs';

export const LINK_WORDS_FILE = readFileSync(new URL('./fixtures/challenger_links_words.md', import.meta.url), 'utf8');
/** The quoted lines of one numbered item, in the order of the file. */
export const linkWords = (n: number): string[] =>
  LINK_WORDS_FILE.split(`\n## ${n}. `)[1].split('\n## ')[0].split('\n').filter(l => l.startsWith('> ')).map(l => l.slice(2));

/** A page of a debater as it stood before these words, for a test that holds an older text. */
export function beforeLinkWords(t: string): string {
  const [, round1] = linkWords(1), [defOld, defNew] = linkWords(2), [chalOld, chalNew] = linkWords(3);
  return t.replace(`\n\n${round1}`, '').replace(defNew, defOld).replace(chalNew, chalOld);
}
