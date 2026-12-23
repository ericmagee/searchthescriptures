// Terra-B (admin) test inputs. Calls no model.
// node --experimental-strip-types --no-warnings make_terra_b.mjs <engine dir 33030b1ff> <checkpoints dir> <part B raw replies dir> <fixed_inputs.json draft 3> <form1.diff> <p2_arm_one.txt> <out dir>
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const [eng,cps,raw,fx,diff,p2,out]=process.argv.slice(2).map(p=>path.resolve(p));
const b=await import(`${eng}/core/bad_testimony_dashboard.ts`); const md=s=>crypto.createHash('md5').update(s).digest('hex');
const p2text=fs.readFileSync(p2,'utf8'); const BAN=p2text.split('\n')[0], COMP=p2text.split('\n')[1];
if(!BAN.startsWith('Use ONLY the 1611')||COMP!=='This is more about comprehension than word counting.') throw new Error('head lines');
const P1=`${COMP}\n${b.PHASE2_READER_P1_PROMPT}`; if(md(P1)!=='e6697bec3635d0762e0bccd406a57e81') throw new Error('P1 is not draft 3');
const P1sys=`${BAN}\n${P1}`;
const line=fs.readFileSync(diff,'utf8').split('\n').find(l=>l.startsWith('+export const PHASE2_KEYSTONE_P4_WITH_STEPS_PROMPT')); const P4=JSON.parse(line.slice(line.indexOf('"')).replace(/;\s*$/,''));
if(!P4.includes("The row alone is judged:")||!P4.startsWith(COMP)) throw new Error('P4 text'); const P4sys=`${BAN}\n${P4}`;
const items=[];
for(const r of [72,74,75,77]){ const c=JSON.parse(fs.readFileSync(`${cps}/${r}.json`)); c.request={...(c.request||{}),topic:c.request?.topic||c.topic};
 const d=JSON.parse(fs.readFileSync(`${raw}/pb_${r}.json`)); const facts=d.stored_both_not_stated_served;
 for(const n of [2,3,4]){ const user=b.buildUserPromptStep1({...c,rounds:b.sliceRoundsUpTo(c.rounds,n)},{maxRound:n,factsMarkedNotStated:n===4?facts:[]});
  const was=d.calls.find(x=>x.stage===`BAD_TESTIMONY_P1_R${n}_GLM`).user_prompt_md5; if(md(user)!==was) throw new Error(`run ${r} round ${n}: ${md(user)} is not the text GLM was sent, ${was}`);
  items.push({id:`P1_RUN${r}_R${n}`,seat:'btd_admin',instance:'terra-B',times:2,requiredArrayKey:'entries',run:r,after_round:n,then_backup_check:true,system:P1sys,user}); } }
for(const x of JSON.parse(fs.readFileSync(fx)).filter(x=>x.id.startsWith('FIXED_P4_'))) items.push({id:x.id.replace('FIXED_',''),seat:'btd_admin',instance:'terra-B',times:3,requiredArrayKey:'items',then_backup_check:false,system:P4sys,user:x.user});
fs.writeFileSync(`${out}/terra_b_inputs.json`,JSON.stringify(items,null,1)); fs.writeFileSync(`${out}/p1_terra_b.txt`,P1sys); fs.writeFileSync(`${out}/p4_terra_b.txt`,P4sys);
for(const x of items) console.log(x.id,'x'+x.times,md(x.user)); console.log('calls',items.reduce((a,x)=>a+x.times,0),'P1',md(P1sys),'P4',md(P4sys),'P2 backup',md(p2text),'file',md(fs.readFileSync(`${out}/terra_b_inputs.json`)));
