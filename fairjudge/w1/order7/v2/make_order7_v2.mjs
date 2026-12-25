// Order 7, final texts: the tested texts with the Layer 4 limit stated and the keystone [L4] tied to `grants` and `fact`. Calls no model.
// node --experimental-strip-types --no-warnings make_order7_v2.mjs <engine dir with the steps argument> <checkpoints dir> <order7_inputs.json> <facts.json> <out dir>
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const [eng,cps,inp,fx,out]=process.argv.slice(2).map(p=>path.resolve(p)); const md=s=>crypto.createHash('md5').update(s).digest('hex');
const b=await import(`${eng}/core/bad_testimony_dashboard.ts`);
const one=(t,a,z)=>{ if(t.split(a).length!==2) throw new Error('not once: '+a); return t.replace(a,()=>z); };
const RET='Return strict JSON and nothing else:', LIM='L4 field length MAX is 130 char. ';
const sort=t=>one(t,RET,LIM+RET);
const key=t=>one(one(t,RET,LIM+RET),'"l4":"<why, resting on at least two of the lower layers shown>"','"l4":"<why `grants` and `fact` are answered so, resting on at least two of the lower layers shown>"');
const old=JSON.parse(fs.readFileSync(inp)), runs=JSON.parse(fs.readFileSync(fx)); let SORT,KEY;
const items=old.map(x=>{ const k=x.id.startsWith('KEY'); const system=(k?key:sort)(x.system); if(k) KEY=system; else SORT=system; return {...x,instance:'terra-C',system}; });
for(const [r,tok,side,fact] of [[73,'fx45jw5r','DEFENDER','Joseph held the child to be his own'],[75,'hwl2f9bv','CHALLENGER',"Joseph's body as the source of the child's flesh"]]){
 if(!runs.find(x=>x.run.endsWith(tok)).facts.some(x=>x.side===side&&x.fact===fact)) throw new Error('not stored '+r);
 const c=JSON.parse(fs.readFileSync(`${cps}/${r}.json`)); const ks=b.buildKeystoneVsGrantsEntries(c.rounds,c.canonical_checklist); const k=ks.find(x=>x.side===side),o=ks.find(x=>x.side!==side);
 const user=[b.buildUserPromptP4Keystone(side,k,c.rounds,o,[]).trimEnd(),'','NUMBERED FACTS OF THIS SIDE:',`FACT 1. "${fact}"`].join('\n');
 items.push({id:`REPORT_RUN${r}_${side}`,seat:'btd_admin',instance:'terra-C',times:3,requiredArrayKey:'items',system:KEY,user}); }
fs.writeFileSync(`${out}/order7_v2_inputs.json`,JSON.stringify(items,null,1)); fs.writeFileSync(`${out}/order7_v2_sort.txt`,SORT); fs.writeFileSync(`${out}/order7_v2_keystone.txt`,KEY);
console.log('inputs',items.length,'calls',items.reduce((a,x)=>a+x.times,0),'file',md(fs.readFileSync(`${out}/order7_v2_inputs.json`)),'sort',md(SORT),'key',md(KEY));
