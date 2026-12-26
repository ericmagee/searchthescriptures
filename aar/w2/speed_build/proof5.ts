// Free: no model is called. Item 3: the real stages with the switch off and on, both orders of finishing, stored replies in, the WHOLE record compared.
import { readFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
const E=process.env.ENGINE!; const D:any=await import(E+'/orchestrator/stages_dashboard.ts');
const md=(x:any)=>createHash('md5').update(JSON.stringify(x)??'').digest('hex').slice(0,10);
const strip=(o:any):any=>Array.isArray(o)?o.map(strip):o&&typeof o==='object'?Object.fromEntries(Object.entries(o).filter(([k])=>!/^(at|m|.*elapsed_ms|.*_at)$/.test(k)).sort(([a],[b])=>a<b?-1:1).map(([k,v])=>[k,strip(v)])):o;
const freeze=(o:any):any=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);Object.values(o).forEach(freeze);}return o;};
const diff=(a:any,b:any,p=''):string[]=>JSON.stringify(a)===JSON.stringify(b)?[]:a&&b&&typeof a==='object'&&typeof b==='object'?[...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(k=>diff(a[k],b[k],p+'.'+k)):[p];
for(const r of [2,3] as const){
  const base=JSON.parse(readFileSync(process.argv[2],'utf8')); const full=structuredClone(base); base.request.bad_testimony_dashboard={...base.bad_testimony_dashboard.config}; base.enforcer_log=[]; const d=base.bad_testimony_dashboard; const by=d.phase2_readings_by_round; const rr=by['R'+r];
  for(const k of Object.keys(d)) if(/^(phase2_(p6_|judge_|oversight_|central_|call1|entered_conceded|refusal|reading_notes)|sign_offs$|override_threads$|admin_|backup_|final_entries|student_report|order7|keystone_grants|missed_class1|word_form_lines|class2_|completed_at)/.test(k)) delete d[k];
  d.phase2_pending_step=null; d.warnings=[]; for(let n=r;n<=4;n++) delete by['R'+n]; d.phase2_ledger=d.phase2_ledger.filter((e:any)=>e.entered_after_round<r);
  for(const s of ['C','D']) for(let n=r+1;n<=4;n++) base.rounds[s+'R'+n]=''; base.assume_check=null; base.canonical_checklist=null; base.panel_judgments=[]; base.central_enforcer_ref=null; base.call_costs=[]; base.warnings=['earlier warning']; base.mid_debate_forfeit=null; for(let n=r;n<4;n++) if(base.mid_debate_grants) delete base.mid_debate_grants['after_r'+n];
  base.enforcer_state={cec_log:[],jcc_log:[],acx_log:[],press_checks:[],m524_vq:[],sb_items:[],alt_tried:[],drv_removed:[],review_notes:['earlier note']}; base.enforcer_seats_used=[];
  const names:any={P1_GLM:'p1_admin',P1_LUNA:'p1_backup',P5_GLM:'p5_admin',P5_LUNA:'p5_backup',P2_LUNA:'p2_backup_audit',P3_GLM:'p3_admin_sendback'};
  const grants=full.mid_debate_grants?.['after_r'+r]; const acx=(full.enforcer_state.acx_log||[]).map((x:any)=>x.full_reply).filter(Boolean);
  const how:any={}; const count=(k:string)=>how[k]=(how[k]||0)+1;
  const rep=(q:any)=>{const st=String(q.stage); if(/^MID_DEBATE_GRANTS/.test(st)&&!/SENDBACK/.test(st)){count('grants');return grants.raw_text??grants.text;} if(/^ASSUME_CHECK/.test(st)&&acx.length){count('assume');return /COPY2/.test(st)?acx.at(-1):acx[0];} const k=names[st.replace(/^BAD_TESTIMONY_/,'').replace(`_R${r}`,'')]; const at=k&&rr?.[k]?.attempts; if(at?.length){count('reading');return at.at(-1).raw_text;} count('empty:'+st); return '{}';};
  const run=async(on:string,wait:(q:any)=>number)=>{process.env.GRANTS_BESIDE_READINGS_ENABLED=on;const sent:string[]=[];let most=0,now=0;
    const tr:any={db:new Proxy({},{get:()=>async()=>[]}),llm:{async call(q:any){sent.push(`${q.stage}|${q.seat}|${md(q.messages)}|${q.model}|${q.max_tokens}`);most=Math.max(most,++now);await new Promise(f=>setTimeout(f,wait(q)));now--;return{text:rep(q),finish_reason:'stop',prompt_tokens:1,completion_tokens:1,elapsed_ms:1};}}};
    let c=freeze(structuredClone(base)),n=0;const path:string[]=[];c={...c,stage_cursor:`MID_DEBATE_GRANTS_R${r}`};
    while(/PHASE2_READINGS|MID_DEBATE_GRANTS/.test(c.stage_cursor)&&n++<9){path.push(c.stage_cursor);c=/GRANTS/.test(c.stage_cursor)?await D.stageGrantsBesideReadings(c,tr,'R'+r):/STEP1/.test(c.stage_cursor)?await D.stagePhase2ReadingsStep1(c,tr,r):await D.stagePhase2ReadingsStep2(c,tr,r);freeze(c);}
    return{c,sent,path,most};};
  const g=(q:any)=>/GRANTS/.test(q.stage);
  const a=await run('false',()=>1); const h={...how}; const b=await run('true',q=>g(q)?80:1); const c=await run('true',q=>g(q)?1:15);
  const costs=(x:any)=>x.c.call_costs.map((z:any)=>z.stage+z.seat).sort();
  console.log(`ROUND ${r}: replies`,JSON.stringify(h),'| steps',a.path.length,b.path.length,c.path.length,'| at one time',a.most,b.most,c.most,'| ends at',a.c.stage_cursor);
  console.log('   prompts',a.sent.length,'| the same:',md([...a.sent].sort())===md([...b.sent].sort()),md([...a.sent].sort())===md([...c.sent].sort()),'| cost rows = calls:',[a,b,c].every(x=>x.c.call_costs.length===x.sent.length),'| cost rows the same:',md(costs(a))===md(costs(b)),md(costs(a))===md(costs(c)));
  console.log('   acx_log',a.c.enforcer_state.acx_log.length,'press_checks',a.c.enforcer_state.press_checks.length,'enforcer_log',a.c.enforcer_log.length,'seats',a.c.enforcer_seats_used.join(','),'warnings',a.c.warnings.length,'notes',a.c.enforcer_state.review_notes.length,'ledger',a.c.bad_testimony_dashboard.phase2_ledger.length);
  console.log('   WHOLE RECORD differs at:',JSON.stringify([...diff(strip(a.c),strip(b.c)),'/',...diff(strip(a.c),strip(c.c))].slice(0,20)));
}
