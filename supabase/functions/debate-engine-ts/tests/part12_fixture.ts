/** Part 12 of the Oracle's page words as Defender (the operator's yes by card, 11:35 CST 12-26; Wall 19908). */
import { readFileSync } from 'node:fs';
import * as P from '../prompts/intake_prompts.ts';
import { beforeLinkWords } from './link_words_fixture.ts';

export const PART_12_FILE = readFileSync(new URL('./fixtures/oracle_page_words_part12.md', import.meta.url), 'utf8');

const lines = PART_12_FILE.replace(/\r\n/g, '\n').split('\n');
const lineAfter = (head: string): number => {
  const i = lines.findIndex(l => l.startsWith(head));
  if (i < 0) throw new Error(`Missing heading in Part 12 file: ${head}`);
  return i;
};

/** Items 1..4 and 7(a)-(d) as [label, now, new], parsed verbatim from the approved file. */
export const PART_12_REPLACES: Array<{ item: string; now: string; new: string }> = [
  { item: 'ITEM 1', now: lines[lineAfter('ITEM 1.') + 1].replace(/^Now: /, ''), new: lines[lineAfter('ITEM 1.') + 2].replace(/^New: /, '') },
  { item: 'ITEM 2', now: lines[lineAfter('ITEM 2.') + 1].replace(/^Now: /, ''), new: lines[lineAfter('ITEM 2.') + 2].replace(/^New: /, '') },
  { item: 'ITEM 3', now: lines[lineAfter('ITEM 3.') + 1].replace(/^Now: /, ''), new: lines[lineAfter('ITEM 3.') + 2].replace(/^New: /, '') },
  { item: 'ITEM 4', now: lines[lineAfter('ITEM 4.') + 1].replace(/^Now: /, ''), new: lines[lineAfter('ITEM 4.') + 2].replace(/^New: /, '') },
  {
    item: 'ITEM 7(a) L3',
    now: lines[lineAfter('(a) THE ANSWER AT')].match(/Now: (.*?) New: /)?.[1] ?? '',
    new: lines[lineAfter('(a) THE ANSWER AT')].match(/ New: (.*)$/)?.[1] ?? '',
  },
  {
    item: 'ITEM 7(a) step (2)',
    now: lines[lineAfter('Its step (2).')].replace(/^Its step \(2\)\. Now: /, ''),
    new: lines[lineAfter('Its step (2).') + 1].replace(/^New: /, ''),
  },
  {
    item: 'ITEM 7(b) B2',
    now: lines[lineAfter('(b) B2.')].replace(/^\(b\) B2\. Now: /, ''),
    new: lines[lineAfter('(b) B2.') + 1].replace(/^New: /, ''),
  },
  {
    item: 'ITEM 7(c) LUKE 3:23',
    now: lines[lineAfter('(c) LUKE 3:23')].match(/Now: (.*?) New: /)?.[1] ?? '',
    new: lines[lineAfter('(c) LUKE 3:23')].match(/ New: (.*)$/)?.[1] ?? '',
  },
  {
    item: 'ITEM 7(d) WHO WOULD READ IT SO',
    now: lines[lineAfter('(d) WHO WOULD READ IT SO')].match(/Now: (.*?) New: /)?.[1] ?? '',
    new: lines[lineAfter('(d) WHO WOULD READ IT SO')].match(/ New: (.*)$/)?.[1] ?? '',
  },
];

/** Item 5 verbatim text (lines between ITEM 5 heading and blank line before ITEM 6). */
export const PART_12_ITEM_5 = lines
  .slice(lineAfter('ITEM 5.') + 1, lineAfter('ITEM 6.'))
  .filter(Boolean)
  .join('\n');

/** Item 6 verbatim text (line straight after ITEM 6 heading). */
export const PART_12_ITEM_6 = lines[lineAfter('ITEM 6.') + 1];

/** Restores a page or text to its exact state before Part 12, for older Part 9/10/11 snapshot tests. */
export function before12(t: string): string {
  let s = beforeLinkWords(t)
    .replace(`\n\n${P.ORACLE_DEF_BEFORE_CLOSING_SENTENCE}`, '')
    .replace(`\n\n${P.ORACLE_DEF_SIX_VERSES_CLOSING}`, '');
  for (const r of [...PART_12_REPLACES].reverse()) {
    if (r.item === 'ITEM 7(a) L3') {
      // Scoped strictly to THE ANSWER AT "OF THE HOLY GHOST" [L3] (never touches other blocks).
      s = s.replace(`Galatians 4:29, ${r.new}`, `Galatians 4:29, ${r.now}`);
    } else {
      s = s.replaceAll(r.new, r.now);
    }
  }
  return s;
}
