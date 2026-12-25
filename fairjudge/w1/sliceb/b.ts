import fs from 'node:fs';
const [,,R,SP]=process.argv; const B=`${R}/supabase/functions/debate-engine-ts`;
const b=await import(`${B}/core/bad_testimony_dashboard.ts`); const v=await import(`${B}/core/verdict_ledger.ts`);
const {d,c}=JSON.parse(fs.readFileSync(`${SP}/r77/dash.json`,'utf8')); const J=JSON.parse(fs.readFileSync(`${SP}/r77/j.json`,'utf8'));
const rounds:any={};for(const k of ['CR1','CR2','CR3','CR4','DR1','DR2','DR3','DR4'])rounds[k]=fs.readFileSync(`${SP}/r77/${k}.txt`,'utf8');
const col=b.collectPageNumberedItems(d); console.log('page items',col.all_items.length,'required',col.required_for_judges.length, col.all_items.map((i:any)=>i.num+i.kind[0]+i.side[0]).join(' '));
const meta=b.buildStatementPageMeta(d); console.log('meta def charges',meta.DEFENDER.charges,'ks',meta.DEFENDER.keystone_charges,'chal',meta.CHALLENGER.charges);
const byseat=(s:string)=>structuredClone(J.find((x:any)=>x.seat===s));
const fill=(st:any[],ids:any)=>st.map((e:any)=>e.point==='STRONGEST'?{...e,id:ids[e.side+'S'],against:ids[e.side+'A']}:{...e,id:ids[e.side+'W'],fault:ids[e.side+'F'],same_test:{line:e.side==='DEFENDER'?'[DR1] x':'[CR1] x',weakens:'NO',why:'the words differ'}});
const ids={DEFENDERS:'D2',DEFENDERA:'CK',DEFENDERW:'D3',DEFENDERF:'UNFOOTED',CHALLENGERS:'C5',CHALLENGERA:'D5',CHALLENGERW:'C2',CHALLENGERF:'NONE'};
const V=(st:any[])=>v.validateJudgeStatement(st,rounds,undefined,{phase2S1Enabled:true,listedPageItemsBySide:meta}).defects.map((x:any)=>`${x.slot}:${x.code}`);
// spark
let sp=byseat('spark'); console.log('SPARK no passed_over',V(fill(sp.judge_statement,ids)));
// a passed_over that gives numbers and NO reason
let st=fill(sp.judge_statement,ids); const nums=[...meta.DEFENDER.charges].join(', '); st.find((e:any)=>e.side==='DEFENDER'&&e.point==='WEAKEST').passed_over=nums; console.log('SPARK numbers only',nums,V(st));
st.find((e:any)=>e.side==='DEFENDER'&&e.point==='WEAKEST').passed_over=nums.split(', ')[0]+' is weaker than nothing.'; console.log('SPARK one number of all',V(st));
// sol: weakest graded STANDS
const so=byseat('sol'); const solIds={...ids,DEFENDERW:'D5'}; const sst=fill(so.judge_statement,solIds);
const led=so.verdict_ledger; const run=(sa:any)=>b.checkJudgeCodeViolations({seat:'sol',ledger:{...led,statement_answers:sa},sealedStatement:sst,rounds}).map((x:any)=>x.kind+' | '+x.why_breaks_rule);
console.log('SOL no answers',run([])); 
const cr1=rounds.CR1.slice(300,360).replace(/["\n]/g,' ');
const A=(l1:string,l4:string)=>[{side:'DEFENDER',point:'WEAKEST',id:'D5',grade:'STANDS',layers:{l1,l2:'NOT LAID',l3:'Galatians 4:4',l4}}];
console.log('SOL keeps its point, quotes a round',run(A('Romans 1:3 "x"',`My point stands. [CR1] "${cr1}"`)));
console.log('SOL answer missing layers',run([{side:'DEFENDER',point:'WEAKEST',id:'D5',grade:'STANDS',layers:null}]));
console.log('SOL answer says another grade',run([{side:'DEFENDER',point:'WEAKEST',id:'D5',grade:'UNFOOTED_L4',layers:{l1:'a',l2:'',l3:'b',l4:'c'}}]));
// strongest point left without an answer
const vs=b.checkJudgeCodeViolations({seat:'sol',ledger:{...led,statement_answers:[]},sealedStatement:sst.map((e:any)=>e.point==='WEAKEST'?{...e,fault:'NONE'}:e),rounds}); console.log('STRONGEST unanswered, fault NONE:',vs.map((x:any)=>x.kind));
// concede answers: missing layers + conflict wording
const ec=[{id:'D5',side:'DEFENDER',source:'COUNT_GE3',line_nums:[1,2,3]}];
const L=[1,2,3].map(n=>({num:n,side:'DEFENDER',round:'CR2',class:'CLASS 1',quote:'q'+n,link_id:'D5',count:1,status:'OPEN',readers:['GLM','LUNA']}));
const ack=(a:string[])=>a.map((x,i)=>({num:i+1,against:x,reason:'r'}));
const ly={l1:'a',l2:'NOT LAID',l3:'b',l4:'c'};
const CV=(ans:any,a:string[])=>b.validateConcedeAnswersVsAcknowledgment([{id:'D5',answer:ans,lines:[],layers:ly}],ack(a),ec,L).defects.map((x:any)=>x.code);
console.log('OVERRIDE YYY',CV('OVERRIDE',['YES','YES','YES']),'OVERRIDE NYY',CV('OVERRIDE',['NO','YES','YES']),'AGREE NYY',CV('AGREE',['NO','YES','YES']),'AGREE YYY',CV('AGREE',['YES','YES','YES']));
const df=b.validateConcedeAnswersVsAcknowledgment([{id:'D5',answer:'OVERRIDE',lines:[],layers:{l1:'a',l2:'',l3:'',l4:'c'}}],ack(['YES','YES','YES']),ec,L).defects;
for(const x of b.checkJudgeCodeViolations({seat:'s',ledger:{links:[{id:'D5',side:'DEFENDER',status:'STANDS'}],answer_checks:[],collisions:[],concede_answers:[{id:'D5',answer:'OVERRIDE',lines:[],layers:null}]},concedeConflictDefects:df,enteredConcededLinks:ec})) console.log('V1:\n'+b.formatViolationStatementV1(x));
// ack number not on page
const good=col.required_for_judges.map((i:any)=>i.requires_layers?{num:i.num,against:'NO',line:`[${'CR1'}] "${rounds.CR1.slice(300,340)}"`,ground:'NONE STATED',layers:{l1:'Matthew 1:20 x',l2:'NOT LAID',l3:'Luke 1:35',l4:'n'+i.num+' why it stands so'}}:{num:i.num,against:'NO',reason:'reason number '+i.num+' for it'});
console.log('ack full defects',b.validateJudgeAcknowledgment(good,d,undefined,undefined,rounds).defects.map((x:any)=>x.num+x.code));
console.log('ack + 999',b.validateJudgeAcknowledgment([...good,{num:999,against:'YES',reason:'line not on the page'}],d,undefined,undefined,rounds).defects.map((x:any)=>x.num+x.code));
