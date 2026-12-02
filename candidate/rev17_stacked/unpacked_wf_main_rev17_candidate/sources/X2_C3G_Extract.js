(()=>{
if(false){$('L2 Count Plan');}
const L2C=(T=>{const L=JSON.parse(T.slice(T.indexOf('\n/*LIB*/')+8,T.lastIndexOf('\n/*MAP*/')));const M=JSON.parse(T.slice(T.lastIndexOf('\n/*MAP*/')+8,T.lastIndexOf('\n/*END*/')))["L2C Extract"];if(!M)throw new Error('pkgL2C: the Shared Library holds no L2C Extract entry');const S=M.p.map(e=>typeof e==='number'?L[e]:typeof e[0]==='string'?e[0]:L.slice(e[0],e[1]+1).join('\n')).join('\n');if(S.length!==M.n)throw new Error('pkgL2C: rebuilt L2C Extract is '+S.length+', expected '+M.n);return new Function('$','__RF',"const REFP=new Proxy({},{get:(o,k)=>{const r=__RF();const x=r[k];return typeof x==='function'?x.bind(r):x;}});\n"+S+'\nreturn L2C;')($,()=>REFP);})($('Shared Library').params.jsCode);
const LRF=(()=>{const LINK=/^[ \t>*#_-]*LINK\s+(?:\d+|none)\b[^\n:]{0,80}:/mi;
 const head=t=>{for(const l of String(t||'').split('\n')){const s=l.replace(/[*_#>`]+/g,'').trim();if(!s||/^(?:DEFENDER|CHALLENGER)\b[^\n]*--\s*ROUND\s*\d+,/i.test(s))continue;return s.slice(0,120);}return '';};
 const OTHER=/\b(?:CLOS(?:E|ING)\s+(?:ROUND|STATEMENT|WORDS)|OPENING|FINAL\s+(?:ROUND|WORDS|DEFEN[CS]E)|ROUND\s*(?:1|2|4|ONE|TWO|FOUR)\b)/i;
 const check=t=>{const T=String(t||'');if(!T.trim())return null;const h=head(T);const why=[];
  if(!LINK.test(T))why.push('it holds no "LINK n:" block');
  if(OTHER.test(h)&&!/\bLINK\s+ROUND\b|\bROUND\s*(?:3|THREE)\b/i.test(h))why.push('it is headed "'+h.replace(/["\[\]]/g,'')+'", as another round');
  return why.length?{fault:true,why,head:h}:null;};
 
 
 return {check,};})();
const REFP=(T=>{const L=JSON.parse(T.slice(T.indexOf('\n/*LIB*/')+8,T.lastIndexOf('\n/*MAP*/')));const M=JSON.parse(T.slice(T.lastIndexOf('\n/*MAP*/')+8,T.lastIndexOf('\n/*END*/'))).REFP;if(!M)throw new Error('pkgREFP: the Shared Library holds no REFP entry');const S=M.p.map(e=>typeof e==='number'?L[e]:typeof e[0]==='string'?e[0]:L.slice(e[0],e[1]+1).join('\n')).join('\n');if(S.length!==M.n)throw new Error('pkgREFP: rebuilt REFP is '+S.length+', expected '+M.n);return new Function(S+'\nreturn REFP;')();})($('Shared Library').params.jsCode);  
const SHEET=(()=>{const BASE='https://bhffmkginddovmdcpnty.supabase.co/rest/v1/kjv_verses?select=book,chapter,verse,text';const URL_MAX=7000;const CAP_V=150,CAP_C=24000;
 const req=texts=>{const seen=new Set();const out=[];for(const t of texts)for(const k of REFP.keys(String(t||''),{scoped:true,cap:12})){if(seen.has(k.key))continue;seen.add(k.key);const m=k.key.match(/^(.+) (\d+):(\d+)$/);if(m)out.push({book:m[1],c:+m[2],v:+m[3],key:k.key});}
  if(seen.has('Psalms 2:7')||seen.has('Acts 13:33'))for(const k of ['Acts 13:33','Hebrews 1:5','Hebrews 5:5']){if(seen.has(k))continue;seen.add(k);const m=k.match(/^(.+) (\d+):(\d+)$/);out.push({book:m[1],c:+m[2],v:+m[3],key:k});}
  return out;};
 const url=ws=>{const G=new Map();for(const w of ws){const g=w.book+'|'+w.c;if(!G.has(g))G.set(g,[]);G.get(g).push(w.v);}
  const conds=[];const off=[];let ulen=BASE.length+'&limit=1000&or='.length+6;
  for(const [g,vs] of G){const [b,c]=g.split('|');const cnd='and(book.eq."'+b+'",chapter.eq.'+c+',verse.in.('+[...new Set(vs)].sort((x,y)=>x-y).join(',')+'))';const add=encodeURIComponent(cnd+',').length;
   if(ulen+add>URL_MAX){vs.forEach(v=>off.push(b+' '+c+':'+v));continue;}ulen+=add;conds.push(cnd);}
  return {url:conds.length?BASE+'&limit=1000&or='+encodeURIComponent('('+conds.join(',')+')'):BASE+'&id=eq.-1',off};};
 const plan=texts=>{const r=req(texts);const u=url(r);return {sheet_url:u.url,sheet_req:r.map(x=>x.key),sheet_off_url:u.off,...(typeof L2C!=='undefined'?L2C.sheetPlan(texts,r.map(x=>x.key)):{})};};
 const text=(rows,P,head)=>{const idx={};(rows||[]).forEach(r=>{if(r&&r.book&&r.chapter!=null&&r.verse!=null)idx[r.book+' '+r.chapter+':'+r.verse]=String(r.text||'');});
  const keys=(P&&P.sheet_req)||[];const offU=new Set((P&&P.sheet_off_url)||[]);const lines=[],cap=[],miss=[];let n=0,ch=0;
  for(const k of keys){if(offU.has(k))continue;const t=idx[k];if(t==null){miss.push(k);continue;}if(n>=CAP_V||ch+t.length>CAP_C){cap.push(k);continue;}lines.push(k+' '+t);n++;ch+=t.length;}
  if(!keys.length)return '';const left=[].concat(offU.size?['not read (request size): '+[...offU].join(', ')]:[],cap.length?['over the cap of '+CAP_V+' verses or '+CAP_C+' characters: '+cap.join(', ')]:[],miss.length?['not in the KJV table as cited (no such verse, or the read failed): '+miss.join(', ')]:[]);
  return 'VERSE SHEET -- '+head+' Read by the system from the record\'s KJV table (kjv_verses), as stored: words in [brackets] are the KJV\'s italics or its margin notes. Quote only from this sheet, or from a verse you name with its full reference (book, chapter and verse) and quote exactly in the KJV.\n'+(lines.length?lines.join('\n'):'(no verse text could be read this round)')+(left.length?'\nLEFT OFF THE SHEET: '+left.join('; ')+'.':'');};
 return {req,url,plan,text,CAP_V,CAP_C};})();
const TOK=$('Init Seats').first().json.run_token;const RT=' run_token='+TOK;
const readEnv=(fam,d)=>{let text=null,trunc=false,u={},cd=null,id=null;
 if(fam==='anthropic'){text=((d.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('\n'))||null;trunc=d.stop_reason==='max_tokens';const x=d.usage||{};const xi=Number(x.input_tokens)||0,xw=Number(x.cache_creation_input_tokens)||0,xr=Number(x.cache_read_input_tokens)||0;u={input_tokens:xi+xw+xr,output_tokens:Number(x.output_tokens)||0,cache_creation_input_tokens:xw,cache_read_input_tokens:xr,input_uncached_tokens:xi};id=typeof d.id==='string'?d.id:null;const dg=d.diagnostics;const cm=dg&&typeof dg==='object'?dg.cache_miss_reason:undefined;const why=(dg===null||dg===undefined)?(DP?'null (no divergence)':'null (first Claude call of the seat, previous_message_id=null)'):(cm===null||cm===undefined)?'pending (comparison not finished)':(String(cm.type||'unknown')+(cm.cache_missed_input_tokens!==undefined&&cm.cache_missed_input_tokens!==null?'; cache_missed_input_tokens='+cm.cache_missed_input_tokens:''));cd='[CACHE DIAG C3: cache_miss_reason='+why+'; read='+xr+'; write='+xw+'; uncached='+xi+'; previous_message_id='+(DP||'null')+'; message_id='+(id||'none')+']';}
 else if(fam==='gemini'){const c=(d.candidates||[])[0]||{};text=(((c.content||{}).parts||[]).filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join(''))||null;trunc=c.finishReason==='MAX_TOKENS';const x=d.usageMetadata||{};u={input_tokens:x.promptTokenCount||0,output_tokens:(Number(x.candidatesTokenCount)||0)+(Number(x.thoughtsTokenCount)||0),cache_creation_input_tokens:0,cache_read_input_tokens:x.cachedContentTokenCount||0};}
 else{const c=(d.choices||[])[0]||{};text=(c.message&&c.message.content)||null;trunc=(c.finish_reason==='length'||c.finish_reason==='model_context_window_exceeded');const x=d.usage||{};const __bc=(x.cost!=null?Number(x.cost)||0:0)+(x.is_byok?Number(x.cost_details&&x.cost_details.upstream_inference_cost)||0:0);const __hb=x.cost!=null&&(__bc>0||((Number(x.prompt_tokens)||0)===0&&(Number(x.completion_tokens)||0)===0));const __xr=!__hb&&fam!=='gemini'&&fam!=='anthropic'&&fam!=='deepseek'&&fam!=='openrouter'&&x.prompt_cache_hit_tokens===undefined&&x.input_tokens===undefined?Math.max(0,(Number(x.total_tokens)||0)-(Number(x.prompt_tokens)||0)-(Number(x.completion_tokens)||0)):0;u={input_tokens:x.prompt_tokens||0,output_tokens:(Number(x.completion_tokens)||0)+__xr,cache_creation_input_tokens:(x.prompt_tokens_details&&x.prompt_tokens_details.cache_write_tokens)||0,cache_read_input_tokens:(x.prompt_tokens_details&&x.prompt_tokens_details.cached_tokens)||x.prompt_cache_hit_tokens||0};}
 return {text,trunc,u,cd,id};};
const B=$('C3G Build').first().json.call;const DP=B&&B.diag_prev?B.diag_prev:null;const e=readEnv(B.fam,$input.first().json||{});
const RF=(()=>{const d=$input.first().json||{};if(B.fam==='anthropic')return d.stop_reason==='refusal'?'stop_reason=refusal'+(d.stop_details&&d.stop_details.category?' (category '+d.stop_details.category+')':''):null;const GB=['SAFETY','RECITATION','BLOCKLIST','PROHIBITED_CONTENT','SPII','IMAGE_SAFETY','IMAGE_PROHIBITED_CONTENT'];if(B.fam==='gemini'){const pf=d.promptFeedback||{};if(pf.blockReason)return 'promptFeedback.blockReason='+pf.blockReason;const f=((d.candidates||[])[0]||{}).finishReason;return GB.includes(f)?'finishReason='+f:null;}const c=(d.choices||[])[0]||{};if(c.finish_reason==='content_filter')return 'finish_reason=content_filter';if(c.native_finish_reason==='content_filter'||c.native_finish_reason==='refusal'||GB.includes(c.native_finish_reason))return 'native_finish_reason='+c.native_finish_reason;if(c.message&&typeof c.message.refusal==='string'&&c.message.refusal.trim()!=='')return 'message.refusal: '+c.message.refusal.trim().slice(0,200);return null;})();
const RFT=(e.text&&/^\s*The request was rejected because it was considered high risk\.?\s*$/i.test(e.text))?'reply text is the provider rejection "'+String(e.text).trim().slice(0,80)+'"':null;
if(RF||RFT)throw new Error('VALIDATION: C3 (CHALLENGER, '+B.fam+' '+B.model+') refused by the provider: '+(RF||RFT)+'; output_tokens='+e.u.output_tokens+'. A refusal is not a debate round.'+RT);
if(!e.text||String(e.text).trim()===''){const d0=$input.first().json||{};const c0=(d0.choices||[])[0]||{};const g0=(d0.candidates||[])[0]||{};const x0=d0.usage||{};const fin=d0.stop_reason||g0.finishReason||c0.finish_reason||null;const rt=(x0.completion_tokens_details&&x0.completion_tokens_details.reasoning_tokens)||(d0.usageMetadata&&d0.usageMetadata.thoughtsTokenCount)||0;const rc=(c0.message&&typeof c0.message.reasoning==='string')?c0.message.reasoning.length:0;const er=d0.error?String(d0.error.message||JSON.stringify(d0.error)).slice(0,200):null;throw new Error('VALIDATION: C3 (CHALLENGER, '+B.fam+' '+B.model+') returned no text: finish_reason='+fin+'; output_tokens='+e.u.output_tokens+'; reasoning_tokens='+rt+'; reasoning_chars='+rc+(er?'; error='+er:'')+'.'+RT);}
let raw=e.text;if(e.trunc){raw+='\n\n[TRUNCATED: the provider reported the token limit -- raise max_tokens]';}
const __RFX=(()=>{const n=3;const fx={heading:null,placeholder:0};const L=raw.split('\n');for(let i=0,k=0;i<L.length&&k<3;i++){if(!L[i].trim())continue;k++;const h=L[i].match(/^([ \t#*_>-]*)(.*?\bRound\s+)(\d)\b(\s*\((?:close|closing|close round|link round|link)\)|\s*[-–—:]?\s*(?:close|closing)\b(?:\s+round)?)?(.*)$/i);if(!h||/\b(?:my|our|your|his|its|their|the|this|that|in|of|from|to|at|by|before|after|since)\s+Round\s+$/i.test(h[2])||(!/^[ \t]*#/.test(L[i])&&(/(?:\b(?:under|during|as|with|for|on|through)|['’]s|s['’])\s+Round\s+$/i.test(h[2])||(!(/^[ \t]*(?:\*\*|__)[^\n]*(?:\*\*|__)[ \t]*$/.test(L[i])&&!/[.;!?]["')\]]*(?:\*\*|__)[ \t]*$/.test(L[i]))&&(L[i].length>160||h[2].length>40||/[.!?]["')\]]*\s+\S/.test(L[i].trim())||/[.:;!?]["')\]]*$/.test(L[i].trim())||!/^[\s*_]*(?:[-–—:|(=\[,)][^\n]{0,40})?$/.test(h[5]))))))continue; if(+h[3]===n)break;fx.heading=L[i].trim();L[i]=h[1]+h[2]+n+(n===4?' (close)':n===3?' (link round)':'')+h[5];break;}if(fx.heading)raw=L.join('\n');return fx;})();
 
function wn390(text){const t=String(text==null?'':text);
 const unm=(()=>{let o=t,i=-1;while((i=o.indexOf('[working note: ',i+1))>=0){let d=0,j=i;for(;j<o.length;j++){if(o[j]==='[')d++;else if(o[j]===']'&&--d===0)break;}o=o.slice(0,i)+' '.repeat(Math.min(j+1,o.length)-i)+o.slice(j+1);}return o;})();  
 const mask=unm.replace(/"[^"\n]*"|“[^”\n]*”/g,m=>' '.repeat(m.length));  
 const M1=/(?<=\S)[ \t]*(?:[\u2014\u2013]|-{1,2}|[,;])[ \t]*(?:wait|hmm+|oops|scratch that|no,? wait|correction)[ \t]*[,:;\u2014\u2013-]/gi;  
 const M2=/\bnot (?:on|in) (?:the |my )?(?:verse )?sheet\b|\bto stay safe\b|\bthis is challenged\?|\b(?:will|would|might|could)(?: not)? (?:be|get) flagged\b|\bto avoid (?:a |the |being )?(?:flag|flagged|gate|penalty|strike)\b|\bsafer? to quote\b|\bI (?:must|should|can) (?:only )?quote only\b/gi;  
 const hits=[];for(const [re,k] of [[M1,'M1'],[M2,'M2']]){re.lastIndex=0;let m;while((m=re.exec(mask)))hits.push({at:m.index,end:m.index+m[0].length,marker:k,word:m[0].trim()});}
 if(!hits.length)return {text:t,notes:[]};
 

 const SEP=/[\u2014\u2013;.!?\n]|\s--?\s/g;const seps=[];{let m;SEP.lastIndex=0;while((m=SEP.exec(mask)))seps.push([m.index,m.index+m[0].length,m[0]]);}
 const back=x=>{let s=0;for(const q of seps){if(q[1]<=x)s=q[1];else break;}return s;};
 const fwd=x=>{for(const q of seps)if(q[0]>=x)return /[.!?]/.test(q[2])?q[1]:q[0];return mask.length;};
 const endsSep=h=>/[\u2014\u2013;.!?]$/.test(mask.slice(h.at,h.end).trim());
 const trim=(s,e)=>{while(s<e&&/\s/.test(t[s]))s++;while(e>s&&/\s/.test(t[e-1]))e--;return [s,e];};
 const spans=[];for(const h of hits){let s,e;
  if(h.marker==='M1'){s=h.at;while(s<h.end&&/[\s,;\u2014\u2013-]/.test(mask[s]))s++;e=endsSep(h)?h.end:fwd(h.end);}  
  else{s=back(h.at);e=endsSep(h)?h.end:fwd(h.end);}  
  const [s2,e2]=trim(s,e);spans.push({s:s2,e:e2,marker:h.marker,word:h.word});}
 spans.sort((a,b)=>a.s-b.s);const mg=[];for(const x of spans){const l=mg[mg.length-1];if(l&&(x.s<=l.e||/^\s*$/.test(t.slice(l.e,x.s)))){l.e=Math.max(l.e,x.e);l.markers.push(x.marker+':'+x.word);}else mg.push({s:x.s,e:x.e,markers:[x.marker+':'+x.word]});}
 let out='',p=0;for(const x of mg){out+=t.slice(p,x.s)+'[working note: '+t.slice(x.s,x.e)+']';p=x.e;}out+=t.slice(p);
 return {text:out,notes:mg.map(x=>({span:[x.s,x.e],marker:x.markers.join(', ')}))};}
const __WN=(()=>{const w=wn390(raw);if(!w.notes.length)return null;const r0=raw;raw=w.text;return {notes:w.notes,raw_unmarked:r0};})();  
const I=$('Init with Guards').first().json;const labelled=I.lab.C+' -- ROUND 3, LINK ROUND\n\n'+raw;
const __SP=(()=>{try{return SHEET.plan([$('D1 Extract').first().json.raw,$('C1B Extract').first().json.raw,$('D2B Extract').first().json.raw,$('C2B Extract').first().json.raw,$('D3B Extract').first().json.raw,raw]);}catch(x){return {sheet_url:null,sheet_req:[],sheet_off_url:[]};}})();
const link_format=(()=>{try{return LRF.check(raw);}catch(x){return null;}})();
const OAN=(()=>{
 const W=s=>String(s||'').toLowerCase().replace(/[‘’]/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim();
 function harvest(cr3){const t=String(cr3||'');let i=-1;for(const m of t.matchAll(/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi))i=m.index;if(i<0)return [];
  const its=t.slice(i).split(/\n(?=\s*(?:#{1,6}\s*)?\**\s*\d+[.)]\**\s)/).reduce((a,x,i,A)=>{const H=y=>/^\s*(?:#{1,6}\s*)?\**\s*\d+[.)]\**\s/.test(y)&&(a.f===null||a.f===/^\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\s*$/.test(x)&&i+1<A.length&&H(A[i+1])))a.p[a.p.length-1]+='\n'+x;return a;},{p:[],f:null}).p;const out=[]; /* ASK 626 */
  for(const x of its){const n=+x.match(/^\s*\**\s*(\d+)/)[1];const pw=x.search(/PRESSED WITH\s*:/i);if(pw<0)continue;let k=0;
   for(const l of x.slice(pw).split('\n').slice(1)){const m=l.match(/^\s*[-*•]?\s*\**\s*([1-3]?\s*[A-Z][A-Za-z ]+?\s+\d+:\d+(?:[-–]\d+)?)\**\s*[\s\S]*?\s--\s*MEANS\s*:\s*([\s\S]+?)(?:\s+--\s+(?=\[L\d\]|PROVEN\b)|\s+\|\s+|$)/);
    if(!m)continue;const means=m[2].replace(/^["“]|["”]$/g,'').trim();if(W(means).split(' ').length<3)continue;k++;out.push({id:'P'+n+'.'+k,n,ref:m[1].replace(/\s+/g,' ').trim(),means});}}
  return out;}
 
 const quotes=t=>{const o=[];let at=0;for(const l of String(t||'').split('\n')){o.push({q:l,at,end:at+l.length});at+=l.length+1;}return o;};
 const has=(q,means)=>{const a=W(q),b=W(means);if(!a||!b)return false;if(a.includes(b))return true;const bw=b.split(' ');const k=Math.min(8,bw.length);for(let i=0;i+k<=bw.length;i++)if((' '+a+' ').includes(' '+bw.slice(i,i+k).join(' ')+' '))return true;return false;};
 function sections(dr3){const t=String(dr3||'');const re=/^[\s#>*_-]*LINK\s+(\d+)\s*:\s*\**\s*(SUPPORTED|CONCEDED|NARROWED)/gim;const at=[];let m;while((m=re.exec(t)))at.push({n:+m[1],g:m[2].toUpperCase(),s:m.index});
  const out={};at.forEach((x,i)=>{if(out[x.n])return;out[x.n]={g:x.g,text:t.slice(x.s,i+1<at.length?at[i+1].s:t.length)};});return out;}
 function check(dr3,P){if(!Array.isArray(P)||!P.length)return {applies:false,pass:true,missing:[],unanswered:[],ok:[],conceded:[]};const S=sections(dr3);const r={applies:true,missing:[],unanswered:[],ok:[],conceded:[],sections:Object.keys(S).length};
  for(const p of P){const s=S[p.n];if(s&&s.g==='CONCEDED'){r.conceded.push(p.id);continue;}const T=s?s.text:String(dr3||'');const q=quotes(T).find(z=>has(z.q,p.means));
   if(!q){r.missing.push(p.id);continue;}const after=T.slice(q.at,q.end+900);const nx=after.slice(q.end-q.at).search(/\n\s*(?:[-*•]\s*)?\**\s*MEANS\s*\[CR3\]/i);const seg=nx>=0?after.slice(0,q.end-q.at+nx):after;
   if(/\[L[1-4]\]/.test(seg))r.ok.push(p.id);else r.unanswered.push(p.id);}
  r.pass=!r.missing.length&&!r.unanswered.length;return r;}
 return {harvest,check,sections};})();
let presses=[],press_check=null;try{presses=OAN.harvest($('D3B Extract').first().json.raw);press_check=OAN.check(raw,presses);}catch(x){press_check={error:String(x&&x.message||x).slice(0,200)};}
return [{json:{run_token:TOK,round:'C3',raw,round_fix:__RFX,...(__WN?{round_notes:__WN.notes,raw_unmarked:__WN.raw_unmarked}:{}),labelled,link_format,usage:e.u,fam:B.fam,model:B.model,cache_diag:e.cd,msg_id:e.id,...__SP,presses,press_check}}];
})()