import { readFileSync } from 'node:fs';
const pp = await import(`../wt_cel/supabase/functions/debate-engine-ts/core/panel_pipeline.ts`);
const runs = JSON.parse(readFileSync(new URL('./runs.json', import.meta.url), 'utf8'));
const r = runs.find((x: any) => x.rt.endsWith('1evc50lz'));
const rt: string = r.rounds;
const kjv = new Map<string, string>(Object.entries(JSON.parse(readFileSync(new URL('./kjv77.json', import.meta.url), 'utf8'))));
const mk = (links: string, l2 = 'NOT LAID') => `[L1] Luke 2:49 "my Father's business" | [L2] ${l2} | [L3] Hebrews 12:9 "we have had fathers of our flesh" | [LINKS] ${links} | [L4] The close keeps God as Father beside a father of the flesh.`;
const T: Array<[string, string, string?]> = [
  ['house', 'L1: Here the house is the point. L3: These verses agree.'],
  ['numbered', 'L1: Here they are numbered by their fathers. L3: These verses agree.'],
  ['house (H1004), no L2', 'L1: Here the house (H1004) is the point. L3: These verses agree.'],
  ['gennao', 'L1: Here gennao is the point. L3: These verses agree.'],
  ['sperma', 'L1: Here sperma is the point. L3: These verses agree.'],
  ['oikos', 'L1: Here oikos is the point. L3: These verses agree.'],
  ['plain', 'L1: The verse names the Father of the child. L3: These verses agree.'],
];
for (const [name, links] of T) {
  const a = pp.checkCloseEnforcerLinks(mk(links), rt, null);
  const b = pp.checkCloseEnforcerLinks(mk(links), rt, kjv);
  const c = pp.checkCloseEnforcerLinks(mk(links), rt, new Map());
  console.log(name.padEnd(22), 'null map:', a.ok ? 'PASS' : 'HELD', '| empty map:', c.ok ? 'PASS' : 'HELD', '| run 77 verses:', b.ok ? 'PASS' : 'HELD', b.ok ? '' : b.reason);
}
// which laid forms still fire with the Run 77 verse map
const forms = readFileSync(new URL('./forms.txt', import.meta.url), 'utf8').split("','").map(f => f.replace(/''/g, "'"));
const held: string[] = [], heldNull: string[] = [];
for (const w of forms) {
  const links = `L1: Here ${w} is the point. L3: These verses agree.`;
  if (!pp.checkCloseEnforcerLinks(mk(links), rt, kjv).ok) held.push(w);
  if (!pp.checkCloseEnforcerLinks(mk(links), rt, null).ok) heldNull.push(w);
}
console.log('held with null map', heldNull.length, heldNull.join(' '));
console.log('held with run 77 verses', held.length, held.join(' '));
console.log('dropped by the map:', heldNull.filter(w => !held.includes(w)).join(' '));
// where does "house" come from
for (let i = 0; i < rt.length; i += 300) { const ch = rt.slice(Math.max(0, i - 150), i + 450); if (!pp.checkCloseEnforcerLinks(mk(T[0][1]), ch, null).ok) { const k = ch.search(/house/i); console.log('SRC>>', ch.slice(Math.max(0,k-160), k+120).replace(/\n/g,' ')); break; } }
