import { readFileSync } from 'node:fs';
const E = 'supabase/functions/debate-engine-ts';
const R = await import(`../wt_nv/${E}/core/readers_layers_rule.ts`);
const stored = JSON.parse(readFileSync(new URL('./stored.json', import.meta.url), 'utf8'));
const runs = JSON.parse(readFileSync(new URL('../cel/runs.json', import.meta.url), 'utf8'));
const lk = { l1: 'These words give the grant.', l3: 'These words confirm it.' };
const norm = (q: string) => q.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
let ents = 0, inner = 0, pairs = 0, held = 0, heldInner = 0, heldPlain = 0, asym = 0; const ex: string[] = [];
for (const s of stored) {
  const rt: string = runs.find((x: any) => x.rt.endsWith(s.rt)).rounds;
  const es = [...(s.grants.after_r2?.entries || []), ...(s.grants.after_r3?.entries || [])].filter((e: any) => e.quote && rt.includes(e.quote));
  ents += es.length; inner += es.filter((e: any) => /["\u201c]/.test(e.quote)).length;
  for (const a of es) for (const b of es) {
    if (a === b) continue; const na = norm(a.quote), nb = norm(b.quote); if (na.includes(nb) || nb.includes(na)) continue; // truly different lines only
    pairs++;
    const ok = R.hasValidDecisionLayers({ l1: `NO VERSE [${a.round}] "${a.quote}"`, l2: 'NOT LAID', l3: `[${b.round}] "${b.quote}"`, links: lk, l4: 'The grant stands as written.' }, true);
    const rev = R.hasValidDecisionLayers({ l1: `NO VERSE [${b.round}] "${b.quote}"`, l2: 'NOT LAID', l3: `[${a.round}] "${a.quote}"`, links: lk, l4: 'The grant stands as written.' }, true);
    if (ok !== rev) asym++;
    if (!ok) { held++; if (/["\u201c]/.test(a.quote) || /["\u201c]/.test(b.quote)) heldInner++; else { heldPlain++; if (ex.length < 3) ex.push(`${s.rt} L1 ${JSON.stringify(a.quote).slice(0,150)} || L3 ${JSON.stringify(b.quote).slice(0,150)}`); } }
  }
}
console.log('stored grant quotes standing in their rounds:', ents, '| holding a quote mark inside:', inner);
console.log('pairs of two truly different lines:', pairs, '| held by the new check:', held, '| of these with an inner quote mark:', heldInner, '| without:', heldPlain, '| order changes the result:', asym);
ex.forEach(e => console.log('  plain held:', e));
