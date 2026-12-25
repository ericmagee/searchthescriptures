import { readFileSync } from 'node:fs';
const pp = await import(`../wt_cel/supabase/functions/debate-engine-ts/core/panel_pipeline.ts`);
const runs = JSON.parse(readFileSync(new URL('./runs.json', import.meta.url), 'utf8'));
const noteOf = (line: string) => { const i = line.indexOf('[L1]'); return i >= 0 ? line.slice(i) : line; };
const withLinks = (note: string, links: string) => note.replace(/\s*\|\s*\[L4\]/, ` | [LINKS] ${links} | [L4]`);
// A. English words on lines whose [L2] IS shown (all six runs, every close line, word "house" and the 39 others)
const words = ['house','seed','father','son','wife','husband','flesh','born','begat','conceived','knew','virgin','loins','fruit','body','spirit','ghost','mother','child','name','just','law','daughter','sister','brother','king','throne','tribe','priest','blood','lord','man','woman','people','word','holy','anointed','espoused','together','firstborn'];
const hit: Record<string, Record<string, number>> = {}; let tr = 0;
let l4house = 0, n77 = 0;
for (const r of runs) {
  const rt = r.rounds || ''; const tag = r.rt.slice(-8);
  for (const x of (r.lines || []).filter((x: any) => x.rule === 'E-CLOSECON')) {
    const note = noteOf(x.line);
    if (tag === '1evc50lz') { n77++; if (/\bhouse\b/i.test((note.match(/\[L4\]([\s\S]*)$/) || [])[1] || '')) l4house++; }
    for (const w of words) {
      tr++;
      const c = pp.checkCloseEnforcerLinks(withLinks(note, `L1: This verse names the ${w} and that carries the point. L2: This word carries the same sense here. L3: These verses speak of the ${w} in the same way.`), rt, null);
      if (!c.ok && /names a Hebrew or Greek word/.test(c.reason)) { (hit[tag] ||= {})[w] = ((hit[tag] ||= {})[w] || 0) + 1; }
    }
  }
}
console.log('A. every close line x 40 plain English words:', tr, 'trials. Held for a hidden word:', JSON.stringify(hit));
console.log('   Run 77 close lines:', n77, '| with the word house in their own [L4]:', l4house);
// B. agreed tests on Run 78 rounds
const r78 = runs.find((r: any) => r.rt.endsWith('pcaba481')); const rt = r78.rounds;
const kjv = new Map<string, string>([['Luke 2:49', 'And he said unto them, How is it that ye sought me? wist ye not that I must be about my Father\'s business?'], ['Hebrews 12:9', 'Furthermore we have had fathers of our flesh which corrected us, and we gave them reverence: shall we not much rather be in subjection unto the Father of spirits, and live?']]);
const base = '[L1] Luke 2:49 "my Father\'s business" | [L2] NOT LAID -- no Greek word is at issue | [L3] Hebrews 12:9 "we have had fathers of our flesh" | [L4] The close keeps God as Father beside a father of the flesh.';
const sideQ = (rt.match(/"([^"\n]{25,60})"/) || [])[1] || '';
const T: Array<[string, string, boolean]> = [
  ['plain links, [L2] NOT LAID -- reason, no L2 link', 'L1: The verse names his Father. L3: The verse sets two fathers side by side.', true],
  ['a true verse quote (not in rounds text needed)', 'L1: The verse says "wist ye not that I must be about". L3: The verse sets two fathers side by side.', true],
  ['a true quote of a side from the rounds', `L1: The side wrote "${sideQ}". L3: The verse sets two fathers side by side.`, true],
  ['a quote standing in neither', 'L1: The verse says "Joseph was never his father at all". L3: The verse sets two fathers side by side.', false],
  ['"no Greek word is at issue" in a link', 'L1: The verse names his Father and no Greek word is at issue. L3: The verse sets two fathers side by side.', true],
  ['a Strong\'s number named, [L2] not shown', 'L1: The verse names his Father, pater (G3962). L3: The verse sets two fathers side by side.', false],
  ['Greek letters named, [L2] not shown', 'L1: The verse names his Father, \u03c0\u03b1\u03c4\u03ae\u03c1. L3: The verse sets two fathers side by side.', false],
  ['one sentence for all', 'The verses carry the point.', false],
  ['L1 link only', 'L1: The verse names his Father.', false],
  ['links written L1=..., L3=...', 'L1=The verse names his Father, L3=The verse sets two fathers side by side', false],
  ['no LINKS place', '', false],
];
console.log('B. side quote used:', JSON.stringify(sideQ));
for (const [name, links, want] of T) {
  const note = links ? withLinks(base, links) : base;
  const c = pp.checkCloseEnforcerLinks(note, rt, kjv);
  console.log((c.ok === want ? 'AS EXPECTED' : '**NOT AS EXPECTED**'), '|', c.ok ? 'PASS' : 'HELD', '|', name, c.ok ? '' : '=> ' + c.reason);
}
const shown = '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L2] gennao (G1080) | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] The close keeps the begetting.';
for (const [name, links, want] of [
  ['word shown in [L2], named in a link', 'L1: The verse says conceived. L2: gennao (G1080) is the word for begetting. L3: The verse names the seed.', true],
  ['[L2] shown, its link missing', 'L1: The verse says conceived. L3: The verse names the seed.', false],
  ['another number than [L2] shows', 'L1: The verse says conceived, sperma (G4690). L2: gennao is the word for begetting. L3: The verse names the seed.', false],
] as Array<[string, string, boolean]>) {
  const c = pp.checkCloseEnforcerLinks(withLinks(shown, links), rt, null);
  console.log((c.ok === want ? 'AS EXPECTED' : '**NOT AS EXPECTED**'), '|', c.ok ? 'PASS' : 'HELD', '|', name, c.ok ? '' : '=> ' + c.reason);
}
