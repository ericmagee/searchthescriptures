/** Free: no model is called. Walls 19237 A 1 and A 2. node --experimental-strip-types proof2.ts <checkpoint.json>, with ENGINE = the folder debate-engine-ts and every working switch on. */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const E=process.env.ENGINE!.replace(/\/?$/,'/');
const P:any = await import(E+'orchestrator/stages_panel.ts'); const D:any = await import(E+'orchestrator/stages_dashboard.ts');
const load=()=>{const c=JSON.parse(readFileSync(process.argv[2],'utf8')); c.request.bad_testimony_dashboard={...c.bad_testimony_dashboard.config}; c.enforcer_log=[]; return c;};
const md=(x:any)=>createHash('md5').update(JSON.stringify(x)??'').digest('hex').slice(0,10);
type Sent=Record<string,string[]>;
const texts:Record<string,string>={};
const tr=(sent:Sent, tag:string, reply:(r:any)=>string)=>({ db:new Proxy({}, {get:()=>async()=>[]}), llm:{ async call(r:any){ const k=`${r.stage}|${r.seat}`; (sent[k]??=[]).push(md(r.messages)); texts[`${tag}${k}${sent[k].length}`]=r.messages.map((m:any)=>m.content).join('\n'); return {text:reply(r), finish_reason:'stop', prompt_tokens:1, completion_tokens:1, elapsed_ms:1}; } } });
const cmp=(name:string,a:Sent,b:Sent)=>{ const ks=[...new Set([...Object.keys(a),...Object.keys(b)])]; let same=0; const diff:string[]=[]; for(const k of ks) for(let i=0;i<Math.max(a[k]?.length??0,b[k]?.length??0);i++){ if(a[k]?.[i]===b[k]?.[i]) same++; else diff.push(k+(i+1)); } console.log(`${name}: ${same} prompts the same, ${diff.length} differ | calls: ${ks.join(' ')}`);
  for(const d of diff){ const x=(texts['x'+d]??'').split('\n'), y=(texts['y'+d]??'').split('\n'); console.log('   ',d,'only late:',JSON.stringify(x.filter(l=>!y.includes(l))).slice(0,300),'only early:',JSON.stringify(y.filter(l=>!x.includes(l))).slice(0,300)); } };
const strip=(o:any):any=>Array.isArray(o)?o.map(strip):o&&typeof o==='object'?Object.fromEntries(Object.entries(o).filter(([k])=>!/^(at|.*elapsed_ms|.*_at)$/.test(k)).map(([k,v])=>[k,strip(v)])):o;
const LATER=/^(phase2_(p6_|judge_|oversight_|central_|call1)|override_threads$|sign_offs$)/;
// A 1. The Central Enforcer with all that judges, audits and enforcers wrote, against the state right after the panel is built.
{ const late=load(); const early=structuredClone(late); const d=early.bad_testimony_dashboard;
  const gone=Object.keys(d).filter(k=>LATER.test(k)); for(const k of gone) delete d[k]; d.warnings=[];
  d.phase2_reading_notes=(d.phase2_reading_notes||[]).filter((n:string)=>!/^P6 AUDIT/.test(n));
  for(const k of ['central_enforcer_ref','score_result','exit_interview','panel_substitution','sendback_summary','wave_bj_phase','judge_contradiction_confirmed','contradiction_checked','early_alternate']) early[k]=null;
  for(const k of ['alt1_judgments','alt2_judgments','alt3_judgments','call_costs','warnings','completed_stages']) early[k]=[]; early.stage_times={}; early.enforcer_seats_used=[];
  early.panel_judgments=late.panel_judgments.map((j:any)=>({seat:j.seat,fam:j.fam,api_model:j.api_model,role:j.role,raw_text:'',removed:false,verdict_tag:'PENDING_CALL2'}));
  const items=(late.central_enforcer_ref?.items||[]); const answers=late.bad_testimony_dashboard.phase2_central_concede_answers||[];
  const reply=()=>JSON.stringify({items,concede_answers:answers});
  for (const [name,rep] of [['with the grades it gave',reply],['with an empty reply',()=>'{"items":[{"id":"D1","kind":"link","grade":"STANDS"}]}']] as const) {
    const a:Sent={},b:Sent={}; const x=await P.stageEnforcers(structuredClone(late),tr(a,'x',rep)); const y=await P.stageEnforcers(structuredClone(early),tr(b,'y',rep));
    cmp(`A1 CENTRAL ENFORCER, ${name}`,a,b);
    console.log('   its table the same:', md(x.central_enforcer_ref)===md(y.central_enforcer_ref), '| its answers on concedes the same:', md(strip(x.bad_testimony_dashboard.phase2_central_concede_answers))===md(strip(y.bad_testimony_dashboard.phase2_central_concede_answers)), '| dashboard fields it writes:', Object.keys(y.bad_testimony_dashboard).filter(k=>md(y.bad_testimony_dashboard[k])!==md(d[k])).join(', ')); } }
