// Makes WORDS_OLD_AND_NEW.md for the operator from the approved files and from the engine itself. Usage: node --experimental-strip-types make_words.mts <engine folder>. It stops where an entry is empty.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const E = process.argv[2]; const S = await import(join(E, 'core/withdrawn_step.ts')); const file = (f: string) => readFileSync(join(E, 'tests/fixtures', f), 'utf8');
const q = (t: string) => { if (!t.trim()) throw new Error('an empty entry'); return t.split('\n').map(l => `> ${l}`).join('\n'); };
const pair = (title: string, old: string | null, now: string, note = '') => `### ${title}\n\n${old === null ? '**Old words:** none' : `**Old words:**\n\n${q(old)}`}\n\n**New words:**\n\n${q(now)}\n${note ? `\n${note}\n` : ''}`;
const approved = file('withdrawal_words_8d49f5fc.md'), keystone = file('withdrawal_keystone_places_wall20429.md');
const entries = (t: string) => t.split(/^(?=### )/m).filter(x => /^### /.test(x)).map(x => { const h = /^### (.*)$/m.exec(x)![1], body = x.split(/^## /m)[0]; const o = /^OLD:([\s\S]*?)^NEW:/m.exec(body)![1], n = body.split(/^NEW:$/m)[1]; const lines = (s: string) => (s.match(/^>.*$/gm) || []).map(l => l.replace(/^> ?/, '')).join('\n'); return { h, old: /none/.test(o) && !/^>/m.test(o) ? null : lines(o), now: lines(n) }; });
const all = entries(approved), k = entries(keystone); const e31 = all.find(e => e.h.startsWith('31.'))!; const cut = ' `laid_under`:'; const head = (t: string) => t.slice(0, t.indexOf(cut));
const rest = all.filter(e => e !== e31);
writeFileSync(new URL('./WORDS_OLD_AND_NEW.md', import.meta.url), `# A step taken back: every word, old beside new

NOT LIVE. For your yes by name before it goes live. Printed by a program from the engine and from the words you approved for build and test on 28 December.

**What the rule does.** A side that takes back a whole step in its own words loses each link that step stood under, the keystone included. Where it takes back a line to cure its own bad testimony, the link is kept and the entry still counts. Where it uses that line again later, it forfeits the debate. Both sides alike.

## PART A. NEW SINCE YOUR YES

The first paid test showed that a reader could take an old line, where a step was only laid, for its withdrawal. These words close that, and a cure that is only said again in a later round no longer costs the link.

${pair('A1. The two readers of a withdrawal: each line is judged by its own words', head(e31.now), head(S.STEP_READERS_WORDS), 'The rest of that page stays as you approved it.')}
${pair('A2. The one return, where the reader gives the line itself as the step', null, S.STEP_IS_THE_LINE)}
${pair('A3. The one return, where a later step holds a cured one and more', null, S.STEP_HOLDS_A_CURE)}
${pair('A4. What the judge is told when its weakest point is no weakest point', 'WEAKEST quotes a line withdrawn or narrowed away from that took no step of the link with it.', 'WEAKEST quotes a line withdrawn or narrowed away from that took no step of the link with it, or a line withdrawn or narrowed as a CURE.')}
### A5. How two cases are settled

1. What a cure only narrowed can still be withdrawn later. That later withdrawal concedes the link.
2. A step narrowed a second time concedes nothing by this rule. The judges grade it by the rule on kept words.

## PART B. AS YOU APPROVED THEM FOR BUILD AND TEST

${rest.map(e => pair(e.h, e.old, e.now)).join('\n')}
${pair('31. The two readers of a withdrawal (its first sentences are now those of A1)', null, S.STEP_READERS_WORDS)}
## PART C. THE PLACES ON THE KEYSTONE, AND THE REPORT

Written by the team after your yes, so that the same rule stands wherever a keystone is checked.

${k.map(e => pair(e.h, e.old, e.now)).join('\n')}
${pair('The lines of the report', null, Object.values(S.STEP_REPORT as Record<string, string>).join('\n'))}`);
