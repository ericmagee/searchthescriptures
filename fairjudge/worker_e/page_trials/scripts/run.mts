import fs from 'fs';
const B='./eng/vercel-dashboard/';
const wb=await import(B+'lib/working_builds.ts'); wb.putBuildsToWork(process.env);
const SR=await import(B+'engine/orchestrator/stages_rounds.ts'), RA=await import(B+'engine/core/round_audit.ts'), RS=await import(B+'engine/core/recon_shown.ts'), VL=await import(B+'engine/core/verdict_ledger.ts');
const rd=(f:string)=>fs.readFileSync(f,'utf8');
const T='../t16/C_';
const base:any={CR1:rd(T+'O1.txt'),CR2:rd(T+'O2.txt'),DR1:rd(T+'X1.txt'),DR2:rd(T+'X2.txt'),DR3:rd(T+'X3.txt')};
const guards='1,2,3,5,6,8,12,14,15,16,17,18,19,20,21,22,51,56,57,59,60,61,67,68,70,71,72,73,74,77'.split(',').map(n=>({rule_num:+n}));
const labels='1578,1822,519,10,8,9,32,23,24,25,50,55,266,6,1825,1826,1824,1827,1828,1829,31,38,561,830,831,1462,1583,1579,1,2,3,4'.split(',').map(x=>'S-'+x);
const [V]=JSON.parse(rd('vl.json')); const kjv=Object.entries(V).map(([r,t])=>{const m=r.match(/^(.*) (\d+):(\d+)$/)!;return {book:m[1],chapter:+m[2],verse:+m[3],text:t}});
const R3=rd('R3.txt'),R4=rd('R4.txt');
for(const [k,txt] of [['D3',R3],['D4',R4]] as any){
  const rounds={...base,...(k==='D4'?{CR3:R3}:{})};
  const cp:any={rounds,flags:{ply_resend:false},arsenal:{guards,conclusions:[]},arsenal_raw:{sight_links:[],served_labels:labels},enforcer_state:null};
  const p=SR.computeOraclePlyTelemetry(cp,k,txt,true);
  console.log('=====',k); console.log(p.telemetryNote);
  const bar=SR.runBarCheck(txt,rounds); console.log('bar',bar.pass,bar.hits.map((h:any)=>h.sentence));
  const lay=SR.runLayCheck(k,txt); console.log('lay',lay.flagged,lay.note);
  console.log('pin',SR.runPinCheck(k,txt,rounds)); console.log('form',JSON.stringify(RA.auditLayerFormTelemetry(txt)));
  console.log('unquoted',JSON.stringify(RA.extractUnquotedLayerFooting?.(txt)??'').slice(0,500));
  const span=p.sight32SpanFindings.filter((f:any)=>f.missing_refs.length).length, req=(p.oracleReqTelemetry?.findings||[]).length;
  console.log('SEND BACK:',k==='D3'?{joined:p.matt12425JoinedFindings.length,s1826:p.sight1826Findings.length,span,req}:{joined:p.matt12425JoinedFindings.length});
  const only={...Object.fromEntries(['CR1','CR2','CR3','CR4','DR1','DR2','DR3','DR4'].map(x=>[x,''])),[k==='D3'?'CR3':'CR4']:txt};
  const refs=[...txt.matchAll(/^\[L[13]\] ((?:\d )?[A-Z][a-z]+ \d+:\d+(?:-\d+)?)/gm)].map(m=>m[1]);
  const cr=RA.extractVerseRefsFromTexts?RA.extractVerseRefsFromTexts([txt],1000):SR.extractVerseRefsFromTexts?.([txt],1000);
  let c:any; try{c=SR.scanAndVerifyCitations(only,kjv,cr||kjv.map((v:any)=>({book:v.book,chapter:v.chapter,verse:v.verse})));}catch(e){console.log('cit err',e)}
  if(c){const rep=JSON.stringify(c); const bad=(c.mismatch_details||c.mismatches_list||[]); console.log('cite', Object.fromEntries(Object.entries(c).filter(([,v])=>typeof v==='number')), rep.match(/WORD(?:ING|S)[^"\\]{0,120}/g)?.slice(0,12));}
  for(const v of ['Matthew 1:18','Matthew 1:25','Matthew 1:23','Luke 1:34','Luke 1:35']){
    const bl=RS.answerBlocks(only,'DEFENDER',v); const ex=VL.extractAnswerBlocksForVerse(only,'DEFENDER',v);
    const head=(txt.match(new RegExp('^ANSWER: .*'+v+'\\b','gm'))||[]).length;
    const under=bl.filter((b:any)=>new RegExp('^\\W*ANSWER: .*'+v+'\\b').test(b.text)).length;
    console.log(v,'| blocks under the head',head,'| shown to judge under it',under,'| shown in all',bl.length,'| extract',ex.length);
  }
}
