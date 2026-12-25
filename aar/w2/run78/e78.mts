import fs from 'node:fs';
const S=process.cwd(),B=S+'/tr/6ec7bebc9/vercel-dashboard/engine/';
const VL:any=await import(B+'core/verdict_ledger.ts'),PA:any=await import(B+'core/panel_artifacts.ts'),PP:any=await import(B+'core/panel_pipeline.ts'),SP:any=await import(B+'orchestrator/stages_panel.ts');
const rd=JSON.parse(fs.readFileSync('rd78.json','utf8')),kjv=JSON.parse(fs.readFileSync('kjv78.json','utf8')),J=JSON.parse(fs.readFileSync('j78.json','utf8')),pc=JSON.parse(fs.readFileSync('pc78.json','utf8')).checks;
const kmap=new Map(Object.entries(kjv)) as any;
// press marks
const a=PA.buildPressedWitnessLedger(rd,{pressChecks:pc}).text,b=PA.buildPressedWitnessLedger(rd,{pressChecks:pc.map((x:any)=>({...x,premise:x.premise_num}))}).text;
const n=(s:string,t:string)=>s.split(t).length-1;
console.log('PRESS marks: as live',n(a,'[E-PRESS:'),'| with premise read from premise_num',n(b,'[E-PRESS:'),'NOT FOOTED',n(b,'[E-PRESS: NOT FOOTED]'));
const [bd,bc]=b.split('AGAINST THE CHALLENGER');console.log(' not footed against Defender',n(bd,'[E-PRESS: NOT FOOTED]'),'against Challenger',n(bc,'[E-PRESS: NOT FOOTED]'));
console.log(b.split('\n').slice(0,6).join('\n').slice(0,900));
// layers check
const fn=SP.buildWaveBjKjvCheckFn({rounds:rd,request:{}} as any,{kjvMap:kmap,hydrateAttempted:true} as any);
for(const on of [false,true]) for(const j of J){
  const run=(l:any)=>VL.findJudgeDecisionsMissingLayers(l,{rounds:rd,kjvCheckFn:fn,consequenceEnabled:on});
  const m=run(j.ledger);
  let rep:any=null;try{const o=JSON.parse(j.sb.raw_reply.replace(/^```(json)?|```$/g,''));const L=JSON.parse(JSON.stringify(j.ledger));
    for(const it of o.items){for(const k of ['links','answer_checks','collisions'])for(const x of L[k])if(x.id===it.id)x.layers=it.layers}rep=run(L).filter((x:any)=>o.items.some((i:any)=>i.id===x.id))}catch(e:any){rep='ERR '+e.message}
  console.log('consequence',on,j.seat,'final ledger faults',m.length,m.map((x:any)=>x.id+':'+x.codes.join('+')).join(' '),'| its send-back reply, faults',Array.isArray(rep)?rep.length+' '+rep.map((x:any)=>x.id+':'+x.codes.join('+')).join(' '):rep);
}
// k
const why='[L1] Deuteronomy 22:23 "If a damsel that is a virgin be betrothed unto an husband" | [L2] na.\'ar (H5291, "damsel") | [L3] Deuteronomy 22:24 "because he hath humbled his neighbour\'s wife" | [L4] Virgin betrothed plus neighbour wife rows state betrothed called wife.';
const R3=['CR1','DR1','CR2','DR2','CR3','DR3'];
const txt=(ks:string[])=>ks.map(k=>rd[k]).join('\n\n');
for(const ks of [R3,R3.slice(0,4),Object.keys(rd)]) console.log('k',ks.length,'H5291 in',ks.filter(k=>/H5291/.test(rd[k])),PP.checkEnforcerFourLayerSubstance(why,'E-PRESS',txt(ks),kmap,{verdict:'FOOTED',flaggedLine:'Deuteronomy 22:23'}).missing);
