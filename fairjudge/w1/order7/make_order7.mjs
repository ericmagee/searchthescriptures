// Order 7, new form: the grant joined to a fact marked NOT STATED. Calls no model.
// node --experimental-strip-types --no-warnings make_order7.mjs <engine dir with the steps argument> <checkpoints dir> <facts.json> <p4_terra_b.txt> <out dir>
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const [eng,cps,fx,p4,out]=process.argv.slice(2).map(p=>path.resolve(p));
const b=await import(`${eng}/core/bad_testimony_dashboard.ts`); const md=s=>crypto.createHash('md5').update(s).digest('hex');
const P4=fs.readFileSync(p4,'utf8'); const HEAD=P4.split('\n').slice(0,2).join('\n');
const SORT=`${HEAD}
Here is the topic of a debate, and numbered facts. Each fact is one that a side's step takes for granted. Two checks found that no row that side quoted states it. Rows are laid under a fact where the check laid them. The sides are not named, and the same rule holds for both. Read each fact for what it means, and sort it.
\`LINE\`: the fact is that a named person is of a house, tribe or line, or of its seed, and that person is not the one whose father or line the topic asks about.
\`STATED\`: the fact is a LINE fact, and a row laid under it says of that same person what the fact says.
\`OTHER\`: every other fact. A fact on how seed, flesh, a house or a line reaches the one the topic asks about is OTHER, whoever it passes through. A begetting, a knowing or any other act is OTHER. The meaning of a word or of a row is OTHER.
Return strict JSON and nothing else: {"items":[{"num":<n>,"sort":"LINE|STATED|OTHER","person":"<the named person, or NONE>","layers":{"l1":"<the row that bears on the fact, or NOT LAID>","l2":"...","l3":"...","l4":"<why, resting on at least two of the lower layers shown, or on the words of the fact where no row is laid>"}}]}`;
const was='Numbered entries of that side are also given, each whole with its round tag: steps entered as circular, shown to that side and not answered.';
const now='Numbered facts of that side are also given: facts its steps take for granted, which two checks found stated in no row it quoted.';
const wasS='`step`: the number of the entry whose step that side lays to hold this line beside its own keystone, or null where it lays none.';
const nowS='`fact`: the number of the fact that side must take for granted to hold this line beside its own keystone, or null where it holds the two together without any of them.';
for(const s of [was,wasS,'"step":<n or null>']) if(P4.split(s).length!==2) throw new Error('P4 base text: '+s);
const KEY=P4.replace(was,now).replace(wasS,nowS).replace('"step":<n or null>','"fact":<n or null>');
const runs=JSON.parse(fs.readFileSync(fx)); const items=[]; const key=[];
const rows=r=>{ if(!r) return ''; const i=r.search(/\|\s*\[L4\]/); return (i>=0?r.slice(0,i):r).trim(); };
const sortInput=(id,topic,facts)=>{ const l=facts.map(f=>({...f})).sort((x,y)=>md(x.fact)<md(y.fact)?-1:1);
 const user=[`TOPIC: ${topic}`,'','NUMBERED FACTS:',...l.flatMap((f,i)=>[`FACT ${i+1}. "${f.fact}"`,rows(f.reason)?`ROWS LAID: ${rows(f.reason)}`:'ROWS LAID: none','' ])].join('\n').trimEnd();
 items.push({id,seat:'btd_admin',instance:'terra-B',times:3,requiredArrayKey:'items',system:SORT,user}); l.forEach((f,i)=>key.push({id,num:i+1,side:f.side,fact:f.fact,control:!!f.control})); };
for(const r of runs) sortInput(`SORT_${r.run.split('-').pop()}`,r.topic,r.facts);
const r75=runs.find(r=>r.run.endsWith('hwl2f9bv'));
sortInput('SORT_CONTROL_hwl2f9bv',r75.topic,[...r75.facts,
 {control:true,side:'CHALLENGER',fact:'Joseph is of the house of David',reason:'[L1] Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name [was] Mary." | [L2] oikos (G3624), house | [L3] Luke 2:4 "And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)" | [L4] x'},
 {control:true,side:'DEFENDER',fact:'Elisabeth is of the daughters of Aaron',reason:'[L1] Luke 1:5 "There was in the days of Herod, the king of Judaea, a certain priest named Zacharias, of the course of Abia: and his wife [was] of the daughters of Aaron, and her name [was] Elisabeth." | [L2] thygater (G2364), daughter | [L3] Luke 1:36 "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age: and this is the sixth month with her, who was called barren." | [L4] x'}]);
// The keystone question: each side that has a LINE fact by the stored list, the facts named here by hand from the stored text.
for(const [r,tok,side,facts] of [[72,'lmxyk7an','DEFENDER',["Mary is of David's line"]],[73,'fx45jw5r','CHALLENGER',['Mary descends from David']],[74,'jsd223cs','DEFENDER',['Mary descends from David']],[75,'hwl2f9bv','DEFENDER',['Mary descends from David']],[76,'49x0h403','DEFENDER',['Mary descends from David']],[77,'1evc50lz','DEFENDER',['Mary is of Judah',"Mary is of David's seed"]]]){
 const st=runs.find(x=>x.run.endsWith(tok)); for(const f of facts) if(!st.facts.some(x=>x.side===side&&x.fact===f)) throw new Error(`${r}: not stored: ${f}`);
 const c=JSON.parse(fs.readFileSync(`${cps}/${r}.json`)); const ks=b.buildKeystoneVsGrantsEntries(c.rounds,c.canonical_checklist); const k=ks.find(x=>x.side===side),o=ks.find(x=>x.side!==side);
 const user=[b.buildUserPromptP4Keystone(side,k,c.rounds,o,[]).trimEnd(),'','NUMBERED FACTS OF THIS SIDE:',...facts.map((f,i)=>`FACT ${i+1}. "${f}"`)].join('\n');
 if(user.includes('NUMBERED ENTRIES')) throw new Error('entries'); items.push({id:`KEY_RUN${r}_${side}`,seat:'btd_admin',instance:'terra-B',times:3,requiredArrayKey:'items',system:KEY,user}); }
fs.writeFileSync(`${out}/order7_inputs.json`,JSON.stringify(items,null,1)); fs.writeFileSync(`${out}/order7_sort.txt`,SORT); fs.writeFileSync(`${out}/order7_keystone.txt`,KEY); fs.writeFileSync(`${out}/fact_numbers.json`,JSON.stringify(key,null,1));
for(const x of items) console.log(x.id,'x'+x.times,x.user.length,md(x.user)); console.log('calls',items.reduce((a,x)=>a+x.times,0),'file',md(fs.readFileSync(`${out}/order7_inputs.json`)),'sort',md(SORT),'key',md(KEY));
