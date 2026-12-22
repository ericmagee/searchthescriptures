import {runs,S} from './lib.ts';
const L=async(d:string)=>(await import(S+d+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts')) as any;
const O=await L('nc_hf15r2'),N=await L('nc_hf16');
const l4=(s:string)=>{const i=s.indexOf('[L4]');return i<0?'':s.slice(i+4).replace(/[^a-z0-9]+/gi,'').toLowerCase().slice(0,80)};
for(const x of runs){const f=(m:any)=>m.harvestCloseEnforcerCandidates(x.rounds).filter((c:any)=>/cecRev/.test(c.by));
 const a=f(O),b=f(N),bk=new Set(b.map((c:any)=>c.side+c.n));
 for(const c of a)if(!bk.has(c.side+c.n)){const same=b.filter((d:any)=>d.side===c.side&&l4(d.earlier_q)===l4(c.earlier_q)&&l4(d.closing_q)===l4(c.closing_q)&&l4(c.closing_q));
  const cl=b.filter((d:any)=>d.side===c.side&&l4(d.closing_q)===l4(c.closing_q)&&l4(c.closing_q));
  console.log(x.t,c.side,c.n,c.earlier_round,'| same reading pair still sent under:',same.map((d:any)=>d.n+' '+d.earlier_round).join(', ')||'NONE','| same closing reading:',cl.map((d:any)=>d.n+' '+d.earlier_round).join(', ')||'NONE')}}
