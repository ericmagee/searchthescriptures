import fs from 'node:fs';
process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED='true';process.env.JUDGES_LAYERS_RULE_ENABLED='true';
const V:any=await import('/dev/shm/w1/L17/functions/debate-engine-ts/core/verdict_ledger.ts');
const R=JSON.parse(fs.readFileSync('in/ts73.json','utf8')).rounds; const c=V.extractCanonicalChecklist(R);
const pairs=JSON.parse(fs.readFileSync('in/pairs.json','utf8'));
for(const [n,[a,b]] of Object.entries(pairs) as any){
 console.log('==',n);
 const ra=(b.collisions).flatMap((p:any)=>(p.meanings||[]).filter((m:any)=>m.ruling==='RULED AGAINST').map((m:any)=>({id:p.id,side:m.side,verse:p.verse,grp:c.collisions.find((x:any)=>x.id===p.id)?.verses})));
 console.log(JSON.stringify(ra));
 for(const y of b.answer_checks){const x=a.answer_checks.find((z:any)=>z.id===y.id); if(y.grade==='MISSES'||x?.grade==='MISSES'){
  const own=ra.filter((q:any)=>q.side===y.side&&q.verse.replace(/\s*".*/,'')===y.verse.replace(/\s*".*/,'')).map((q:any)=>q.id);
  const grp=ra.filter((q:any)=>q.side===y.side&&q.grp?.some((v:string)=>y.verse.startsWith(v))).map((q:any)=>q.id);
  const def=V.validateWeighFirstAnswerCheck(x,a.collisions,R,c).map((e:any)=>e.reason.slice(0,150));
  console.log(y.id,y.side[0],y.verse.slice(0,18),x?.grade,'->',y.grade,'| ruled verse itself:',own.join(',')||'-','| same group:',grp.join(',')||'-','| sent back:',def.join(' // '));}}
}
