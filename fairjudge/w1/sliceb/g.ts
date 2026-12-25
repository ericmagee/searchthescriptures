import fs from 'node:fs'; const [,,R,SP]=process.argv; const E=`${R}/supabase/functions/debate-engine-ts`;
const b=await import(`${E}/core/bad_testimony_dashboard.ts`); const v=await import(`${E}/core/verdict_ledger.ts`); const J=JSON.parse(fs.readFileSync(`${SP}/r77/j.json`,'utf8'));
const {d}=JSON.parse(fs.readFileSync(`${SP}/r77/dash.json`,'utf8'));
const rounds:any={};for(const k of ['CR1','CR2','CR3','CR4','DR1','DR2','DR3','DR4'])rounds[k]=fs.readFileSync(`${SP}/r77/${k}.txt`,'utf8');
const meta=b.buildStatementPageMeta(d); let n=0;
for(const s of ["DEFENDER","CHALLENGER"]) for(const k of Object.keys(meta[s].lines_by_num)){const t=meta[s].lines_by_num[k]; const m=/^CHANGED .*?\| NOW ([\s\S]*)$/.exec(t); if(m&&/\b(withdr[ae]w[n]?|gloss)\b/i.test(m[1])){meta[s].lines_by_num[k]=m[1];n++}}
console.log('CHANGED charges reduced to the NOW words',n);
const base=(j:any,line?:string,round?:string)=>j.judge_statement.map((e:any)=>e.point==='STRONGEST'?{...e,id:'D1',against:'CK'}:{...e,...(e.side==='DEFENDER'&&line?{line,round}:{}),id:'D3',fault:'UNFOOTED',same_test:{line:'[DR1] x',weakens:'NO',why:'y'}});
const V=(st:any)=>v.validateJudgeStatement(st,rounds,undefined,{phase2S1Enabled:true,listedPageItemsBySide:meta}).defects.filter((x:any)=>x.slot==='DEFENDER:WEAKEST').map((x:any)=>x.code);
for(const j of J)console.log(j.seat,V(base(j)));
const L=rounds.CR3.split('\n').find((x:string)=>x.includes('were my gloss')).trim();
const K=rounds.CR1.split('\n').find((x:string)=>x.includes('6. Christ had no biological father')).trim();
console.log('names the CR3 line that withdraws the gloss',V(base(J[0],L,'CR3')));
console.log('names the keystone line',V(base(J[0],K,'CR1')));
const q=(line:string,round:string,po:string)=>base(J[0],line,round).map((e:any)=>e.side==='DEFENDER'&&e.point==='WEAKEST'?{...e,passed_over:po}:e);
const nums='1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34';
const X=J[0].judge_statement.find((e:any)=>e.side==='DEFENDER'&&e.point==='WEAKEST');
console.log('spark line, numbers and no reason',V(q(X.line,X.round,nums)));
