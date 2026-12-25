import fs from 'fs';
const f=process.argv[2];const V=await import(f);
const R=JSON.parse(fs.readFileSync('rounds.json'));let n=0,bad=0;const by={};
for(const run in R)for(const r in R[run]){const ls=R[run][r].split('\n');ls.forEach((l,i)=>{const t=l.trim();
 // a line standing alone after a blank, wholly bold or ###, no layer mark
 if(!/^(#{1,5}\s|\*\*.*\*\*\s*$)/.test(t)||/\[?L[1-4]\b/.test(t)||t.length<30)return;
 n++;const a=V.computeLowerLayersShown(R[run][r],t,{});if(a.quote_in_l4_text&&a.computed_lower_layers>=2){bad++;(by[run+' '+r]??=[]).push(t.slice(0,140))}})}
console.log(f,{n,bad});for(const k in by)console.log(k,by[k].length,'|',by[k][0]);
