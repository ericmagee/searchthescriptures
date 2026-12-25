import fs from 'node:fs';
const [W]=process.argv.slice(2);
const M=await import(W+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts');
const rows=JSON.parse(fs.readFileSync('rows8.json')); const kjv=JSON.parse(fs.readFileSync('kjv8_v4.json'));
const r=rows.find(x=>x.id.startsWith('2d86155a'));
const cp={rounds:{CR1:r.CR1,DR1:r.DR1,CR2:r.CR2,DR2:r.DR2,CR3:r.CR3,DR3:r.DR3,CR4:r.CR4,DR4:r.DR4},synthesis:'',arsenal:{}};
const ok={readVersesByRefs:async()=>kjv,readOriginalWords:async()=>[],readLexiconWords:async()=>[],readStrongCounts:async()=>[],searchKjvVersesByBookPatterns:async()=>[]};
for(const [name,db] of [['healthy',ok],['kjv fails',{...ok,readVersesByRefs:async()=>{throw new Error('HTTP 502')}}],['book search fails',{...ok,searchKjvVersesByBookPatterns:async()=>{throw new Error('HTTP 504')}}]]){
 try{const out=await M.stageGrounding(cp,{db});const cc=out.grounding_full.citation_check;
 const v_side='CHALLENGER'; // derive predicates
 const unavailable=!!cc.unavailable; const bad=(cc.items||[]).filter(e=>e.load_bearing&&(String(e.status).startsWith('WORDING NOT FOUND IN ')||e.status==='CITED VERSE DOES NOT EXIST'));
 console.log(name,'| unavailable=',cc.unavailable,'reason=',cc.unavailable_reason,'| items',cc.items.length,'| derive: prevail ->', unavailable?'REVIEW (citation check unavailable)':(bad.length?'REVIEW (bad quote)':'stands'));}catch(e){console.log(name,'THREW',e.message)}}
