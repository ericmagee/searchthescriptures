// step time by a clock that the fake calls advance
import fs from 'node:fs';const SP=process.argv[2];const s=await import(`${SP}/sc/supabase/functions/debate-engine-ts/orchestrator/stages_dashboard.ts`);
const sec=Number(process.argv[3]);const r:any={};for(const k of ['CR1','CR2','DR1','DR2'])r[k]=fs.readFileSync(`${SP}/rr/74/${k}.txt`,'utf8');
let now=1_700_000_000_000;const real=Date.now;Date.now=()=>now;const calls:any[]=[];
const seat=(m:string,f:string,n:string)=>({seat:n,fam:f,api_model:m,max_tokens:8000});
const cp:any={run_token:'t',status:'x',stage_cursor:'PHASE2_READINGS_R2_STEP1',request:{topic:'t',bad_testimony_dashboard:{enabled:true,partAEnabled:true,readingsEnabled:true}},rounds:r,call_costs:[],enforcer_log:[],completed_stages:[],l2_sheets:{},flags:{},seats:{enforcer:seat('a','openai','e1'),enforcer2:seat('b','meta','e2')}};
const t0=now;let groupEnd=0;
const llm={call:async(q:any)=>{const st=now-t0;calls.push([q.stage,'starts',st/1000,'limit',q.timeout_ms??'NONE (default 720 s)']);const lim=(q.timeout_ms??720000);const isA=/ASSUME/.test(q.stage);const end=now+Math.min(isA?sec*1000:900000,lim);await new Promise(z=>setImmediate(z));if(end>now)now=end;return {text:isA?'':'',finish_reason:'stop',usage:{}}}};
try{let o:any=cp;for(let n=0;n<3&&o.stage_cursor==="PHASE2_READINGS_R2_STEP1";n++){const s0=now;o=await s.stagePhase2ReadingsStep1(o,{llm,db:{}} as any,2);console.log("step",n+1,"seconds",(now-s0)/1000,"->",o.stage_cursor)}console.log('step seconds',(now-t0)/1000,'cursor',o.stage_cursor,o.bad_testimony_dashboard?.warnings);}catch(e:any){console.log('ERR',e.message,(now-t0)/1000)}
for(const c of calls)console.log(JSON.stringify(c));
