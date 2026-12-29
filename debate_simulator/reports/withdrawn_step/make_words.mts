// Makes WORDS_OLD_AND_NEW.md for the operator from the approved files and from the engine itself. Usage: node --experimental-strip-types make_words.mts <engine folder>. It stops where an entry is empty.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const E = process.argv[2]; const S = await import(join(E, 'core/withdrawn_step.ts')); const file = (f: string) => readFileSync(join(E, 'tests/fixtures', f), 'utf8');
const q = (t: string) => { if (!t.trim()) throw new Error('an empty entry'); return t.split('\n').map(l => `> ${l}`).join('\n'); };
const pair = (title: string, old: string | null, now: string, note = '') => `### ${title}\n\n${old === null ? '**Old words:** none' : `**Old words:**\n\n${q(old)}`}\n\n**New words:**\n\n${q(now)}\n${note ? `\n${note}\n` : ''}`;
const approved = file('withdrawal_words_8d49f5fc.md'), keystone = file('withdrawal_keystone_places_wall20429.md');
const entries = (t: string) => t.split(/^(?=### )/m).filter(x => /^### /.test(x)).map(x => { const h = /^### (.*)$/m.exec(x)![1], body = x.split(/^## /m)[0]; const o = /^OLD:([\s\S]*?)^NEW:/m.exec(body)![1], n = body.split(/^NEW:$/m)[1]; const lines = (s: string) => (s.match(/^>.*$/gm) || []).map(l => l.replace(/^> ?/, '')).join('\n'); return { h, old: /none/.test(o) && !/^>/m.test(o) ? null : lines(o), now: lines(n) }; });
const all = entries(approved), k = entries(keystone); const e31 = all.find(e => e.h.startsWith('31.'))!; const S_FORM = (await import(join(E, 'core/withdrawn_step_entry.ts'))).stepReadersSystemPrompt().split('\n').at(-1); const cut = ' `laid_under`:'; const head = (t: string) => t.slice(0, t.indexOf(cut));
const rest = all.filter(e => e !== e31); const named = rest.filter(e => /keystone/i.test(e.now) && (e.now.match(/keystone/gi) || []).length > ((e.old || '').match(/keystone/gi) || []).length || /KEYSTONE/i.test(e.h) || /WITHDRAWN when the keystone/.test(e.now)).map(e => e.h.replace(/ \(.*$/, '').replace(/^(\d+)\. /, '$1 (') + ')');
writeFileSync(new URL('./WORDS_OLD_AND_NEW.md', import.meta.url), `# A step taken back: every word, old beside new

NOT LIVE. For your yes by name before it goes live. Printed by a program from the engine and from the words you approved for build and test on 28 December.

**What the rule does.** A side that takes back a whole step in its own words loses each link that step stood under, the keystone included. Where it takes back a line to cure its own bad testimony, the link is kept and the entry still counts. Where it uses that line again later, it forfeits the debate. Both sides alike.

**On the keystone, for you to see by name.** In part B: ${named.join('; ')}. In part C: K1 to K8, the places where a keystone graded WITHDRAWN is checked. All say one thing: a keystone counts as withdrawn when its own side took back the keystone itself or a whole step of it, in any round; the cure of a bad testimony line is no such withdrawal.

**What the paid test showed, and what it did not.** One model (Terra 6.1), one stored debate (27 December), and one short made debate for the forfeit check. The readers' page and the judge's sheet were each run twice, the forfeit check once; $2.00 in all. The forfeit check answered all four of its items rightly. The readers read every line rightly on their second run. On its first sheet the judge wrongly conceded a link, C3, for a verse that had been laid under no link. The line A5 was written against that, and on the second sheet C3 stood and the link whose step was taken back, C4, was conceded; two seats and I counted it apart and agreed. Not tried by any paid run: a judge's OVERRIDE of such a concede and its two approvers, and these words beside the frozen keystone (part C2). How the debaters, the other judges and the enforcers use the words, only a live debate can show.

## PART A. NEW SINCE YOUR YES

The first paid test showed that a reader could take an old line, where a step was only laid, for its withdrawal. These words close that, and a cure that is only said again in a later round no longer costs the link.

${pair('A1. The two readers of a withdrawal: each line is judged by its own words', head(e31.now), head(S.STEP_READERS_WORDS), 'The rest of that page stays as you approved it.')}
${pair('A2. The one return, where the reader gives the line itself as the step', null, S.STEP_IS_THE_LINE)}
${pair('A3. The one return, where a later step holds a cured one and more', null, S.STEP_HOLDS_A_CURE)}
${pair('A4. What the judge is told when its weakest point is no weakest point', 'WEAKEST quotes a line withdrawn or narrowed away from that took no step of the link with it.', 'WEAKEST quotes a line withdrawn or narrowed away from that took no step of the link with it, or a line withdrawn or narrowed as a CURE.')}
${pair('A5. The report, where a step was laid under no link', null, S.STEP_REPORT.noLinkSays)}
### A6. How two cases are settled

1. What a cure only narrowed can still be withdrawn later. That later withdrawal concedes the link.
2. A step narrowed a second time concedes nothing by this rule. The judges grade it by the rule on kept words.

## PART B. AS YOU APPROVED THEM FOR BUILD AND TEST

${rest.map(e => pair(e.h, e.old, e.now)).join('\n')}
${pair('31. The two readers of a withdrawal (its first sentences are now those of A1)', null, S.STEP_READERS_WORDS)}
## PART C. THE PLACES ON THE KEYSTONE, AND THE REPORT

Written by the team after your yes, so that the same rule stands wherever a keystone is checked.

${k.map(e => pair(e.h, e.old, e.now)).join('\n')}
${pair('The lines of the report', null, Object.values(S.STEP_REPORT as Record<string, string>).join('\n'))}
## PART C2. WHERE THIS RULE AND THE FROZEN KEYSTONE MEET

The frozen keystone changed some of the same sentences. Where both rules are on, those sentences carry both. The old words here are those of the frozen keystone.

${Object.entries(S.WORDS_ON_FROZEN as Record<string, readonly [string, string]>).map(([n, [o, w]]) => pair(`Place ${n}`, o, w)).join('\n')}
${pair('Straight after the paragraph NO CHANGE of the frozen keystone, on every page that has it', null, S.NO_CHANGE_LIMIT, 'A side could otherwise quote NO CHANGE to keep a keystone from which it took back a whole step.')}
**A keystone that is NULL.** No words. A step taken back under it is not entered and not printed, because a NULL keystone is not evaluated. The same step under another link still concedes that link.

## PART D. THE HEADINGS AND REPLY FORMS OF THE NEW PAGES

They tell a model where each thing stands and in what form to answer. They carry no rule.

${pair('The page of the two readers', null, ['THE LINKS OF THIS SIDE:', 'THE ROUNDS OF THIS SIDE, each block with the links it stands under:', 'NUMBERED LINES OF THIS SIDE:', "THAT SIDE'S OPEN ENTRIES SHOWN BEFORE THAT ROUND:", 'YOUR ANSWER WAS NOT WHOLE:', S_FORM].join('\n'))}
${pair('The page of the two approvers', null, ['THE LINK (WHOLE):', 'THE WORDS THAT TAKE IT BACK (WHOLE):', 'THE STEP WHERE IT WAS LAID (WHOLE):', '"taken_back":"<the step, in its words; then what the words keep of it, or NOTHING>"', 'the verse on which the step stood, whole'].join('\n'))}
${pair('The page of the forfeit check', null, ['WHERE IT MAY HAVE BEEN LAID:', 'LATER LINES FOUND BY THE SEARCH:', 'Reply with ONE line per item in exact form, one of these two:', 'FORFEIT: <id> -- CONFIRMED -- LINE [<round>] "<that line, whole>" --', 'FORFEIT: <id> -- NOT CONFIRMED --'].join('\n'))}`);
