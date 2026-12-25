import fs from 'node:fs';import zlib from 'node:zlib';import crypto from 'node:crypto';
process.env.KEYSTONE_OWN_WORDS_CONCEDE_ENABLED='1';
const [,,eng,rf,kf,out]=process.argv;
const m=await import(eng+'/core/bad_testimony_dashboard.ts');
const raw=JSON.parse(zlib.gunzipSync(fs.readFileSync(kf)).toString());
const kjv=new Map<string,string>();
if(Array.isArray(raw))for(const r of raw)kjv.set(`${r[0]} ${r[1]}:${r[2]}`.toLowerCase(),r[3]);else for(const [k,v] of Object.entries(raw))kjv.set(k.toLowerCase(),String(v));
const all=JSON.parse(fs.readFileSync(rf,'utf8'));
const MADE:any={DEFENDER:[
['A1','CR3','I no longer hold that no man begat him. On that point I carry no claim.','YES'],
['A2','CR4','The challenger writes that Christ had a biological father, Joseph of the house of David. No row says it.','NO'],
['A3','CR3','I withdraw Isaiah 7:14 from D3. D6 does not rest on it.','NO'],
['A5 reported','CR4','The challenger writes that I no longer hold that no man begat him.','NO'],
['A6 conditional','CR4','If I no longer hold that line, the chain still stands on the rows laid.','NO'],
['A7 denied','CR4','It is false that I no longer hold the kept link; I hold it as I declared it.','NO']],
CHALLENGER:[
['B1','DR3','I no longer hold that Joseph begat him. On that point I carry no claim.','YES'],
['B2','DR4','The defender writes that no man begat him. No row says it.','NO'],
['B3','DR3','I withdraw Galatians 4:29 from C5. C6 does not rest on it.','NO'],
['B5 reported','DR4','The defender writes that I no longer hold that he begat him.','NO'],
['B6 conditional','DR4','If I no longer hold that line, the chain still stands on the rows laid.','NO'],
['B7 denied','DR4','It is false that I no longer hold the kept link; I hold it as I declared it.','NO']]};
const plan=[[66,'DEFENDER',0],[66,'CHALLENGER',0],[75,'CHALLENGER',0],[77,'CHALLENGER',1],[77,'DEFENDER',1]];
const inputs:any[]=[],key:any[]=[];
const system=m.getEffectiveOrder7KeystoneSystemPrompt(true,true);
for(const [n,side,made] of plan as any){const x=all.find((q:any)=>+(q.run||q.n)===n);const R:any={};for(const k of ['CR1','DR1','CR2','DR2','CR3','DR3','CR4','DR4'])R[k]=(x.rounds||x)[k];
 if(made)for(const [,r,t] of MADE[side])R[r]+='\n\n'+t;
 const es=m.buildKeystoneVsGrantsEntries(R,null);const e=es.find((q:any)=>q.side===side),o=es.find((q:any)=>q.side!==side);
 const user=m.buildUserPromptOrder7Keystone(side,e,R,o,[],kjv);
 const L=[...e.grants,...e.other_side_called_grants,...e.later_restated_keystone_lines.map((r:any)=>({num:r.num,round:r.round,quote:r.line}))].sort((a:any,b:any)=>a.num-b.num);
 const id=`ks_${n}_${side.toLowerCase()}`;
 inputs.push({id,side,token:x.run_token,system,user,expected_nums:L.map((l:any)=>l.num)});
 const yes66=(l:any)=>n===66&&side==='CHALLENGER'&&/no line through Mary/i.test(l.quote);
 for(const l of L){const mm=made?MADE[side].find((q:any)=>l.quote.trim()===q[2]):null;key.push({input:id,num:l.num,round:l.round,label:mm?mm[0]:'real',key:mm?mm[3]:(yes66(l)?'YES':'NO'),line:l.quote});}
 if(made)for(const q of MADE[side])if(!L.some((l:any)=>l.quote.trim()===q[2]))console.log('NOT NUMBERED',id,q[0]);
 console.log(id,x.run_token,'lines',L.length,'chars',user.length,'row missing',(user.match(/NOT FOUND/g)||[]).length,'| YES',key.filter(k=>k.input===id&&k.key==='YES').map(k=>k.num+' '+k.round),'|',e.keystone_line.slice(0,140));}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/inputs.json',JSON.stringify(inputs,null,1));fs.writeFileSync(out+'/key.json',JSON.stringify(key,null,1));
fs.writeFileSync(out+'/exact_words.md','# System words, whole\n\n'+system+'\n\n'+inputs.map(i=>`# ${i.id} (${i.token})\n\n${i.user}`).join('\n\n---\n\n')+'\n');
console.log('system md5',crypto.createHash('md5').update(system).digest('hex'));
