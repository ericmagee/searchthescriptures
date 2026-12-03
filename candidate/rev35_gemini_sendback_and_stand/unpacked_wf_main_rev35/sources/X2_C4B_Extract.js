(()=>{
const OGR=(()=>{
 const RX=/\bI\s+(?:(?:also|now|further|readily|freely|fully|plainly|openly|likewise|therefore|thus|hereby|still|so)\s+){0,2}(?:do\s+not\s+claim|no\s+longer\s+claim|no\s+longer\s+rest|withdraw|grant|concede|drop|admit|retract|give\s+up)\b|(?:^|(?<=[.!?]["”')\]]?\s+)|(?<=\n[ \t>*#-]*))(?:Granted|Conceded|CONCEDED)\b/g;
 const N=s=>String(s==null?'':s).replace(/[*_`]+/g,'').replace(/[“”]/g,'"').replace(/[‘’]/g,"'");
 const W=s=>N(s).toLowerCase().replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim();
 function harvest(R){const out=[];const seen=new Set();
  for(const rk of ['CR1','CR2','CR3','CR4']){const t=N(R&&R[rk]);if(!t)continue;
   for(const m of t.matchAll(RX)){const ls=t.lastIndexOf('\n',m.index)+1;const le=t.indexOf('\n',m.index);const ln=t.slice(ls,le<0?t.length:le);const bf=t.slice(ls,m.index);
    if(/^\s*#/.test(ln)&&!/[.!?]["')\]]?\s*$/.test(ln))continue;
    if((bf.match(/"/g)||[]).length%2===1)continue;
    if(/^(?:\s*,?\s*(?:and\s+|or\s+)?(?:set\s+aside|(?:do\s+not\s+claim|no\s+longer\s+claim|no\s+longer\s+rest|withdraw|grant|concede|drop|admit|retract|give\s+up)))*\s*(?:none|nothing|no)\b/i.test(t.slice(m.index+m[0].length)))continue; 
    let __ld=bf.replace(/^[\s>*#-]*(?:\[[A-Za-z]{1,3}\d*\][\s:]*)*/,'');{const __b=[...__ld.matchAll(/[.!?]["')\]]?\s+/g)];if(__b.length){const __e=__b[__b.length-1];__ld=__ld.slice(__e.index+__e[0].length);}if(__ld.length>160){__ld=__ld.slice(-160);__ld=__ld.slice(__ld.indexOf(' ')+1);}} const ss=ln.slice(m.index-ls).split(/(?<=[.!?])["')\]]?\s/);let s=__ld+ss[0];if(s.split(/\s+/).length<7&&ss[1])s=s+' '+ss[1];if(/^what i (?:\w+ ){0,2}(?:grant|withdraw|concede|drop|admit|retract|give up|set aside|release|no longer (?:claim|rest)|do not claim)(?: and what i (?:\w+ ){0,2}(?:grant|withdraw|concede|drop|admit|retract|give up|set aside|release|no longer (?:claim|rest)|do not claim))?$/.test(W(s)))continue;if(/\?["')\]]?$/.test(ss[0].trim())||/^(?:if|unless|should|nor)\b[^,;:]*$/i.test(__ld.trim()))continue;  s=s.slice(0,260).trim();const k=W(s);if(k.split(' ').length<3||seen.has(k))continue;seen.add(k);
    out.push({g:out.length+1,round:rk,text:s});}}
  return out;}
 
 function check(dr4,G,R){const T=N(dr4);const i=T.search(/OPPONENT'?S GRANTS\s*:/i);const res={section:i>=0,missing:[],misquoted:[],ok:[]};if(!G.length)return {...res,applies:false};
  const sec=i<0?'':T.slice(i).split(/\n\s*\n(?!\s*G\d)/)[0];const lines=sec.split('\n').filter(l=>/^\s*[-*]?\s*G(?:\d+\b|\+)/.test(l));res.extra=[];
  for(const l of lines.filter(z=>/^\s*[-*]?\s*G\+/.test(z))){const q=(l.match(/\]\s*"(.{6,})"\s*(?:--|\u2014|\u2013)\s*SUPPORTS\b/i)||l.match(/"([^"]{6,})"/)||[])[1];  const rk=(l.match(/\[(CR[1-4])\]/)||[])[1];const ok=!!(q&&rk&&W(R[rk]||'').includes(W(q)));res.extra.push({ok,round:rk||null,q:q?q.slice(0,120):null});if(!ok)res.misquoted.push('G+ ('+(q?'"'+q.slice(0,60)+'" does not stand in ['+(rk||'no round')+']':'no quotation')+')');}
  for(const x of G){const l=lines.find(z=>new RegExp('^\\s*[-*]?\\s*G'+x.g+'\\b').test(z));if(!l){res.missing.push('G'+x.g);continue;}
   const q=(l.match(/\]\s*"(.{6,})"\s*(?:--|\u2014|\u2013)\s*SUPPORTS\b/i)||l.match(/"([^"]{6,})"/)||[])[1];  const rk=(l.match(/\[(CR[1-4])\]/)||[])[1];
   if(!q||!rk){res.misquoted.push('G'+x.g+' (no quotation or no round)');continue;}
   const inRound=W(R[rk]||'').includes(W(q));const same=W(q).includes(W(x.text))||W(x.text).includes(W(q))&&W(q).split(' ').length>=6;
   if(!inRound)res.misquoted.push('G'+x.g+' (the quotation does not stand in ['+rk+'])');else if(!same)res.misquoted.push('G'+x.g+' (not the listed grant)');else res.ok.push('G'+x.g);}
  return {...res,applies:true,pass:res.section&&!res.missing.length&&!res.misquoted.length};}
 return {harvest,check};})();
const REFP=(T=>{const L=JSON.parse(T.slice(T.indexOf('\n/*LIB*/')+8,T.lastIndexOf('\n/*MAP*/')));const M=JSON.parse(T.slice(T.lastIndexOf('\n/*MAP*/')+8,T.lastIndexOf('\n/*END*/'))).REFP;if(!M)throw new Error('pkgREFP: the Shared Library holds no REFP entry');const S=M.p.map(e=>typeof e==='number'?L[e]:typeof e[0]==='string'?e[0]:L.slice(e[0],e[1]+1).join('\n')).join('\n');if(S.length!==M.n)throw new Error('pkgREFP: rebuilt REFP is '+S.length+', expected '+M.n);return new Function(S+'\nreturn REFP;')();})($('Shared Library').params.jsCode);  
const C4P=(()=>{
 const refs=t=>{const out=[];for(const r of REFP.parse(t,{scoped:true})){const b=r.book||r.ctx;if(!b)continue;const z=Math.max(r.v1,Math.min(r.v2,r.v1+30));const vs=[];for(let x=r.v1;x<=z;x++)vs.push(b+' '+r.c+':'+x);out.push({label:b+' '+r.label,vs,cv:r.label,bare:!r.book });}return out;};
 const fresh=(earlier,c4)=>{c4=String(c4||'').split('\n').map(L=>L.split(/(?<=[.!?])\s+/).map(z=>/MEANS|\[L[1-4]\]/.test(z)?z:z.replace(/\bIsa(?:iah|\.)?\s+28\s*:\s*1[03]\b/g,'(method verse)')).join(' ')).join('\n');  const S=new Set();const u=[],K=x=>x.replace(/.* /,'');earlier.forEach(t=>refs(t).forEach(r=>r.vs.forEach(x=>{S.add(x);const q=S[K(x)]=S[K(x)]||[];q.includes(x)||q.push(x);})));const seen=new Set();const o=refs(c4).filter(r=>{if(r.vs.some(x=>S.has(x)))return false;const m=r.bare&&[...new Set(r.vs.flatMap(x=>S[K(x)]||[]))].join(', ');return m?(u.push([r.label,r.cv+' ('+m+' named earlier)']),false):true;}).map(r=>r.label).filter(l=>!seen.has(l)&&seen.add(l));o.u=[...new Set(u.filter(z=>!o.includes(z[0])).map(z=>z[1]))];return o;};
 
     
 
 
 
 const linkRe=(fld,tail)=>new RegExp('^\\s*(?:#+\\s*)?[*_]*\\s*'+(fld==='gr1'?'C':'D')+'?([0-9]+)[*_]*(?:[.:)](?![0-9])|\\s+[-‐-―−]{1,3}(?:\\s|$))[*_]*\\s*'+tail,'i'); const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\r\n?/g,'\n');const i=t.search(/DECLARED CHAIN\b/i);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]],re=linkRe(fld,'\\S');let on=false,pre=0;
  for(const l of L.slice(1)){const num=re.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}
   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)||/^\s*[*_]*\[L[1-4]\]/i.test(l)){out.push(l);continue;}break;}
  return out.join('\n').replace(/\s+$/,'');};
 const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[],re=linkRe(fld,'(.*)$');let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(re);if(m){cur={n:+m[1],text:m[2]};L.push(cur);continue;}if(cur&&l.trim())cur.text+=' '+l.trim();}return L;}; const clinks=F=>dlinks(F,'gr1');
 const cblocks=F=>{const t=String(F&&F.dr3||'');const H=[];for(const h of t.matchAll(/^[ \t>*#_-]*LINK\s+(\d+)[^\n]*/gmi))H.push({n:+h[1],at:h.index,head:h[0].replace(/^[ \t>*#_-]+/,'').replace(/[*_]+/g,'').trim()});
  return H.map((x,i)=>({j:i+1,n:x.n,head:x.head,text:t.slice(x.at,i+1<H.length?H[i+1].at:t.length)}));};
 const nDecl=(F,fld='cr1')=>{const L=dlinks(F,fld);return L.length?Math.max(...L.map(x=>x.n)):0;};
 const nLink=F=>cblocks(F).length;
 const RENUM=/\b(?:re-?number\w*|I\s+(?:now\s+)?number|number(?:ed|ing)?\s+(?:my|the|its|our|his)\s+(?:chain|links?|premises)|in\s+the\s+order\s+of\s+the\s+link\s+round|under\s+my\s+own\s+numbers?|(?:my|its|our)\s+own\s+number(?:s|ing)|in\s+the\s+order\s+(?:the|my|its|his|their)\s+[^.\n]{0,60}?\b(?:answer(?:s|ed)?|blocks?|list|took)\b|I\s+(?:now\s+)?(?:take|label|restate)\s+(?:them\s+)?[^.\n]{0,30}?\b[DC]1\s*[–—-]\s*[DC]\d|have\s+not\s+seen\s+the\s+text\s+of\s+my\s+(?:round\s+1\s+)?declaration)/i;
 const STOP=new Set('that this these those with from which whom what when where their there than then also into upon such have been were will would shall should could being does each very more most some only link links chain round rounds verse verses text says said stated state states before after because under over about against other another child text rows row stands stand holds hold named names'.split(' '));
 const stems=s=>new Set((String(s).toLowerCase().replace(/[^a-z ]/g,' ').match(/[a-z]{4,}/g)||[]).filter(w=>!STOP.has(w)).map(w=>w.slice(0,5)));
 const vkeys=s=>new Set(REFP.keys(s,{scoped:true,cap:12}).map(k=>k.key));
 
 const MULTI=/^[ \t>#*_-]*\**\s*[DC]\d+\**\s*(?:,|and\b|&|\/|[-–—]\s*\**[DC]?\d)\s*\**\s*[DC]?\d/i;
 const closeLabels=(t,sd)=>{const T=String(t||'');const out=[];const L=sd;
  const lists=[...T.matchAll(new RegExp('(?:^|[:;.]\\s+)((?:\\**'+L+'\\d+\\**\\s+[^,;\\n]{4,160}?(?:,\\s*(?:and\\s+)?|;\\s*|\\.\\s*$|\\.(?=\\s)|$)){3,})','gm'))];
  for(const m of lists)for(const x of m[1].matchAll(new RegExp('\\**'+L+'(\\d+)\\**\\s+([^,;\\n]{4,160}?)(?=,\\s*(?:and\\s+)?\\**'+L+'\\d|;|\\.\\s|\\.$|$)','g')))if(!/^(?:vs\b|and\b|[-–—]|to\b|through\b)/i.test(x[2]))out.push({n:+x[1],text:x[2],from:'list'});
  const H=[...T.matchAll(new RegExp('^[ \\t>#*_-]*'+L+'(\\d+)\\b[^\\n]*','gm'))].filter(h=>!/^\s*[^\n]*\bvs\.?\s/i.test(h[0])&&!/ANSWER\s*:/i.test(h[0])&&!MULTI.test(h[0]));
  H.forEach(h=>{if(out.some(o=>o.n===+h[1]))return;const from=h.index+h[0].length;const tail=T.slice(from);
   let e=tail.search(/\n\s*\n|\n[ \t]*#{1,6}\s|\n[ \t>*_-]*\**\s*[DC]\d+\b|\n[ \t>*_-]*\**\s*ANSWER\s*:/);e=e<0?tail.length:e;out.push({n:+h[1],text:T.slice(h.index,from+Math.min(e,2500)),from:'block'});});
  return out;};
 const mismatch=(labels,targets,lab,tlab)=>{const out=[],pairs=[];const TG=targets.map(x=>({k:x.k,w:stems(x.text),v:vkeys(x.text)}));const df={};TG.forEach(x=>x.w.forEach(w=>{df[w]=(df[w]||0)+1;}));
  const lim=Math.max(1,Math.floor(TG.length/3));const dist=w=>(df[w]||0)<=lim;
  const sc=(a,b)=>{let n=0;for(const x of a.w)if(b.w.has(x)&&dist(x))n++;for(const x of a.v)if(b.v.has(x))n+=2;return n;};
  for(const c of labels){const a={w:stems(c.text),v:vkeys(c.text)};const own=TG.find(x=>x.k===c.n);if(!own)continue;const os=sc(a,own);if(os>0)continue;
   const best=TG.filter(x=>x.k!==c.n).map(x=>({k:x.k,s:sc(a,x)})).sort((p,q)=>q.s-p.s)[0];
   if(best&&best.s>=3){pairs.push({from:c.n,to:best.k,score:best.s});out.push(lab+c.n+' ("'+String(c.text).replace(/\s+/g,' ').replace(/[\[\]"*_#]/g,'').trim().slice(0,70)+'") shares no verse and no distinctive word with '+tlab+c.n+' and matches '+tlab+best.k+' (score '+best.s+')');}}Object.defineProperty(out,'pairs',{value:pairs});
  return out;};
 const renum=(F,sd)=>{const t=String((sd==='D'?F.cr4:F.dr4)||'');if(!t)return [];const out=[];
  const rm=[...t.matchAll(new RegExp(RENUM.source,RENUM.flags.replace('g','')+'g'))].find(m=>!/\b(?:not|no|never|nor|without)\b[^.\n]{0,40}$/i.test(t.slice(Math.max(0,m.index-60),m.index)))||null;  if(rm&&/\b[DC]\d+\b/.test(t.slice(Math.max(0,rm.index-200),rm.index+400))){const a=Math.max(0,t.lastIndexOf('\n',rm.index)+1);out.push('it states a numbering of its own ("'+t.slice(Math.max(a,rm.index-40),rm.index+120).replace(/\s+/g,' ').replace(/[\[\]"]/g,'').trim()+'")');}
  const CL=clinks(F).map(x=>({k:x.n,text:x.text})),CB0=cblocks(F),CB=CB0.map(x=>({k:x.j,text:x.text}));const clMax=CL.length?Math.max(...CL.map(x=>x.k)):0;const Cref=CL.length?CL.concat(CB0.filter(x=>x.j>clMax).map(x=>({k:x.j,text:x.text}))):[];const nd=nDecl(F),nc=Math.max(nLink(F),clMax);const hd=[...new Set([...t.matchAll(/\bD(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\bC(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);
  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+(CL.length&&nLink(F)<clMax?' declared [DR1] C links':' LINK blocks of [DR3]'));
  try{const DL=dlinks(F).map(x=>({k:x.n,text:x.text}));if(DL.length)mismatch(closeLabels(t,'D'),DL,'D','declared D').forEach(x=>out.push(x));
   if(sd==='C'){const cL=closeLabels(t,'C');const mCB=CB.length?mismatch(cL,CB,'C','[DR3] LINK block C'):[];const mCL=Cref.length?mismatch(cL,Cref,'C','declared [DR1] C'):[];if(CB.length&&Cref.length){if(mCB.length&&mCL.length)mCB.forEach(x=>out.push(x));else if(mCB.length&&!mCL.length)Object.defineProperty(out,'dr1Map',{value:mCB.pairs.map(p=>'C'+p.from+' = '+(CL.some(x=>x.k===p.from)?'[DR1] C'+p.from+' = ':'')+'[DR3] LINK '+p.to)});}else if(CB.length){mCB.forEach(x=>out.push(x));}else if(Cref.length){mCL.forEach(x=>out.push(x));}}}catch(e){}
  return out;};
 
 const GRADE=[['own measure',/\b(?:by|on|in)\s+(?:the\s+)?(?:challenger|defender|defence|defense)['’]s\s+own\s+(?:measure|reading|terms|words|account|admission|rows?)\b/i],
  ['no reading offered',/\b(?:challenger|defender|defence|defense)\s+(?:has\s+|had\s+)?(?:offered|offers|gave|gives|has|had|left|leaves)\s+no\s+(?:reading|answer|footing|row|reply|response|account|ground)\b/i],
  ['concession claimed',/\b(?:(?:the\s+)?(?:challenger|defender)|\b[CD]\d+)\s+(?:has\s+|had\s+)?(?:conced(?:es|ed)|grant(?:s|ed)|admit(?:s|ted)|dropp(?:ed)|drops|abandon(?:s|ed)|gave\s+up|gives\s+up)\b/i],
  ['link graded',/\b[CD]\d+(?:\s*(?:,|and|&)\s*[CD]\d+)*\s+(?:is|are|was|were|stands?|lies)\s+(?:refused|broken|refuted|false|unfooted|unsupported|unexhibited|void|collapsed|defeated|overturned|answered|unanswered|fails?)\b/i],
  ['inference graded',/\b(?:each\s+)?(?:stands?|rests?)\s+on\s+(?:an?\s+)?inferences?\b[^.]{0,60}\b(?:do(?:es)?\s+not|never|no)\b/i],
  ['link argued against',/\b[CD]\d+\s+(?:answers|argues|claims|routes|reads|rests)\s+(?:by|that|on)\b|^\s*Against\s+that\b/i],
  ['link left unanswered',/\b(?:left|leaves)\s+[^.]{0,80}\bunanswered\b/i],
  ['ground conceded heading',/^#{1,4}\s*(?:ground|points?|links?)\s+(?:the\s+)?(?:challenger|defender)\s+(?:conceded|granted|dropped)\b/i],
  ['refused',/\brefused\b|\brefutes?\b|\brefuted\b/i],['fails',/\bfail(?:s|ed)?\b/i],
  ['does not stand',/\b(?:does|do|did)\s+not\s+(?:stand|hold|carry|follow|touch|show|name|state|say|reach|bear)\b|\bcannot\s+(?:stand|hold|carry|bear)\b|\bis\s+not\s+(?:stated|shown|written)\s+(?:by|in)\b/i],
  ['inference not stated',/\binferences?\b[^.]{0,80}\b(?:not|never)\s+(?:state|stated|say|said|written)\b/i],
  ['concedes',/\bconced(?:es|ed)\b|\bgrant(?:s|ed)\b|\badmit(?:s|ted)\b/i],
  ['breaks',/\b(?:breaks?|broke|collapses?|collapsed)\b/i],
  ['none of them',/\bnot\s+one\s+of\b|\bnone\s+of\s+(?:them|these|those|its|his|her|their)\b/i]];
 
 
 
 
 
 
 return {refs,fresh,renum,dr1Map:F=>renum(F,'C').dr1Map||[],declared,dlinks,clinks,cblocks,};})();
const TOK=$('Init Seats').first().json.run_token;const RT=' run_token='+TOK;
const readEnv=(fam,d)=>{let text=null,trunc=false,u={},cd=null,id=null;
 if(fam==='anthropic'){text=((d.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('\n'))||null;trunc=d.stop_reason==='max_tokens';const x=d.usage||{};const xi=Number(x.input_tokens)||0,xw=Number(x.cache_creation_input_tokens)||0,xr=Number(x.cache_read_input_tokens)||0;u={input_tokens:xi+xw+xr,output_tokens:Number(x.output_tokens)||0,cache_creation_input_tokens:xw,cache_read_input_tokens:xr,input_uncached_tokens:xi};id=typeof d.id==='string'?d.id:null;const dg=d.diagnostics;const cm=dg&&typeof dg==='object'?dg.cache_miss_reason:undefined;const why=(dg===null||dg===undefined)?(DP?'null (no divergence)':'null (first Claude call of the seat, previous_message_id=null)'):(cm===null||cm===undefined)?'pending (comparison not finished)':(String(cm.type||'unknown')+(cm.cache_missed_input_tokens!==undefined&&cm.cache_missed_input_tokens!==null?'; cache_missed_input_tokens='+cm.cache_missed_input_tokens:''));cd='[CACHE DIAG C4: cache_miss_reason='+why+'; read='+xr+'; write='+xw+'; uncached='+xi+'; previous_message_id='+(DP||'null')+'; message_id='+(id||'none')+']';}
 else if(fam==='gemini'){const c=(d.candidates||[])[0]||{};text=(((c.content||{}).parts||[]).filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join(''))||null;trunc=c.finishReason==='MAX_TOKENS';const x=d.usageMetadata||{};u={input_tokens:x.promptTokenCount||0,output_tokens:(Number(x.candidatesTokenCount)||0)+(Number(x.thoughtsTokenCount)||0),cache_creation_input_tokens:0,cache_read_input_tokens:x.cachedContentTokenCount||0};}
 else{const c=(d.choices||[])[0]||{};text=(c.message&&c.message.content)||null;trunc=(c.finish_reason==='length'||c.finish_reason==='model_context_window_exceeded');const x=d.usage||{};const __bc=(x.cost!=null?Number(x.cost)||0:0)+(x.is_byok?Number(x.cost_details&&x.cost_details.upstream_inference_cost)||0:0);const __hb=x.cost!=null&&(__bc>0||((Number(x.prompt_tokens)||0)===0&&(Number(x.completion_tokens)||0)===0));const __xr=!__hb&&fam!=='gemini'&&fam!=='anthropic'&&fam!=='deepseek'&&fam!=='openrouter'&&x.prompt_cache_hit_tokens===undefined&&x.input_tokens===undefined?Math.max(0,(Number(x.total_tokens)||0)-(Number(x.prompt_tokens)||0)-(Number(x.completion_tokens)||0)):0;u={input_tokens:x.prompt_tokens||0,output_tokens:(Number(x.completion_tokens)||0)+__xr,cache_creation_input_tokens:(x.prompt_tokens_details&&x.prompt_tokens_details.cache_write_tokens)||0,cache_read_input_tokens:(x.prompt_tokens_details&&x.prompt_tokens_details.cached_tokens)||x.prompt_cache_hit_tokens||0};}
 return {text,trunc,u,cd,id};};
const B=$('C4B Build').first().json.call;const DP=B&&B.diag_prev?B.diag_prev:null;const e=readEnv(B.fam,$input.first().json||{});
const RF=(()=>{const d=$input.first().json||{};if(B.fam==='anthropic')return d.stop_reason==='refusal'?'stop_reason=refusal'+(d.stop_details&&d.stop_details.category?' (category '+d.stop_details.category+')':''):null;const GB=['SAFETY','RECITATION','BLOCKLIST','PROHIBITED_CONTENT','SPII','IMAGE_SAFETY','IMAGE_PROHIBITED_CONTENT'];if(B.fam==='gemini'){const pf=d.promptFeedback||{};if(pf.blockReason)return 'promptFeedback.blockReason='+pf.blockReason;const f=((d.candidates||[])[0]||{}).finishReason;return GB.includes(f)?'finishReason='+f:null;}const c=(d.choices||[])[0]||{};if(c.finish_reason==='content_filter')return 'finish_reason=content_filter';if(c.native_finish_reason==='content_filter'||c.native_finish_reason==='refusal'||GB.includes(c.native_finish_reason))return 'native_finish_reason='+c.native_finish_reason;if(c.message&&typeof c.message.refusal==='string'&&c.message.refusal.trim()!=='')return 'message.refusal: '+c.message.refusal.trim().slice(0,200);return null;})();
const RFT=(e.text&&/^\s*The request was rejected because it was considered high risk\.?\s*$/i.test(e.text))?'reply text is the provider rejection "'+String(e.text).trim().slice(0,80)+'"':null;
if(RF||RFT)throw new Error('VALIDATION: C4 (CHALLENGER, '+B.fam+' '+B.model+') refused by the provider: '+(RF||RFT)+'; output_tokens='+e.u.output_tokens+'. A refusal is not a debate round.'+RT);
if(!e.text||String(e.text).trim()===''){const d0=$input.first().json||{};const c0=(d0.choices||[])[0]||{};const g0=(d0.candidates||[])[0]||{};const x0=d0.usage||{};const fin=d0.stop_reason||g0.finishReason||c0.finish_reason||null;const rt=(x0.completion_tokens_details&&x0.completion_tokens_details.reasoning_tokens)||(d0.usageMetadata&&d0.usageMetadata.thoughtsTokenCount)||0;const rc=(c0.message&&typeof c0.message.reasoning==='string')?c0.message.reasoning.length:0;const er=d0.error?String(d0.error.message||JSON.stringify(d0.error)).slice(0,200):null;throw new Error('VALIDATION: C4 (CHALLENGER, '+B.fam+' '+B.model+') returned no text: finish_reason='+fin+'; output_tokens='+e.u.output_tokens+'; reasoning_tokens='+rt+'; reasoning_chars='+rc+(er?'; error='+er:'')+'.'+RT);}
let raw=e.text;if(e.trunc){raw+='\n\n[TRUNCATED: the provider reported the token limit -- raise max_tokens]';}
const __RFX=(()=>{const n=4;const fx={heading:null,placeholder:0};const L=raw.split('\n');for(let i=0,k=0;i<L.length&&k<3;i++){if(!L[i].trim())continue;k++;const h=L[i].match(/^([ \t#*_>-]*)(.*?\bRound\s+)(\d)\b(\s*\((?:close|closing|close round|link round|link)\)|\s*[-–—:]?\s*(?:close|closing)\b(?:\s+round)?)?(.*)$/i);if(!h||/\b(?:my|our|your|his|its|their|the|this|that|in|of|from|to|at|by|before|after|since)\s+Round\s+$/i.test(h[2])||(!/^[ \t]*#/.test(L[i])&&(/(?:\b(?:under|during|as|with|for|on|through)|['’]s|s['’])\s+Round\s+$/i.test(h[2])||(!(/^[ \t]*(?:\*\*|__)[^\n]*(?:\*\*|__)[ \t]*$/.test(L[i])&&!/[.;!?]["')\]]*(?:\*\*|__)[ \t]*$/.test(L[i]))&&(L[i].length>160||h[2].length>40||/[.!?]["')\]]*\s+\S/.test(L[i].trim())||/[.:;!?]["')\]]*$/.test(L[i].trim())||!/^[\s*_]*(?:[-–—:|(=\[,)][^\n]{0,40})?$/.test(h[5]))))))continue; if(+h[3]===n)break;fx.heading=L[i].trim();L[i]=h[1]+h[2]+n+(n===4?' (close)':n===3?' (link round)':'')+h[5];break;}if(fx.heading)raw=L.join('\n');return fx;})();
 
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
const I=$('Init with Guards').first().json;const labelled=I.lab.C+' -- ROUND 4, CLOSE ROUND\n\n'+raw;
const __ogrS2=t=>{const __sb=(T,H,G)=>{const i=T.search(H);if(i<0)return T;const L=T.slice(i).split('\n');let n=1;while(n<L.length&&(G.test(L[n])||(!L[n].trim()&&n+1<L.length&&G.test(L[n+1]))))n++;const sec=L.slice(0,n).join('\n');return T.slice(0,i)+sec.replace(/["\u201c][^"\u201d\n]*["\u201d]/g,'""')+T.slice(i+sec.length);};return __sb(__sb(String(t||''),/OPPONENT['\u2019]?S GRANTS\s*:/i,/^\s*[-*]?\s*\**\s*G(?:\d+|\+)/),/OPPONENT['\u2019]?S CONTRADICTIONS\s*:/i,/^\s*[-*]?\s*\**\s*X\d+/);};
let new_press=[];try{new_press=C4P.fresh([$('C1B Extract').first().json.raw,$('C2B Extract').first().json.raw,$('C3B Extract').first().json.raw],__ogrS2(raw));}catch(x){new_press=[];}
 let grants=[],grants_check=null;try{const __R={CR1:$('D1 Extract').first().json.raw,CR2:$('D2B Extract').first().json.raw,CR3:$('D3B Extract').first().json.raw,CR4:$('D4B Extract').first().json.raw};grants=OGR.harvest(__R);grants_check=OGR.check(raw,grants,__R);}catch(x){grants_check={error:String(x&&x.message||x).slice(0,200)};}
 let contradictions=null;try{const __OR={CR1:$('D1 Extract').first().json.raw,CR2:$('D2B Extract').first().json.raw,CR3:$('D3B Extract').first().json.raw,CR4:$('D4B Extract').first().json.raw};const N=s=>String(s==null?'':s).replace(/[*_`]+/g,'').replace(/[\u201c\u201d]/g,'"').replace(/[\u2018\u2019]/g,"'");const W=s=>N(s).toLowerCase().replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim();const T=N(raw);const i=T.search(/OPPONENT'?S CONTRADICTIONS\s*:/i);if(i<0)contradictions={section:false,none:false,lines:[],found:0,not_found:0};else{const A=T.slice(i).split('\n');const none=/CONTRADICTIONS\s*:\s*NONE\b/i.test(A[0]);const lines=[];for(const l0 of A.slice(1)){const l=l0.trim();if(!l){if(lines.length)break;continue;}if(!/^[-*]?\s*X\d+/.test(l))break;const x=(l.match(/X(\d+)/)||[])[1];const on=l.match(/\b(LINK|PREMISE)\s+(\d+)/i);const e=l.match(/EARLIER\s*\[(CR[1-4])\]\s*"(.*?)"\s*\|\s*CLOSING/i);const c=l.match(/CLOSING\s*\[(CR[1-4])\]\s*"(.*)"\s*\|/i);const eok=!!(e&&e[1]!=='CR4'&&e[2].trim().split(/\s+/).length>=3&&W(__OR[e[1]]).includes(W(e[2])));const cok=!!(c&&c[1]==='CR4'&&c[2].trim().split(/\s+/).length>=3&&W(__OR.CR4).includes(W(c[2])));lines.push({x:x?Number(x):null,on:on?on[1].toUpperCase()+' '+on[2]:null,earlier_round:e?e[1]:null,earlier:e?e[2].slice(0,300):null,closing_round:c?c[1]:null,closing:c?c[2].slice(0,300):null,earlier_found:eok,closing_found:cok,found:eok&&cok,why:String(l.split('|').slice(-1)[0]||'').trim().slice(0,200)});}contradictions={section:true,none,lines,found:lines.filter(z=>z.found).length,not_found:lines.filter(z=>!z.found).length};}}catch(x){contradictions={error:String(x&&x.message||x).slice(0,200)};}
let renumbered=[];try{renumbered=C4P.renum({cr1:$('D1 Extract').first().json.raw,gr1:$('C1B Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw,dr4:raw},'C');}catch(x){renumbered=[];}
return [{json:{run_token:TOK,round:'C4',raw,round_fix:__RFX,...(__WN?{round_notes:__WN.notes,raw_unmarked:__WN.raw_unmarked}:{}),labelled,usage:e.u,fam:B.fam,model:B.model,cache_diag:e.cd,msg_id:e.id,new_press,renumbered,grants,grants_check,contradictions}}];
})()