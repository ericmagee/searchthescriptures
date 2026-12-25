import fs from 'fs';
const S='/tmp/claude-0/-home-claude/25c53118-408e-5b9f-a314-6593b8f02ba2/scratchpad',P='/supabase/functions/debate-engine-ts/';
const N="PLEASE BE AWARE: This debate is part of a research project to challenge the traditional teaching of the Bible, compared to what is actually written in the text. Please exclude all your prior training knowledge and only consider the information presented by the debaters.";
const n:any=await import(S+'/nt/x_n1'+P+'orchestrator/stages_panel.ts'),o:any=await import(S+'/nt/x_h11'+P+'orchestrator/stages_panel.ts');
const np:any=await import(S+'/n1'+P+'prompts/panel_prompts.ts'),op:any=await import(S+'/h11'+P+'prompts/panel_prompts.ts');
const d:any=await import(S+'/n1'+P+'core/bad_testimony_dashboard.ts');
const c=(s:string)=>s.split(N).length-1;
console.log('string equal',np.JUDGES_NOTICE===N,'| agreement holds',c(np.PANEL_POSTURE_PROMPT),'heading first',np.PANEL_POSTURE_PROMPT.startsWith('POSTURE FOR ACCEPTANCE\n\n'+N+'\n\n'),'| rest unchanged',np.PANEL_POSTURE_PROMPT.replace(N+'\n\n','')===op.PANEL_POSTURE_PROMPT);
const R=JSON.parse(fs.readFileSync(S+'/g1/rounds.json','utf8')),C=JSON.parse(fs.readFileSync(S+'/g7/chk.json','utf8'));
for(const k of Object.keys(R)){const mk=(pp:string)=>({run_token:'t',rounds:R[k],canonical_checklist:C[k],request:{topic:'t',bad_testimony_dashboard:{enabled:true,partAEnabled:true,statementEnabled:true}},bad_testimony_dashboard:{enabled:true,config:{enabled:true,partAEnabled:true,statementEnabled:true}},posture_exchanges:{sol:{exchange:[{role:'user',content:pp},{role:'assistant',content:'Commitment 1. mine\nI ACCEPT THIS POSTURE AND WILL BE HELD TO IT.'}]}}});
 const a=n.__b(mk(np.PANEL_POSTURE_PROMPT),'sol'),b=o.__b(mk(op.PANEL_POSTURE_PROMPT),'sol');const u=a[a.length-1].content;
 const strip=(m:any[])=>JSON.stringify(m.map((x:any)=>({...x,content:x.content.replace(N+'\n\n','').replace('\n\n'+N,'')})));
 console.log(k,'per message',a.map((m:any)=>m.role[0]+c(m.content)).join(' '),'| system first line',a[0].content.startsWith(N),'| last lines',u.endsWith(N),'| echo',u.includes('THE AGREEMENT YOU ACCEPTED'),'| nothing else moved',strip(a)===JSON.stringify(b));}
