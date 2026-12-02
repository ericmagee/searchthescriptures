function resolveBody(it){const n=it.bt==='C'?'Close Enforcer Build':'Assume Check Build';const s=it.bt==='C'?'cec_skip':'acx_skip';const a=$(n).all().map(x=>x.json).filter(j=>j&&j[s]!==true);const j=a[it.k];if(!j)return undefined;if(j.body)return j.body;if(j.copy===2&&a[it.k-1]&&a[it.k-1].side===j.side&&a[it.k-1].body)return Object.assign({},a[it.k-1].body);return undefined;}
const items=$input.all().map(x=>x.json);
if(!items.length)return [];
const it0=items[0];const body0=resolveBody(it0);
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');
return [{json:{idx:0,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:RT+':enforcer',body:body0}}];