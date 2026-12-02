function resolveBody(it){const n=it.bt==='C'?'Close Enforcer Build':'Assume Check Build';const s=it.bt==='C'?'cec_skip':'acx_skip';const a=$(n).all().map(x=>x.json).filter(j=>j&&j[s]!==true);const j=a[it.k];if(!j)return undefined;if(j.body)return j.body;if(j.copy===2&&a[it.k-1]&&a[it.k-1].side===j.side&&a[it.k-1].body)return Object.assign({},a[it.k-1].body);return undefined;}
const allIn=$('Close Group Batch Build').all().map(x=>x.json).filter(x=>x&&x.bt_skip!==true);
if(allIn.length<=1)return [{json:{has_rest:false}}];
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const out=[];
for(let i=1;i<allIn.length;i++){const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(RT+':enforcer').slice(0,64),prompt_cache_retention:'24h'};}
 out.push({json:{has_rest:true,idx:i,route_idx:fam==='openai'?0:1,fam,req_body:req}});
}
return out;