import fs from 'node:fs';
const A:any=await import('/dev/shm/w1/L17/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts');
const B:any=await import('/dev/shm/w1/FX/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts');
const by:any={},cross:any[]=[]; let n=0,chg:any[]=[],lay=0,rev=0;
for(const k of fs.readdirSync('/dev/shm/w1/shared/inputs').filter(x=>/^ts\d+$/.test(x))){ let r:any; try{r=JSON.parse(fs.readFileSync(`/dev/shm/w1/shared/inputs/${k}/checkpoint.json`,'utf8'))}catch{console.log('no cp',k);continue}
 const f=Array.isArray(r)?r[0]:r; const cp=f?.checkpoint||f?.state||f;
 for(const [rk,t] of Object.entries(cp.rounds||{})) for(const ln of new Set(String(t).split(/\r?\n/).map(x=>x.trim()).filter(x=>x.length>=25))){ n++;
  const a=A.computeLowerLayersShown(t,ln),b=B.computeLowerLayersShown(t,ln);
  if(a.computed_lower_layers!==b.computed_lower_layers||a.block_has_l4!==b.block_has_l4) {lay++; by[k]=(by[k]||0)+1; if((a.computed_lower_layers>=2)!==(b.computed_lower_layers>=2)&&b.quote_in_l4_text) cross.push([k,rk,a.computed_lower_layers,b.computed_lower_layers,ln.slice(0,160)]);}
  if(a.quote_in_l4_text!==b.quote_in_l4_text){ if(!a.quote_in_l4_text) rev++; chg.push([k,rk,a.computed_lower_layers,ln]);}}}
console.log('lines',n,'layer count or block mark changed',lay,'in->out',chg.length-rev,'out->in',rev);
console.log(by,'crossing 2 in L4',cross.length,cross.slice(0,6));

const t1=['LINK 1: x','[L1] Luke 1:36 "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age"','[L4] Therefore Mary belonged to Judah through another parent.','','Your round lays [L2] pater G3962 means father or ancestor and [L3] Romans 1:3 "made of the seed of David" and I answer it.'].join('\n');
for(const M of [A,B]) console.log('one layer block, prose below names the other side layers:',JSON.stringify(M.computeLowerLayersShown(t1,'Therefore Mary belonged to Judah through another parent.')));
const t2=['LINK 1: x','[L1] Luke 1:36 "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age"','[L3] Romans 1:3 "made of the seed of David according to the flesh"','[L4] Therefore Mary belonged to Judah.','','So her child is of David through her.'].join('\n');
for(const M of [A,B]) console.log('second paragraph:',M.computeLowerLayersShown(t2,'So her child is of David through her.').quote_in_l4_text);
