import { readFileSync } from 'node:fs';
const E = 'supabase/functions/debate-engine-ts';
const oldR = await import(`../wt_cel/${E}/core/readers_layers_rule.ts`);
const newR = await import(`../wt_nv/${E}/core/readers_layers_rule.ts`);
const stored = JSON.parse(readFileSync(new URL('./stored.json', import.meta.url), 'utf8'));
let T = 0, withL = 0, mo = 0, mn = 0; const forms: Record<string, number> = {}; const ex: string[] = [];
for (const r of stored) for (const k of ['after_r2', 'after_r3']) {
  const s: string = r.grants?.[k]?.raw_text || ''; if (!s) continue;
  const lines = s.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const tot = lines.filter(l => /^(?:[-*]\s*)?GRANT-LEDGER:/i.test(l) && !/GRANT-LEDGER:\s*NONE\b/i.test(l)).length;
  const lay = lines.filter(l => /^LAYERS:/i.test(l));
  const a = oldR.listGrantsWithoutLayers(s), b = newR.listGrantsWithoutLayers(s);
  T += tot; withL += lay.length; mo += a.length; mn += b.length;
  console.log(r.rt, k, 'grant lines', tot, '| LAYERS lines', lay.length, '| without valid layers: old', a.length, 'new', b.length);
  for (const l of lay) { const m = l.match(/\[LINKS\]\s*(.*?)\s*\|\s*\[L4\]/i); const lk = m ? m[1] : ''; const f = /\bL1\s*[:=]/i.test(lk) ? (/L1\s*=/.test(lk) ? 'labelled with =' : 'labelled with :') : 'one or more plain sentences'; forms[f] = (forms[f] || 0) + 1; if (f !== 'labelled with :' && ex.length < 3) ex.push(lk.slice(0, 260)); }
}
console.log('TOTAL grant lines', T, '| LAYERS lines', withL, '| without valid layers old', mo, '| new', mn);
console.log('LINKS forms in stored LAYERS lines:', JSON.stringify(forms)); ex.forEach(e => console.log('   e.g.', e));
