import fs from 'fs';
const B='ENGINE_ROOT/supabase/functions/debate-engine-ts/';
const V=await import(B+'core/verdict_ledger.ts');
const c=JSON.parse(fs.readFileSync('../cps/77.json')); const J=JSON.parse(fs.readFileSync('led.json'));
const q="[CR4] What is evident is the tribe. Joseph's known house shows it publicly, and birth of Mary carries it in the flesh.";
const l1='Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',l3='Numbers 1:18 "by the house of their fathers"';
const two={l1,l3,l4:'The answer gives the tribe through Mary.'};
const ok=()=>({ok:true,valid:true,matches:true});
for(const fn of [undefined,()=>true,ok]) for(const p of J) for(const [n,lay] of [['no layers',undefined],['one layer',{l1,l4:'x'}],['two layers',two]]){
 const reply={statements:[{id:'V20',quoted_answer:q,layers:two,grade:'MISSES'}],coupled_changes:{collisions:[],links:[{id:'D5',status:'UNFOOTED_L4',reason:'no row',...(lay?{layers:lay}:{})}]}};
 const r=V.applyTempLayerStatementReply({seat:p.seat,ledger:p.verdict_ledger,targets:V.findTempLayerStatementTargets(p.verdict_ledger),targetVerses:[...V.DEFAULT_TEMP_LAYER_STATEMENT_VERSES],rawReply:JSON.stringify(reply),rounds:c.rounds,checklist:c.canonical_checklist,kjvCheckFn:fn,valOpts:{checkStandsKjv:true,requireAllChecklistItems:true}});
 console.log(fn?String(fn).slice(0,20):'none',p.seat,n,JSON.stringify(r.report.coupled_changes).slice(0,330));
}
