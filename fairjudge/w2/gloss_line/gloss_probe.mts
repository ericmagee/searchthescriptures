import fs from 'node:fs';
const S=process.cwd();
const A:any=await import(S+'/tr/9320081fd/supabase/functions/debate-engine-ts/core/_probe_w2.ts');
const B:any=await import(S+'/tr/gloss/supabase/functions/debate-engine-ts/core/_probe_w2.ts');
const P:any=await import(S+'/tr/gloss/supabase/functions/debate-engine-ts/core/panel_pipeline.ts').catch(()=>({}));
const K=["CR1","CR2","CR3","CR4","DR1","DR2","DR3","DR4"];
const runs=JSON.parse(fs.readFileSync('rounds66_78.json','utf8'));
const refRe=/\b((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d+):(\d+)/g;
let tot=0,chg=0,lost=0;
for(const r of runs){const rounds=Object.fromEntries(K.map(k=>[k,r[k]||'']));
 for(const side of ['DEFENDER','CHALLENGER']){
  const own=K.filter(k=>k[0]===(side==='DEFENDER'?'C':'D')).map(k=>rounds[k]).join('\n');
  const refs=new Set<string>();for(const m of own.matchAll(refRe))refs.add(m[0]);
  let c=0;const names:string[]=[];
  for(const v of refs){tot++;const a=A.collectSideL2LinesTextForVerse(rounds,side,v),b=B.collectSideL2LinesTextForVerse(rounds,side,v);
   if(a!==b){c++;chg++;const la=a?a.split('\n'):[],lb=b.split('\n');const left=[...lb];for(const x of la){const i=left.indexOf(x);if(i<0)lost++;else left.splice(i,1);}
    names.push(v+' <= '+left.map(x=>x.slice(0,70)).join(' // '));}}
  console.log(r.run,side,'verses',refs.size,'changed',c);for(const n of names)console.log('    ',n);
 }}
console.log({tot,chg,lost});
