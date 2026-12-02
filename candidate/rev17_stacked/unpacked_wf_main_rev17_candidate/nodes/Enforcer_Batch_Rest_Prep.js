function resolveBody(it){let b=it.body;const RX=/\[THE ROUNDS IN FULL: (\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\]\n\n/;const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(typeof r!=='string'||r.length!==Number(m[1])){try{r=$('Alt Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}}if(typeof r!=='string'||r.length!==Number(m[1]))throw new Error('pkgREC 516b: THE ROUNDS IN FULL missing');return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});}
const allIn=$('Enforcer Group Batch Build').all().map(x=>x.json).filter(x=>x&&x.bt_skip!==true);
if(allIn.length<=1)return [{json:{has_rest:false}}];
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const out=[];
for(let i=1;i<allIn.length;i++){const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(RT+':enforcer').slice(0,64),prompt_cache_retention:'24h'};}
 out.push({json:{has_rest:true,idx:i,route_idx:fam==='openai'?0:1,fam,req_body:req}});
}
return out;