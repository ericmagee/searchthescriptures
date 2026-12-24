import { readFileSync } from 'node:fs';
const E = 'supabase/functions/debate-engine-ts';
const W = process.argv[2] || 'wt_nv';
const P = await import(`../${W}/${E}/core/panel_pipeline.ts`);
const stored = JSON.parse(readFileSync(new URL('./stored.json', import.meta.url), 'utf8'));
const runs = JSON.parse(readFileSync(new URL('../cel/runs.json', import.meta.url), 'utf8'));
const norm = (q: string) => q.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
let n = 0;
for (const s of stored) {
  const rt: string = runs.find((x: any) => x.rt.endsWith(s.rt)).rounds;
  const es = [...(s.grants.after_r2?.entries || []), ...(s.grants.after_r3?.entries || [])].filter((e: any) => e.quote && rt.includes(e.quote));
  for (const a of es) for (const b of es) { if (a === b) continue; const na = norm(a.quote), nb = norm(b.quote); if (na.includes(nb) || nb.includes(na)) continue;
    const c = P.checkEnforcerFourLayerSubstance(`[L1] NO VERSE [${a.round}] "${a.quote}" | [L2] NOT LAID | [L3] [${b.round}] "${b.quote}" | [L4] The grant stands as written.`, 'E-SYN', rt, null, { allowNoVerse: true });
    if (!c.ok && /^\[L3\] NO VERSE quote duplicates/.test(String(c.reason).replace(/^.*?\): /, ''))) { n++; console.log(s.rt, '\n  L1:', a.quote.slice(0, 200), '\n  L3:', b.quote.slice(0, 200)); } }
}
console.log('overlap-only holds', n);
