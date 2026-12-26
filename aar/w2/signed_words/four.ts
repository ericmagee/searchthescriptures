// Free: the stored sheets of four debates, the seat results before and after the new words. node four.ts <sql result file>
import { readFileSync } from 'node:fs';
const L:any=await import(process.env.ENGINE+'/core/verdict_ledger.ts');
const raw=JSON.parse(readFileSync(process.argv[2],'utf8')).result; const rows=JSON.parse(raw.slice(raw.indexOf('[{"run_token'),raw.lastIndexOf('}]')+2));
const stored=['b2220','a1329'].map(n=>{const c=JSON.parse(readFileSync(process.env.S+`/sp/${n}.json`,'utf8')); return {run_token:c.run_token,seats:c.panel_judgments.map((j:any)=>({...j.verdict_ledger,seat:j.seat,removed:j.removed,ds:j.defense_standing,cs:j.challenge_standing,word:j.derived_outcome.result_word}))};});
for(const r of [...stored,...rows]){ console.log(r.run_token);
  for(const s of r.seats){ const run=(on:string)=>{process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED=on; const d=L.deriveSeatOutcome(s,{cfo_sides:[]}); return `${d.defense_standing}/${d.challenge_standing} ${d.conceded_split} ${d.verdict_tag} ${d.result_word}`;};
    const open=s.collisions.filter((c:any)=>c.grade==='UNDERDETERMINED').length;
    console.log(`  ${s.seat}${s.removed?' (removed)':''}: open ${open} of ${s.collisions.length} | stored ${s.ds}/${s.cs} ${s.word} | off ${run('false')} | on ${run('true')}`); } }
