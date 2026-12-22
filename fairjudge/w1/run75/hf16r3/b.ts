// what live, HF16, fix3 and Rev 3 send for run 33490 LINK 1 / LINK 4 and mxsnojre
import {runs,S} from '../hf16/lib.ts';
const L=async(d:string)=>(await import(S+d+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts')) as any;
for(const d of ['hf15r2','hf16','fx3_hf16','hf16r3']){const M=await L(d);for(const x of runs.filter((r:any)=>/33490|mxsnojre/.test(r.t)))for(const c of M.harvestCloseEnforcerCandidates(x.rounds))if(c.kind=='VERSE'&&/LINK [14]|NARROWED|I drop/.test(c.earlier_q))console.log('##',d,x.t,c.side,c.n,c.earlier_round,'len',c.earlier_q.length,'\n  ',c.earlier_q)}
