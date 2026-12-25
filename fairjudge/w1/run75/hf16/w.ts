// suggested fix for F1 on a copy: lines whose narrowing heading is kept; compare HF16 against HF16+fix, cap 6 and cap lifted
import {runs,S} from './lib.ts';
const L=async(d:string)=>(await import(S+d+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts')) as any;
for(const [p,q] of [['hf16','fx3_hf16'],['nc_hf16','fx3nc_hf16']]){const A=await L(p),B=await L(q);console.log('#####',p,'to',q);
for(const x of runs){const f=(m:any)=>m.harvestCloseEnforcerCandidates(x.rounds).map((c:any)=>`${c.side} ${c.n} ${c.earlier_round}\n   E: ${c.earlier_q.slice(0,230)}\n   C: ${c.closing_q.slice(0,200)}`);const a=f(A),b=f(B);const o=[...a.filter((y:string)=>!b.includes(y)).map((y:string)=>' - '+y),...b.filter((y:string)=>!a.includes(y)).map((y:string)=>' + '+y)];if(o.length)console.log('==',x.t,a.length,b.length,'\n'+o.join('\n'))}}
const B=await L('fx3_hf16');const x=runs.find((r:any)=>/mxsnojre/.test(r.t));const l=x.rounds.DR4.split('\n').find((l:string)=>/^## C1 \(LINK 1\)/.test(l));
console.log('RESTORED with fix',B.harvestCloseEnforcerCandidates({...x.rounds,DR4:x.rounds.DR4.replace(l,'## C1 (LINK 1): SUPPORTED: in every row the verbs of Luke 1:35 give presence and never a begetting.')}).filter((c:any)=>/every row/.test(c.earlier_q)));
