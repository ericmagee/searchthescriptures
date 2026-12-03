function resolveBody(it){let b=it.body;const RX=/\[THE ROUNDS IN FULL: (\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\]\n\n/;const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(typeof r!=='string'||r.length!==Number(m[1]))throw new Error('pkgREC 516b: THE ROUNDS IN FULL missing');return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});}
const items=$input.all().map(x=>x.json);
if(!items.length)return [];
const jIdx=items.findIndex(x=>x&&x.bt==='J');
const primerIdx=jIdx>=0?jIdx:0;
const it0=items[primerIdx];const body0=resolveBody(it0);
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(body0&&body0.model||''))?'grok':(/^(?:google\/|models\/)?gemini-/i.test(String(body0&&body0.model||''))?'gemini':'openai')));
const primerCk=RT+(it0&&it0.bt==='E'?':enf_e':':enforcer');
return [{json:{idx:primerIdx,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:primerCk,body:body0}}];