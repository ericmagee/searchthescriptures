const __L={"Init Seats":()=>$('Init Seats'),"Panel Build":()=>$('Panel Build'),"Panel Judge 1 openrouter":()=>$('Panel Judge 1 openrouter'),"Panel Judge 2 openrouter":()=>$('Panel Judge 2 openrouter'),"Panel Judge 3 openrouter":()=>$('Panel Judge 3 openrouter'),"Resolve Seats":()=>$('Resolve Seats')};
const TOK=$('Init Seats').first().json.run_token;const RT=' run_token='+TOK;
const FALLBACK_ON=true;
const S=$('Init Seats').first().json;const P=((__p)=>{try{const __q=$('QR Merge');if(__p&&__q&&__q.isExecuted){const __m=__q.first().json;if(__m&&__m.qr_ok===true&&Array.isArray(__m.judges)&&Array.isArray(__p.judges)&&__m.judges.length===__p.judges.length)return Object.assign({},__p,{judges:__m.judges.map((j,i)=>(j&&j.body)?j:Object.assign({},__p.judges[i],j,{body:(function(body,TXT){const QR_AT='DEBATE TRANSCRIPT\n\n=== ';const ins=u=>{const k=String(u).indexOf(QR_AT);if(k<0)throw new Error('a judge body holds no transcript anchor');return u.slice(0,k)+TXT+'\n\n'+u.slice(k);};
 const b=JSON.parse(JSON.stringify(body));const m=b.messages;if(!Array.isArray(m))throw new Error('a judge body has no messages');for(let i=m.length-1;i>=0;i--){const x=m[i];if(!x||x.role!=='user')continue;if(typeof x.content==='string'){x.content=ins(x.content);return b;}if(Array.isArray(x.content)){const p=x.content.find(p=>p&&typeof p.text==='string'&&p.text.includes(QR_AT));if(!p)throw new Error('a judge body holds no transcript anchor');p.text=ins(p.text);return b;}}throw new Error('a judge body has no user message');})(__p.judges[i].body,__m.qa_text)})),qa588:__m.qa_text});}}catch(e){}return __p;})($('Panel Build').first().json);const RES=$('Resolve Seats').first().json.reserve||null;const TAGS=['HELD','PARTIAL','BROKEN'];const STAND=['SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED'];
const SLOT_NODES=[['Panel Judge 1 openrouter'],['Panel Judge 2 openrouter'],['Panel Judge 3 openrouter']];
const g9Node=n=>n;
const ran=names=>names.filter(n=>{try{return __L[n]().isExecuted;}catch(e){return false;}});
function envelope(seat,j){
 if(j&&j.choices&&j.choices[0]&&j.choices[0].message&&typeof j.choices[0].message.content==='string')return {text:j.choices[0].message.content,finish:j.choices[0].finish_reason||null};
 if(j&&j.candidates&&j.candidates[0]&&j.candidates[0].content&&Array.isArray(j.candidates[0].content.parts)){const t=j.candidates[0].content.parts.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('');if(t)return {text:t,finish:j.candidates[0].finishReason||null};}
 {const c0=j&&Array.isArray(j.choices)?j.choices[0]:null;if(c0&&c0.message&&typeof c0.message.content!=='string'){const u=j.usage||{};const v=x=>(x===undefined||x===null)?'not given':Number(x).toLocaleString('en-US');throw new Error('FAIL-CLOSED: seat "'+seat+'" returned no text: finish_reason '+(c0.finish_reason==null?'not given':c0.finish_reason)+'; output tokens '+v(u.completion_tokens)+' (reasoning '+v(u.completion_tokens_details&&u.completion_tokens_details.reasoning_tokens)+'); prompt tokens '+v(u.prompt_tokens)+'. NO ROW IS WRITTEN.'+RT);}} /* ASK 629 */
 throw new Error('FAIL-CLOSED: seat "'+seat+'" returned an envelope this parser does not recognise. Top-level keys: ['+Object.keys(j||{}).join(',')+']. NO ROW IS WRITTEN.'+RT);}
