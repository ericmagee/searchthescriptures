import { readFileSync } from 'node:fs';
const pp = await import(`../wt_cel/supabase/functions/debate-engine-ts/core/panel_pipeline.ts`);
const runs = JSON.parse(readFileSync(new URL('./runs.json', import.meta.url), 'utf8'));
const forms = readFileSync(new URL('./forms.txt', import.meta.url), 'utf8').split("','").map(f => f.replace(/''/g, "'"));
const noteOf = (line: string) => { const i = line.indexOf('[L1]'); return i >= 0 ? line.slice(i) : line; };
const base = '[L1] Luke 2:49 "my Father\'s business" | [L2] NOT LAID | [L3] Hebrews 12:9 "we have had fathers of our flesh" | [L4] The close keeps God as Father beside a father of the flesh.';
const out: Record<string, string[]> = {};
for (const r of runs) {
  const rt = r.rounds || ''; const tag = r.rt.slice(-8);
  for (const w of forms) {
    const note = base.replace(' | [L4]', ` | [LINKS] L1: Here ${w} is the point. L3: These verses agree. | [L4]`);
    const c = pp.checkCloseEnforcerLinks(note, rt, null);
    if (!c.ok) (out[tag] ||= []).push(w);
  }
}
for (const [k, v] of Object.entries(out)) console.log(k, v.length, v.join(' '));
