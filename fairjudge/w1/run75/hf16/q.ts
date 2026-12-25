// close pairs with the 6-pair cap lifted: which verse pairs does HF16 really lose or gain (not displacement)
import {runs,S} from './lib.ts';
const L=async(d:string)=>(await import(S+d+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts')) as any;
const O=await L('nc_hf15r2'),N=await L('nc_hf16');
for(const x of runs){const f=(m:any)=>new Map(m.harvestCloseEnforcerCandidates(x.rounds).filter((c:any)=>/cecRev/.test(c.by)).map((c:any)=>[c.side+' '+c.n,c]));
 const a:any=f(O),b:any=f(N);const out:string[]=[];
 const w=(c:any)=>`${c.earlier_round}>${c.closing_round}\n    E: ${c.earlier_q}\n    C: ${c.closing_q}`;
 for(const [k,c] of a)if(!b.has(k))out.push(' GONE '+k+' '+w(c));
 for(const [k,c] of b)if(!a.has(k))out.push(' NEW '+k+' '+w(c));
 console.log('==',x.t,a.size,b.size);if(out.length)console.log(out.join('\n'))}
