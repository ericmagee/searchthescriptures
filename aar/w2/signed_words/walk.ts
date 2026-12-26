// Free: no model is called. A stored debate is walked by the runner itself from the judges' sheets to the exit interview,
// with the replies that the judges and enforcers gave in that debate. node walk.ts <checkpoint.json> <replies.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
const R:any=await import(process.env.ENGINE+'/orchestrator/runner.ts');
const md=(x:any)=>createHash('md5').update(JSON.stringify(x??null)).digest('hex').slice(0,10);
const base=JSON.parse(readFileSync(process.argv[2],'utf8')); const reps=JSON.parse(readFileSync(process.argv[3],'utf8')).filter((r:any)=>r.run===base.run_token);
const enf=(rule:string)=>reps.find((r:any)=>r.rule===rule).reply;
Object.assign(base,{enforcer_log:[],call_costs:[],completed_stages:[],stage_times:{},done:false,error:null}); base.request.bad_testimony_dashboard={...base.bad_testimony_dashboard.config};
const d=base.bad_testimony_dashboard; const rec=d.phase2_p6_audit_records; Object.assign(d,{phase2_p6_audited_seats:[],phase2_p6_audit_records:{},phase2_judge_violations:{}});
for(const k of ['phase2_central_concede_answers','phase2_central_concede_missing','phase2_central_sendback_not_reached','override_threads','order_oversight','phase2_oversight_concede_answers','phase2_oversight_violation_reviews','phase2_oversight_answers','phase2_oversight_ack','phase2_oversight_pending_findings','completed_at','student_report']) delete d[k];
d.sign_offs=(d.sign_offs||[]).filter((s:any)=>s.role==='blind_judge'); d.phase2_reading_notes=(d.phase2_reading_notes||[]).filter((n:string)=>!/^P6/.test(n));
for(const k of ['central_enforcer_ref','sendback_summary','score_result','exit_interview']) base[k]=null;
const store:any={};
for(const j of base.panel_judgments){ const m=j.conversation_messages; const i=m.findIndex((x:any)=>x.role==='user'&&/^YOUR SIGNED STATEMENT/.test(x.content));
  store[j.seat]=m.slice(i).map((x:any,k:number,a:any[])=>x.role==='user'?{ask:x.content,say:a[k+1]?.content,used:false}:null).filter(Boolean);
  j.conversation_messages=m.slice(0,i); j.verdict_tag='PENDING_CALL2'; for(const k of ['sheet_parts','phase2_violations','verdict_ledger','exit_interview','step2_retry_raw_text']) delete j[k]; j.removed=false; j.raw_text=''; }
const kind=(t:string)=>/^YOUR SIGNED STATEMENT/.test(t)?'P1':/THIS IS THE LAST PART/.test(t)?'PL':(t.match(/^YOUR SHEET IS ASKED FOR.*?THIS IS PART (\d)/)||[]).slice(1).map(x=>'P'+x)[0]??'O';
const say=(r:any)=>{ const q=store[r.seat]; if(!q) return '{}'; const ask=String(r.messages.at(-1).content); const st=String(r.stage);
  const want=(x:any)=>/RECONSIDERATION/.test(st)?/^\s*\{\s*"replies"/.test(x.say||''):/OVERSIGHT_ANSWERS/.test(st)?/^\s*\{\s*"oversight_answers"/.test(x.say||''):/EXIT/.test(st)?/^\s*\{\s*"answers"/.test(x.say||''):kind(ask)!=='O'?kind(x.ask)===kind(ask):kind(x.ask)==='O'&&!/^\s*\{\s*"(replies|oversight_answers|answers)"/.test(x.say||'');
  const x=q.find((y:any)=>!y.used&&want(y)); if(!x) return '{}'; x.used=true; return x.say??'{}'; };
const sent:any[]=[];
const kjv=JSON.parse(readFileSync(process.env.KJV!,'utf8'));
const tr:any={db:new Proxy({readVersesByRefs:async(refs:any[])=>refs.map(x=>kjv[`${x.book}|${x.chapter}|${x.verse??x.verse_start}`]).filter(Boolean)},{get:(t:any,k)=>t[k]??(async()=>[])}),llm:{async call(r:any){ const a=String(r.seat).match(/^p6_(glm|luna)_(.*)$/); const st=String(r.stage);
  let t=a?rec[a[2]][a[1]].raw_text:st==='WAVE_BJ_CENTRAL_ENFORCER'?enf('E-CENTRAL-REF'):st==='WAVE_BJ_OVERSIGHT_FINAL'?enf('E-OVERSIGHT-FINAL'):say(r);
  if(process.env.FORM==='new'&&/RECONSIDERATION$|OVERSIGHT_FINAL$/.test(st)&&t!=='{}'){ const o=JSON.parse(t); for(const x of [...(o.replies||[]),...(o.decisions||[])]) if(x.reason&&!/^P/.test(x.item_id)){ x.statement=x.reason; delete x.reason; } t=JSON.stringify(o); }
  sent.push({id:`${st}|${r.seat}`,md:md(r.messages),all:r.messages,sys:r.system??null,last:String(r.messages.at(-1).content),got:t.length}); return {text:t,finish_reason:'stop',prompt_tokens:1,completion_tokens:1,elapsed_ms:1}; }}};
let c=structuredClone(base); c.stage_cursor='PANEL_JUDGING_CALL2'; let k=0; const path:string[]=[];
while(!/EXIT_INTERVIEW|PERSIST|EARLY_SAVE|SCORE|DONE/.test(c.stage_cursor)&&!c.done&&k++<70){ path.push(c.stage_cursor); c=JSON.parse(JSON.stringify(await R.stepDebate(c,tr))); }
writeFileSync(process.argv[4],JSON.stringify({sent,path:[...path,c.stage_cursor],error:c.error,c}));
console.log(path.filter((x,i)=>x!==path[i-1]).join(' > '),'>',c.stage_cursor,c.error||'','| calls',sent.length);
