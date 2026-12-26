/** Part 11 of the debaters' page words (Wall 19827 A): the approved file, and each of its "Now" and "New" texts in order. */
import { readFileSync } from 'node:fs';
import * as P from '../prompts/intake_prompts.ts';
import { before12 } from './part12_fixture.ts';

export const PART_11_FILE = readFileSync(new URL('./fixtures/oracle_page_words_part11.md', import.meta.url), 'utf8');
export const PART_11: Array<{ item: string; now: string; new: string }> = [];
{
  let item = '', now = '';
  for (const l of PART_11_FILE.split('\n')) {
    item = l.match(/^## ([AB]\d+)\./)?.[1] ?? item;
    now = l.match(/^Now: `(.*)`$/)?.[1] ?? now;
    const words = l.match(/^New: `(.*)`$/)?.[1];
    if (words !== undefined) PART_11.push({ item, now, new: words });
  }
}
/** Two older lines that the Oracle's pages had lost already: the numbers of rulings 392, 393, 397 to 400 and Commitment 6, and the part of a verse. */
const ORACLE_HAD_IT_ALREADY = /^\(the layers are|^\(a press |^PREMISE CHARGE FIDELITY|^as its support\.|^is not a witness: only|^marked not a witness,|^for one premise: |^write the verse whole in the KJV inline/;
/** The words of a page, or of one text of it, as they stood before Part 11, for a test that holds an older text. */
export function before11(t: string, oracle = false): string {
  let s = before12(t).replace(P.ORACLE_CHAL_DD_1_AND_3, P.REV50_CHAL_DD_DISCIPLINE);
  for (const p of [...PART_11].reverse()) {
    if (p.item === 'A7' || p.item === 'B3' || (oracle && ORACLE_HAD_IT_ALREADY.test(p.new))) continue;
    // The first words of B4 stand in other lines too; its own line is on the Challenger's first page.
    if (p.item === 'B4') { if (s.includes('The defender opened:')) s = s.replace(p.new, p.now); continue; }
    // These two short ones stand in other lines too: the words before them tell their own line.
    const lead = p.new === '(binding)' ? 'VERSE CITATION ' : p.new === '(zero new verses,' ? 'against D1..Dn ' : '';
    s = s.replaceAll(lead + p.new, lead + p.now);
  }
  return s;
}
