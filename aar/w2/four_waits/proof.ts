import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
/** Free: no model is called. node --experimental-strip-types proof.ts <checkpoint.json>, with ENGINE = the folder debate-engine-ts and every working switch on. */
const E=process.env.ENGINE!.replace(/\/?$/,'/');
const P:any = await import(E+'orchestrator/stages_panel.ts'); const R:any = await import(E+'orchestrator/stages_rounds.ts'); const D:any = await import(E+'orchestrator/stages_dashboard.ts');
const file=process.argv[2]; const load=()=>{const c=JSON.parse(readFileSync(file,'utf8')); c.request.bad_testimony_dashboard={...c.bad_testimony_dashboard.config}; return c;};
const md=(x:any)=>createHash('md5').update(JSON.stringify(x)).digest('hex').slice(0,10);
type Sent=Record<string,string[]>;
const tr=(sent:Sent, reply:(r:any,n:number)=>string)=>({ db:new Proxy({}, {get:()=>async()=>[]}), llm:{ async call(r:any){ const k=`${r.stage}|${r.seat}`; (sent[k]??=[]).push(md(r.messages)+':'+r.messages.map((m:any)=>m.content.length).reduce((a:number,b:number)=>a+b,0)); return {text:reply(r,sent[k].length), finish_reason:'stop', prompt_tokens:1, completion_tokens:1, elapsed_ms:1}; } } });
const cmp=(name:string,a:Sent,b:Sent)=>{ const ks=[...new Set([...Object.keys(a),...Object.keys(b)])].sort(); let same=0; const diff:string[]=[]; for(const k of ks){ if(JSON.stringify(a[k])===JSON.stringify(b[k])) same+=a[k].length; else diff.push(`${k}: ${a[k]} <> ${b[k]}`);} console.log(`${name}: ${same} prompts the same, ${diff.length} differ`); diff.slice(0,6).forEach(d=>console.log('   ',d.slice(0,240))); };
const quiet=console.log; const orig=console.log; 
// 1. audits, one judge after the other, against all from the same start
{ const base=load(); const d=base.bad_testimony_dashboard; const rec=d.phase2_p6_audit_records; d.phase2_p6_audited_seats=[]; d.phase2_p6_audit_records={}; d.phase2_judge_violations={}; 
  base.panel_judgments.forEach((j:any)=>{delete j.phase2_violations;}); base.enforcer_log=[]; 
  const seats=base.panel_judgments.map((j:any)=>j.seat);
  const reply=(r:any)=>{const m=String(r.seat).match(/^p6_(glm|luna)_(.*)$/); return m? rec[m[2]][m[1]].raw_text:'{}';};
  const a:Sent={}, b:Sent={}; let c=structuredClone(base); c.stage_cursor='PANEL_P6_AUDIT'; let n=0; while(c.stage_cursor==='PANEL_P6_AUDIT'&&n++<9) c=await P.stagePanelP6Audit(c,tr(a,reply));
  const vio:any={}; for(const s of seats){ const x=structuredClone(base); x.bad_testimony_dashboard.phase2_p6_audited_seats=seats.filter((y:string)=>y!==s); const o=await P.stagePanelP6Audit(x,tr(b,reply)); vio[s]=o.bad_testimony_dashboard.phase2_judge_violations[s]; }
  cmp('1 AUDITS',a,b); orig('   violations of each judge the same:', seats.every((s:string)=>md(vio[s])===md(c.bad_testimony_dashboard.phase2_judge_violations[s])), seats.map((s:string)=>`${s}=${vio[s].length}`).join(' '), 'steps', n); }
