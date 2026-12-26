/** Part 10 of the Oracle's page words (Wall 19731 A): the approved file, and each older line with the words it had before. */
import { readFileSync } from 'node:fs';
import * as P from '../prompts/intake_prompts.ts';
import { before11 } from './part11_fixture.ts';

export const PART_10_FILE = readFileSync(new URL('./fixtures/oracle_page_words_part10_v3.md', import.meta.url), 'utf8');
/** The quoted lines of the file, in their order: thirteen answers, five pointers, the rule of Section D. */
export const PART_10_LINES = PART_10_FILE.split('\n').filter(l => l.startsWith('> ')).map(l => l.slice(2));
/** [the words now, the words before], Sections B 6, B 7 and C. */
export const PART_10_REPAIRS: Array<[string, string]> = [
  ['What the children have, he likewise took.', 'The verse does not say that he took it in another way.'],
  ['agree that "covenant-origin marker" is your inference, named as [L4]; it stands as you laid it, line upon line from these rows; change no word of the link and withdraw nothing', 'agree that no row has the words "covenant-origin marker" together: they are your inference, named as [L4], and they stand as you laid them; change no word of the link and withdraw nothing'],
  ['say yourself: Matthew 1:1 names this child "the son of David, the son of Abraham"; Zacharias speaks before the birth of Jesus, and that his words are said of this child is your inference, from "the house of his servant David"; being filled is not being conceived.', 'say yourself: the next row tells that covenant as the oath to Abraham (Luke 1:73), and Matthew 1:1 names this child the son of both; Zacharias speaks before the birth of Jesus and does not name him, so that his words are said of this child is your inference, from "the house of his servant David"; being filled is not being conceived; and Acts 10:38 does not tell the time of the anointing.'],
  ['too); (4) say yourself that the rows of (3) say it of David: that his seed', 'too); no row laid says this of Mary; (4) say yourself, where Genesis 3:15 is pressed, that it names no man; it does not deny one either; and always, that the rows of (3) say it of David: that his seed'],
  ['and that Galatians 4:4 names the mother, and Romans 1:3 and Acts 2:30 tell of whose seed his flesh is.', 'and that Galatians 4:4 names no father and denies none.'],
  ['Matthew 1:16 names the mother of whom he was born, and the rows of (2) tell of his father.', 'Matthew 1:16 names the mother of whom he was born; it does not narrate the begetting, and the rows of (2) fill what it leaves quiet.'],
  ['and Romans 1:4 tells his declaration, "according to the spirit of holiness"', 'and no row laid sets "of the Holy Ghost" on the flesh side'],
  ['say that the rows tell what his flesh is of: "of the seed of David according to the flesh" (Romans 1:3), "of the fruit of his loins, according to the flesh" (Acts 2:30)', 'say that Luke 1:35 names no flesh'],
  ['"of the fruit of his loins" (Acts 2:30). Then the sentence of c).', '"of the fruit of his loins" (Acts 2:30). Matthew 1:20 does not say "according to the flesh". Then the sentence of c).'],
  ['name it as an import outside the laid rows', 'name it as an import the text does not state'],
  ['the chain is the proof, and "no verse states it" is never a ground, for either side', "no one verse need state the contrary, and 'no verse states it' is never a ground, for either side"],
  ['only the block WHOSE HOUSE IS STATED, and the block at Luke 1:34 and Luke 1:35 when both are pressed, may name two. When Luke 1:34 and Luke 1:35 are both pressed, the head of the block names both: "ANSWER: Luke 1:34 and Luke 1:35".', 'only the block WHOSE HOUSE IS STATED may name two.'],
  ['Whenever Matthew 1:18, Matthew 1:23, Matthew 1:25, Luke 1:34, or Luke 1:35 is pressed', 'Whenever Matthew 1:18, Matthew 1:25, or Luke 1:34 is pressed'],
  ['whenever Matthew 1:18, Matthew 1:23, Matthew 1:25, Luke 1:34, or Luke 1:35 is pressed', 'whenever Matthew 1:18, Matthew 1:25, or Luke 1:34 is pressed'],
];
export const PART_10 = [P.ORACLE_DEF_PART_10_ANSWERS, P.ORACLE_DEF_PART_10_POINTERS, P.ORACLE_DEF_LAID_ROWS];
/** The page as it stood before Part 10. */
export const before10 = (page: string, oracle = false): string => {
  let s = before11(page.replace(PART_10.map(p => `\n\n${p}`).join(''), ''), oracle).replace(` ${P.ORACLE_DEF_G4905_BLOCK_STANDS_ALONE}`, '');
  for (const [now, was] of PART_10_REPAIRS) s = s.replace(now, was);
  return s;
};
