import fs from 'node:fs'; import {createHash} from 'node:crypto';
const S=process.cwd(),w=process.argv[2],on=process.argv[3]==='on';
const SW=w==='circ'?'CIRCULAR_STEP_DRAFT5_ENABLED':'CLASS2_LINK_QUESTION_ENABLED';
const L=S+'/tr/6ec7bebc9/vercel-dashboard/engine/',N=S+'/tr/'+w+'/vercel-dashboard/engine/';
const load=async(r:string)=>({...(await import(r+'core/bad_testimony_dashboard.ts')),PP:await import(r+'prompts/panel_prompts.ts')}) as any;
const A=await load(L),B=await load(N);
const runs=JSON.parse(fs.readFileSync('rounds66_78.json','utf8')),K=["CR1","CR2","CR3","CR4","DR1","DR2","DR3","DR4"];
const R=(n:number)=>{const r=runs.find((x:any)=>x.run===n);return Object.fromEntries(K.map(k=>[k,r[k]||'']))};
const d78=JSON.parse(fs.readFileSync('dash78.json','utf8')),cp77=JSON.parse(fs.readFileSync('cp77.json','utf8'));
const cfg=d78.config; const h=(s:string)=>createHash('sha256').update(s).digest('hex').slice(0,10);
const mkOpen=(side:string)=>{const e=JSON.parse(JSON.stringify(d78.phase2_ledger[0]||{}));const r=R(78);const k=side==='DEFENDER'?'CR2':'DR2';const q=String(r[k]).split('\n').find((l:string)=>/\[L4\]/.test(l)&&l.length>60)||'';return {...e,num:side==='DEFENDER'?91:92,side,round:k,quote:q,laid_quotes:[q],laid_in_rounds:[k],status:'OPEN',count:1,class:'CLASS 2',dispute_kind:null}};
const dOpen={...d78,phase2_ledger:[...(d78.phase2_ledger||[]),mkOpen('DEFENDER'),mkOpen('CHALLENGER')]};
const input:any={topic:'T',rounds:R(78)};
const cases:Record<string,(M:any)=>string>={
 prompts:M=>JSON.stringify(M.resolveBadTestimonyPrompts(cfg)),
 debater_oracle:M=>M.applyPhase2DebaterSystemPrompt('X','oracle',true),debater_plain:M=>M.applyPhase2DebaterSystemPrompt('X','plain',true),
 open_def_r3:M=>M.formatDebaterOpenEntriesBlock(dOpen,'DEFENDER',3,undefined,undefined,R(78)),open_cha_r3:M=>M.formatDebaterOpenEntriesBlock(dOpen,'CHALLENGER',3,undefined,undefined,R(78)),
 open_def_r4:M=>M.formatDebaterOpenEntriesBlock(dOpen,'DEFENDER',4,undefined,undefined,R(78)),open_cha_r4:M=>M.formatDebaterOpenEntriesBlock(dOpen,'CHALLENGER',4,undefined,undefined,R(78)),
 judge_call1:M=>JSON.stringify(M.PP.buildPhase2JudgeCall1Messages(input,cp77.canonical_checklist,cfg,'PAGE')),
 judge_call2:M=>M.PP.buildPhase2JudgeCall2UserPrompt([],cfg),
 sheet77:M=>JSON.stringify([...Object.entries(M.buildDashboardLexiconSheet(cp77))].map(([k,v]:any)=>[k,v instanceof Map?[...v]:v instanceof Set?[...v]:v])),
 step1user77:M=>M.buildUserPromptStep1(cp77)};
for(const [n,s,rn] of [['77',cp77.bad_testimony_dashboard,77],['78',d78,78],['78open',dOpen,78]] as any){for(const role of ['judge','central_enforcer','final_oversight'])cases['page_'+n+'_'+role]=M=>M.formatDashboardPartABlock(s,role);cases['transcript_'+n]=M=>M.renderBadTestimonyDashboardTranscriptSection(s,undefined,R(rn));}
const collect:any[]=[];const walk=(o:any)=>{if(!o||typeof o!=='object')return;if(typeof o.raw_text==='string'){try{const j=A.extractDashboardJsonObject(o.raw_text);if(Array.isArray(j?.entries))collect.push(j.entries)}catch{}}for(const v of Object.values(o))walk(v)};
walk(d78);const n78=collect.length;walk(cp77.bad_testimony_dashboard);
collect.forEach((e,i)=>cases['validate_'+(i<n78?'78':'77')+'_'+i+'_n'+e.length]=M=>JSON.stringify(M.validateCardsDeterministic(e,R(i<n78?78:77),null,{enforceClass1DisputedGround:true})));
let same=0;for(const [k,f] of Object.entries(cases)){let a='',b='';try{delete process.env[SW];a=f(A)}catch(e:any){a='ERR '+e.message}try{if(on)process.env[SW]='true';b=f(B)}catch(e:any){b='ERR '+e.message}delete process.env[SW];
 if(/^ERR/.test(a))console.log('ERR live',k,a.slice(0,120));
 if(a===b){same++;if(!on)console.log('same',k,a.length,h(a))}else{console.log('DIFF',k,a.length,b.length);if(!on||k.startsWith('validate')){let i=0;while(a[i]===b[i])i++;console.log('  ',a.slice(i-60,i+200),'\n  ',b.slice(i-60,i+200))}}}
console.log('same',same,'of',Object.keys(cases).length);
if(w==='circ'&&on){process.env[SW]='true';const out:any={};for(const r of runs){const rr=Object.fromEntries(K.map(k=>[k,r[k]||'']));const t=B.extractWordFormTargets(rr,4);const D=B.extractWordFormTargets(Object.fromEntries(K.filter(k=>k[0]==='C').map(k=>[k,rr[k]])),4),C=B.extractWordFormTargets(Object.fromEntries(K.filter(k=>k[0]==='D').map(k=>[k,rr[k]])),4);out[r.run]={pairs:t.pairs,D:D.pairs,C:C.pairs};console.log(r.run,'verses',t.refs.length,'pairs',t.pairs.length,'Defender',D.pairs.length,'Challenger',C.pairs.length)}fs.writeFileSync('wf_targets.json',JSON.stringify(out));}
