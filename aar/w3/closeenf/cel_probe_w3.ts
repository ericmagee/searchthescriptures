import { readFileSync } from 'node:fs';
const which = process.argv[2] || 'wt_cel';
const pp = await import(`../${which}/supabase/functions/debate-engine-ts/core/panel_pipeline.ts`);
const ep = await import(`../${which}/supabase/functions/debate-engine-ts/core/enforcer_parse.ts`);
const runs = JSON.parse(readFileSync(new URL('./runs.json', import.meta.url), 'utf8'));
const noteOf = (line: string) => { const i = line.indexOf('[L1]'); return i >= 0 ? line.slice(i) : line; };
const withLinks = (note: string, links: string) => note.replace(/\s*\|\s*\[L4\]/, ` | [LINKS] ${links} | [L4]`);
let n = 0, heldPlain = 0, okAll3 = 0, okL1L3 = 0, l2needed = 0, shEqual = 0, shDiff = 0; const reasons: Record<string, number> = {}; const bad: string[] = [];
const parsed: string[] = [];
for (const r of runs) {
  const rt = r.rounds || '';
  for (const x of r.lines || []) {
    parsed.push(JSON.stringify(ep.parseFourLayerWhy(x.line)));
    if (x.rule !== 'E-CLOSECON') continue;
    n++;
    const note = noteOf(x.line);
    if (!pp.checkCloseEnforcerLinks) continue;
    const a = pp.checkCloseEnforcerLinks(note, rt, null);
    if (!a.ok) heldPlain++;
    const b = pp.checkCloseEnforcerLinks(withLinks(note, 'L1: This verse gives the point the close keeps. L2: This word carries the same sense here. L3: These verses agree with it.'), rt, null);
    if (b.ok) okAll3++; else { for (const m of b.missing) reasons[m] = (reasons[m] || 0) + 1; }
    const c = pp.checkCloseEnforcerLinks(withLinks(note, 'L1: This verse gives the point the close keeps. L3: These verses agree with it.'), rt, null);
    if (c.ok) okL1L3++; else { l2needed++; if (bad.length < 2) bad.push(c.reason + ' <= ' + note.slice(0, 160)); }
    const o = { roundsText: rt, verdict: 'NOT A CONTRADICTION', flaggedLine: '' };
    const s1 = pp.checkEnforcerFourLayerSubstance(note, rt, null, o);
    const s2 = pp.checkEnforcerFourLayerSubstance(withLinks(note, 'L1: This verse gives the point the close keeps. L3: These verses agree with it.'), rt, null, o);
    if (s1.ok === s2.ok) shEqual++; else shDiff++;
  }
}
console.log(which, '| close lines', n, '| held as stored (no LINKS place)', heldPlain, '| pass with 3 links', okAll3, '| pass with L1 and L3 links only', okL1L3, '| L2 link needed', l2needed);
console.log('reasons with 3 links:', JSON.stringify(reasons)); for (const b of bad) console.log('  ', b);
console.log('shared check same result with and without the LINKS place:', shEqual, 'differs:', shDiff);
import { createHash } from 'node:crypto';
console.log('parse hash of all', parsed.length, 'stored lines:', createHash('md5').update(parsed.join('\n')).digest('hex').slice(0, 8));