function repairReasoning(x){const m=/"reasoning"\s*:\s*"/.exec(x);if(!m)return null;const vs=m.index+m[0].length;
 const ve=x.lastIndexOf('"');if(ve<vs||!/^"\s*}\s*$/.test(x.slice(ve)))return null;let out='',bs=0;
 for(let i=vs;i<ve;i++){const c=x[i];if(c==='\\'){bs++;out+=c;continue;}if(c==='"'&&bs%2===0)out+='\\"';else out+=c;bs=0;}
 return x.slice(0,vs)+out+x.slice(ve);}
function verdict(seat,text){let s=String(text).trim();s=s.replace(/^```[a-zA-Z]*\s*/,'').replace(/```\s*$/,'').trim();if(s[0]==='{'&&!/\}\s*$/.test(s)&&/"\s*$/.test(s))s=s+'}';  const a=s.indexOf('{');const b=s.lastIndexOf('}');
 if(a===-1||b===-1||b<=a)throw new Error('FAIL-CLOSED: seat "'+seat+'" returned no JSON object. First 200 chars: '+s.slice(0,200)+RT);
 const x=s.slice(a,b+1);try{return JSON.parse(x);}catch(e){const r=repairReasoning(x);if(r!==null){try{return JSON.parse(r);}catch(e2){}}throw new Error('FAIL-CLOSED: seat "'+seat+'" JSON did not parse: '+e.message+RT);}}
function intOrFail(seat,f,v){const n=Number(v);if(!Number.isInteger(n)||n<0)throw new Error('FAIL-CLOSED: seat "'+seat+'" field '+f+' is not an integer >= 0. Got: '+JSON.stringify(v)+RT);return n;}
function classify(seat,raw){
 if(raw&&raw.error){const e=raw.error;const m=String((typeof e==='string')?e:((e&&(e.message||e.description))||JSON.stringify(e))).slice(0,300);const code=(e&&typeof e==='object'&&(e.httpCode||e.status||e.statusCode||e.code))||null;
  const kind=/timeout|timed out|ETIMEDOUT|ECONNABORTED/i.test(m+' '+(code||''))?'timeout':(/\b40[13]\b|refus|safety|blocked|content.?policy/i.test(m+' '+(code||''))?'refused':'error');
  const det=(code?'status '+code+': ':'')+m;return {ok:false,kind,detail:det,msg:'FAIL-CLOSED: seat "'+seat+'" judge call failed ('+kind+'): '+det+RT};}
 try{const env=envelope(seat,raw);const v=verdict(seat,env.text);
  if(TAGS.indexOf(v.verdict_tag)===-1)throw new Error('FAIL-CLOSED: seat "'+seat+'" verdict_tag "'+v.verdict_tag+'" is outside the closed set.'+RT);
  if(STAND.indexOf(v.defense_standing)===-1)throw new Error('FAIL-CLOSED: seat "'+seat+'" defense_standing "'+v.defense_standing+'" is outside the closed set.'+RT);
  if(STAND.indexOf(v.challenge_standing)===-1)throw new Error('FAIL-CLOSED: seat "'+seat+'" challenge_standing "'+v.challenge_standing+'" is outside the closed set.'+RT);
  intOrFail(seat,'conceded_links',v.conceded_links);intOrFail(seat,'challenger_conceded_links',v.challenger_conceded_links);return {ok:true};}
 catch(e){const m=String(e.message);return {ok:false,kind:'no_usable_judgment',detail:m.replace(RT,'').slice(0,300),msg:m};}}
const fails=[];
P.judges.forEach((jd,i)=>{const r=ran(SLOT_NODES[i]);if(r.length!==1)throw new Error('FAIL-CLOSED: panel slot '+(i+1)+' ('+jd.seat+') ran '+r.length+' judge nodes ['+r.join(', ')+'], expected exactly 1.'+RT);
 const items=__L[g9Node(r[0])]().all();if(!items||items.length!==1)throw new Error('FAIL-CLOSED: '+r[0]+' produced '+(items?items.length:0)+' items.'+RT);
 const raw=items[0].json;if(raw&&raw.judges&&raw.transcript_chars)throw new Error('FAIL-CLOSED: '+r[0]+' output is the build item passed through, not a provider response.'+RT);
 let c=classify(jd.seat,raw);
 if(S.dry===true&&S.test_fail_seat===jd.seat)c={ok:false,kind:'test',detail:'dry test input test_fail_seat',msg:'FAIL-CLOSED: seat "'+jd.seat+'" marked failed by the dry test input test_fail_seat.'+RT};
 const g4=(()=>{let t0=null;try{t0=envelope(jd.seat,raw).text;}catch(e){t0=null;}const j=raw||{};const ch=Array.isArray(j.choices)&&j.choices[0]?j.choices[0]:null;
  const empty=!j.error&&(Object.keys(j).length===0||(ch&&!(ch.message&&typeof ch.message.content==='string'&&ch.message.content.trim()))||(typeof j.data==='string'&&!j.data.trim())||(t0!=null&&!String(t0).trim()));
  const st=(()=>{const e=j.error;const rc=(e&&typeof e==='object')?[e.httpCode,e.status,e.statusCode,e.code].find(x=>x!=null&&x!==''):null;const rn=Number(rc);return rc!=null&&Number.isInteger(rn)&&rn>=100&&rn<600?rn:null;})();
  return {reason:c.kind==='timeout'?'timeout':c.kind==='refused'?'refused':c.kind==='error'?'error':c.kind==='test'?'test':empty?'empty reply':'unreadable',http_status:st,body_chars:t0==null?(empty?0:null):String(t0).length,retried:false};})();
 if(!c.ok){let txt=null;try{txt=envelope(jd.seat,raw).text;}catch(e){try{txt=JSON.stringify(raw);}catch(e2){txt=null;}}fails.push({slot:i,seat:jd.seat,model:jd.api_model||null,kind:c.kind,detail:c.detail,msg:c.msg,text:txt,...g4});}});
if(fails.length===0)return [{json:{run_token:TOK,sub:null}}];
const testOn=S.dry===true&&S.test_fail_seat!==null&&S.test_no_fallback!==true;
const allowed=testOn||(FALLBACK_ON&&!(S.dry===true&&S.test_no_fallback===true));
if(fails.length===1&&allowed&&RES){const f=fails[0];
 const at=new Date().toISOString();return [{json:{run_token:TOK,sub:{slot:f.slot,failed_seat:f.seat,substitute:RES.seat,failure_kind:f.kind,detail:f.detail,at,reason:f.reason,http_status:f.http_status,body_chars:f.body_chars,retried:f.retried},failed_raw:{seat:f.seat,model:f.model,kind:f.kind,detail:(f.reason?f.reason+': ':'')+f.detail,text:f.text,at}}}];}
throw new Error(fails[0].msg+(fails.length>1?' ['+fails.length+' panel seats failed: '+fails.map(f=>f.seat).join(', ')+'; one substitution per run]':'')+((fails.length===1&&allowed&&!RES)?' [no reserve seat is free]':''));