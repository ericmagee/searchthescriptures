function resolveBody(it){let b=it.body;const RX=/\[THE ROUNDS IN FULL: (\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\]\n\n/;const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(typeof r!=='string'||r.length!==Number(m[1]))throw new Error('pkgREC 516b: THE ROUNDS IN FULL missing');return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});}
const items=$input.all().map(x=>x.json);
if(!items.length)return [];
const it0=items[0];const body0=resolveBody(it0);
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');
return [{json:{idx:0,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:RT+':enforcer',body:body0}}];