import fs from 'node:fs';
const S=process.cwd(); const m=await import(`${S}/gab/a/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts`);
const l4s=blk=>{const L=blk.split(/\r?\n/);const o=[];let p=0;L.forEach((q,n)=>{const i=q.search(/\[L4\]/i); if(i>=0){const t=q.slice(i+4).replace(/^[\s*:]+/,'').trim(); if(t)o.push({pos:p+i,t,n});} p+=q.length+1;});return o;};
const first=(blk)=>l4s(blk)[0]?.t||''; const near=(blk,g)=>{const at=blk.indexOf(g); const c=l4s(blk).filter(x=>at>=0&&x.pos<=at); return c.length?c[c.length-1].t:'';};
let same=0,fOK=0,nOK=0,tot=0,nf=0; const rows=[];
for(const r of [66,67,69,70,72,73,74,75,77]) for(const f of [`pt/raw_${r}.json`,`v3/reports/phase2_class3_p4_v3_check_29bf724e6/run_${r}_raw_replies.json`,`ra/part_b_run_${r}_raw_replies.json`,`rb/${r}_raw_replies.json`].filter(f=>fs.existsSync(f))){
 const cf=fs.existsSync(`cps/${r}.json`)?`cps/${r}.json`:`pt/${r}.json`; const c=JSON.parse(fs.readFileSync(cf)); const R=c.rounds; if(!R){console.log('no rounds',r);continue}
 for(const x of JSON.parse(fs.readFileSync(f)).calls){const k=/_P1_R(\d)_/.exec(x.stage||''); if(!k||!x.raw_text)continue; let j; try{j=JSON.parse(x.raw_text.slice(x.raw_text.indexOf('{'),x.raw_text.lastIndexOf('}')+1))}catch{continue}
  const rounds=Object.fromEntries(Object.entries(R).filter(([q])=>+q.slice(2)<=+k[1]));
  const v=m.validateCardsDeterministic(j.entries||[],rounds,null,{enforceClass1DisputedGround:true});
  for(const y of v.rejected) if(y.reject_code==='CLASS1_GROUND_EQUALS_QUOTE'){const blk=m.extractEnclosingBlock(rounds[y.entry.round],y.entry.quote); const test=q=>{const w=m.validateCardsDeterministic([{...y.entry,quote:q}],rounds,null,{enforceClass1DisputedGround:true}); return w.kept.length?'KEPT':w.rejected[0]?.reject_code}; const a=first(blk),b=near(blk,y.entry.quote); console.log('REFUSED',f,x.stage,y.entry.side,y.entry.round,'| ground:',y.entry.quote.slice(0,70),'\n    first ',test(a),'|',a.slice(0,110),'\n    nearest',b?test(b):'none','|',b.slice(0,110));}
  for(const z of v.kept) if(z.class==='CLASS 1'){ const g0=String(z.card.l4_footing.disputed_ground_used||'').replace(/^\[?(CR|DR)\d\]?\s*[:\-]?\s*/i,'').replace(/\s*\[(CR|DR)\d\]\s*$/,'').replace(/^["“]|["”]$/g,''); const blk=m.extractEnclosingBlock(rounds[z.round],z.quote); if(blk.indexOf(g0)<0){nf++;continue} tot++; const n=s=>s.replace(/[*\s"“”]+/g,' ').trim(); const has=t=>t&&(n(t).includes(n(z.quote).slice(0,60))||n(z.quote).includes(n(t).slice(0,60))); const a=has(first(blk)),b=has(near(blk,g0)); if(a)fOK++; if(b)nOK++; if(a!==b)rows.push([r,x.stage,z.side,z.round,'first',!!a,'nearest',!!b,z.quote.slice(0,90)].join(' '));}
 }}
console.log({tot,firstFindsReaderLine:fOK,nearestFindsReaderLine:nOK,groundNotInBlock:nf}); rows.forEach(x=>console.log(x));
