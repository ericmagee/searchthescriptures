import {readFileSync,readdirSync,existsSync} from 'fs';
export const S='/tmp/claude-0/-home-claude/25c53118-408e-5b9f-a314-6593b8f02ba2/scratchpad/';
const L=async(d:string)=>({...(await import(S+d+'/supabase/functions/debate-engine-ts/core/panel_artifacts.ts')),...(await import(S+d+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts'))}) as any;
export const O=await L('hf15r2'),N=await L('hf16');
export const runs:any[]=[];const seen=new Set<string>();
const add=(t:string,x:any)=>{if(!x?.rounds)return;const k=String(x.rounds.CR1).slice(0,300)+String(x.rounds.DR1).slice(0,300);if(seen.has(k))return;seen.add(k);runs.push({t,rounds:x.rounds,synthesis:x.synthesis})};
for(const d of readdirSync(S+'hf15/inputs')){const p=S+'hf15/inputs/'+d+'/checkpoint.json';if(existsSync(p)){let c=JSON.parse(readFileSync(p,'utf8'));c=Array.isArray(c)?c[0]:c;c=c.checkpoint||c;add(d,c)}}
for(const x of JSON.parse(readFileSync(S+'hf14t/runs.json','utf8')))add('s'+x.t,x);
export const pr=(r:any,a:string)=>[1,2,3,4].map(i=>[a+'R'+i,r[a+'R'+i]]);
export const mk=(o:any)=>{const r:any={};for(const k of ['CR1','CR2','CR3','CR4','DR1','DR2','DR3','DR4'])r[k]='x';return Object.assign(r,o)};
for(const x of JSON.parse(readFileSync(S+'more.json','utf8')))add('m'+x.t,x);
