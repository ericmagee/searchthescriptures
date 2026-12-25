import {S,runs,O} from '../hf16/lib.ts';
const B=(await import(S+'hf16r3/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts')) as any;const N=(await import(S+'hf16/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts')) as any;
const bare=(q:string)=>/^\s*#{1,6}\s/.test(q)&&q.replace(/\s+/g,' ').length<120;
for(const [n,m] of [['old',O],['hf16',N],['fix3',B]] as any){let b=0,c=0,t=0;for(const x of runs)for(const y of m.harvestCloseEnforcerCandidates(x.rounds)){t++;if(y.kind=='VERSE'&&(bare(y.earlier_q)||bare(y.closing_q)))b++;if(y.kind=='LINK'&&/set aside/i.test(y.closing_q))c++}console.log(n,'pairs',t,'short heading',b,'set-aside link',c)}
const P=(await import(S+'hf16r3/supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts')) as any;
let tot=0,empty=0;for(const x of runs)for(const [side,ps] of [['DEFENDER',['DR2','DR3']],['CHALLENGER',['CR2','CR3']]] as any){const vs=['Matthew 1:18','Matthew 1:20','Luke 1:35','Matthew 1:25','Romans 1:3','Luke 2:48'];for(const v of vs){const all=['2','3','4'].map(i=>x.rounds[(side=='DEFENDER'?'CR':'DR')+i]).join('\n');if(!all.includes(v))continue;tot++;const e=P.extractLaidVersesForAnswerCheckAndComputeOmitted(x.rounds,side,v,v);if(!e.laid_verses.length){empty++;console.log('EMPTY',x.t,side,v)}}}
console.log('laid verse calls',tot,'empty',empty);
const x=runs.find((r:any)=>r.t=='ts75');for(const v of ['Matthew 1:20','Luke 1:35'])console.log(v,JSON.stringify(P.extractLaidVersesForAnswerCheckAndComputeOmitted(x.rounds,'CHALLENGER',v,v)).slice(0,500));
