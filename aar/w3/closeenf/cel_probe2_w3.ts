import { readFileSync } from 'node:fs';
const pp = await import(`../wt_cel/supabase/functions/debate-engine-ts/core/panel_pipeline.ts`);
const runs = JSON.parse(readFileSync(new URL('./runs.json', import.meta.url), 'utf8'));
const noteOf = (line: string) => { const i = line.indexOf('[L1]'); return i >= 0 ? line.slice(i) : line; };
const withLinks = (note: string, links: string) => note.replace(/\s*\|\s*\[L4\]/, ` | [LINKS] ${links} | [L4]`);
// 1. L2 fields of lines where an L2 link is required though [L2] names no Strong's number and no Greek or Hebrew letters
let odd = 0; const oddEx = new Set<string>();
// 2. plain English link sentences: do they fire the hidden word reason?
const words = ['house','seed','father','son','wife','husband','flesh','born','begat','conceived','knew','virgin','loins','fruit','body','spirit','ghost','mother','child','name','just','law','daughter','sister','brother','king','throne','tribe','priest','blood','lord','man','woman','people','word','holy','anointed','espoused','together','firstborn'];
const fired: Record<string, Set<string>> = {};
let trials = 0, fires = 0;
for (const r of runs) {
  const rt = r.rounds || ''; const tag = r.rt.slice(-8);
  const close = (r.lines || []).filter((x: any) => x.rule === 'E-CLOSECON').map((x: any) => noteOf(x.line));
  for (const note of close) {
    const l2 = (note.match(/\[L2\]\s*([^|]*)/) || [])[1] || '';
    const c = pp.checkCloseEnforcerLinks(withLinks(note, 'L1: This verse gives the point. L3: These verses agree with it.'), rt, null);
    if (!c.ok && !/\b[GH]\d{1,5}\b/.test(l2) && !/[\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]/.test(l2)) { odd++; oddEx.add(l2.trim().slice(0, 90)); }
  }
  // take the first line whose [L2] is left out (no L2 link needed)
  const base = close.find((note: string) => pp.checkCloseEnforcerLinks(withLinks(note, 'L1: This verse gives the point. L3: These verses agree with it.'), rt, null).ok);
  if (!base) { console.log(tag, 'no line with a left out [L2]'); continue; }
  for (const w of words) {
    trials++;
    const c = pp.checkCloseEnforcerLinks(withLinks(base, `L1: This verse names the ${w} and that carries the point. L3: These verses speak of the ${w} in the same way.`), rt, null);
    if (!c.ok) { fires++; (fired[tag] ||= new Set()).add(w + ' => ' + c.reason.slice(0, 70)); }
  }
}
console.log('lines needing an L2 link whose [L2] names no number and no letters:', odd); for (const e of oddEx) console.log('   [L2]', e);
console.log('plain English link sentences on a line with [L2] left out:', trials, 'trials,', fires, 'held');
for (const [k, v] of Object.entries(fired)) for (const e of v) console.log('  ', k, e);
