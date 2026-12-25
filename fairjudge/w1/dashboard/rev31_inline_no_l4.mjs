import fs from 'fs';const R=JSON.parse(fs.readFileSync('rounds.json'));
for(const f of ['./v5.mjs','./v6.mjs']){const V=await import(f);let L=0,n=0,bad=0;for(const run in R)for(const r in R[run])for(const l of R[run][r].split('\n')){
 if(/^\s*\W*\[L[2-4]\]/i.test(l)||/\[L4\]/i.test(l)||!/\[L1\].*\[L[23]\]/i.test(l))continue;L++;
 for(const p of l.split(/(?=\[L[1-3]\])/i)){const q=p.replace(/^\[L\d\]/i,'').trim().slice(0,120);if(q.length<20)continue;n++;const a=V.computeLowerLayersShown(R[run][r],q,{});if(a.quote_in_l4_text&&a.computed_lower_layers>=2)bad++}}console.log(f,{L,n,bad})}
