import fs from 'node:fs';
const S=process.argv[2], root=process.argv[3], v=process.argv[4];
const CFG0=null, CFG={enabled:true,partAEnabled:true,readingsEnabled:true,concedeByCountEnabled:true,debatersEntriesEnabled:true};
const st=await import(`${root}/supabase/functions/debate-engine-ts/orchestrator/stages_dashboard.ts`);
for (const r of [72,73,75,77]) {
  const c=JSON.parse(fs.readFileSync(`${S}/cps/${r}.json`));
  const src=v==='2'?`${S}/v3/reports/phase2_class3_p4_v3_check_29bf724e6/run_${r}_raw_replies.json`:`${S}/pt/raw_${r}.json`;
  if(!fs.existsSync(src)) continue;
  const raw=JSON.parse(fs.readFileSync(src)).calls;
  const pt=JSON.parse(fs.readFileSync(`${S}/pt/${r}.json`));
  const by={}; for(const x of raw){ if(x.raw_text) by[x.stage]=x.raw_text; }
  const miss=[];
  const transports={llm:{call:async q=>{const t=by[q.stage]; if(t===undefined){miss.push(q.stage); if(/_P2_/.test(q.stage)) return {text:'{"flags":[{"unread":true}]}',finish_reason:'stop',usage:{}}; return {text:JSON.stringify({updates:[],decisions:[],items:[],entries:[],flags:[]}),finish_reason:'stop',usage:{}}} return {text:t,finish_reason:'stop',usage:{}}}}};
  let cp={run_token:c.run_token,stage_cursor:'X',rounds:c.rounds,l2_sheets:c.l2_sheets,canonical_checklist:c.canonical_checklist,request:{topic:c.topic,bad_testimony_dashboard:CFG},call_costs:[],enforcer_log:[],bad_testimony_dashboard:{enabled:true,warnings:[],phase2_ledger:[],phase2_reading_notes:[],config:CFG0||{enabled:true,partAEnabled:true,readingsEnabled:true,concedeByCountEnabled:true,adminFam:'zai',backupFam:'openai',adminModel:'glm',backupModel:'luna',adminTimeoutMs:1000,backupTimeoutMs:1000,maxSendBackPasses:1},keystone_grants_entries:pt.keystone_grants_entries}};
  for (const n of [2,3,4]) { const upto=Object.fromEntries(Object.entries(c.rounds).filter(([k])=>Number(k.slice(2))<=n)); cp={...cp,rounds:upto}; cp=await st.runPhase2DualReadingsAfterRound(cp,transports,n);
    const d=cp.bad_testimony_dashboard;
    console.log(`RUN ${r} after R${n}: `+d.phase2_ledger.map(e=>`#${e.num} ${e.side[0]} ${e.round} ${e.class} ${e.status} n${e.count} "${e.quote.slice(0,50)}" L:${String(e.luna_reading).slice(0,34)}`).join('\n    '));
  }
  const d=cp.bad_testimony_dashboard; console.log('  conceded',JSON.stringify((d.phase2_entered_conceded||[]).map(x=>[x.id,x.source])),'missing',miss.join(','),'\n  notes',(d.phase2_reading_notes||[]).map(x=>JSON.stringify(x).slice(0,150)).join(' | '),'warn',(d.warnings||[]).slice(0,4));
}
