import fs from 'node:fs';
const S = process.argv[2];
const L: any = await import(S + '/wt_lf/supabase/functions/debate-engine-ts/core/readers_layers_rule.ts');
const B: any = await import(S + '/wt_o7b/supabase/functions/debate-engine-ts/core/readers_layers_rule.ts');
const X: any = (await import(S + '/wt_o7b/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts')).extractDashboardJsonObject;
let n = 0;
const shown = (s: any) => typeof s === 'string' && s.trim() && !/^(?:NOT LAID|NONE|null)\b/i.test(s.trim());
const walk=(o:any)=>{if(typeof o==='string'){if(o.includes('"links"')){let j:any=null;try{j=JSON.parse(o)}catch{j=X(o)}if(j)walk(j)}return}
 if(!o||typeof o!=='object')return;
 if('links' in o&&'l1' in o&&Array.isArray(o.links)){const cb=B.coerceLinksToObject(o.links)||{}; if(!L.hasValidDecisionLayers({...o,links:cb},true)){n++;
   console.log(`${n}. links named [${Object.keys(cb).join(',')}] | l1 ${shown(o.l1)?'shown':'NOT shown: '+JSON.stringify(o.l1).slice(0,40)} | l2 ${shown(o.l2)?'shown':'NOT shown: '+JSON.stringify(o.l2).slice(0,30)} | l3 ${shown(o.l3)?'shown':'NOT shown: '+JSON.stringify(o.l3).slice(0,40)} | l4 ${o.l4?'present':'absent'} | first words of each list item: ${o.links.map((s:any)=>JSON.stringify(String(s).slice(0,22))).join(' ')}`);}}
 for(const v of Object.values(o))walk(v)};
for(const f of ['a','b'])walk(JSON.parse(fs.readFileSync(`${import.meta.dirname}/lf/${f}.json`,'utf8')));