// 3. readings with and without the result of the grants step
const n0='';
for (const r of [2,3] as const) { const base=load(); const d=base.bad_testimony_dashboard; d.phase2_pending_step=null; d.phase2_ledger=(d.phase2_ledger||[]).filter((e:any)=>Number(e.after_round??0)<r); d.phase2_readings_done=undefined; base.enforcer_log=[]; for(const s of ['C','D']) for(let n=r+1;n<=4;n++) base.rounds[s+'R'+n]='';
  if(r===2) { base.assume_check=null; if(base.mid_debate_grants) delete base.mid_debate_grants.after_r3; } else base.assume_check=null;
  const wo=structuredClone(base); if(wo.mid_debate_grants) delete wo.mid_debate_grants['after_r'+r]; wo.enforcer_state.review_notes=[]; wo.warnings=[]; wo.enforcer_seats_used=[]; wo.call_costs=[];
  const go=async(cp:any)=>{ const sent:Sent={}; const s=tr(sent,()=>'{}'); let c=cp; let n=0; c.stage_cursor=`PHASE2_READINGS_R${r}_STEP1`; while(/PHASE2_READINGS/.test(c.stage_cursor)&&n++<8) c=/STEP1/.test(c.stage_cursor)?await D.stagePhase2ReadingsStep1(c,s,r):await D.stagePhase2ReadingsStep2(c,s,r); return {sent,c}; };
  const x=await go(base), y=await go(wo); cmp(`3 READINGS after Round ${r}`,x.sent,y.sent); { const strip=(o:any):any=>Array.isArray(o)?o.map(strip):o&&typeof o==='object'?Object.fromEntries(Object.entries(o).filter(([k])=>!/^(at|completed_at|.*elapsed_ms|created_at|.*_at)$/.test(k)).map(([k,v])=>[k,strip(v)])):o; const p=strip(x.c.bad_testimony_dashboard), q=strip(y.c.bad_testimony_dashboard); orig('   record of the dashboard the same, times left out:', md(p)===md(q), Object.keys(p).filter(k=>md(p[k]??null)!==md(q[k]??null)).join(','), '| calls:', Object.keys(x.sent).join(' '), '| ends at', x.c.stage_cursor, n0); }
  // and the grants step with the dashboard as it is before the readings and after them
  const g1:Sent={},g2:Sent={}; const gb=structuredClone(base); if(gb.mid_debate_grants) delete gb.mid_debate_grants['after_r'+r]; const ga=structuredClone(gb); ga.bad_testimony_dashboard=x.c.bad_testimony_dashboard; ga.assume_check=x.c.assume_check;
  const rep=load().mid_debate_grants?.['after_r'+r]?.raw_text||'{}';
  await R.stageMidDebateGrants(gb,tr(g1,()=>rep),'R'+r); await R.stageMidDebateGrants(ga,tr(g2,()=>rep),'R'+r); cmp(`3 GRANTS after Round ${r}`,g1,g2); }
// 4. close checks with and without the assume and synthesis step, and that step with and without the close checks
{ const base=load(); base.enforcer_log=[]; const wo=structuredClone(base); const wi=structuredClone(base); wo.assume_check=null; for(const k of ['acx_log','press_checks','m524_vq']) wo.enforcer_state[k]=[]; 
  const go=async(cp:any)=>{const sent:Sent={}; const s=tr(sent,()=>'x'); cp.close_enforcer=null; let c=await R.stagePrePanelCloseDef(cp,s); c=await R.stagePrePanelCloseChal(c,s,{grokSettleDelayMs:0}); return {sent,c};};
  const x=await go(wi), y=await go(wo); cmp('4 CLOSE CHECKS',x.sent,y.sent); orig('   record the same:', md(x.c.close_enforcer)===md(y.c.close_enforcer));
  const a1:Sent={},a2:Sent={}; const p=structuredClone(base); const q=structuredClone(base); q.close_enforcer=null; q.enforcer_state.cec_log=[]; await R.stagePrePanelAssumeAndSyn(p,tr(a1,()=>'x')); await R.stagePrePanelAssumeAndSyn(q,tr(a2,()=>'x')); cmp('4 ASSUME AND SYNTHESIS',a1,a2); }
// 2. the parts of each judge beside the others, against each judge alone to its end
{ const base=load(); base.enforcer_log=[]; const idx=(j:any)=>{const m=j.conversation_messages; const i=m.findIndex((x:any,k:number)=>k>3&&x.role==='user'&&/PART 1 OF|answer_checks/.test(x.content)&&x.content.length>12000); return i;};
  const store:any={}; for(const j of base.panel_judgments){ const i=idx(j); store[j.seat]=j.conversation_messages.slice(i).filter((m:any)=>m.role==='assistant').map((m:any)=>m.content); j.conversation_messages=j.conversation_messages.slice(0,i); j.verdict_tag='PENDING_CALL2'; j.sheet_parts=undefined; j.removed=false; j.raw_text=''; }
  const reply=()=>{const c:any={}; return (r:any)=>{ const n=c[r.seat]=(c[r.seat]??-1)+1; return store[r.seat][n]??'{}';};};
  const a:Sent={}, b:Sent={}; const rp=reply(); let c=structuredClone(base); c.stage_cursor='PANEL_JUDGING_CALL2'; let n=0; while(c.stage_cursor==='PANEL_JUDGING_CALL2'&&n++<15) c=await P.stagePanelJudgingCall2(c,tr(a,rp));
  const out:any={}; for(const s of base.panel_judgments.map((j:any)=>j.seat)){ const rq=reply(); let x=structuredClone(base); x.panel_judgments.forEach((j:any)=>{ if(j.seat!==s) j.verdict_tag='HELD'; }); x.stage_cursor='PANEL_JUDGING_CALL2'; let k=0; while(x.stage_cursor==='PANEL_JUDGING_CALL2'&&k++<15) x=await P.stagePanelJudgingCall2(x,tr(b,rq)); out[s]=x.panel_judgments.find((j:any)=>j.seat===s); }
  cmp('2 SHEET IN PARTS',a,b); orig('   steps together',n,'ended',c.stage_cursor,'| sheets the same:',c.panel_judgments.map((j:any)=>`${j.seat} ${md(j.verdict_ledger)===md(out[j.seat].verdict_ledger)} (${j.verdict_ledger?.answer_checks?.length} checks)`).join(', ')); }
