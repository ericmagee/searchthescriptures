import fs from 'node:fs';
const S = process.argv[2];
const B: any = await import(S + '/wt_o7b/supabase/functions/debate-engine-ts/core/readers_layers_rule.ts');
const L: any = await import(S + '/wt_lf/supabase/functions/debate-engine-ts/core/readers_layers_rule.ts');
const X: any = (await import(S + '/wt_o7b/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts')).extractDashboardJsonObject;
// W4's rule of Wall 17749, copied from links_replay_w4.ts
const re=()=>/(?:^|[\n;|]\s*|[.!?]["')\]]*\s+)\[?\s*(L[123])\s*\]?(?=[\s:=\-])\s*[:=\-]?\s*|\s\[?(L[123])\]?\s*[:=]\s*/gi;
const one=(s:string,o:any)=>{const h=[...s.matchAll(re())];h.forEach((m,i)=>{const k=(m[1]||m[2]).toLowerCase();const v=s.slice(m.index!+m[0].length,i+1<h.length?h[i+1].index!+(/^[.!?]/.test(h[i+1][0])?1:0):s.length).replace(/[\s;|]+$/,'').trim();if(v)o[k]=o[k]?o[k]+' '+v:v})};
const co=(k:any)=>{if(k&&typeof k==='object'&&!Array.isArray(k))return k;const o:any={};for(const s of Array.isArray(k)?k:[k])if(typeof s==='string')one(s.trim(),o);return o};
const t: any = {}; const diff: string[] = [];
console.log('built commit exports:', ['coerceLinksToObject','hasValidDecisionLayers','isSubstantiveLinkValue'].map(k => k + '=' + typeof B[k]).join(' '));
const walk=(o:any,m:string)=>{if(typeof o==='string'){if(o.includes('"links"')){let j:any=null;try{j=JSON.parse(o)}catch{j=X(o)}if(j)walk(j,m)}return}
 if(!o||typeof o!=='object')return;const mm=String(o.model||o.reader||o.seat||o.label||m);
 if('links' in o&&'l1' in o){const f=mm+' '+(Array.isArray(o.links)?'list':typeof o.links);t[f]??={n:0,w4:0,built:0,keysSame:0};t[f].n++;
  const cw=co(o.links); const cb=B.coerceLinksToObject(o.links);
  const kw=Object.keys(cw).filter(k=>/^l[123]$/.test(k)).sort().join(','); const kb=Object.keys(cb||{}).map(k=>k.replace(/[\[\]]/g,'').toLowerCase()).filter(k=>/^l[123]$/.test(k)).sort().join(',');
  const vw=L.hasValidDecisionLayers({...o,links:cw},true); const vb=L.hasValidDecisionLayers({...o,links:cb||{}},true);
  if(vw)t[f].w4++; if(vb)t[f].built++; if(kw===kb)t[f].keysSame++;
  if(vw!==vb||kw!==kb)diff.push(`${f} | W4 rule ${vw} [${kw}] | built ${vb} [${kb}] | ${JSON.stringify(o.links).slice(0,160)}`)}
 for(const v of Object.values(o))walk(v,mm)};
for(const f of ['a','b'])walk(JSON.parse(fs.readFileSync(`${import.meta.dirname}/lf/${f}.json`,'utf8')),f);
for (const [k,v] of Object.entries(t) as any) console.log(`${k}: stored ${v.n} | pass by W4's rule ${v.w4} | pass by the built code ${v.built} | same layers named ${v.keysSame}`);
console.log('places where the two differ:', diff.length); diff.slice(0,12).forEach(d=>console.log(' ', d));
