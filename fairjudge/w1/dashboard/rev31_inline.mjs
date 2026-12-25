import fs from 'fs';const R=JSON.parse(fs.readFileSync('rounds.json'));
for(const f of ['./v.mjs','./v3.mjs','./v4.mjs']){const V=await import(f);let L=0,n=0,bad=0,m4=0,ok4=0;const by={};
for(const run in R)for(const r in R[run])for(const l of R[run][r].split('\n')){if(!/^(?:(?!\[L[2-4]\]).)*\[L1\].*\[L4\]/i.test(l))continue;L++;
 const i4=l.search(/\[L4\]/i);const pre=l.slice(0,i4).split(/(?=\[L[1-3]\])/i).filter(x=>/^\[L[1-3]\]/i.test(x));
 for(const p of pre){const q=p.slice(4).trim().slice(0,120);if(q.length<20)continue;n++;const a=V.computeLowerLayersShown(R[run][r],q,{});if(a.quote_in_l4_text&&a.computed_lower_layers>=2){bad++;by[run+r]=(by[run+r]||0)+1}}
 const q4=l.slice(i4+4).replace(/^[\s:*]+/,'').slice(0,120).trim();if(q4.length>=20){m4++;ok4+=V.computeLowerLayersShown(R[run][r],q4,{}).quote_in_l4_text}}
console.log(f,{lines:L,lower_quotes:n,wrongly_L4:bad,L4_quotes:m4,L4_ok:ok4},by)}
