// Second step: builds the backup's (terra-A) inputs from terra-B's raw P1 replies with the engine's own check. Calls no model.
// node ... make_backup_check.mjs <engine dir> <checkpoints dir> <replies json: [{id,rep,raw_text}]> <p2_arm_one.txt> <out file>
import fs from 'node:fs'; import path from 'node:path';
const [eng,cps,rep,p2,out]=process.argv.slice(2).map(p=>path.resolve(p)); const b=await import(`${eng}/core/bad_testimony_dashboard.ts`);
const system=fs.readFileSync(p2,'utf8'), res=[], log=[];
for(const x of JSON.parse(fs.readFileSync(rep))){ const m=/^P1_RUN(\d+)_R(\d)$/.exec(x.id); if(!m) continue; const n=Number(m[2]);
 const c=JSON.parse(fs.readFileSync(`${cps}/${m[1]}.json`)); c.request={...(c.request||{}),topic:c.request?.topic||c.topic}; const lex=b.dedupServedLexiconSheet(c.l2_sheets||{});
 let j; try{ j=JSON.parse(x.raw_text.slice(x.raw_text.indexOf('{'),x.raw_text.lastIndexOf('}')+1)); }catch(e){ log.push({id:x.id,rep:x.rep,unread:String(e)}); continue; }
 const v=b.validateCardsDeterministic(j.entries||[],b.sliceRoundsUpTo(c.rounds,n),lex.map,{enforceClass1DisputedGround:true}); for(const e of v.kept) e.orig_step1_idx=e.step1_idx;
 const open=v.kept.filter(e=>e.status_at_close==='OPEN'); log.push({id:x.id,rep:x.rep,returned:(j.entries||[]).length,kept:v.kept,rejected:v.rejected});
 if(open.length) res.push({id:`P2_${x.id}_REP${x.rep}`,seat:'btd_backup',instance:'terra-A',times:1,requiredArrayKey:'flags',system,user:b.buildBackupAuditUserPrompt(c,open,{maxRound:n})}); }
fs.writeFileSync(out,JSON.stringify(res,null,1)); fs.writeFileSync(out.replace(/\.json$/,'_validation.json'),JSON.stringify(log,null,1)); console.log('backup calls',res.length,'unread',log.filter(l=>l.unread).length);
