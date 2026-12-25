import fs from 'node:fs';
import {dedupServedLexiconSheet as a} from '../o7final/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts';
import {dedupServedLexiconSheet as b, class3WordInServedSheet as c} from '../o7sheet/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts';
for (const r of [72,73,74,75]) { const s=JSON.parse(fs.readFileSync(new URL(`../cps/${r}.json`,import.meta.url),'utf8')).l2_sheets; const x=a(s),y=b(s);
 const lost=[...x.map].filter(([k,v])=>y.map.get(k)!==v).length; const all=new Set<string>(); for(const v of Object.values(s) as string[]) (v.replace(/^\[L2\].*$/m,'').match(/\b[GH]\d{1,5}\b/g)||[]).forEach(q=>all.add(q));
 console.log(r,x.count,'->',y.count,'changed or lost',lost,'still absent',[...all].filter(q=>!y.map.has(q)),'chars',x.text.length,'->',y.text.length,'H2708',c('H2708',x.map),c('H2708',y.map), y.map.get('H2708')?.slice(0,90)); }
console.log('empty',b(null).count,b({}).count);
