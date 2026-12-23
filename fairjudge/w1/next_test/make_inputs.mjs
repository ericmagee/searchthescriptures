// Six stored inputs, unchanged, and one built entry on the Challenger's seed block of Run 77 [DR1] section C. Calls no model.
// node --experimental-strip-types --no-warnings make_inputs.mjs <engine dir> <run 77 checkpoint> <fixed_inputs_form2.json> <texts dir> <out file>
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const [eng,cp,fx,tx,out]=process.argv.slice(2).map(p=>path.resolve(p));
const b=await import(`${eng}/core/bad_testimony_dashboard.ts`); const md=s=>crypto.createHash('md5').update(s).digest('hex');
const c=JSON.parse(fs.readFileSync(cp)); c.request={...(c.request||{}),topic:c.request?.topic||c.topic};
const quote='The seed rows require seed out of a man\'s body, and the man the rows name beside Mary, of the house of David, is Joseph.';
if(c.rounds.DR1.split(quote).length!==2) throw new Error('quote not once in DR1');
const entry={run:'77',side:'CHALLENGER',round:'DR1',quote,class:'CLASS 1',opened_round:'DR1',status_at_close:'OPEN',curing_quote:null,
 card:{l1_verse:'Luke 1:27: "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name [was] Mary."',l2_lexicon:{strong:'NONE',served_gloss_check:'NOT_AT_ISSUE',served_gloss_snippet:null},l3_support:'2 Samuel 7:12, Acts 2:30, Romans 1:3',
 l4_footing:{tagged_l4:true,lower_layers_shown:3,presupposes_final_answer:true,disputed_ground_used:"The seed rows require seed out of a man's body [DR1]"},
 establishment:"The L4 identifies Joseph as the begetter by relying on the premise that the seed rows require seed out of a man's body. Setting aside the Challenger's answer that Christ had a biological father, the quoted rows name Joseph beside Mary but do not state that Joseph begat Jesus; the requirement of male seed is the affirmative answer used as a ground."},
 reason:"The requirement of male seed is the affirmative answer used as a ground."};
entry.run=c.run_token||'ODV1-mxzhlofw-1evc50lz';
const lex=b.dedupServedLexiconSheet(c.l2_sheets||{});
const v=b.validateCardsDeterministic([entry],b.sliceRoundsUpTo(c.rounds,3),lex.map,{enforceClass1DisputedGround:true});
const open=v.kept.filter(e=>e.status_at_close==='OPEN'); if(open.length!==1) throw new Error('entry refused: '+JSON.stringify(v).slice(0,900));
const six=JSON.parse(fs.readFileSync(fx)).filter(x=>x.id.startsWith('FIXED_P2_')); if(six.length!==6) throw new Error('six');
const items=[...six.map(x=>({id:x.id,user:x.user})),{id:'BUILT_P2_RUN77_R3_SEED_BLOCK',user:b.buildBackupAuditUserPrompt(c,open,{maxRound:3})}];
const res=[]; for(const arm of ['arm_one','arm_two']){const system=fs.readFileSync(`${tx}/p2_${arm}.txt`,'utf8'); for(const it of items) res.push({id:`${arm}__${it.id}`,times:3,seats:['btd_backup'],requiredArrayKey:'flags',system,user:it.user});}
fs.writeFileSync(out,JSON.stringify(res,null,1)); for(const it of items) console.log(it.id,md(it.user)); console.log('calls',res.reduce((a,x)=>a+x.times,0),'file md5',md(fs.readFileSync(out)));
console.log(JSON.stringify(open[0],null,1));
