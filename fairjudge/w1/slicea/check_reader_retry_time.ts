import fs from 'node:fs';const [,,SP,V,first]=process.argv;const B=`${SP}/${V}/supabase/functions/debate-engine-ts/orchestrator`;
const s=await import(`${B}/stages_dashboard.ts`);const T=await import(`${B}/transports.ts`);
const r:any={};for(const k of ['CR1','CR2','DR1','DR2'])r[k]=fs.readFileSync(`${SP}/rr/74/${k}.txt`,'utf8');
let now=1_700_000_000_000;Date.now=()=>now;const t0=now;let n=0;console.warn=()=>{};
// GLM call only; first reply is unreadable after <first> s, then the provider answers busy after 35 s each time
const live=T.createLiveLlmTransport({endpoints:{openai:{url:'http://x.invalid',apiKey:'none'}},nowImpl:()=>now,sleepImpl:async(ms:number)=>{now+=ms},fetchImpl:async()=>{n++;now+=35000;return new Response('busy',{status:503})}} as any);
const llm={call:async(q:any)=>{if(!/GLM/.test(q.stage))return {text:'{"entries":[]}',finish_reason:'stop'};if(!/RETRY/.test(q.stage)){now+=Number(first)*1000;return {text:'not json',finish_reason:'stop'}};return live.call({...q,fam:'openai',model:'gpt-x',extra_body:{}})}};
const cp:any={run_token:'t',stage_cursor:'PHASE2_READINGS_R2_STEP1',request:{topic:'t',bad_testimony_dashboard:{enabled:true,partAEnabled:true,readingsEnabled:true}},rounds:r,call_costs:[],enforcer_log:[],completed_stages:[],l2_sheets:{},flags:{},seats:{}};
const o=await s.stagePhase2ReadingsStep1(cp,{llm,db:{}} as any,2,[]);console.log(V,'first reply at',first,'s: tries on retry',n,'step ends at',(now-t0)/1000,'s ->',o.stage_cursor);
