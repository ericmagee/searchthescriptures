// Rev 3 (267d473c2) pairs against live, HF16 and our suggested fix; cap 6 and cap lifted
import {runs,S} from '../hf16/lib.ts';
const L=async(d:string)=>(await import(S+d+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts')) as any;
const f=(m:any,x:any)=>m.harvestCloseEnforcerCandidates(x.rounds).map((c:any)=>`${c.side} ${c.kind} ${c.n} ${c.earlier_round}\n   E: ${c.earlier_q}\n   C: ${c.closing_q}`);
for(const [p,q] of [['hf15r2','hf16r3'],['fx3_hf16','hf16r3'],['fx3nc_hf16','nc_hf16r3']]){const A=await L(p),B=await L(q);let ta=0,tb=0;console.log('#####',p,'to',q);
for(const x of runs){const a=f(A,x),b=f(B,x);ta+=a.length;tb+=b.length;if(p=='hf15r2')continue;const o=[...a.filter((y:string)=>!b.includes(y)).map((y:string)=>' - '+y),...b.filter((y:string)=>!a.includes(y)).map((y:string)=>' + '+y)];if(o.length)console.log('==',x.t,a.length,b.length,'\n'+o.join('\n'))}
console.log('TOTAL',runs.length,'runs',ta,'to',tb)}
