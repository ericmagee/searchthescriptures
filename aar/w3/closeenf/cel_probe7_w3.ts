import { readFileSync } from 'node:fs';
const pp = await import(`../wt_cel/supabase/functions/debate-engine-ts/core/panel_pipeline.ts`);
const runs = JSON.parse(readFileSync(new URL('./runs.json', import.meta.url), 'utf8'));
let pass = 0, held = 0; const ex: string[] = [];
for (const r of runs) {
  const rt: string = r.rounds;
  const m = [...rt.matchAll(/\b([A-Za-z]+(?: [a-z]+){7})\b/g)].map(x => x[1]).filter(q => !/"/.test(q));
  for (const q of [m[40], m[400], m[900]].filter(Boolean)) {
    const note = `[L1] Luke 2:49 "my Father's business" | [L2] NOT LAID | [L3] Hebrews 12:9 "we have had fathers of our flesh" | [LINKS] L1: The side wrote "${q}" of this verse. L3: These verses agree. | [L4] The close keeps God as Father beside a father of the flesh.`;
    const c = pp.checkCloseEnforcerLinks(note, rt, null);
    if (c.ok) pass++; else { held++; ex.push(r.rt.slice(-8) + ' "' + q + '" ' + c.reason); }
  }
}
console.log('plain side quotes: pass', pass, 'held', held); ex.forEach(e => console.log(e));