// A 2. The reading after the close, with and without what the steps between the close and it wrote.
{ const late=load(); const d=late.bad_testimony_dashboard; const r4=d.phase2_readings_by_round.R4;
  for(const k of Object.keys(d)) if(LATER.test(k)||/^(admin_step1|backup_step1|backup_audit|admin_sendback|admin_step2|final_entries|student_report|order7|keystone_grants|phase2_entered_conceded|missed_class1|word_form_lines|class2_|completed_at|phase2_refusal|phase2_reading_notes)/.test(k)) delete d[k];
  d.phase2_pending_step=null; d.warnings=[]; delete d.phase2_readings_by_round.R4; d.phase2_ledger=d.phase2_ledger.filter((e:any)=>e.entered_after_round<4);
  late.canonical_checklist=null; late.panel_judgments=[]; late.central_enforcer_ref=null; late.call_costs=[];
  const early=structuredClone(late); for(const k of ['synthesis','grounding_summary','close_enforcer','close_enforcer_partial','debate_id','l2chk_block','synthesis_posture_exchange']) early[k]=null; early.enforcer_state={cec_log:[],jcc_log:[],acx_log:[],press_checks:[],m524_vq:[],sb_items:[],alt_tried:[],drv_removed:[],review_notes:[]}; early.enforcer_seats_used=[]; early.warnings=[]; early.stage_times={}; early.completed_stages=[];
  const by:any={P1_R4_GLM:'p1_admin',P1_R4_LUNA:'p1_backup',P5_R4_GLM:'p5_admin',P5_R4_LUNA:'p5_backup',P2_R4_LUNA:'p2_backup_audit',P3_R4_GLM:'p3_admin_sendback'};
  const rep=(r:any)=>{const k=by[String(r.stage).replace('BAD_TESTIMONY_','')]; const at=k&&r4[k]?.attempts; return at?.length?at[at.length-1].raw_text:'{}';};
  const go=async(cp:any,tag:string)=>{const sent:Sent={}; const s=tr(sent,tag,rep); let c=cp; c.stage_cursor='BAD_TESTIMONY_DASHBOARD'; let n=0; while(/^BAD_TESTIMONY/.test(c.stage_cursor)&&n++<10) c=await (c.stage_cursor.endsWith('STEP2')?D.stagePhase2ReadingsStep2(c,s,4):D.stagePhase2ReadingsStep1(c,s,4)); return {sent,c,n};};
  const x=await go(late,'x'), y=await go(early,'y'); cmp('A2 LAST READING',x.sent,y.sent);
  const p=strip(x.c.bad_testimony_dashboard), q=strip(y.c.bad_testimony_dashboard); console.log('   record of the dashboard the same:', md(p)===md(q), Object.keys(p).filter(k=>md(p[k])!==md(q[k])).join(','), '| steps',x.n,'ends at',x.c.stage_cursor,'| lines entered', p.phase2_ledger.length); }
