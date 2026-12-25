import fs from 'node:fs';
const B=process.argv[2];
const V=await import(B+'/core/verdict_ledger.ts');
const d=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
let n=0,ch:any={};const g:any={};
for(const r of d){const row:any={DEFENDER:[0,0],CHALLENGER:[0,0]};
 for(const v of r.pv||[]){row[v.side][0]++;
  const old=V.extractAnswerBlocksForVerse(r.r,v.side,v.verse).length>0; const nw=V.sideAnsweredPressedVerse(r.r,v.side,v.verse);
  if(old&&!nw){row[v.side][1]++; const gr=(r.ac||[]).map((j:any)=>j.s+':'+((j.a||[]).find((x:any)=>x.id===v.id)?.grade)).join(' ');console.log(r.t.slice(5,13),v.id,v.side,v.verse,'->',v.target_link,'|',gr,'| MEANS:',v.means.slice(0,90));}
  if(!old&&nw)console.log('NEW ONLY',r.t,v.id,v.verse);
  if(!old&&!nw)console.log('BOTH NONE',r.t.slice(5,13),v.id,v.side,v.verse);
 }
 console.log('==',r.t,JSON.stringify(row));}
