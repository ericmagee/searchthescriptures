import fs from 'node:fs';
import * as N from '../tr/circ/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts';
import * as O from '../tr/circ/supabase/functions/debate-engine-ts/core/zz_old.ts';
const rows=JSON.parse(fs.readFileSync(new URL('./rows.json',import.meta.url),'utf8'));
const w=JSON.parse(fs.readFileSync(new URL('../rounds66_78.json',import.meta.url),'utf8'));
let tb=0,ta=0; const bad:string[]=[]; let ex='';
for (const r of w){ const s:any={};
 for(const side of ['CR','DR']){ const rs=Object.fromEntries(Object.entries(r).filter(([k])=>k.startsWith(side)));
  const t=N.extractWordFormTargets(rs as any,4); const b=O.buildWordFormLinesFromOriginalWords(t.pairs,rows),a=N.buildWordFormLinesFromOriginalWords(t.pairs,rows);
  const strip=[...new Set(a.map(l=>l.replace(/, word \d+ \([^)]*\)/,'')))].sort(); if(JSON.stringify(strip)!==JSON.stringify([...b].sort())) bad.push(r.run+side);
  s[side]=`${b.length} -> ${a.length}, chars ${b.join('\n').length} -> ${a.join('\n').length}`; tb+=b.length;ta+=a.length; if(r.run===73&&side==='DR')ex=a.slice(0,8).join('\n'); }
 console.log(r.run,'Defender',s.CR,'| Challenger',s.DR);}
console.log('total',tb,'->',ta,'content mismatch',bad.length,bad.join()); console.log(ex);
