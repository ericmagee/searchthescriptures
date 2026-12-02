const __L={"Debate Start":()=>$('Debate Start'),"Dry Run Config":()=>$('Dry Run Config')};
const POSTURE=(T=>{const __K='POSTURE Accept Build',a=T.indexOf('\n/*LIB*/')+8,b=T.lastIndexOf('\n/*MAP*/'),c=T.lastIndexOf('\n/*END*/'),mi=T.indexOf('\n/*MIDX*/\n',c),li=T.indexOf('\n/*LIDX*/',c),le=T.indexOf('\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\n'+__K+'\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\n',q),t=T.indexOf('\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 575: the Shared Library holds no POSTURE Accept Build entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);if(k<0||x+12>le||!(s>=0&&t>s&&a+t<=b))throw new Error('pkgLIB: bad slice '+k);return T.slice(a+s,a+t);}).join(',')+']'):[];const S=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\n')).join('\n');if(S.length!==M.n)throw new Error('ASK 575: rebuilt POSTURE Accept Build is '+S.length+', expected '+M.n);return new Function(S+'\nreturn POSTURE;')();})($('Shared Library').params.jsCode);
const __SRC=(()=>{for(const n of ['Debate Start','Dry Run Config']){try{if(__L[n]().isExecuted)return __L[n]().first().json;}catch(e){}}return {};})();
const __B=(__SRC&&__SRC.body&&typeof __SRC.body==='object')?__SRC.body:__SRC;const RT=' execution='+$execution.id;
const __orc=(b,model,key)=>{if(!b||!Array.isArray(b.messages))return b;const o={...b,session_id:String(key).slice(0,128)};if(/^xiaomi\/mimo-v2\.6-pro$/.test(String(model))){o.max_tokens=131072;}  return o;};
const ENG_SEAT={deepseek:'deepseek',gemini:'gemini',glm:'glm',alt_minimax31:'alt_minimax31',chatgpt:'chatgpt',mimo:'mimo',qwen:'qwen',grok:'grok',sol:'sol',sol62:'sol62',luna:'luna',argon:'argon',hydrogen:'hydrogen',spark:'spark',ernie:'ernie',ember:'ember',sonnet:'sonnet',opus:'opus'};
const __JO=(()=>{let j=null;try{j=$('Judge Order Read').first().json;}catch(e){}const ok=a=>Array.isArray(a)&&a.every(x=>typeof x==='string'&&x);if(!j||!ok(j.panel)||!ok(j.alternate)||j.panel.length<3)throw new Error('JUDGE ORDER: the order table could not be read (the read node gave no usable order); no call was made.');return j;})();
const ORDER=__JO.panel.concat(__JO.alternate); /* ASK 591: the order is the table odv1_judge_order */          
const deb=[__B.defender,__B.challenger].map(x=>String((x&&x.engine)||'').trim().toLowerCase());
const M={};$input.all().forEach(i=>{const x=i.json;if(x&&x.seat)M[x.seat]=x;});
const __DS637={claude:'claude_synthesis',deepseek:'deepseek_debate'};const __MN637=m=>String(m||'').trim().toLowerCase().replace(/^anthropic\//,'').replace(/\./g,'-');const __DR637=deb.map(e=>M[__DS637[e]||e]).filter(Boolean);const __DF637=__DR637.map(x=>x.family).filter(Boolean);const __DM637=__DR637.map(x=>x.api_model).filter(Boolean).map(__MN637);const __BA637=__DF637.length===2&&__DF637.every(f=>f==='anthropic');const __BAR637=s=>{const x=M[s];if(!x)return false;if(x.family&&__DF637.indexOf(x.family)>=0&&!(x.family==='anthropic'&&__BA637))return true;return !!(x.api_model&&__DM637.indexOf(__MN637(x.api_model))>=0);};const seats=ORDER.filter(s=>deb.indexOf(s)<0&&s!=='qwen'&&!__BAR637(s)); /* ASK 637: a seat Init Seats would drop for a debater's family (unless both debaters are anthropic) or for running a debater's model (ASK 601) is not asked; the same tests on the Accept Models rows (family, api_model) at the debater's model_config seat (Init Seats ENG mc). A seat with no row, family or model is not filtered and is asked as before. */
const out=[];let ds=null;
for(const s of seats){const x=M[s];if(!x||!x.api_model)throw new Error('FAIL-CLOSED: Accept Build: seat "'+s+'" has no ACTIVE model_config row.'+RT);
 const mt=Math.max(Number(x.max_tokens)||0,8000);const m=[{role:'user',content:POSTURE.PROMPT}];
 if(s==='deepseek'){ds={seat:s,role:'judge',api_model:x.api_model,fam:'deepseek',body:{model:x.api_model,max_tokens:Math.max(mt,8000),messages:m}};continue;}
 const __p=String(x.provider||'').trim().toLowerCase();
 const fam=__p==='google'?'gemini':(__p==='xai'||__p==='x-ai')?'grok':__p==='xiaomi'?'mimo':(__p==='openai'||__p==='anthropic'||__p==='deepseek'||__p==='qwen'||__p==='meta')?__p:'openrouter';
 const body=/^x-ai\/|^google\//.test(x.api_model)?{model:x.api_model,max_tokens:mt,temperature:0,messages:m}:/^xiaomi\//.test(x.api_model)?{model:x.api_model,max_tokens:Math.max(mt,65536),messages:m}:{model:x.api_model,max_tokens:mt,messages:m};
 out.push({json:{acc:{seat:s,role:'judge',api_model:x.api_model,fam,body:__orc(body,x.api_model,$execution.id+':accept:'+s)},ds}});}
if(!out.length)throw new Error('FAIL-CLOSED: Accept Build: no judge seat to ask.'+RT);
const __lazy=(__B.lazy_accept!==false);
let ask=out;
if(__lazy){
 const __altSet=new Set(__JO.alternate||[]);
 const __moved=new Set(Object.values(M).filter(r=>r&&r.seat&&r.jfl_move===true).map(r=>r.seat));
 const __ord=out.filter(o=>!__moved.has(o.json.acc.seat)&&!__altSet.has(o.json.acc.seat))
   .concat(out.filter(o=>__moved.has(o.json.acc.seat)&&!__altSet.has(o.json.acc.seat)))
   .concat(out.filter(o=>__altSet.has(o.json.acc.seat)));
 ask=__ord.slice(0,3);
}
ask.forEach(o=>{o.json.ds=ds;o.json.lazy_accept=__lazy;});
return ask;