import { readFileSync } from 'node:fs';
const E = 'supabase/functions/debate-engine-ts';
const O = await import(`../wt_cel/${E}/core/panel_pipeline.ts`);
const Nw = await import(`../wt_nv/${E}/core/panel_pipeline.ts`);
const stored = JSON.parse(readFileSync(new URL('./stored.json', import.meta.url), 'utf8'));
const runs = JSON.parse(readFileSync(new URL('../cel/runs.json', import.meta.url), 'utf8'));
const norm = (q: string) => q.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
let pairs = 0, pp = 0, ph = 0, hp = 0, hh = 0;
for (const s of stored) {
  const rt: string = runs.find((x: any) => x.rt.endsWith(s.rt)).rounds;
  const es = [...(s.grants.after_r2?.entries || []), ...(s.grants.after_r3?.entries || [])].filter((e: any) => e.quote && rt.includes(e.quote));
  for (const a of es) for (const b of es) { if (a === b) continue; const na = norm(a.quote), nb = norm(b.quote); if (na.includes(nb) || nb.includes(na)) continue; pairs++;
    const line = `[L1] NO VERSE [${a.round}] "${a.quote}" | [L2] NOT LAID | [L3] [${b.round}] "${b.quote}" | [L4] The grant stands as written.`;
    const o = O.checkEnforcerFourLayerSubstance(line, 'E-SYN', rt, null, { allowNoVerse: true }).ok;
    const n = Nw.checkEnforcerFourLayerSubstance(line, 'E-SYN', rt, null, { allowNoVerse: true }).ok;
    if (o && n) pp++; else if (o && !n) ph++; else if (!o && n) hp++; else hh++; }
}
console.log('pairs', pairs, '| pass both', pp, '| pass parent, held new', ph, '| held parent, pass new', hp, '| held both', hh);
