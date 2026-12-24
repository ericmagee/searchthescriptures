import { readFileSync } from 'node:fs';
const E = 'supabase/functions/debate-engine-ts';
const P = await import(`../wt_nv/${E}/core/panel_pipeline.ts`);
const stored = JSON.parse(readFileSync(new URL('./stored.json', import.meta.url), 'utf8'));
const runs = JSON.parse(readFileSync(new URL('../cel/runs.json', import.meta.url), 'utf8'));
const norm = (q: string) => q.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
let pairs = 0, held = 0, heldInner = 0; const reasons: Record<string, number> = {};
for (const s of stored) {
  const rt: string = runs.find((x: any) => x.rt.endsWith(s.rt)).rounds;
  const es = [...(s.grants.after_r2?.entries || []), ...(s.grants.after_r3?.entries || [])].filter((e: any) => e.quote && rt.includes(e.quote));
  for (const a of es) for (const b of es) { if (a === b) continue; const na = norm(a.quote), nb = norm(b.quote); if (na.includes(nb) || nb.includes(na)) continue; pairs++;
    const c = P.checkEnforcerFourLayerSubstance(`[L1] NO VERSE [${a.round}] "${a.quote}" | [L2] NOT LAID | [L3] [${b.round}] "${b.quote}" | [L4] The grant stands as written.`, 'E-SYN', rt, null, { allowNoVerse: true });
    if (!c.ok) { held++; if (/["\u201c]/.test(a.quote + b.quote)) heldInner++; const k = String(c.reason).replace(/^.*?\): /, '').slice(0, 90); reasons[k] = (reasons[k] || 0) + 1; } }
}
console.log('SYNTHESIS CHECK: pairs of different lines', pairs, '| held', held, '| with an inner quote mark', heldInner); console.log(JSON.stringify(reasons, null, 1));
