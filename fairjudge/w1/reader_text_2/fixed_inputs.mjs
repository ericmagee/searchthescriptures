// Fixed inputs for the prompt test: the stored entries of 12-23, put to the new prompts. Calls no model.
// node --experimental-strip-types --no-warnings fixed_inputs.mjs <engine dir> <checkpoints dir> <raw replies dir of 12-23> <Part B raw replies dir> <out file>
import fs from 'node:fs'; import path from 'node:path';
const [eng,cps,raw,rawB,out]=process.argv.slice(2).map(p=>path.resolve(p));
const b=await import(`${eng}/core/bad_testimony_dashboard.ts`);
const pick=s=>JSON.parse(s.slice(s.indexOf('{'),s.lastIndexOf('}')+1));
const cp=r=>{const c=JSON.parse(fs.readFileSync(`${cps}/${r}.json`)); c.request={...(c.request||{}),topic:c.request?.topic||c.topic}; if(!c.request.topic) throw new Error(`no topic: run ${r}`); return c;};
const calls=(r,pb)=>JSON.parse(fs.readFileSync(pb?`${rawB}/part_b_run_${r}_raw_replies.json`:`${raw}/raw_${r}.json`)).calls;
const kept=(r,n,pb)=>{const c=cp(r),lex=b.dedupServedLexiconSheet(c.l2_sheets||{});
 const x=calls(r,pb).find(x=>x.stage.includes(`_P1_R${n}_GLM`)); if(!x) throw new Error(`no stored first reading: run ${r} round ${n}`);
 const v=b.validateCardsDeterministic(pick(x.raw_text).entries||[],b.sliceRoundsUpTo(c.rounds,n),lex.map,{enforceClass1DisputedGround:true});
 return {c,open:v.kept.filter(e=>e.status_at_close==='OPEN')}};
const res=[];
for (const [r,n,pb] of [[72,2],[72,3],[74,2],[75,3],[77,3],[74,3,1]]) { const {c,open}=kept(r,n,pb);
 console.log(`P2 run ${r} after Round ${n}${pb?' (Part B)':''}`); open.forEach(e=>console.log(`   ${e.step1_idx} ${e.side} [${e.round}] ${e.class} | ${e.quote.slice(0,140)}`));
 res.push({id:`FIXED_P2_RUN${r}_R${n}${pb?'_PARTB':''}`,times:3,seats:['btd_backup'],requiredArrayKey:'flags',system:b.PHASE2_BACKUP_P2_PROMPT,user:b.buildBackupAuditUserPrompt(c,open,{maxRound:n})}); }
for (const [r,ns,side] of [[72,[2,3],'DEFENDER'],[74,[2],'DEFENDER'],[75,[3],'DEFENDER'],[74,[2],'CHALLENGER'],[77,[3],'CHALLENGER']]) { const c=cp(r); const steps=[]; let num=1;
 for (const n of ns) for (const e of kept(r,n).open) if(e.side===side&&e.class==='CLASS 1'&&!steps.some(s=>s.quote===e.quote)) steps.push({num:num++,side:e.side,round:e.round,quote:e.quote,class:e.class,status:'OPEN',entered_after_round:n});
 const ks=b.buildKeystoneVsGrantsEntries(c.rounds,c.canonical_checklist); const k=ks.find(x=>x.side===side),o=ks.find(x=>x.side!==side);
 console.log(`P4 run ${r} ${side}`); if(!steps.length) throw new Error('no step'); steps.forEach(e=>console.log(`   ENTRY ${e.num} [${e.round}] after Round ${e.entered_after_round} | ${e.quote}`));
 res.push({id:`FIXED_P4_RUN${r}_${side}`,times:1,seats:['btd_admin','btd_backup'],requiredArrayKey:'items',system:b.PHASE2_KEYSTONE_P4_WITH_STEPS_PROMPT,user:b.buildUserPromptP4Keystone(side,k,c.rounds,o,b.phase2StepsThatCanConcede(steps,side))}); }
fs.writeFileSync(out,JSON.stringify(res,null,1)); console.log('calls',res.reduce((a,x)=>a+x.seats.length*x.times,0));
