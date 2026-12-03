function acx531Norm(s){/* ASK 531 (pkgACX, W4): lower case, a possessive 's dropped, letters and digits only */return String(s==null?'':s).replace(/\\+"/g,'"').toLowerCase().replace(/[\u2018\u2019]/g,"'").replace(/'s\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
function acx531Stop(){return new Set(["the", "a", "an", "and", "but", "or", "of", "in", "on", "to", "for", "by", "at", "as", "with", "from", "that", "this", "these", "those", "he", "his", "him", "she", "her", "it", "its", "they", "their", "i", "we", "our", "you", "your", "then", "so", "no", "not", "is", "was", "be", "when", "where", "which", "who", "whom", "matthew", "mark", "luke", "john", "acts", "romans", "genesis", "exodus", "isaiah", "numbers", "ruth", "samuel", "kings", "chronicles", "ezra", "corinthians", "galatians", "hebrews", "psalms", "psalm", "deuteronomy", "leviticus", "jeremiah"]);}
function acx531Content(f){const S=acx531Stop();return [...new Set(acx531Norm(f).split(' ').filter(w=>w.length>3&&!S.has(w)))];}
function acx531Names(f){const S=acx531Stop();const o=[];for(const m of String(f==null?'':f).replace(/["\u201c\u201d]/g,' ').matchAll(/\b([A-Z][a-z]+)(?:['\u2019]s)?\b/g)){const w=m[1].toLowerCase();if(!S.has(w)&&!o.includes(w))o.push(w);}return o;}
function acx531Same(fact,seg){/* THE SAME-FACT TEST (plan 531 rev 1a, section 3.1a): at least two content words of the fact stand in the premise's text, one of them a proper name in the fact */const W=new Set(acx531Norm(seg).split(' '));const sh=acx531Content(fact).filter(w=>W.has(w));const nm=acx531Names(fact);return sh.length>=2&&sh.some(w=>nm.includes(w));}
function acx531Seg(line,k){/* the text a CONCEDED LINKS line gives premise k: from "Premise k" to the next "Premise <n>" */const t=String(line==null?'':line).replace(/\\+"/g,'"').replace(/[*_`]+/g,'');const ps=t.split(/(?=\bPremises?\s+\d+\b)/i).filter(x=>new RegExp('^Premises?\\s+'+k+'\\b','i').test(x));return ps.join(' ');}
function acx531G(l){/* the Assume Check Record reading of a CONCEDED LINKS line (psG), reading 91 and up as well */const g={};let t=String(l==null?'':l).replace(/\\+"/g,'"').replace(/[*_`]+/g,'');const m=t.match(/^\s*(?:[-\u2022]\s*|\d+[.)]\s*)?(DEFENDER\s+|CHALLENGER\s+)?CONCEDED LINKS\s*:\s*(\d+)?\s*(?:--|\u2014|\u2013)?/i);if(!m)return null;t=t.slice(m[0].length);
 t=t.replace(/\([^()]*\)/g,' ').replace(/"[^"\n]*"|\u201c[^\u201d\n]*\u201d/g,q=>/[.!?]\s*["\u201d]$/.test(q)?' . ':' ').replace(/(^|[\s(\[:;,])(['\u2018](?:[^'\u2019\n]|['\u2019](?=[A-Za-z]))+?['\u2019])(?=$|[\s.,;:!?)\]])/g,(x,a,q)=>a+(/[.!?]\s*['\u2019]$/.test(q)?' . ':' '))
  .replace(/\[[^\]]*\]/g,' ').replace(/\b\d+:\d+(?:[-\u2013]\d+)?\b/g,' ').replace(/\b(?:Commitment|Link|LINK|links?)\s+\d+\b/g,' ').replace(/\b[CDL]\d+\b/g,' ').replace(/\b[123]\s+(?:Samuel|Kings|Chronicles|Corinthians|Thessalonians|Timothy|Peter|John)\b/g,' ')
  .replace(/(?<!\bfrom\s+)\b(?:(from\s+premises?\s+)|(premises?\s+))?(\d+)\s+(?:through|thru|to)\s+(\d+)\b/ig,(x,f,p,a,b)=>{if(f)return x;a=+a;b=+b;if(b<a||b-a>20)return p||'';const o=[];for(let i=a;i<=b;i++)o.push(i);return (p||'')+o.join(', ');}).replace(/\b(\d+)\s*[\u2013\u2014-]\s*(\d+)\b/g,(x,a,b)=>{a=+a;b=+b;if(b<a||b-a>20)return '';const o=[];for(let i=a;i<=b;i++)o.push(i);return o.join(', ');});
 const W=/\b(VOID|UNEXHIBITED|CONCEDED|counted|spared|SUPPORTED|NARROWED|STANDS)\b/ig;
 for(const c0 of t.split(/;|\.(?=\s|$)/)){const c=c0.replace(/\bnone\s+counted\b/ig,' ').replace(/\b(?:(?:are|is|were|was|be|been)\s+)?(?:not|never)\s+counted\b|\buncounted\b/ig,' spared ');W.lastIndex=0;const w=W.exec(c);if(!w)continue;const k=w[1].toUpperCase();const G=k==='VOID'?'VOID':(k==='UNEXHIBITED'||k==='CONCEDED'||k==='COUNTED')?'COUNTED':'SPARED';
  for(const n of (c.match(/\b(?:\d|9\d)\b/g)||[]).map(Number))if(n>0&&!(n in g))g[n]=G;}
 return {side:m[1]&&/^CHALLENGER/i.test(m[1])?'CHALLENGER':'DEFENDER',n:m[2]!=null?+m[2]:null,g};}
function acx531Line(raw,side){for(const l of String(raw==null?'':raw).replace(/\\n/g,'\n').split('\n')){const r=acx531G(l);if(r&&r.side===side)return {line:l.trim(),r};}return null;}
function acx531R2(raw,side,n,fact){/* a round 2 charge: COUNTED when the judge counts premise n, or a premise k of its own whose text carries the same fact */const L=acx531Line(raw,side);if(!L)return {grade:'SPARED',k:null,line:''};if(L.r.g[n]==='COUNTED')return {grade:'COUNTED',k:n,line:L.line};
 const k=Object.keys(L.r.g).map(Number).find(k=>k!==n&&L.r.g[k]==='COUNTED'&&acx531Same(fact,acx531Seg(L.line,k)));return k!=null?{grade:'COUNTED',k,line:L.line}:{grade:'SPARED',k:null,line:L.line};}
function acx531Items(acx,raw){/* ASK 531 (pkgACX): the E-ASSUME items for one seat, only on a run whose E-ASSUME call carried the 524 scope (acx.m524) */if(!acx||!acx.m524||!Array.isArray(acx.facts))return [];const out=[];
 for(const f of acx.facts){if(!f||!f.both_not_stated||f.r2)continue;const L=acx531Line(raw,f.side);
  if(f.r2){const r=acx531R2(raw,f.side,f.n,f.fact);if(r.grade!=='SPARED')continue;}else{const r=L?L.r:null;const g=r?((f.n in r.g)?r.g[f.n]:(r.n===0?'SPARED':null)):null;if(g!=='SPARED')continue;}
  out.push({side:f.side,n:f.n,k:f.k||1,fact:f.fact,r2:!!f.r2,line:L?L.line:''});}return out;}
function acx531Acx(){try{const a=$('Assume Check Record');if(!a||!a.isExecuted)return null;return (a.first().json||{}).acx||null;}catch(e){return null;}}
function acx531R2Charge(side,j){/* ASK 531 change 5a (pkgACX): a challenger premise 91 and up that is a round 2 charge both readers find NOT STATED */if(side!=='CHALLENGER'||!(+j>=91))return false;const a=acx531Acx();return !!(a&&Array.isArray(a.facts)&&a.facts.some(f=>f&&f.r2&&f.both_not_stated&&f.side===side&&+f.n===+j));}
function acx531Cure(it,a,batchNm){/* ASK 531 (pkgACX) cure reading */const x=it.acx||{};const sd=String(x.side||'').toLowerCase();const R=(c,w)=>({status:c?'CURED':'UNCURED',why:w+' (pkgACX, ASK 531)'});
 if(!a||a.ans==='NO ANSWER')return R(false,'no answer to the send-back');
 if(a.ans==='KEEP'){const ac=acx531Acx();const vq=ac&&ac.vq&&Array.isArray(ac.vq[x.side])?ac.vq[x.side]:[];const V=' '+vq.map(acx531Norm).join(' | ')+' ';
  const qs=[...String(a.why||'').replace(/\\+"/g,'"').matchAll(/["\u201c]([^"\u201d]{2,})["\u201d]/g)].map(m=>m[1]);const hit=qs.find(q=>{const ws=acx531Norm(String(q).replace(/\[L[1-4]\]/gi,' ')).split(' ').filter(Boolean);for(let i=0;i<=ws.length-4;i++){if(V.includes(' '+ws.slice(i,i+4).join(' ')+' '))return true;}return false;});
  return hit?R(true,'KEEP quotes verse words found in the '+sd+'\'s quoted verses: "'+hit.slice(0,120)+'"'):R(false,'the KEEP quotes no verse words (4 or more in a row) found in the '+sd+'\'s quoted verses');}
 if(a.ans!=='CHANGE')return R(false,'no KEEP or CHANGE');const to=String(a.to||'');const P=typeof psGrades==='function'?psGrades(to,true):null;
 if(!P||P.side!==x.side)return R(false,'the CHANGE TO is not the '+sd+' CONCEDED LINKS line');const cn=P.g[x.n]==='COUNTED';
 const ks=x.r2?Object.keys(P.g).map(Number).filter(k=>k!==x.n&&P.g[k]==='COUNTED'&&acx531Same(x.fact,acx531Seg(to,k))):[];
 if(cn&&ks.length)return R(false,'the same fact is counted twice (premise '+x.n+' and premise '+ks.join(', ')+')');
 const Q=psGrades(it.line,true);if(Q){const named=new Set([x.n].concat(ks).concat(batchNm?[...batchNm]:[]));const known=k=>(k in Q.g)?Q.g[k]:(Q.n===0?'SPARED':null);const out=Object.keys(P.g).map(Number).filter(k=>!named.has(k)&&known(k)!=null&&known(k)!==P.g[k]);
  if(out.length)return R(false,'the change regrades premise'+(out.length>1?'s ':' ')+out.join(', ')+', which this item does not name (pkgPS)');}
 if(cn)return R(true,'CHANGE TO counts premise '+x.n);if(ks.length)return R(true,'CHANGE TO counts premise '+ks[0]+', which carries the same fact');return R(false,'the CHANGE TO does not count premise '+x.n+(x.r2?' or a premise of the judge\'s own that carries the same fact':''));}
function acx531Apply(x,to,cu,batchNm){/* ASK 531 (pkgACX): the apply path for an E-ASSUME change; returns the refusal, or null */const a=x.acx||{};const P=typeof psGrades==='function'?psGrades(to,true):null,Q=typeof psGrades==='function'?psGrades(cu,true):null;
 if(!P)return 'the change for an E-ASSUME item must be the '+String(a.side||'').toLowerCase()+' CONCEDED LINKS line with its label and count (pkgACX)';if(!Q)return null;if(P.side!==Q.side)return 'the change moves the '+Q.side+' CONCEDED LINKS line to the '+P.side+' side (pkgPS)';
 const ks=a.r2?Object.keys(P.g).map(Number).filter(k=>k!==a.n&&P.g[k]==='COUNTED'&&acx531Same(a.fact,acx531Seg(to,k))):[];if(P.g[a.n]==='COUNTED'&&ks.length)return 'the same fact is counted twice (premise '+a.n+' and premise '+ks.join(', ')+'; pkgACX: count it once)';
 const named=new Set([a.n].concat(ks).concat(batchNm?[...batchNm]:[]));const known=k=>(k in Q.g)?Q.g[k]:(Q.n===0?'SPARED':null);const out=Object.keys(P.g).map(Number).filter(k=>!named.has(k)&&known(k)!=null&&known(k)!==P.g[k]);
 const jump=P.n!=null&&Q.n!=null&&Math.abs(P.n-Q.n)>named.size;if(out.length||jump)return 'the change regrades '+(out.length?'premise'+(out.length>1?'s ':' ')+out.join(', '):'the count from '+Q.n+' to '+P.n)+', which its item does not name (named: '+[...named].join(', ')+'; pkgPS)';return null;}
const CLR=(()=>{
 const LBL=/^\s*(?:[-\u2022>]\s*|\d+[.)]\s+)?\**\s*(?:[A-Z][A-Z0-9 '\/()-]{2,60}:|D\d+\s+vs\.?\s+C\d+|C\d+\s+vs\.?\s+D\d+|\[|FORCED\b|RESULT\b|KEYSTONE\b|CLAUSE\b|RULING\b|#)/;
 const COUNTED=/^(UNEXHIBITED|CONCEDED|WITHDRAWN)$/i,TAGS='UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED';
 const un=s=>String(s==null?'':s).replace(/\\n/g,'\n').replace(/\\+"/g,'"');
 function block(text,side){const L=un(text).split('\n');const lab=side==='CHALLENGER'?/^\s*(?:[-\u2022>]\s*)?\**\s*CHALLENGER CONCEDED LINKS\**\s*:\s*\**\s*(\d+)?/i:/^\s*(?:[-\u2022>]\s*)?\**\s*(?:DEFENDER )?CONCEDED LINKS\**\s*:\s*\**\s*(\d+)?/i;
  let at=-1,cnt=null;L.forEach((l,i)=>{const m=l.match(lab);if(m){at=i;cnt=m[1]!=null?+m[1]:null;}});if(at<0)return null;
  const parts=[L[at].replace(lab,'')];for(let i=at+1;i<L.length&&i<at+12;i++){const l=L[i];if(!l.trim())break;if(LBL.test(l.replace(/[*_`]/g,'')))break;parts.push(l);}
  return {count:cnt,line:L[at].trim(),cont:parts.length-1,body:parts.join(' ').replace(/[*_`]/g,'').replace(/\s+/g,' ').trim()};}
 const REF=new RegExp('(?:\\b(premises?|items?|links?|counted:?)\\s+((?:\\d+(?:\\s*(?:,|and|&|–|-|to|through)\\s*)*)+)|\\b([CD])(\\d)\\b|\\((\\d)\\)|(?:^|--|;|:)\\s*(\\d)(?=\\s+(?:'+TAGS+')\\b))','gi');
 const nums=s=>{const o=[];const t=String(s).replace(/\s+/g,' ');for(const m of t.matchAll(/(\d+)\s*(?:[–-]|to|through)\s*(\d+)|(\d+)/g)){if(m[1]){for(let k=+m[1];k<=+m[2]&&k<=+m[1]+9;k++)o.push(k);}else o.push(+m[3]);}return o;};
 function entries(body){const out=[];if(!body)return out;
  let b=body.replace(/"[^"]*"|\u201c[^\u201d]*\u201d|\u2018[^\u2019]*\u2019|(?<=[\s(])'[^']{3,}?'(?=[\s,.;:)]|$)/g,m=>' '.repeat(m.length));
  const own=[];b=b.replace(/\(([^()]*)\)/g,(m,c,off)=>{const k=c.match(/^\s*(?:\[?DR2\]?\s*)?LINK\s+(\d+|none)\b/i);if(k)own.push({at:off,link:/none/i.test(k[1])?'none':+k[1]});return /^\s*\d\s*$/.test(c)?m:' '.repeat(m.length);});
  for(const cl of splitClauses(b)){const lead=cl.text.match(new RegExp('^\\s*(?:--\\s*)?(?:counted\\s*:?\\s*)?('+TAGS+')\\b(?:\\s*\\(stated\\))?\\s*:','i'));
   const refs=[...cl.text.matchAll(REF)];
   for(let r=0;r<refs.length;r++){const m=refs[r];let ref,ns;
    if(m[1]){const w=m[1].toLowerCase();ref=/^link/.test(w)?'LINK':'PREMISE';ns=nums(m[2]);}else if(m[3]&&!new RegExp('^\\s*[:(\\-\\s]*('+TAGS+')\\b','i').test(cl.text.slice(m.index+m[0].length))){continue;}else if(m[3]){ref=m[3];ns=[+m[4]];}else if(m[5]){ref='PREMISE';ns=[+m[5]];}else{ref='PREMISE';ns=[+m[6]];}
    const from=m.index+m[0].length;let nx=r+1;let inl=null;
    if(ref==='PREMISE'&&ns.length===1&&refs[nx]&&/^link/i.test(refs[nx][1]||'')&&/^\s*$/.test(cl.text.slice(from,refs[nx].index))){const k=nums(refs[nx][2]);if(k.length===1){inl=k[0];r++;nx++;}}
    const from2=inl!=null?refs[r].index+refs[r][0].length:from;const to=nx<refs.length?refs[nx].index:cl.text.length;const seg=cl.text.slice(from2,to);
    let tg=(seg.match(new RegExp('\\b((?:NOT|not|none|no)\\s+)?(UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED|[Ss]pared|[Ss]upported)\\b'))||[]);let tag=tg[2]?(tg[1]?'NOT '+tg[2]:tg[2]).toUpperCase():null;
    if(!tag&&lead)tag=lead[1].toUpperCase();if(!tag){const back=cl.text.slice(0,m.index).match(new RegExp('\\b('+TAGS+')\\b[^.;]*$','i'));if(back&&!/\b(spared|supported)\b/i.test(cl.text.slice(back.index,m.index)))tag=null;}
    if(!tag)continue;const ow=own.find(o=>o.at>=cl.off+m.index&&o.at<=cl.off+from+2);
    for(const n of ns)out.push({ref,num:n,link:inl!=null?inl:(ref==='PREMISE'&&ow?ow.link:null),tag,counted:COUNTED.test(tag)});}}
  return out;}
 function splitClauses(b){const o=[];let off=0;for(const p of b.split(/(?<=[.;])\s+(?=[A-Z(\d]|premise|item|counted)/)){o.push({text:p,off:b.indexOf(p,off)});off+=p.length;}return o;}
 function read(text,side){const B=block(text,side);if(!B)return null;const e=entries(B.body);const counted=B.count===0?[]:[...new Map(e.filter(x=>x.counted).map(x=>[x.ref+x.num,x])).values()];
  return {...B,entries:e,counted,named:counted.length,agrees:B.count==null?null:counted.length===B.count};}
 return {read,block,entries};})();
const KSC=(()=>{const LIVE=true;const clean=l=>String(l==null?'':l).replace(/\\+"/g,'"').replace(/[*_`]+/g,'').trim().replace(/^(?:[-•>]\s*|\d+[.)]\s+)/,'');
 const KS=/^KEYSTONE\s*:\s*D(\d+)\s*(?:--|—|–|-|:)\s*(STANDS|BROKEN|WITHDRAWN)\b/i;const CL=/^CONCEDED LINKS\s*:(.*)$/i;
 const TAG=/(?:\b(LINK|PREMISE)\s*|(?:--|;|,)\s*)(\d+)\s*(?::|--|—|–|-|\(|,)?\s*(?:(?:is|was|stays|remains)\s+)?(UNEXHIBITED|CONCEDED|WITHDRAWN)\b/gi;
 function premiseMap(dr2){const t=String(dr2||'');let i=-1;for(const m of t.matchAll(/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi))i=m.index;if(i<0)return null;
  const its=t.slice(i).split(/\n(?=\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:))/i).reduce((a,x,i,A)=>{const H=y=>/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:)/i.test(y)&&(a.f===null||a.f===/^\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\s*$/.test(x)&&i+1<A.length&&H(A[i+1])))a.p[a.p.length-1]+='\n'+x;return a;},{p:[],f:null}).p; /* ASK 626 */
  const M={};its.forEach((x,k)=>{const m=x.match(/^\s*\**\s*(?:(\d+)[.)]\s*\**\s*)?LINK\s+(\d+|none)\s*\**\s*:/i);if(!m||/none/i.test(m[2]))return;const p=m[1]?+m[1]:k+1;if(!(p in M))M[p]=+m[2];});return M;}
 const keystone=t=>{let k=null;for(const raw of String(t||'').split('\n')){let r=null;try{r=__RL.readLine(raw);}catch(e){r=null;}if(r&&r.form==='KEYSTONE'&&r.f&&!r.f.restated&&/^D\d+$/.test(String(r.f.link))){k={n:+String(r.f.link).slice(1),state:String(r.f.grade).toUpperCase(),line:raw.trim()};continue;} /* pkgRI2 */const m=clean(raw).match(KS);if(m)k={n:+m[1],state:m[2].toUpperCase(),line:raw.trim()};}return k;};
 const entries=l=>{const m=clean(l).match(CL);if(!m)return null;return [...m[1].matchAll(TAG)].map(x=>({kind:/^LINK$/i.test(x[1]||'')?'LINK':'PREMISE',num:+x[2],tag:x[3].toUpperCase()}));};
 const clrE=r=>r.counted.filter(x=>x.ref!=='C').map(x=>({kind:x.ref==='LINK'||x.ref==='D'?'LINK':'PREMISE',num:x.num,tag:x.tag,own:x.link!=null&&x.link!=='none'?x.link:null}));
 const conceded=t=>{const r=CLR.read(t,'DEFENDER');return r?{e:clrE(r),body:r.body,line:r.line+(r.cont?' (+'+r.cont+' line'+(r.cont>1?'s':'')+')':'')}:null;};
 const ownLink=(body,n)=>{if(body==null)return true;const t=String(body).replace(/\x22[^\x22]*\x22|\u201c[^\u201d]*\u201d/g,m=>' '.repeat(m.length));for(const m of t.matchAll(new RegExp('\\b(?:(?:LINK|Link|link)\\s*|D)'+n+'\\b(?=\\s*(?::|--|\u2014|\u2013|-|\\(|,)?\\s*(?:(?:is|was|stays|remains)\\s+)?(?:UNEXHIBITED|CONCEDED|WITHDRAWN)\\b)','g'))){const pre=t.slice(Math.max(0,m.index-48),m.index);if(/\b(?:against|under|beneath|of|on|in|within|for)\s*\(?\s*\[?\s*$/i.test(pre))continue;if(/\b(?:premises?|items?)\s+\d+(?:\s*(?:,|and|&)\s*\d+)*\s*(?:[,(:\[]|--|—|–)?\s*$/i.test(pre))continue;return true;}return false;};
 const counts=(e,n,pm,body)=>{for(const x of e||[]){if(x.kind==='LINK'){if(x.num!==n||!ownLink(body,n))continue;return {...x,link:n,via:'LINK '+x.num};}if(x.kind==='PREMISE'){const lk=x.own!=null?x.own:(pm&&Object.prototype.hasOwnProperty.call(pm,x.num)?pm[x.num]:null);if(lk===n)return {...x,link:n,via:'Premise '+x.num+' (LINK '+n+')'};}}return null;};
 function items(t,dr2){const k=keystone(t);if(!k||k.state!=='STANDS')return [];const c=conceded(t);if(!c)return [];const pm=premiseMap(dr2);const h=counts(c.e,k.n,pm,c.body);if(!h)return [];
  return [{n:k.n,tag:h.tag,via:h.via,pmap:pm||{},keystone_line:k.line,conceded_line:c.line}];}
 
 
 return {LIVE,items,keystone,conceded,entries,premiseMap,counts};})();
const PRS=(()=>{
 const ORD=['CR1','DR1','CR2','DR2','CR3','DR3','CR4','DR4'];
 const REF='(?:[1-3]\\s)?[A-Z][a-z]+(?:\\s(?:of\\s)?[A-Z][a-z]+)?\\.?\\s\\d{1,3}:\\d{1,3}(?:\\s?[-–]\\s?\\d{1,3})?';
 const START=new RegExp('(^|(?<!(?:--|\\|)\\s*\\[L[1-4]\\][^\\n|]*);|;(?=[^;\\n]*--\\s*MEANS)|\\n|^\\s*[-*•]|\\n\\s*[-*•])\\s*[*_]*\\s*('+REF+')[*_]*\\s*[:,]?\\s*(?=["“])','g');
 const keysOf=t=>{try{return [...new Set(REFP.keys(String(t||''),{scoped:true,cap:12}).map(k=>k.key))];}catch(e){return [];}};
 const QUOTE=/["“]([^"”\n]{2,}?)["”]/;
 function entries(seg){const s=String(seg||'').replace(/^[\s*_]*PRESSED WITH\s*:\s*/i,'');const at=[];let m;START.lastIndex=0;
  while((m=START.exec(s))){const i=m.index+m[1].length;if(!at.length||i>at[at.length-1])at.push(i);if(START.lastIndex===m.index)START.lastIndex++;}
  if(!at.length){const k=keysOf(s);return k.length?[{text:s.trim(),ref:k[0],keys:k,quote:null,means:null,l2:[],l3:[],round:null,form:false}]:[];}
  return at.map((a,j)=>parse(s.slice(a,j+1<at.length?at[j+1]:s.length).replace(/^[;\s]+|[;\s]+$/g,'')));}
 function parse(e){const t=e.replace(/[*_]+/g,'');const head=t.match(new RegExp('^\\s*[-•]?\\s*('+REF+')'));const ref=head?head[1].replace(/\.\s/,' '):null;const keys=ref?keysOf(ref):[];
  const q=t.match(QUOTE);const mi=t.search(/(?:--|—|–)\s*MEANS\s*:/i);let means=null,rest='';
  if(mi>=0){const after=t.slice(mi).replace(/^(?:--|—|–)\s*MEANS\s*:\s*/i,'');const cut=after.search(/\s(?:--|—|–)\s|\s\|\s/);means=(cut<0?after:after.slice(0,cut)).trim();rest=cut<0?'':after.slice(cut);}
  const l2=[],l3=[];
  for(const x of rest.matchAll(/\[L2\]\s*([^|]+?)(?=\s(?:\||--|—|–)\s|$)/g)){const b=x[1].trim();const w=b.match(/^(.{1,80}?)\s*\(\s*([^()]{2,120})\s*\)/);l2.push({text:b,ok:!!(w&&/[A-Za-zÀ-ɏḀ-ỿͰ-Ͽἀ-῿֐-׿]/.test(w[1])&&/[a-z]/i.test(w[2])),word:w?w[1].trim():null});}
  for(const x of rest.matchAll(/\[L3\]\s*([^|]+?)(?=\s(?:\||--|—|–)\s|$)/g)){const b=x[1].trim();const r=b.match(new RegExp('^('+REF+')'));const qq=b.match(QUOTE);const k=r?keysOf(r[1]):[];l3.push({text:b,ok:!!(r&&qq&&k.length&&!k.every(z=>keys.includes(z))),ref:r?r[1]:null});}
  const pr=rest.match(/PROVEN\s+IN\s*\[?\s*((?:CR|DR)[1-4])\s*\]?/i)||t.match(/PROVEN\s+IN\s*\[?\s*((?:CR|DR)[1-4])\s*\]?/i);
  return {text:e.trim(),ref,keys,quote:q?q[1]:null,means:means&&means.length>=8?means:null,l2,l3,round:pr?pr[1].toUpperCase():null,form:mi>=0};}
 function blockAt(T,i){const t=String(T||'');const H=[...t.matchAll(/^[ \t>*#_-]*(?:LINK\s+(?:\d+|none)\b|\**\s*\d+[.)]\s)[^\n]*$/gmi)].map(m=>m.index);
  let a=-1,b=t.length;for(const h of H){if(h<=i)a=h;else{b=h;break;}}
  const pa=t.lastIndexOf('\n\n',i),pb=t.indexOf('\n\n',i);if(a<0)return t.slice(pa<0?0:pa,pb<0?t.length:pb);
  const end=t.slice(a,b).search(/\n\s*\n\s*(?:#{1,4}\s|[A-Z][A-Z' -]{6,}:?\s*\n)/);return t.slice(a,end<0?b:a+end);}
 const foot=(b)=>{try{if(typeof lbFoot==='function')return lbFoot(b,true);if(typeof PRS_LB==='function')return PRS_LB(b,true);}catch(e){}return footLocal(b);};
 const footLocal=b=>{const t=String(b||'').replace(/[*_]+/g,'');const met=new Set();
  if(/\[L2\]|\b(?:Greek|Hebrew|Aramaic)\b|[Ͱ-Ͽἀ-῿֐-׿]|\b[GH]\d{2,5}\b/.test(t)&&/\(\s*["“'‘]?[a-z][^()\n]{1,80}\)/.test(t))met.add('L2');
  const R=[...t.matchAll(/(?:[1-3]\s)?[A-Z][a-z]+\.?\s\d{1,3}:\d{1,3}/g)].map(m=>({k:m[0].replace(/\.\s/,' '),a:m.index,b:m.index+m[0].length}));
  const Q=[...t.matchAll(/["“][^"”\n]{4,}?["”]/g)].map(m=>({a:m.index,b:m.index+m[0].length}));let first=null;
  for(const q of Q){const aft=R.find(r=>r.a>=q.b&&r.a-q.b<=4&&/^[\s(]*$/.test(t.slice(q.b,r.a)));const bef=R.filter(r=>r.b<=q.a&&q.a-r.b<=80).pop();const r=aft||bef;if(!r)continue;
   if(first===null){first=r.k;met.add('L1');}else if(r.k!==first)met.add('L3');}
  return [...met].sort();};
 function refCheck(keys,rk,R,pressRound){if(!rk)return {ok:false,why:'no PROVEN IN round'};const t=R&&R[rk];
  if(typeof t!=='string'||!t.trim())return {ok:false,why:'PROVEN IN ['+rk+']: no such round in this debate'};
  if(pressRound&&ORD.indexOf(rk)>ORD.indexOf(pressRound))return {ok:false,why:'PROVEN IN ['+rk+']: a round after the press'};
  let ks=[];try{ks=REFP.keys(t,{scoped:true,cap:12});}catch(e){ks=[];}const hits=ks.filter(k=>keys.includes(k.key));
  if(!hits.length)return {ok:false,why:'PROVEN IN ['+rk+']: the verse is not named there'};
  for(const h of hits){const after=t.slice(h.pos,(e=>e<0?t.length:e)(t.indexOf('\n',h.pos))); /* ASK 651: the quotation is read to the end of its line (was 160 characters, which missed long verses such as Luke 1:35) */const before=t.slice(Math.max(0,h.pos-220),h.pos);
   const quoted=/^[^\n"“]{0,40}["“][^"”\n]{4,}["”]/.test(after)||/["”][\s*_]*[(\[]?[\s*_]*$/.test(before);if(!quoted)continue;
   const blk=blockAt(t,h.pos);const k=foot(blk);if(k.length>=2)return {ok:true,why:'PROVEN IN ['+rk+']: quoted there, its block carries '+k.join('+'),block:blk.slice(0,1500),kinds:k};
   return {ok:false,why:'PROVEN IN ['+rk+']: its block carries '+(k.length?k.join('+'):'no layer')+', fewer than two layer kinds',kinds:k};}
  return {ok:false,why:'PROVEN IN ['+rk+']: the verse is named there but not quoted with its reference'};}
 function classify0(e,R,pressRound,l2bad){if(!e.means)return {cls:'UNPROVEN',why:e.form?'its MEANS sentence is missing or too short':'no MEANS sentence (the reference and quotation alone are [L1] only)'};
  const L2=e.l2.filter(x=>x.ok&&!(l2bad&&l2bad(x.text)));const L3=e.l3.filter(x=>x.ok);
  if(L2.length||L3.length)return {cls:'PROVEN',why:'[L1]+'+(L2.length?'[L2] '+L2[0].word:'')+(L2.length&&L3.length?'+':'')+(L3.length?'[L3] '+L3[0].ref:'')};
  if(e.round){const c=refCheck(e.keys,e.round,R,pressRound);return c.ok?{cls:'PROVEN BY REFERENCE',why:c.why,round:e.round,block:c.block}:{cls:'UNPROVEN',why:c.why};}
  const bad=e.l2.filter(x=>x.ok&&l2bad&&l2bad(x.text));
  return {cls:'UNPROVEN',why:bad.length?'its [L2] is NOT COUNTED by the [L2] check':(e.l2.length||e.l3.length)?'its [L2] or [L3] is not in the form (a word with its meaning; a verse with its reference and quotation)':'no [L2] or [L3] layer and no PROVEN IN reference'};}
 const FLOOR=(()=>{const MIND=/\b(thought|think|thinks|thinking|believed|believe|believes|supposed|suppose|supposes|knew|know|knows|knowing|known|accounted|account|counted|esteemed|reckoned|considered|took|take|takes|taken)\b/gi;
 const TOOK_TO_BE=/^(took|take|takes|taken)$/i;
 const NEG=/\b(not|no|never|nor|none|without|neither)\b/i;
 const PERSON=/^(he|she|they|him|her|joseph|mary|the husband|the man|a husband|a man|the father|his father|elisabeth|zacharias|adam|eve|jacob|abraham|david|herod|jesus|the child|the wife)$/i;
 const TEXT_SUBJECT=/\b(verse|verses|text|row|rows|record|matthew|luke|mark|john|paul|narrator|law|canon|chapter|gospel|word|line|lexicon|greek|hebrew)\b/i;
 const STOP=new Set('a an the of to and or but that which who whom this these those his her him he she it its they them their be is was were been being by with for from in on at as so not no into unto upon than then there here what when where whose would should could shall will may might must have has had do does did own same one'.split(' '));
 const norm=s=>String(s||'').toLowerCase().replace(/[^a-z\s']/g,' ');
 const stem=w=>w.replace(/'s$/,'').slice(0,5);
 function claims(means){
  const out=[];const m=String(means||'');let x;MIND.lastIndex=0;
  while((x=MIND.exec(m))){const verb=x[1];const before=m.slice(0,x.index);const after=m.slice(x.index+verb.length);
   if(TOOK_TO_BE.test(verb)&&!/^\s+.{0,40}?\bto be\b/i.test(after))continue;
   const pre=before.trim().split(/\s+/).slice(-3).join(' ');
   if(NEG.test(pre))continue;
   if(/\bof\s*$/i.test(before)||/\b(verb|word|sense)\s+of\s*$/i.test(before))continue;
   const subjWords=before.trim().split(/\s+/);const last1=(subjWords.slice(-1)[0]||'').replace(/[^A-Za-z]/g,'');const last2=subjWords.slice(-2).join(' ').replace(/[^A-Za-z ]/g,'');
   let actor=null;if(PERSON.test(last1))actor=last1;else if(PERSON.test(last2))actor=last2;
   if(!actor){const clause=before.split(/[,;:]|\bwhich\b|\bthat\b|\bso\b/i).pop();const w=clause.trim().split(/\s+/).map(z=>z.replace(/[^A-Za-z]/g,''));const p=w.find(z=>PERSON.test(z));if(p&&!TEXT_SUBJECT.test(clause))actor=p;}
   if(!actor)continue;
   const obj=after.split(/[,;.]|\bso\b|\bwhich\b|\band\b/i)[0];
   const objWords=norm(obj).split(/\s+/).filter(w=>w&&!STOP.has(w)&&w.length>=3&&!/^(be|to)$/.test(w));
   out.push({verb,actor,object:objWords});}
  return out;}
 function layerQuotes(e){const q=[];if(e.quote)q.push({kind:'L1',text:e.quote});
  (e.l2||[]).forEach(x=>q.push({kind:'L2',text:x.text}));
  (e.l3||[]).forEach(x=>{const m=String(x.text).match(/["“]([^"”]+)["”]/);q.push({kind:'L3',text:m?m[1]:x.text});});return q;}
 function held(c,quotes){
  for(const q of quotes){const t=norm(q.text);let hasVerb=false;let x;MIND.lastIndex=0;
   while((x=MIND.exec(q.text))){const after=q.text.slice(x.index+x[1].length);if(TOOK_TO_BE.test(x[1])&&!/^\s+.{0,40}?\bto be\b/i.test(after))continue;hasVerb=true;break;}
   MIND.lastIndex=0;if(!hasVerb)continue;
   if(/^[A-Z]/.test(c.actor)&&!/^(he|she|they|him|her|the |a )/i.test(c.actor)){const re=new RegExp('\\b('+c.actor+'|he|she|him|her|i|me|thou|thee)\\b','i');if(!re.test(q.text))continue;}
   const words=t.split(/\s+/).map(stem);if(c.object.every(o=>words.includes(stem(o))))return q;}
  return null;}
 function floor(e){const cs=claims(e.means);const fails=[];
  for(const c of cs){const q=held(c,layerQuotes(e));if(!q)fails.push(c);}
  return {claims:cs,fails,cls:fails.length?'UNPROVEN':null};}
 return floor;})();
 function classify(e,R,pressRound,l2bad){const c=classify0(e,R,pressRound,l2bad);if(!c||c.cls==='UNPROVEN')return c;let f=null;try{f=FLOOR(e);}catch(x){f=null;}
  if(f&&f.cls==='UNPROVEN'){const k=f.fails[0];return {...c,cls:'UNPROVEN',why:'its MEANS asserts what '+k.actor+' '+k.verb+' ('+k.object.join(' ')+'), and no single layer quote holds a verb of that kind with those words (WALL-2024 floor)'};}return c;}
 function premise(seg,R,pressRound,l2bad,cap){const CAP=cap||8;const E=entries(seg);const out=[];const seen=new Set();const over=[];
  for(const e of E){const c=classify(e,R,pressRound,l2bad);for(const k of e.keys){if(seen.has(k))continue;if(seen.size>=CAP){if(!over.includes(k))over.push(k);continue;}seen.add(k);out.push({key:k,cls:c.cls,why:c.why,round:c.round||null,means:e.means,text:e.text.slice(0,600),block:c.block||null});}}
  return {verses:out,over,proven:out.filter(x=>x.cls!=='UNPROVEN').map(x=>x.key),unproven:out.filter(x=>x.cls==='UNPROVEN').map(x=>x.key),byRef:out.filter(x=>x.cls==='PROVEN BY REFERENCE')};}
 const RND=F=>({CR1:F.cr1,DR1:F.gr1,CR2:F.cr2,DR2:F.gr2,CR3:F.cr3,DR3:F.dr3,CR4:F.cr4,DR4:F.dr4});
 const l2bad=res=>{const N=x=>String(x||'').toLowerCase().replace(/[^a-z\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]+/g,'').slice(0,40);const bad=(res||[]).filter(t=>t&&t.status==='NOT COUNTED'&&(t.round==='DR2'||t.round==='CR3')).map(t=>N(t.seg)).filter(x=>x.length>=6);return bad.length?(txt=>{const k=N(txt);return k.length>=6&&bad.some(b=>b.startsWith(k.slice(0,Math.min(k.length,b.length)))||k.startsWith(b));}):null;};
 return {entries,parse,classify,refCheck,premise,blockAt,foot,RND,ORD,l2bad};})();
const L2C=(()=>{
 const SB='https://bhffmkginddovmdcpnty.supabase.co/rest/v1/';
 const APOC=/\b((?:1|2|I|II)\s+(?:Maccabees|Esdras)|Tobit|Judith|Wisdom(?:\s+of\s+Solomon)?|Sirach|Ecclesiasticus|Baruch|Susanna|Bel\s+and\s+the\s+Dragon|Prayer\s+of\s+Manass[eh]+s?|Letter\s+of\s+Jeremiah|Rest\s+of\s+Esther)\.?\s+(\d{1,3}):(\d{1,3})/g;
 const STOP=new Set(('the a an and or of in on at to for with by from as is are was were be been being this that these those it its his her their our your my thy thine '+
  'he she they we you i who whom which what when where how not no nor but if then than so here there same verb noun word words phrase form greek hebrew aramaic '+
  'means meaning mean root used use uses reads read says said gives give names name marks mark carries carry states state stated subject object active passive '+
  'participle tense present perfect aorist imperfect future indicative infinitive imperative genitive dative accusative nominative singular plural feminine '+
  'masculine neuter relative pronoun preposition article clause verse verses row rows also only just both each every one two three first last other another '+
  'same very more most much many some any all none whole lord god jesus christ joseph mary david holy ghost spirit son father man woman child do does did '+
  'not into upon unto under over before after till until has have had will would shall should can could may might must').split(' '));
 const strip=s=>String(s==null?'':s).normalize('NFD').replace(/[̀-֑ͯ-ׇ]/g,'');
 const BETA={a:'a',b:'b',g:'g',d:'d',e:'e',z:'z',h:'e',q:'th',i:'i',k:'k',l:'l',m:'m',n:'n',x:'x',o:'o',p:'p',r:'r',s:'s',v:'s',t:'t',u:'u',f:'ph',c:'ch',y:'ps',w:'o'};
 const beta2lat=s=>String(s||'').toLowerCase().split('').map(c=>BETA[c]!=null?BETA[c]:c).join('');
 const GRK={'α':'a','β':'b','γ':'g','δ':'d','ε':'e','ζ':'z','η':'e','θ':'th','ι':'i','κ':'k','λ':'l','μ':'m','ν':'n','ξ':'x','ο':'o','π':'p','ρ':'r','σ':'s','ς':'s','τ':'t','υ':'u','φ':'ph','χ':'ch','ψ':'ps','ω':'o'};
 const grk2lat=s=>strip(s).toLowerCase().split('').map(c=>GRK[c]!=null?GRK[c]:c).join('');
 const isGrk=s=>/[Ͱ-Ͽἀ-῿]/.test(s),isHeb=s=>/[֐-׿]/.test(s);
 const norm=s=>{let t=strip(s).toLowerCase().replace(/[ᵉʼʻ'’`‘.\-\/\s]/g,'').replace(/[^a-z]/g,'');
  t=t.replace(/gg/g,'ng').replace(/g(?=[kx])/g,'n').replace(/tz/g,'ts').replace(/ph/g,'f').replace(/kh/g,'ch').replace(/ps/g,'\u0001').replace(/y/g,'u').replace(/\u0001/g,'ps')
   .replace(/uw/g,'u').replace(/ow/g,'o').replace(/iu(?=$|[^aeiou])/g,'i').replace(/c(?!h)/g,'s').replace(/(.)\1+/g,'$1');return t;};
 const skel=t=>t.replace(/[aeiou]/g,'');
 const isFunc=r=>{const m=String(r&&r.morph||'').trim();if(!m)return false;if(/^H/.test(m)){const sg=m.slice(1).split(/[\/\s]/).filter(x=>x&&!/^S/.test(x));const main=sg[sg.length-1]||'';return /^[TCRPc]/.test(main);}
  return /^(?:T|CONJ|COND|PREP|PRT|INJ|P|R|C|D|K|I|X|Q|F|S)$/.test(m.split(/[\s-]/)[0]);};
 const hebScript=s=>strip(s).replace(/[^א-ת]/g,'');
 const PREF=['ha','he','ve','va','vu','u','we','wa','be','ba','bi','le','la','li','ke','ka','ki','mi','me','she','sh','ush','uve','hal'];
 const variants=w=>{const out=new Set();const raw=String(w||'');const parts=raw.split(/[-\/]/).filter(Boolean);
  const add=x=>{const n=norm(x);if(n.length>=2){out.add(n);if(/^h[aeiou]/.test(n))out.add(n.slice(1));}};add(raw);if(parts.length>1){add(parts[parts.length-1]);add(parts.join(''));}
  for(const n of [...out])for(const p of PREF)if(n.startsWith(p)&&n.length-p.length>=3)out.add(n.slice(p.length));return [...out];};
 const ed1=(a,b)=>{if(a===b)return true;if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
  return a.slice(i+1)===b.slice(i+1)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i);};
 const vkey=(b,c,v)=>b+' '+c+':'+v;
 const refsIn=t=>{const out=[];try{for(const k of REFP.keys(String(t||''),{scoped:true,cap:12}))out.push(k.key);}catch(e){}return [...new Set(out)];};
 const apocIn=t=>{const out=[];APOC.lastIndex=0;let m;while((m=APOC.exec(String(t||''))))out.push(m[1].replace(/\s+/g,' ')+' '+m[2]+':'+m[3]);return [...new Set(out)];};
 function blockAt(T,i){const t=String(T||'');const H=[...t.matchAll(/^[ \t>*#_-]*(?:LINK\s+(?:\d+|none)\b[^\n]*|\**\s*\d+[.)]\s+(?:LINK\b)?[^\n]*|#{1,4}\s[^\n]*|UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES[^\n]*|CHALLENGER.{0,2}S\s+UNSUPPORTED[^\n]*)$/gmi)].map(m=>m.index);
  let a=0,b=t.length;for(const h of H){if(h<=i)a=h;else{b=h;break;}}
  const linkHead=/^[ \t>*#_-]*(?:LINK\s+(?:\d+|none)\b|\**\s*\d+[.)]\s)/i.test(t.slice(a,a+40));
  if(!linkHead){const pa=t.lastIndexOf('\n\n',i);const pb=t.indexOf('\n\n',i);const A=Math.max(a,pa<0?0:pa),B=Math.min(b,pb<0?t.length:pb);
   let blk=t.slice(A,B);const opens=/^[\s>*_#-]*(?:\d+[.)]\s*)?[*_]*\s*$/.test(t.slice(A,i));if((opens||(!refsIn(blk).length&&!apocIn(blk).length))&&A>0){const pp=t.lastIndexOf('\n\n',A-1);blk=t.slice(Math.max(a,pp<0?0:pp),B);}return blk;}
  return t.slice(a,b);}
 const W_IT=/(?:^|[^*\w])[*_]([^*_\n]{2,60}?)[*_](?![*\w])/g;
 function tagWords(seg){const s=String(seg||'');const out=[];const seen=new Set();const add=(w,kind)=>{const k=kind+'|'+String(w).toLowerCase();if(seen.has(k))return;seen.add(k);out.push({w:String(w),kind});};
  for(const m of s.matchAll(/\b([GH])0*(\d{1,5})\b/g))add(m[1]+m[2],'strongs');
  for(const m of s.matchAll(/[Ͱ-Ͽἀ-῿]+/g))add(m[0],'greek');
  for(const m of s.matchAll(/[֐-׿\/]+/g)){const x=m[0].replace(/\//g,'');if(x)add(x,'hebrew');}
  const latin=w=>{const x=String(w).replace(/^[\s"“”'‘’(]+|[\s"“”'‘’),.;:!?]+$/g,'');if(!x||/\d/.test(x)||isGrk(x)||isHeb(x))return;
   for(const p of x.split(/\s+/)){const q=p.replace(/^[^A-Za-zÀ-ɏḀ-ỿʼʻ']+|[^A-Za-zÀ-ɏḀ-ỿʼʻ']+$/g,'');if(q.length<2||STOP.has(strip(q).toLowerCase()))continue;add(q,'latin');}};
  for(const m of s.matchAll(W_IT))latin(m[1]);
  const other=out.length>0||W_IT.test(s);W_IT.lastIndex=0;
  for(const m of s.matchAll(/\(\s*["“'‘]?[a-z]/g)){if(/[*_]\s*$/.test(s.slice(0,m.index)))continue;const before=s.slice(0,m.index).replace(/[*_]+/g,'');const toks=before.split(/(\s+)/);const run=[];
   for(let k=toks.length-1;k>=0;k--){const tk=toks[k];if(/^\s+$/.test(tk)||tk==='')continue;const c=tk.replace(/["“”'‘’]/g,'');
    if(/[,;:.!?)\]]$/.test(c)&&run.length)break;const q=c.replace(/[,;:.!?)\]]+$/,'');if(!q||/^[A-Z]/.test(q)||/\d/.test(q)||isGrk(q)||isHeb(q)||STOP.has(strip(q).toLowerCase())||!/^[a-zà-ɏḀ-ỿʼʻ'’-]+$/.test(q))break;run.unshift(q);if(/[,;:.!?]$/.test(c))break;}
   if(run.length&&(!other||run.some(q=>/[à-ɏḀ-ỿʼʻ']/.test(q))))latin(run.join(' '));}
  for(const m of s.matchAll(/(?<![\wÀ-ɏḀ-ỿ])[a-z]*[āēīōūâêîôûáéíóúàèìòùʼʻ][a-zà-ɏḀ-ỿʼʻ']*/g))latin(m[0]);
  for(const m of s.matchAll(/(?<![\w-])(?:ha|he|ve|va|be|ba|le|la|ke|ka|mi|me|she|u)-[a-zà-ɏḀ-ỿʼʻ']{3,20}(?![\w-])/g))latin(m[0]);
  if(!out.length)for(const m of s.matchAll(/["“]([a-zà-ɏḀ-ỿʼʻ'-]{3,24})["”]/g))latin(m[1]);
  return out;}
 const ROOTPRE=/(?:\bfrom|\broot|\bderived\s+from|\bcognate\s+(?:of|with|to)|\brelated\s+to|\bcompare|\bakin\s+to)(?:\s+(?:the|a|an))?(?:\s+(?:root|verb|noun|word|stem|lemma|greek|hebrew|aramaic))*(?:\s+(?:variation|derivative|prolonged\s+form|form)\s+of)?[\s*_"\u201c\u201d\u2018\u2019'(,:]*$/i; /* ASK 653: compare, akin to, a variation/derivative/form of mark a root */
 const LETTER=/[a-z\u00e0-\u024f\u1e00-\u1eff\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff\u02bc\u02bb]/i;
 function markRoots(seg,wds){const s=String(seg||'');const lo=s.toLowerCase();const R=new Set();
  const occ=w=>{const out=[];const k=String(w.w).toLowerCase();const sm=w.kind==='strongs'?k.match(/^([gh])(\d+)$/):null;
   if(sm){for(const x of s.matchAll(new RegExp('\\b'+sm[1]+'0*'+sm[2]+'\\b','gi')))out.push(x.index);return out;}
   let i=-1;while((i=lo.indexOf(k,i+1))>=0){const b=i>0?lo[i-1]:'',a=lo[i+k.length]||'';if((b&&LETTER.test(b))||(a&&LETTER.test(a)))continue;out.push(i);}return out;};
  const pos=wds.map(occ);
  const rootAt=(i,pass)=>{const pre=s.slice(Math.max(0,i-60),i);if(ROOTPRE.test(pre))return true;if(!pass)return false;const __a=pre.match(/([^\s(*_"“”]+)[*_"”’]*\s+(?:and|or)(?:\s+(?:a|an|the))?(?:\s+(?:variation|derivative|prolonged\s+form|form)\s+of)?[\s*_"“”‘’'(]*$/i);if(__a){const j=i-pre.length+pre.lastIndexOf(__a[1]);if(wds.some((w,k)=>R.has(k)&&pos[k].includes(j)))return true;} /* ASK 653: an etymology word joined to a root by and/or is a root too */
   const m=pre.match(/([^\s(*_"\u201c\u201d]+)[*_"\u201d\u2019]*\s*\(\s*$/);if(!m)return false;const j=i-pre.length+pre.lastIndexOf(m[1]);
   return wds.some((w,k)=>R.has(k)&&pos[k].includes(j));};
  for(let pass=0;pass<2;pass++)wds.forEach((w,k)=>{if(R.has(k)||!pos[k].length)return;if(pos[k].every(i=>rootAt(i,pass)))R.add(k);});
  return wds.map((w,k)=>R.has(k)?{...w,root:true}:w);}
 function __gLab(t){const S=new Set();for(const m of String(t||'').matchAll(/^[ \t]*(?:\*\*)?G0*(\d{1,5})(?:\*\*)?[ \t]*\[(?:CR|DR)/gm))S.add('G'+m[1]);return S;}function __gCit(s,i){return /(?:[*_][^*_\n]{1,60}[*_]|[Ͱ-Ͽἀ-῿֐-׿])\s?\($/.test(String(s).slice(Math.max(0,i-80),i));}function __gSkip(s,w,GL){if(!GL||!GL.has(w))return false;const mm=String(w).match(/^G(\d+)$/);if(!mm)return false;let any=false;for(const x of String(s).matchAll(new RegExp('\\bG0*'+mm[1]+'\\b','g'))){any=true;if(__gCit(s,x.index))return false;}return any;}function __gTw(s,GL){return tagWords(s).filter(w=>!(w.kind==='strongs'&&__gSkip(s,w.w,GL)));}function __gLast(pre,GL){let r=[];for(const x of String(pre).matchAll(/\b([GH])0*(\d{1,5})\b/g)){if(GL&&GL.has(x[1]+x[2])&&!__gCit(pre,x.index))continue;r=x;}return r;}/* pkgGLB ASK 324 */ function __run336(t,i,press){/* pkgRUN ASK 336 (W2 7013, D1-D5; all four seats AGREE): an [L2] paragraph that names no verse reference of its own (each of its [L2] lines, W2 7046 M1) binds also to the run of [L1] paragraphs directly before it; [L3]/[L4]/headings end the run; it only adds verses the block quotes as [L1]. ASK 342 (iii), W3 7086 a-d: a paragraph that names a book-less c:v, v. N, vv. N-M or verse N binds to those verses, with the book (and, for v./verse, the chapter) taken from the [L1] run only when the run holds one book (one chapter); otherwise it binds to nothing */try{if(press)return [];const SEP=/\n[ \t]*\n/g;let ps=0,m;while((m=SEP.exec(t))&&m.index<i)ps=m.index+m[0].length;{const PL=t.slice(ps,i).split('\n');if(!/^[\s>*_#-]*$/.test(PL[PL.length-1])||!PL.slice(0,-1).every(x=>/^[\s>*_-]*\[L2\]/.test(x)))return [];}const rest=t.slice(i).search(/\n[ \t]*\n/);const para=t.slice(ps,rest<0?t.length:i+rest);if(refsIn(para).length)return [];const __pz=para.replace(/\b[GH]\d+/g,'');const __BL=[];try{for(const r of REFP.parse(__pz,{scoped:true}))if(!r.book&&!r.ctx)__BL.push(r);}catch(e){return [];}const __VV=[...__pz.matchAll(/(?<![\w.])(?:vv?\.|verses?\b)\s*(\d{1,3})(?:\s*[–—-]\s*(\d{1,3}))?(?![\d:])/gi)];const P=t.slice(0,ps).split(/\n[ \t]*\n/);let k=P.length-1;while(k>=0&&!P[k].trim())k--;const out=[];for(;k>=0;k--){const L=P[k].split('\n').filter(x=>x.trim());if(!L.length)break;const hd=x=>{const h=x.match(/^[\s>*_-]*\[L1\]\s*[*_]*\s*([^"“]{0,200})/);return h?refsIn(h[1]):null;};const r0=hd(L[0]);if(!r0||!r0.length)break;const got=[].concat(r0,...L.slice(1).map(x=>hd(x)||[]));out.unshift(...got);}if(!__BL.length&&!__VV.length)return [...new Set(out)];const __bk=new Set(out.map(k=>k.replace(/\s\d+:\d+$/,'')));if(__bk.size!==1)return [];const __B=[...__bk][0];const __res=[];const __runCh=new Set(out.map(k=>(k.match(/\s(\d+):\d+$/)||[])[1]));for(const r of __BL)if(!__runCh.has(String(r.c)))return [];for(const r of __BL){const z=r.v2-r.v1>12?r.v1:r.v2;for(let v=r.v1;v<=z;v++)__res.push(__B+' '+r.c+':'+v);}if(__VV.length){const __ch=new Set(out.map(k=>(k.match(/\s(\d+):\d+$/)||[])[1]));if(__ch.size!==1)return [];const __C=[...__ch][0];for(const x of __VV){const a=+x[1],b=x[2]?+x[2]:a;const z=(b<a||b-a>12)?a:b;for(let v=a;v<=z;v++)__res.push(__B+' '+__C+':'+v);}}return [...new Set(__res)];}catch(e){return [];}} function tags(rounds){const out=[];for(const [side,round,text] of rounds||[]){const t=String(text||'');
  for(const m of t.matchAll(/\[L2\]/g)){const i=m.index;let e=t.length;const nx=t.slice(i+4).search(/\[L[1-4]\]|\n/);if(nx>=0)e=i+4+nx;const __cap=(a,b)=>{let z=Math.min(b,a+4000);if(z<b)while(z<b&&z-a<4120&&/[A-Za-z0-9\u00c0-\u024f\u1e00-\u1eff\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]/.test(t[z]))z++;return z;};let seg=t.slice(i+4,__cap(i+4,e));
   if(!seg.replace(/[*_\s:.\-]+/g,'').length){const nl=t.indexOf('\n',e+1);seg=t.slice(e,__cap(e,nl<0?t.length:nl));}
   const __GL=__gLab(t);let wds=__gTw(seg,__GL);if(!wds.length){const pe=t.slice(i+4).search(/\n\s*\n|\[L[1-4]\]/);const seg2=t.slice(i+4,pe<0?Math.min(t.length,i+904):Math.min(i+4+pe,i+904));const w2=__gTw(seg2,__GL);if(w2.length){seg=seg2;wds=w2;}}
   const blk=blockAt(t,i);const own=refsIn(seg);const __ls=t.lastIndexOf('\n',i)+1,__le=(x=>x<0?t.length:x)(t.indexOf('\n',i));const __line=t.slice(__ls,__le);const __press=/--\s*MEANS\s*:/.test(t.slice(__ls,i));  const vs=[...new Set(own.concat(__press?refsIn(__line):refsIn(blk)).concat(__run336(t,i,__press)))];const ap=[...new Set(apocIn(seg).concat(apocIn(blk)))];
   wds=markRoots(seg,wds);
   out.push({side,round,at:i,seg:seg.replace(/\s+/g,' ').trim().slice(0,300),words:wds,verses:vs,apoc:ap});}}
  return out;}
 function index(OW,LEX){const V={};for(const r of OW||[]){if(!r||!r.book)continue;const k=vkey(r.book,r.chapter,r.verse);(V[k]=V[k]||[]).push(r);}
  const X={};for(const r of LEX||[])if(r&&r.strongs_number)X[r.strongs_number]=r;return {V,X};}
 const numOf=s=>{const m=String(s||'').match(/^([GH])0*(\d+)/);return m?m[1]+m[2]:null;};
 function matchWord(wd,cands,IX){const nums=new Set(cands.map(r=>numOf(r.strongs_number)).filter(Boolean));
  if(wd.kind==='strongs')return nums.has(wd.w)?{ok:true,num:wd.w,route:'number'}:{ok:false};
  if(wd.kind==='greek'){const g=norm(grk2lat(wd.w));for(const r of cands){if(!/^G/.test(r.strongs_number||''))continue;if(norm(beta2lat(r.transliteration))===g)return {ok:true,num:numOf(r.strongs_number),route:'inflected'};
    const L=IX.X[numOf(r.strongs_number)];if(L&&norm(grk2lat(L.original_script))===g)return {ok:true,num:numOf(r.strongs_number),route:'dictionary'};}
   for(const r of cands){if(!/^G/.test(r.strongs_number||''))continue;const f=norm(beta2lat(r.transliteration));if(g.length>=5&&f.length>=5&&ed1(g,f))return {ok:true,num:numOf(r.strongs_number),route:'inflected (one letter)'};}return {ok:false};}
  if(wd.kind==='hebrew'){const h=hebScript(wd.w);if(h.length<2)return {ok:false};for(const r of cands){if(!/^H/.test(r.strongs_number||''))continue;const segs=String(r.original_script||'').split('/').map(hebScript).filter(Boolean);
    if(segs.includes(h)||segs.join('')===h)return {ok:true,num:numOf(r.strongs_number),route:'inflected'};const L=IX.X[numOf(r.strongs_number)];if(L&&hebScript(L.original_script)===h)return {ok:true,num:numOf(r.strongs_number),route:'dictionary'};}return {ok:false};}
  const V=variants(wd.w);if(!V.length)return {ok:false};
  const forms=[];for(const r of cands){const n=numOf(r.strongs_number);if(!n)continue;const L=IX.X[n];
   if(L)for(const x of variants(L.transliteration))forms.push({f:x,n,route:'dictionary',heb:n[0]==='H'});
   const it=n[0]==='G'?beta2lat(r.transliteration):String(r.transliteration||'');for(const x of variants(it))forms.push({f:x,n,route:'inflected',heb:n[0]==='H'});}
  for(const v of V)for(const f of forms)if(f.f===v)return {ok:true,num:f.n,route:f.route};
  for(const v of V)for(const f of forms)if(f.heb&&skel(v).length>=3&&skel(v)===skel(f.f))return {ok:true,num:f.n,route:f.route+' (consonants)'};
  for(const v of V)for(const f of forms)if(v.length>=6&&f.f.length>=6&&ed1(v,f.f))return {ok:true,num:f.n,route:f.route+' (one letter)'};
  return {ok:false};}
 function check(TG,OW,LEX,READ,GD){const IX=index(OW,LEX);if(GD===undefined){GD=null;try{if(typeof $==='function'){const __n=$('L2 Count Plan');if(__n&&__n.isExecuted)GD=__n.first().json.e340||null;}}catch(e){GD=null;}}const __EN=new Set(GD&&GD.ok&&Array.isArray(GD.eng)?GD.eng:[]); /* ASK 340 Part A: a latin word that maps to no number, has no mark, is a KJV word and no lexicon transliteration is set aside as English */const RD=new Set(READ||Object.keys(IX.V));
  return (TG||[]).map(t=>{const vs=t.verses||[];const read=vs.filter(k=>RD.has(k));const cands=[].concat(...read.map(k=>IX.V[k]||[]));
   const ws=(t.words||[]).map(wd=>{const m=matchWord(wd,cands,IX);const at=m.ok?read.filter(k=>(IX.V[k]||[]).some(r=>numOf(r.strongs_number)===m.num)):[];
    return {w:wd.w,kind:wd.kind,ok:m.ok,num:m.num||null,route:m.route||null,...(wd.root?{root:true}:{}),...(at.length?{in:at.join(', ')}:{})};});
   const __e=__EN.size?ws.map(w=>(!w.ok&&w.kind==='latin'&&/^[A-Za-z]+$/.test(w.w)&&__EN.has(w.w.toLowerCase()))?{...w,english:true}:w):ws;const __k=__e.some(w=>w.english)&&__e.some(w=>!w.english)?__e.filter(w=>!w.english):ws;const __set=__k===ws?'':'; set aside as English: '+__e.filter(w=>w.english).map(w=>w.w).join(', ');const core=__k.some(w=>!w.root)?__k.filter(w=>!w.root):__k;
   let status,why;
   if(!ws.length){status='IGNORED';why='names no Hebrew or Greek word: not an [L2] claim';}
   else if(!vs.length&&t.apoc&&t.apoc.length){status='UNVERIFIABLE';why='Apocrypha ('+t.apoc.join(', ')+'): the original-words table holds the 66 books only';}
   else if(!ws.length){status='IGNORED';why='names no Hebrew or Greek word: not an [L2] claim';}
   else if(!vs.length){status='NOT COUNTED';why='its block cites no verse';}
   else if(core.every(w=>w.ok)){status='COUNTED';why=(__k===ws?ws:__e).map(w=>w.w+' = '+(w.english?'English, set aside':w.ok?w.num:'root, not in the cited verse')).join(', ');}
   else if(read.length<vs.length){status='UNVERIFIABLE';why='the words of '+vs.filter(k=>!RD.has(k)).join(', ')+' were not read this run';}
   else if(t.apoc&&t.apoc.length&&!ws.some(w=>w.ok)){status='UNVERIFIABLE';why='Apocrypha ('+t.apoc.join(', ')+')';}
   else{status='NOT COUNTED';why='not in the cited verse: '+core.filter(w=>!w.ok).map(w=>w.w).join(', ')+' (cited: '+vs.join(', ')+')'+__set;}
   return {...t,words:__k===ws?ws:__e,status,why};});}
  function countClaims(rounds){const out=[];for(const [side,round,text] of rounds||[]){const t=String(text||'');
  for(const m of t.matchAll(/(?<![:\d]\s?)\b(\d{1,4})\s+(verses?|tokens?|rows?|times|occurrences?|instances?)\b/gi)){if(/(?:[1-3]\s)?[A-Z][a-z]+\.?\s*$/.test(t.slice(Math.max(0,m.index-20),m.index)))continue;const pre=t.slice(Math.max(0,m.index-90),m.index);
   const after=t.slice(m.index,m.index+80);if(!/\[L2\]|\b[GH]\d{1,5}\b|[Ͱ-Ͽἀ-῿֐-׿]|[*_][a-zà-ɏḀ-ỿ]/.test(pre+after))continue;
   const num=__gLast(pre,__gLab(t));let subj=num.length?num[1]+num[2]:null,word=null;
   if(!subj){const ws=tagWords(pre.slice(-70));const w=ws.filter(x=>x.kind!=='strongs').pop();if(w)word=w;}
   if(!subj&&!word)continue;const u=m[2].toLowerCase();
   out.push({side,round,at:m.index,n:+m[1],unit:/^verse/.test(u)?'verses':/^token/.test(u)?'tokens':null,said:m[0],subj,word,text:t.slice(Math.max(0,m.index-60),m.index+m[0].length).replace(/\s+/g,' ').trim()});}}
  return out;}
 function countCheck(CL,CR,capped,TGres){const by={};if(CR&&!Array.isArray(CR)){for(const [n,x] of Object.entries(CR))by[n]={v:{size:x.verses},t:x.tokens};}else for(const r of CR||[]){const n=numOf(r.strongs_number);if(!n)continue;(by[n]=by[n]||{v:new Set(),t:0});by[n].t++;by[n].v.add(vkey(r.book,r.chapter,r.verse));}
  const wordNum={};for(const t of TGres||[])for(const w of t.words||[])if(w.ok&&w.num)wordNum[norm(w.w)]=w.num;
  return (CL||[]).map(c=>{const n=c.subj||(c.word?wordNum[norm(c.word.w)]||null:null);if(!n)return {...c,num:null,status:'UNVERIFIABLE',why:'the word could not be matched to a Strong\'s number'};
   const b=by[n];if(!b)return {...c,num:n,status:capped?'UNVERIFIABLE':'DIFFERS FROM THE RECORD (0 verses, 0 tokens)',why:capped?'the count was not read':null};
   if(capped&&b.t>=1000)return {...c,num:n,status:'UNVERIFIABLE',why:'over the row cap'};
   const nv=b.v.size,nt=b.t;const ok=c.unit==='verses'?c.n===nv:c.unit==='tokens'?c.n===nt:(c.n===nv||c.n===nt);
   return {...c,num:n,verses:nv,tokens:nt,status:ok?(c.unit?'MATCHES THE RECORD':'MATCHES THE RECORD (unit not named)'):'DIFFERS FROM THE RECORD ('+nv+' verses, '+nt+' tokens)'+(c.unit?'':' (unit not named)')};});}
 function wordsUrls(keys,o){const PER=(o&&o.per)||20;const URL_MAX=7000;const B=SB+'original_words?select=book,chapter,verse,word_position,strongs_number,transliteration,original_script,morph&order=book,chapter,verse,word_position&limit=1000';
  const ks=[...new Set((keys||[]).filter(k=>/^(.+) (\d+):(\d+)$/.test(String(k))))];const out=[];
  const mk=b=>{const G=new Map();for(const k of b){const m=String(k).match(/^(.+) (\d+):(\d+)$/);const g=m[1]+'|'+m[2];if(!G.has(g))G.set(g,[]);G.get(g).push(+m[3]);}
   const conds=[...G].map(([g,vs])=>{const [bk,c]=g.split('|');return 'and(book.eq."'+bk+'",chapter.eq.'+c+',verse.in.('+[...new Set(vs)].sort((x,y)=>x-y).join(',')+'))';});return B+'&or='+encodeURIComponent('('+conds.join(',')+')');};
  let cur=[];for(const k of ks){const t=cur.concat([k]);if(cur.length&&(t.length>PER||mk(t).length>URL_MAX)){out.push({url:mk(cur),keys:cur});cur=[k];}else cur=t;}if(cur.length)out.push({url:mk(cur),keys:cur});return out;}
 function wordsUrl(keys,o){const U=wordsUrls(keys,o);return {url:U.length?U[0].url:SB+'original_words?select=book&id=eq.-1',read:U.length?U[0].keys:[],off:[].concat(...U.slice(1).map(x=>x.keys))};}
 function lexUrls(OW,o){const sheet=!!(o&&o.sheet);const byN={};for(const r of OW||[]){const n=numOf(r&&r.strongs_number);if(!n||/^H9\d{3}$/.test(n)||n==='G0')continue;(byN[n]=byN[n]||[]).push(r);}
  const S=Object.keys(byN).filter(n=>!sheet||!byN[n].every(isFunc));const cols='strongs_number,original_script,transliteration'+(sheet?',anchor_gloss':'');const out=[];
  for(let i=0;i<S.length;i+=250)out.push(SB+'lexicon_words?select='+cols+'&limit=1000&strongs_number=in.('+S.slice(i,i+250).join(',')+')');return out;}
 function lexUrl(OW){const U=lexUrls(OW,{sheet:true});return U.length?U[0]:SB+'lexicon_words?select=strongs_number&strongs_number=in.(NONE)';}
 function countsUrl(nums){const S=[...new Set((nums||[]).filter(Boolean))].slice(0,40);return SB+'original_words?select=book,chapter,verse,strongs_number&limit=1000&strongs_number=in.('+(S.length?S.join(','):'NONE')+')';}
 function sheet(OW,LEX,P){const IX=index(OW,LEX);const order=(P&&(P.l2_req||P.l2_read))||[];const seen=new Set();const rows=[],left=[],nolex=[];let ch=0,fw=0;const CAPC=26000;
  const byN={};for(const r of OW||[]){const n=numOf(r&&r.strongs_number);if(n)(byN[n]=byN[n]||[]).push(r);}
  const got=new Set(Object.keys(IX.V));const unread=order.filter(k=>!got.has(k));
  for(const k of order)for(const r of (IX.V[k]||[])){const n=numOf(r.strongs_number);if(!n||seen.has(n))continue;seen.add(n);if(byN[n].every(isFunc)){fw++;continue;}const L=IX.X[n];if(!L){if(!/^H9\d{3}$/.test(n)&&n!=='G0')nolex.push(n);continue;}
   const line=n+' '+String(L.original_script||'').trim()+' '+String(L.transliteration||'').trim()+': '+String(L.anchor_gloss||'');if(ch+line.length>CAPC){left.push(n);continue;}rows.push(line);ch+=line.length;}
  if(!order.length)return '';
  const tail=[].concat(unread.length?['verses read with no rows (Apocrypha, no such verse, or the read failed): '+unread.join(', ')]:[],left.length?['numbers over the sheet cap of '+CAPC+' characters: '+left.join(', ')]:[],nolex.length?['numbers the lexicon does not hold: '+nolex.join(', ')]:[]);
  return '[L2] SHEET -- read by the system from the record\'s original-words table (original_words: the Greek of the TR, Scrivener 1894; the Hebrew of the Leningrad codex) and its lexicon (lexicon_words), for every verse cited so far in this debate (the verses pressed under PRESSED WITH first), served alike to both sides: one row per Strong\'s number, with the dictionary form and the lexicon gloss quoted whole; '+fw+' function words (articles, conjunctions, prepositions, particles, pronouns) are left out. An [L2] counts only when its word is in a verse its own block cites: name the word by its dictionary form, its transliteration or its Strong\'s number, with its meaning. A count of occurrences names its unit (verses or tokens).\n'+(rows.length?rows.join('\n'):'(no original-words row could be read this round)')+(tail.length?'\nLEFT OFF THE [L2] SHEET: '+tail.join('; ')+'.':'');}
 function sheetPlan(texts,keys){const pw=[];for(const t of texts||[]){const s=String(t||'');for(const m of s.matchAll(/PRESSED WITH\s*:/gi)){let seg=s.slice(m.index);const b=seg.search(/\n\s*\n|\n\s*\**\s*\d+[.)]\s/);if(b>=0)seg=seg.slice(0,b);for(const k of refsIn(seg))if(!pw.includes(k))pw.push(k);}}
  const order=pw.concat((keys||[]).filter(k=>!pw.includes(k)));return {l2_req:order,l2_urls:wordsUrls(order).map(x=>x.url)};}
 return {tags,tagWords,check,countClaims,countCheck,wordsUrl,wordsUrls,lexUrl,lexUrls,isFunc,countsUrl,sheet,sheetPlan,norm,variants,beta2lat,grk2lat,blockAt,refsIn,apocIn,numOf,index,matchWord};})();
let PRS_L2BAD=null;
const PRS_CTX={R:null};
function l2Data(){try{const g=(typeof $==='function')?$:null;return g?(g('Quote Report').first().json.l2_data||null):null;}catch(e){return null;}}
function prsUnprovenOnly(line,side){try{const R=PRS_CTX.R;if(!R)return false;const PL=pwList(R,side);if(!PL)return false;const T=String(line||'').replace(/[*_`]+/g,'');
 const U=pwUnans(T);if(!U.length)return false;const P=new Set(),A=new Set();PL.forEach(p=>{p.keys.forEach(k=>P.add(k));(p.all||p.keys).forEach(k=>A.add(k));});
 return !U.some(k=>P.has(k))&&U.some(k=>A.has(k));}catch(e){return false;}}
const __RL=(function(){const module={exports:{}};const exports=module.exports;
const SEP='(?:--|\\u2014|\\u2013)';
const PAIR='(D\\d+)\\s+[vV][sS]\\.?\\s+(C\\d+)';
const RND='\\[{0,2}\\s*((?:CR|DR)[1-4]|(?:Defender|Challenger)\\s*R(?:ound)?\\s*[1-4])\\s*\\]{0,2}';
const rnd=x=>{const u=String(x).toUpperCase().replace(/\s+/g,'');const w=u.match(/^(DEFENDER|CHALLENGER)R(?:OUND)?(\d)$/);return w?(w[1]==='DEFENDER'?'CR':'DR')+w[2]:u;};
const TAG='\\(\\s*[Cc]ommitment\\s+(\\d+)\\s*\\)';
const COL_GRADE='DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN';
const RES_TAG='BROKEN-1|BROKEN-2|PARTIAL-1|PARTIAL-2|PARTIAL-3|HELD-1';
const STAND='SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED|FORFEIT(?:ED)?';
function judgeText(raw){const s=String(raw==null?'':s0(raw));const a=s.indexOf('{');if(a>=0&&/"reason(?:ing)?"\s*:/.test(s)){try{const o=JSON.parse(s.slice(a,s.lastIndexOf('}')+1));if(o&&typeof o.reasoning==='string')return {text:o.reasoning,src:'json'};if(o&&typeof o.reason==='string')return {text:o.reason,src:'json'};}catch(e){}
  const m=s.slice(a).match(/"reason(?:ing)?"\s*:\s*"([\s\S]*)"\s*\}/);if(m)return {text:m[1].replace(/\\n/g,'\n').replace(/\\"/g,'"').replace(/\\\\/g,'\\'),src:'json-malformed'};}
 const i=s.indexOf('\n\n[AUDIT');return {text:unescapeOnce(i<0?s:s.slice(0,i)),src:'plain'};}
function s0(x){return typeof x==='string'?x:JSON.stringify(x);}
function unescapeOnce(t){t=String(t==null?'':t);if(!/\n/.test(t)&&/\\n/.test(t))t=t.replace(/\\n/g,'\n');return t.replace(/\\"/g,'"');}
function normLine(l){return String(l==null?'':l).replace(/\\+/g,'').replace(/[*_`]+/g,'').replace(/^\s*(?:[-\u2022>]|\d+[.)])\s*/,'').replace(/[ \t]+/g,' ').trim();}
function quoteAt(s,next){const m=s.match(/^\s*:?\s*(["\u201c'])/);if(!m)return null;const body=s.slice(m[0].length);
 let sep=-1;if(next){const k=body.search(new RegExp('\\s'+SEP+'\\s*'+next+'\\b','i'));if(k>=0)sep=k;}if(sep<0)sep=body.search(new RegExp('\\s'+SEP+'\\s'));const seg=sep<0?body:body.slice(0,sep);let close=-1;if(!next){const re=m[1]==="'"?/'/g:/["\u201d]/g;const qRe=m[1]==="'"?/'/g:/["\u201c\u201d]/g;const bnd=/^(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*(?:[,.;]|because\b|$)/i;let mm;while((mm=re.exec(seg))){const i=mm.index;if(!bnd.test(seg.slice(i+1)))continue;if((seg.slice(0,i).match(qRe)||[]).length%2===0){close=i;break;}}}if(close<0)close=Math.max(seg.lastIndexOf('"'),seg.lastIndexOf('\u201d'),m[1]==="'"?seg.lastIndexOf("'"):-1);
 if(close<0)return null;return {q:seg.slice(0,close),rest:body.slice(close+1)};}
const P={};
P.FORCED=s=>{const m=s.match(new RegExp('^FORCED\\s*(?:'+TAG+')?\\s*:\\s*'+PAIR+'(?:\\s*'+TAG.replace('(\\d+)','(\\d+)')+')?\\s*'+SEP+'\\s*MEANS\\s*'+RND+'\\s*:?','i'));if(!m)return null;
 const f={tag:m[1]?+m[1]:(m[4]?+m[4]:null),pair:m[2]+' vs '+m[3],meansRound:rnd(m[5])};let r=s.slice(m[0].length);let q=quoteAt(r,'ANSWER');if(!q)return {why:'FORCED: MEANS has no quotation',code:'FORCED_MEANS_HAS_NO_QUOTATION'};f.means=q.q;r=q.rest.replace(/^\s*\([^\n]*?\)/,'');
 let a=r.match(new RegExp('^\\s*'+SEP+'\\s*ANSWER\\s*'+RND+'\\s*:?','i'));if(!a)return {why:'FORCED: no ANSWER <round> after MEANS',code:'FORCED_NO_ANSWER_ROUND_AFTER_MEANS'};f.answerRound=rnd(a[1]);r=r.slice(a[0].length);q=quoteAt(r,'FAILS');if(!q)return {why:'FORCED: ANSWER has no quotation',code:'FORCED_ANSWER_HAS_NO_QUOTATION'};f.answer=q.q;r=q.rest.replace(/^\s*\([^\n]*?\)/,'');
 a=r.match(new RegExp('^\\s*'+SEP+'\\s*FAILS\\s*:?','i'));if(!a)return {why:'FORCED: no FAILS after ANSWER',code:'FORCED_NO_FAILS_AFTER_ANSWER'};r=r.slice(a[0].length);q=quoteAt(r);if(!q)return {why:'FORCED: FAILS has no quotation',code:'FORCED_FAILS_HAS_NO_QUOTATION'};f.fails=q.q;f.tail=q.rest.trim();
 f.breaks=f.meansRound.startsWith('CR')?'CHALLENGER':'DEFENDER';return f;};
P.COLLISION=s=>{const m=s.match(new RegExp('^(RESTATED\\s*:\\s*)?'+PAIR+'\\b'));if(!m)return null;let r=s.slice(m[0].length);
 const f={restated:!!m[1],pair:m[2]+' vs '+m[3]};const v=r.match(/^\s*\(([^)\n]*)\)/);if(v){f.verse=v[1].trim();r=r.slice(v[0].length);}
 const c=r.match(/^[^:\n(]*:/);if(!c)return {why:'COLLISION: no ":" after the pair (CP2)',code:'COLLISION_NO_COLON_AFTER_THE_PAIR_CP2'};const pre=c[0].slice(0,-1).trim();if(pre)f.text=pre;r=r.slice(c[0].length);
 const g=r.match(new RegExp('^\\s*('+COL_GRADE+')\\b'));if(!g){const lc=r.match(new RegExp('^\\s*('+COL_GRADE+')\\b','i'));return lc?{why:'COLLISION: grade word not upper case (CP2)',code:'COLLISION_GRADE_NOT_UPPER_CASE_CP2'}:{why:'COLLISION: no grade word after ":"',code:'COLLISION_NO_GRADE_WORD'};}
 f.grade=g[1];r=r.slice(g[0].length);const t=r.match(new RegExp('^\\s*'+TAG));if(t){f.tag=+t[1];r=r.slice(t[0].length);}
 const gi=r.search(/\bGROUND\s*:/i);if(gi>=0){f.ground=r.slice(gi).replace(/^GROUND\s*:\s*/i,'').trim();r=r.slice(0,gi);}f.reason=r.replace(new RegExp('^\\s*'+SEP+'\\s*'),'').replace(new RegExp('\\s*'+SEP+'\\s*$'),'').trim();return f;};
P['ANSWER CHECK']=s=>{const m=s.match(new RegExp('^ANSWER CHECK\\s*:\\s*(.+?)\\s*'+SEP+'\\s*(?:(\\[[^\\]\\n]*\\](?:\\s*(?:[,/;]|and)\\s*\\[[^\\]\\n]*\\])*)|((?:CR|DR)[1-4](?:\\s*[,/;]\\s*(?:CR|DR)[1-4])*))\\s*'+SEP+'\\s*','i'));if(!m)return /^ANSWER CHECK\s*:/i.test(s)?{why:'ANSWER CHECK: no <verse> -- <round> head',code:'ANSWER_CHECK_NO_VERSE_ROUND_HEAD'}:null;
 const rr=(m[2]!=null?m[2].replace(/\]\s*(?:[,/;]|and)\s*\[/gi,', ').replace(/^\[|\]$/g,''):m[3]).trim();  const rounds=[];for(const x of rr.split(/\s*[,/;]\s*|\s+and\s+/i)){let y=x.trim().toUpperCase();const w=y.match(/^(DEFENDER|CHALLENGER)\s*R(?:OUND)?\s*(\d)$/);if(w)y=(w[1]==='DEFENDER'?'CR':'DR')+w[2];if(/^(CR|DR)[1-4]$/.test(y))rounds.push(y);}
 const f={verse:m[1].trim(),roundRaw:rr,rounds};if(!rounds.length)f.roundNone=true;                                  let r=s.slice(m[0].length);
 const fld=(k)=>{const a=r.match(new RegExp('^'+k+'\\s*:?','i'));if(!a)return undefined;r=r.slice(a[0].length);const q=quoteAt(r,k==='MEANS'?'ANSWER':'(?:MEETS|MISSES|FAILS|UNPROVEN)');let v;
  if(q){v=q.q;const t=q.rest.search(new RegExp('\\s'+SEP+'\\s'));f[k.toLowerCase()+'Note']=(t<0?q.rest:q.rest.slice(0,t)).trim()||undefined;r=t<0?'':q.rest.slice(t);}
  else{const t=r.search(new RegExp('\\s'+SEP+'\\s'));v=(t<0?r:r.slice(0,t)).trim();f[k.toLowerCase()+'Bare']=true;r=t<0?'':r.slice(t);}
  r=r.replace(new RegExp('^\\s*'+SEP+'\\s*'),'');return v;};
 const mv=fld('MEANS');if(mv!==undefined)f.means=mv;const av=fld('ANSWER');if(av!==undefined)f.answer=av;
 const g=r.match(/^(MEETS|MISSES|FAILS|UNPROVEN)\b/);if(!g){const lc=r.match(/^(MEETS|MISSES|FAILS|UNPROVEN)\b/i);return lc?{why:'ANSWER CHECK: grade word not upper case',code:'ANSWER_CHECK_GRADE_NOT_UPPER_CASE'}:{why:'ANSWER CHECK: no MEETS, MISSES, FAILS or UNPROVEN after the answer',code:'ANSWER_CHECK_NO_GRADE_WORD'};}
 f.grade=g[1];f.gradeRead=g[1]==='FAILS'?'MISSES':g[1];r=r.slice(g[0].length);const t=r.match(new RegExp('^\\s*'+TAG));if(t){f.tag=+t[1];r=r.slice(t[0].length);}f.tail=r.replace(new RegExp('^\\s*'+SEP+'\\s*'),'').trim();return f;};
P.KEYSTONE=s=>{const m=s.match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)?\s*(STANDS|BROKEN|WITHDRAWN)\b/);if(!m)return /^KEYSTONE\s*:/i.test(s)?{why:'KEYSTONE: no D<i> and STANDS, BROKEN or WITHDRAWN',code:'KEYSTONE_NO_D_I_AND_STANDS_BROKEN_OR_WITHDRAWN'}:null;
 const r=s.slice(m[0].length);return {link:m[1],grade:m[2],tag:m[3]?+m[3]:null,reason:r.replace(new RegExp('^\\s*'+SEP+'\\s*'),'').trim(),derived:/derived by the engine/i.test(r)};};
P.RESULT=s=>{const m=s.match(/^RESULT\s*:\s*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)\b/);if(!m)return /^RESULT\s*:/i.test(s)?{why:'RESULT: no DEFENDER WINS, CHALLENGER WINS or UNDERDETERMINED',code:'RESULT_NO_DEFENDER_WINS_CHALLENGER_WINS_OR_UNDERDETERMINED'}:null;return {result:m[1],reason:s.slice(m[0].length).replace(new RegExp('^\\s*'+SEP+'\\s*'),'').trim()};};
P['CORRECTED RESULT']=s=>{const m=s.match(new RegExp('^CORRECTED RESULT\\s*:\\s*('+RES_TAG+')(?:\\s*(?:--|\\u2014|\\u2013|:|;|,|\\()([\\s\\S]*))?$','i'));if(!m)return /^CORRECTED RESULT\s*:/i.test(s)?{why:'CORRECTED RESULT: no tag',code:'CORRECTED_RESULT_NO_TAG'}:null;return {tag:m[1].toUpperCase(),reason:(m[2]||'').trim()};};
P['CORRECTED COUNT']=s=>{const m=s.match(/^CORRECTED COUNT\s*:\s*(DEFENDER|CHALLENGER)\s+(\d+)/i);return m?{side:m[1].toUpperCase(),n:+m[2]}:(/^CORRECTED COUNT\s*:/i.test(s)?{why:'CORRECTED COUNT: no <SIDE> <n>',code:'CORRECTED_COUNT_NO_SIDE_N'}:null);};
P['CORRECTED STANDING']=s=>{const m=s.match(new RegExp('^CORRECTED STANDING\\s*:\\s*(DEFENDER|CHALLENGER)\\s+('+STAND+')','i'));return m?{side:m[1].toUpperCase(),standing:m[2].toUpperCase()}:(/^CORRECTED STANDING\s*:/i.test(s)?{why:'CORRECTED STANDING: no <SIDE> <standing>',code:'CORRECTED_STANDING_NO_SIDE_STANDING'}:null);};
P.RETRACTED=s=>{const m=s.match(new RegExp('^RETRACTED\\s*:\\s*(?:K-[A-Z]+\\d*\\s+)?'+PAIR,'i'));  return m?{pair:m[1]+' vs '+m[2],reason:s.slice(m[0].length).replace(new RegExp('^\\s*(?:'+SEP+'|:)\\s*'),'').trim()}:(/^RETRACTED\s*:/i.test(s)?{why:'RETRACTED: no pair',code:'RETRACTED_NO_PAIR'}:null);};
P['NOT PRESSED']=s=>{const m=s.match(/^NOT PRESSED\s*:\s*(.+?)(?:\s*(?:--|\u2014|\u2013)\s*(.*))?$/i);return m?{verse:m[1].trim(),reason:(m[2]||'').trim()}:null;};
P.PRESSED=s=>{if(!/^PRESSED\s*:/i.test(s))return null;const r=s.replace(/^PRESSED\s*:\s*/i,'');
 let p=r.match(new RegExp('^'+PAIR+'\\s*\\|\\s*\\[((?:CR|DR)[1-4])\\]\\s*\\|\\s*["\\u201c](.+)["\\u201d]$','i'));if(p)return {kind:'cure',sep:'|',pair:p[1]+' vs '+p[2],round:p[3].toUpperCase(),quote:p[4]};
 let m=r.match(new RegExp('^'+PAIR+'\\s*'+SEP+'\\s*'+RND+'\\s*'+SEP+'\\s*'));if(m){const q=quoteAt(r.slice(m[0].length));return {kind:'cure',pair:m[1]+' vs '+m[2],round:m[3].toUpperCase(),quote:q?q.q:null};}
 m=r.match(new RegExp('^(.+?)\\s*'+SEP+'\\s*'+RND+'\\s*'+SEP+'\\s*'));if(m){const q=quoteAt(r.slice(m[0].length));const st=q?(q.rest.match(new RegExp('^\\s*'+SEP+'\\s*(UNANSWERED|ANSWERED IN\\s*'+RND+')'))||[]):[];
  return {kind:'ledger',verse:m[1].trim(),round:m[2].toUpperCase(),quote:q?q.q:null,state:st[1]?(st[1].startsWith('UNANSWERED')?'UNANSWERED':'ANSWERED'):null,answeredIn:st[2]?st[2].toUpperCase():null};}
 return {kind:'other',text:r};};
P.STANDING=s=>{const m=s.match(new RegExp('^(DEFENSE|CHALLENGE) STANDING\\s*:\\s*('+STAND+')\\b','i'));if(!m)return /^(DEFENSE|CHALLENGE) STANDING\s*:/i.test(s)?{why:'STANDING: no standing word',code:'STANDING_NO_STANDING_WORD'}:null;
 const L=s.match(/\bL\s*=\s*(\d+)/i),c=s.match(/\bc\s*=\s*(\d+)/i);return {side:m[1].toUpperCase(),standing:m[2].toUpperCase(),L:L?+L[1]:null,c:c?+c[1]:null};};
P.CONCEDED=s=>{const m=s.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:\s*(\d+)\b/i);if(!m)return /^(CHALLENGER )?CONCEDED LINKS\s*:/i.test(s)?{why:'CONCEDED: no count',code:'CONCEDED_NO_COUNT'}:null;
 const ent=[...s.slice(m[0].length).matchAll(/premise\s+(\d+)\s+(?:is\s+)?(UNEXHIBITED|CONCEDED|VOID|SPARED)/gi)].map(x=>({premise:+x[1],state:x[2].toUpperCase()}));return {side:/^CHALLENGER/i.test(m[1])?'CHALLENGER':'DEFENDER',n:+m[2],entries:ent};};
P.CLAUSE=s=>{const m=s.match(/^CLAUSE\s*:\s*(BROKEN-1|BROKEN-2|PARTIAL-1|PARTIAL-2|PARTIAL-3|HELD-1)?/i);if(!m)return null;const g=k=>{const x=s.match(new RegExp('\\b'+k+'\\s*=\\s*(\\d+)','i'));return x?+x[1]:null;};return {tag:m[1]?m[1].toUpperCase():null,n:g('n'),w:g('w'),k:g('k')};};
P.RULING=s=>{const m=s.match(new RegExp('^RULING\\s*(?:'+SEP+'|:)\\s*(.+?)\\s*'+SEP+'\\s*(.+)$','i'));return m?{subject:m[1].trim(),grade:m[2].trim()}:(/^RULING\b/i.test(s)?{why:'RULING: no subject and grade',code:'RULING_NO_SUBJECT_AND_GRADE'}:null);};
P['OUT-OF-ROUND']=s=>{const m=s.match(/^(DEFENDER|CHALLENGER)\s*\|\s*\[?\s*((?:CR|DR)\d)\s*\]?\s*\|\s*(.*)$/i);if(!m)return null;const t=m[3].match(/\s*(?:--\s*)?(COUNTED|TOUCHES NO LINK)\b\s*(?:--\s*)?(.*)$/);
 let sen=(t?m[3].slice(0,t.index):m[3]).trim();let why=t?t[2].trim():'';if(!t){const d=sen.match(/\s+(?:--|\u2014|\u2013)\s+/);if(d){why=sen.slice(d.index+d[0].length).trim();sen=sen.slice(0,d.index).trim();}}
 return {side:m[1].toUpperCase(),round:m[2].toUpperCase(),sentence:sen,tag:t?t[1]:null,why};};
P.STATEMENT=s=>{const m=s.match(/^(STATEMENT|RESPONSE)\s*:\s*(.*)$/i);if(!m)return null;const p=m[2].split(/\s*\|\s*/);return {which:m[1].toUpperCase(),item:p.length>1?p[0]:null,text:p.length>1?p.slice(1).join(' | '):p[0]};};
P['LINK STATE']=s=>{const m=s.match(new RegExp('^(D\\d+)\\s*:?\\s*(?:--|\\u2014|\\u2013|-|:)?\\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|BROKEN|WITHDRAWN)\\b(?:\\s*'+TAG+')?'));if(!m)return null;const r=s.slice(m[0].length);  const gi=r.search(/\bGROUND\s*:/i);
 return {link:m[1],grade:m[2],ground:gi>=0?r.slice(gi).replace(/^GROUND\s*:\s*/i,'').trim():'',reason:(gi>=0?r.slice(0,gi):r).replace(new RegExp('^\\s*'+SEP+'\\s*'),'').replace(new RegExp('\\s*'+SEP+'\\s*$'),'').trim()};};
P['RULING PART']=s=>{const m=s.match(/^(CLAIM|NAMED BY|RULE|APPLIED)\s*:\s*(.*)$/i);return m?{part:m[1].toUpperCase(),text:m[2].trim()}:null;};
P['CHAIN MARK']=s=>{const m=s.match(/^(DEFENDER|CHALLENGER) CHAIN MARK\s*:\s*([A-Z][A-Z-]*)\b/i);return m?{side:m[1].toUpperCase(),mark:m[2].toUpperCase(),reason:s.slice(m[0].length).replace(new RegExp('^\\s*'+SEP+'\\s*'),'').trim()}:null;};
P['CITATION CHECK']=s=>{const m=s.match(/^(?:#+\s*)?CITATION CHECK\b\s*:?\s*(.*)$/i);return m?{text:m[1]}:null;};
P.HEADING=s=>{const m=s.match(/^#*\s*([A-Z][A-Z \-/()]{3,60}):\s*$/);return m?{heading:m[1].trim()}:null;};
P.SHORT=s=>{const m=s.match(/^SHORT\s*:\s*(.*)$/i);if(!m)return null;const p=m[1].match(new RegExp('^'+PAIR+'\\s*\\|\\s*\\[((?:CR|DR)[1-4])\\]\\s*\\|\\s*["\\u201c](.+?)["\\u201d]\\s*\\|\\s*(\\S.{9,})$','i'));
 return p?{text:m[1],pair:p[1]+' vs '+p[2],round:p[3].toUpperCase(),quote:p[4],why:p[5]}:{text:m[1]};};
P.REPLY=s=>{const m=s.match(/^(?:(SENDBACK|GATE)\s*:?\s*)?(?:ITEM\s*)?#?\s*([SG])\s*(\d+)\s*:?\s*\|\|\s*(KEEP\s*:?|(?:CHANGE(?:\s+TO)?\s*:?|RETRACTED\s*:)([\s\S]*?))\s*(?:\|\|\s*(.*))?$/i);if(!m)return null;
 const __rawA=m[4].trim();const __isRet=/^RETRACTED\s*:/i.test(__rawA);const to=__isRet?'RETRACTED: '+String(m[5]||'').trim():(m[5]!=null?m[5].trim():null);return {kind:(m[1]||(m[2].toUpperCase()==='G'?'GATE':'SENDBACK')).toUpperCase(),id:m[2].toUpperCase()+m[3],answer:/^KEEP\b/i.test(__rawA)?'KEEP':'CHANGE',to,toRow:to?readLine(to.replace(/^["\u201c]([\s\S]*)["\u201d]$/,'$1')):null,sentence:(m[6]||'').trim()};};
P.PREMISE=s=>{const t=s.replace(/^premise\s+\d+\s+ruled\s+[A-Z ]+?\s*:\s*(?=premise\b)/i,'');const m=t.match(new RegExp('^premise\\s+(\\d+)\\s*(?:is\\s+)?:?\\s*(UNEXHIBITED|CONCEDED|NOT VOID|VOID|SPARED|COUNTED)\\b(?:\\s*'+TAG+')?\\s*(?:'+SEP+'|:|,)?\\s*','i'));if(!m)return null;
 if(m[2]!==m[2].toUpperCase())return {why:'PREMISE: status word not upper case',code:'PREMISE_STATUS_NOT_UPPER_CASE'};return {premise:+m[1],status:m[2],tag:m[3]?+m[3]:null,reason:t.slice(m[0].length).trim(),engineLabel:t!==s};};
const ORDER=['REPLY','FORCED','CORRECTED RESULT','CORRECTED COUNT','CORRECTED STANDING','RETRACTED','NOT PRESSED','PRESSED','COLLISION','ANSWER CHECK','KEYSTONE','RESULT','CLAUSE','STANDING','CONCEDED','PREMISE','RULING','RULING PART','CHAIN MARK','LINK STATE','CITATION CHECK','OUT-OF-ROUND','STATEMENT','SHORT','HEADING'];
const RESTATABLE=['COLLISION','FORCED','ANSWER CHECK','KEYSTONE','STANDING','CONCEDED','RESULT','LINK STATE'];
function readLine(line){const norm=normLine(line);if(!norm)return {form:null,why:'empty',code:'EMPTY',norm};
 const rs=norm.match(/^RESTATED\s*:\s*/i);if(rs){const r=readLine(norm.slice(rs[0].length).replace(/^C(\d+)(\s+[vV][sS]\.?\s+)D(\d+)\b/,'D$3$2C$1'));  if(r.form&&RESTATABLE.includes(r.form))return {form:r.form,f:Object.assign({},r.f,{restated:true}),norm};
  if(r.form==null&&r.tried&&RESTATABLE.includes(r.tried))return Object.assign({},r,{norm});return {form:null,tried:'RESTATED',why:'RESTATED wraps no spec form',code:'NOT_A_FORM',norm};}
 for(const k of ORDER){const f=P[k](norm);if(!f)continue;if(f.code)return {form:null,tried:k,why:f.why,code:'MALFORMED_'+k.replace(/[^A-Z]+/g,'_'),detail:f.code,norm};return {form:k,f,norm};}
 {const lab=[[/^FORCED\b/i,'FORCED'],[/^D\d+\s+vs\.?\s+C\d+\b/i,'COLLISION'],[/^ANSWER CHECK\s*:/i,'ANSWER CHECK'],[/^KEYSTONE\s*:/i,'KEYSTONE']].find(([r])=>r.test(norm));
  if(lab)return {form:null,tried:lab[1],why:lab[1]+' label, line does not parse',code:'MALFORMED_'+lab[1].replace(/[^A-Z]+/g,'_'),detail:'NO_PARSE',norm};}
 return {form:null,why:'no line form',code:'NO_LINE_FORM',norm};}
function readStored(raw){return readLines(judgeText(raw).text);}
function readLines(text){return String(text==null?'':text).split('\n').map((l,i)=>{const r=readLine(l);return r.form?{n:i,form:r.form,fields:r.f,norm:r.norm}:{n:i,form:null,why:r.why,code:r.code,detail:r.detail||null,tried:r.tried||null,norm:r.norm};}).filter(r=>r.code!=='EMPTY');}
module.exports={norm:normLine,readLine,readLines,readStored,judgeText,normLine,unescapeOnce,quoteAt,FORMS:ORDER};
return module.exports;})();
/* pkgRI4 (reader item 4): the reader's FORCED fields for a line (null: no FORCED form, or RESTATED); a FORCED label test, reader first, else the old regex */
function ri4F2024(l){try{const r=__RL.readLine(String(l==null?'':l).trim());if(r&&r.form==='FORCED'&&r.f&&r.f.pair&&!r.f.restated)return r.f;}catch(e){}return null;}
function ri4IsF2024(l,re){return !!ri4F2024(l)||re.test(l);}
/* pkgRI5 (reader item 5): a line's label from the reader (null: no form, a RESTATED line, or a form with no label here); the old regex decides on null */


function ri5Rd2024(l){try{const r=__RL.readLine(String(l==null?'':l));return r&&r.form&&r.f&&!r.f.restated?r:null;}catch(e){return null;}}
/* pkgRI5 part C (reader item 5): one reader field of a line, or null when the reader reads no such form (then the old regex decides) */
function ri5Fd2024(l,form,k){const r=ri5Rd2024(l);return r&&r.form===form&&r.f[k]!=null?r.f[k]:null;}
/* pkgRI6 (reader item 6, KEYSTONE): reader-first reads; each returns the old regex's match shape, or the old regex's result when the reader reads no such form */

function ri6Col2024(l,re,grades){const r=ri5Rd2024(l);if(r&&r.form==='COLLISION'&&r.f.pair&&grades.includes(r.f.grade)){const p=String(r.f.pair).match(/^(D\d+)\s+vs\.?\s+(C\d+)$/i);if(p)return [l,p[1],p[2],r.f.grade];}return String(l==null?'':l).match(re);}
function ri6Rs2024(l,re){try{const r=__RL.readLine(String(l==null?'':l));if(r&&r.form==='COLLISION'&&r.f&&r.f.restated&&r.f.pair){const p=String(r.f.pair).match(/^(D\d+)\s+vs\.?\s+(C\d+)$/i);if(p)return p;}}catch(e){}return String(l==null?'':l).match(re);}
function __kfM(s){const l=String(s==null?'':s);const r=__RL.readLine(l);if(!r||r.form!=='FORCED'||!r.f||!r.f.pair||r.f.restated)return null;const f=r.f;const m=[l,f.pair,f.meansRound,f.means,f.answerRound,f.answer,f.fails];m.index=0;m.input=l;return m;}
const KF_LINE={test:s=>!!__kfM(s),[Symbol.match]:s=>__kfM(s),toString:()=>'KF_LINE (readLines FORCED)'};
const KF_GROUND=/\bforced\b|\bcannot\s+take\b|\bcan(?:no|')t\s+(?:take|fit|bear)\b|\bdoes\s+not\s+fit\b|\bruling\s+396\b|\b396\b/i;
const __kfLB=s=>String(s==null?'':s).replace(/\\n/g,'\n').replace(/(^|\n)[ \t]*(?:[-*\u2022>]|\d+[.)])[ \t]+/g,'$1');
const __kfIN=s=>__kfLB(s).replace(/(^|\s)\d{1,2}[.)](?=\s|$)/g,'$1');
const kfFound=(q,t)=>ciFound(__kfLB(q),__kfLB(t))||ciFound(__kfIN(q),__kfIN(t));
function knlNone2024(l){const s=String(l==null?'':l).replace(/[*_`]+/g,'').trim().replace(/^(?:[-•>]|\d+[.)])\s*/,'');const m=s.match(/^FORCED(?:\s+(?:LINES?|LINKS?))?(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(.*)$/i);if(!m)return false;let r=m[1].trim(); /* pkgKNL; rev 4 (W1 3790): the FORCED LINES / FORCED LINKS head */
 r=r.replace(/^[-–—:\s]+/,''); /* rev 4: a leading dash */
 /* rev 5 (W3 3831, W4 3829): a closing parenthesis is accepted only when the whole of it is one fixed form; anything else makes the line a checked FORCED line */
 const PAR=/^\s*(?:Commitment\s+\d+|(?:no|none|nothing|not\s+any)(?:\s+(?:of\s+the\s+)?(?:links?|lines?|collisions?|premises?))?(?:\s+(?:is|are))?(?:\s+graded)?(?:\s+(?:forced|broken|link\s+broken|graded(?:\s+(?:forced|broken))?))?)\s*\.?\s*$/i;
 for(let k=0;k<3;k++){const p=r.match(/^(.*?)\s*\(([^()]*)\)\s*\.?\s*$/);if(!p||!p[1].trim())break;if(!PAR.test(p[2]))return false;r=p[1].trim();} /* rev 4: a closing parenthesis that names no link, round or quote and only says nothing is graded */
 r=r.replace(/\s*\.\s*$/,'');
 return /^(?:none|nil|n\/a|no|nothing|zero|0)(?:\s+(?:graded|forced|links?\s+(?:is\s+|are\s+)?(?:graded\s+)?(?:graded|forced)))?$/i.test(r)
  ||/^none\s+of\s+(?:the\s+)?(?:collisions?|collision\s+(?:points?|lines?)|links?|lines?)(?:\s+(?:is|are)\s+(?:graded\s+)?forced)?$/i.test(r)
  ||/^(?:there\s+(?:are|is)\s+)?no\s+(?:forced\s+)?(?:links?|lines?|collisions?|collision\s+(?:points?|lines?))(?:\s+(?:is|are)\s+(?:graded\s+)?forced)?$/i.test(r);} /* rev 3 (W3 3576): an allow-list; rev 4 (W1 3790) adds: none of the collisions/links/lines, there are no forced links, a leading dash, a nothing-graded parenthesis, the FORCED LINES head */
function kfLines(text,R){const items=[],marks=[];const T=String(text||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');const forced=new Set();
 for(const raw of T.split('\n')){const l=raw.trim();if(!ri4IsF2024(l,/^(?:[-•]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i))continue;if(knlNone2024(l))continue; /* pkgKNL */const m=l.match(KF_LINE);
  if(!m){const id=(l.match(/D\d+\s+vs\.?\s+C\d+/i)||['FORCED'])[0].replace(/\s+vs\.?\s+/i,' vs ');items.push({rule:'K-F',side:'BOTH',link:id,line:l.slice(0,600),why:'malformed'});
   marks.push('[AUDIT v28: DEBATE RULE VIOLATION (K-F) -- '+id+': the FORCED line is not in the form FORCED: D<i> vs C<j> -- MEANS [<round>]: "<...>" -- ANSWER [<round>]: "<...>" -- FAILS: "<...>". LIVE rule: left uncured after the cure, it removes the seat. REVIEW THIS ROW.]');continue;}
  const id=m[1].replace(/\s+vs\.?\s+/i,' vs ').toUpperCase().replace('VS','vs');forced.add(id+'|'+(/^CR/i.test(m[2])?'CHALLENGER':'DEFENDER'));const bad=[];
  if(typeof R[m[2].toUpperCase()]!=='string'||!kfFound(m[3],R[m[2].toUpperCase()]))bad.push('the MEANS quotation is not in ['+m[2].toUpperCase()+']');
  if(typeof R[m[4].toUpperCase()]!=='string'||!kfFound(m[5],R[m[4].toUpperCase()]))bad.push('the ANSWER quotation is not in ['+m[4].toUpperCase()+']');
  if(typeof R[m[4].toUpperCase()]!=='string'||!kfFound(m[6],R[m[4].toUpperCase()]))bad.push('the FAILS quotation is not in ['+m[4].toUpperCase()+']');
  if(!bad.length)continue;items.push({rule:'K-F',side:'BOTH',link:id,line:l.slice(0,600),why:bad.join('; ')});
  marks.push('[AUDIT v28: DEBATE RULE VIOLATION (K-F) -- '+id+': '+bad.join('; ')+' (ruling 396: the meaning weighed is the one the debaters exhibit; the judge supplies none of its own). LIVE rule: left uncured after the cure, it removes the seat. REVIEW THIS ROW.]');}
 for(const raw of T.split('\n')){const l=raw.trim();const m=l.match(/^(?:[-•]|\d+[.)])?\s*D(\d+)\s+vs\.?\s+C(\d+)\b/i);if(!m)continue;if(!/LINK\s+BROKEN/.test(l))continue;
  const g=(l.match(/\bGROUND\s*:(.*)$/i)||[null,l])[1];if(!KF_GROUND.test(g))continue;const id='D'+m[1]+' vs C'+m[2];{const sd=(l.match(/\b(DEFENDER|CHALLENGER)\s+LINK\s+BROKEN/i)||[])[1];if(sd?forced.has(id+'|'+sd.toUpperCase()):[...forced].some(z=>z.startsWith(id+'|')))continue;}  if(items.some(x=>x.link===id))continue;
  items.push({rule:'K-F',side:'BOTH',link:id,line:l.slice(0,600),why:'no FORCED line'});
  marks.push('[AUDIT v28: DEBATE RULE VIOLATION (K-F) -- '+id+' grades a link BROKEN as forced with no FORCED line quoting the MEANS sentence, the answer and the layer that fails (ruling 396). LIVE rule: left uncured after the cure, it removes the seat. REVIEW THIS ROW.]');}
 return {items,marks};}
const KFC_REF=/((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?)\.? (\d{1,3}):(\d{1,3})(?:\s?[-–]\s?(\d{1,3}))?/g;
const KFC_CB=/(?:--|—|–)\s*CARRIED\s+BY\s*:\s*["“]([^"”]{3,}?)["”]/i;
function kfcVerse(means,rt){const refs=s=>[...String(s||'').matchAll(new RegExp(KFC_REF.source,'g'))];
 const head=refs(means).find(z=>z.index<=3);let r=head||null;
 if(!r&&typeof rt==='string'){const fm=kkjvFold(means).split(' ').slice(0,12).join(' ');
  const ls=fm?__kfLB(rt).replace(/[*_`]+/g,'').split('\n'):[];const line=ls.find(x=>{const i=x.search(/MEANS\s*:/i);return i>=0&&kkjvFold(x.slice(i)).includes(fm);})||ls.find(x=>kkjvFold(x).includes(fm))||null;
  if(line){const mi=line.search(/MEANS\s*:/i);const all=refs(line);r=(mi>=0?all.filter(z=>z.index<mi).pop():null)||all[0]||null;}}
 if(!r)return null;return {ref:r[0].replace(/\.\s/,' '),book:r[1],ch:+r[2],v1:+r[3],v2:+(r[4]||r[3])};}
function kfcText(v,rows){if(!v)return null;const parts=[];for(let n=v.v1;n<=v.v2;n++){const x=(rows||[]).find(q=>q&&q.book===v.book&&+q.chapter===v.ch&&+q.verse===n);if(!x)return null;parts.push(x.text);}return parts.join(' ');}
const KFF_Q='["“]([^"“”]{6,600})["”]';
function kffPairs(T){const out=[];const t=String(T||'');const R=new RegExp(KKJV_REF.source,'g');let m;
 while((m=R.exec(t))){const ref={book:m[1],ch:+m[2],v1:+m[3],v2:+(m[4]||m[3])};
  const after=new RegExp('^[\\s,:;(\\-–—]{0,6}(?:\\[L\\d\\]\\s*)?'+KFF_Q).exec(t.slice(R.lastIndex,R.lastIndex+700));if(after)out.push({...ref,q:after[1]});
  const before=new RegExp(KFF_Q+'[\\s,.;:]{0,3}[(\\[]?\\s*$').exec(t.slice(Math.max(0,m.index-700),m.index));if(before)out.push({...ref,q:before[1]});}
 return out;}
function kffVerse(p,rows){const parts=[];for(let n=p.v1;n<=p.v2;n++){const x=(rows||[]).find(q=>q&&q.book===p.book&&+q.chapter===p.ch&&+q.verse===n);if(!x)return null;parts.push(x.text);}return parts.join(' ');}
function kffLines(text,R,rows0){const items=[],marks=[],report=[];const T=String(text||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');let rows=rows0||null;
 for(const raw of T.split('\n')){const l=raw.trim();if(!ri4IsF2024(l,/^(?:[-•]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i))continue;const m=l.match(KF_LINE);if(!m)continue;
  const id=m[1].replace(/\s+vs\.?\s+/i,' vs ').toUpperCase().replace('VS','vs');const rk=m[4].toUpperCase();const f=krulNorm(m[6]);
  if(f.split(' ').filter(Boolean).length<4)continue;
  const rt=R&&typeof R[rk]==='string'?__kfLB(R[rk]).replace(/[*_`]+/g,''):null;if(!rt)continue;
  const hit=kffPairs(rt).filter(p=>(' '+krulNorm(p.q)+' ').includes(' '+f+' '));
  if(!hit.length)continue;if(!rows)rows=kkjvRows();let why=null,ref=null;
  for(const p of hit){const r=p.book+' '+p.ch+':'+p.v1+(p.v2!==p.v1?'-'+p.v2:'');const kt=kffVerse(p,rows);
   if(!kt){report.push('NOT CHECKED (the verse was not read this run): '+id+' FAILS "'+m[6].slice(0,120)+'" quoted in ['+rk+'] as '+r);continue;}
   if((' '+krulNorm(kkjvNoMargin(kt))+' ').includes(' '+f+' ')){ref=r;why='its FAILS quotation "'+m[6].slice(0,200)+'" is only the words of '+r+', a verse the answer quotes in ['+rk+']; it shows what the verse says, not what in the answer fails (ruling 411)';break;}}
  if(!why)continue;
  items.push({rule:'K-FF',side:'BOTH',link:id,ref,fails:m[6],why,line:'FORCED line for '+id+': '+why+'. Write the FORCED line again with FAILS: "<the answer\'s own words in ['+rk+'] that fail to show the fit, outside its verse quotations>", or RETRACTED for the link, with its reason (the round in brackets, then its words quoted or the verse it cites), and the one CORRECTED RESULT of your whole reply, or RESTATED it not graded LINK BROKEN. Your line: '+l.slice(0,600)});
  marks.push('[AUDIT v49: DEBATE RULE VIOLATION (K-FF) -- '+id+': '+why+'. TRIAL rule: answer it in the cure; it removes no seat; not counted in audit_flags.]');}
 return {items,marks,report};}
function kfcLines(text,R,rows0){const items=[],marks=[],report=[];const T=String(text||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');let rows=rows0||null;
 for(const raw of T.split('\n')){const l=raw.trim();if(!ri4IsF2024(l,/^(?:[-•]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i))continue;const m=l.match(KF_LINE);if(!m)continue;
  const id=m[1].replace(/\s+vs\.?\s+/i,' vs ').toUpperCase().replace('VS','vs');const rk=m[2].toUpperCase();const v=kfcVerse(m[3],R&&R[rk]);const cb=l.match(KFC_CB);let why=null;
  if(!cb)why='the FORCED line has no CARRIED BY: "<the words of '+(v?v.ref:'the pressed verse')+' that state its MEANS>" (W3 B7)';
  else if(kkjvFold(cb[1]).split(' ').filter(Boolean).length<3)why='its CARRIED BY quotes fewer than three words';
  else{if(!rows)rows=kkjvRows();const kt=kfcText(v,rows);
   if(!v){report.push('NOT CHECKED (the press of '+id+' names no reference the code found): CARRIED BY "'+cb[1].slice(0,120)+'"');continue;}
   if(!kt){report.push('NOT CHECKED (the verse was not read this run): '+v.ref+' CARRIED BY "'+cb[1].slice(0,120)+'"');continue;}
   if(!kkjvStands(cb[1],kt))why='its CARRIED BY words "'+cb[1].slice(0,160)+'" are not in '+v.ref+', which reads: "'+kkjvNoMargin(kt).replace(/\s+/g,' ').trim().slice(0,400)+'"';}
  if(!why)continue;
  items.push({rule:'K-FC',side:'BOTH',link:id,ref:v?v.ref:null,means:m[3],why,line:'FORCED line for '+id+': '+why+'. Write the FORCED line again with CARRIED BY: "<the words of '+(v?v.ref:'the pressed verse')+' that state the MEANS sentence, quoted from the KJV>" between FAILS and GROUND, or RETRACTED for the link, with its reason (the round in brackets, then its words quoted or the verse it cites), and the one CORRECTED RESULT of your whole reply, or RESTATED it not graded LINK BROKEN. Your line: '+l.slice(0,600)});
  marks.push('[AUDIT v48: DEBATE RULE VIOLATION (K-FC) -- '+id+': '+why+'. TRIAL rule: answer it in the cure; it removes no seat; not counted in audit_flags.]');}
 return {items,marks,report};}
const UNX_TAG=/\[?\bL([1-4])\b\]?/g;
const UNX_OTHER=/\bunanswered\b|\bno\s+answer\b|\bnot\s+answered\b|\bwithout\s+(?:\S+\s+){0,2}?answers?\b|\b(?:not|never)\s+named\b|\bNOT\s+COUNTED\b|\bnarrowed\b|\bleaves?\s+[^.;]{0,80}?\bunmet\b|\bstruck\b|\bbarred\b|\bVOID\b|\bROWS\s+GIVE\b|\bASSUMES\b|\bno\s+(?:quoted\s+)?row\s+gives\b/i;
function unxSegs(sec){const s=String(sec||'');const H=[];
 for(const h of s.matchAll(/\bPremises?\s+(\d+(?:\s*(?:,\s*(?:and|or|&)?|and|&|or)\s*\d+)*)/gi)){if(/^(?:\s*(?:[-\u2013\u2014,:]|to|through|and|or|&)\s*\d+)*\s*(?:are\s+|is\s+|were\s+|was\s+|remain(?:s)?\s+|stay(?:s)?\s+|stand(?:s)?\s*|:\s*)?\bspared\b/i.test(s.slice(h.index+h[0].length)))continue;H.push({i:h.index,ns:h[1].match(/\d+/g).map(Number)});}
 for(const h of s.matchAll(/(?:^|--|;|:|\.)\s*(\d)(?=\s+(?:UNEXHIBITED|CONCEDED|WITHDRAWN)\b)/g)){const i=h.index+h[0].length-1;if(!H.some(x=>x.i<=i&&i<x.i+12))H.push({i,ns:[+h[1]]});}
 for(const h of s.matchAll(/\bSpared\b/gi)){if(/^\s*(?:--|\u2014|\u2013|[.;,])?\s*(?:STEP|ASSUMES|ROWS\s+GIVE)\b/i.test(s.slice(h.index+h[0].length)))continue;H.push({i:h.index,ns:[]});}
 H.sort((a,b)=>a.i-b.i);return H.map((h,k)=>({ns:h.ns,seg:s.slice(h.i,k+1<H.length?H[k+1].i:s.length)})).filter(x=>x.ns.length);}
function unxNamed(s,kinds){const t=String(s||'').replace(/["“][^"”]*["”]/g,' ');const have=new Set((kinds||[]).map(k=>(String(k).match(/[1-4]/)||[''])[0]));
 const named=[...t.matchAll(UNX_TAG)].map(m=>m[1]);return {named,missing:named.filter(n=>n==='4'||!have.has(n))};}
const UNX_MW=s=>String(s||'').toLowerCase().replace(/[‘’]/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim();
const UNX_MRUN=(a0,b0,k0)=>{const a=' '+UNX_MW(a0)+' ',b=UNX_MW(b0);if(!b)return false;if(a.includes(' '+b+' '))return true;const bw=b.split(' ');const k=Math.min(k0,bw.length);for(let i=0;i+k<=bw.length;i++)if(a.includes(' '+bw.slice(i,i+k).join(' ')+' '))return true;return false;};
const UNX_MGROUND=/\b(?:meet|meets|meeting|met|answer|answers|answering|answered)\b[^.;]{0,80}?\b(?:MEANS|meaning|significance|inference|claim|claimed|press|pressed)\b/i;
function unxPresses(r){const t=String(r||'');let i=-1;for(const m of t.matchAll(/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi))i=m.index;if(i<0)return [];
 const its=t.slice(i).split(/\n(?=\s*(?:#{1,6}\s*)?\**\s*\d+[.)]\**\s)/).reduce((a,x,i,A)=>{const H=y=>/^\s*(?:#{1,6}\s*)?\**\s*\d+[.)]\**\s/.test(y)&&(a.f===null||a.f===/^\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\s*$/.test(x)&&i+1<A.length&&H(A[i+1])))a.p[a.p.length-1]+='\n'+x;return a;},{p:[],f:null}).p;const out=[]; /* ASK 626 */
 for(const x of its){const n=+x.match(/^\s*\**\s*(\d+)/)[1];const pw=x.search(/PRESSED WITH\s*:/i);if(pw<0)continue;
  for(const l of x.slice(pw).split('\n').slice(1)){const m=l.match(/^\s*[-*•]?\s*\**\s*([1-3]?\s*[A-Z][A-Za-z ]+?\s+\d+:\d+(?:[-–]\d+)?)\**\s*[\s\S]*?\s--\s*MEANS\s*:\s*([\s\S]+?)(?:\s+--\s+(?=\[L\d\]|PROVEN\b)|\s+\|\s+|$)/);
   if(!m)continue;const means=m[2].replace(/^["“]|["”]$/g,'').trim();if(UNX_MW(means).split(' ').length<3)continue;out.push({n,ref:m[1].replace(/\s+/g,' ').trim(),means});}}
 return out;}
function unxMeansGround(seg,blk,P){if(!UNX_MGROUND.test(seg))return false;const sg=String(seg).replace(/\s+/g,' ');
 return P.some(p=>{const ref=p.ref.replace(/\s+/g,'\\s+').replace(/\./g,'\\.');const hit=UNX_MRUN(sg,p.means,8)||UNX_MRUN(sg,p.means,4)||new RegExp('\\b'+ref+'\\b(?!\\s*[-–]?\\d)').test(sg);
  return hit&&!String(blk).split('\n').some(l=>UNX_MRUN(l,p.means,8));});}
const UNXA_HARD=/\b(?:not|never)\s+named\b|\bNOT\s+COUNTED\b|\bnarrowed\b|\bleaves?\s+[^.;]{0,80}?\bunmet\b|\bstruck\b|\bbarred\b|\bVOID\b|\bwithout\s+(?:\S+\s+){0,2}?answers?\b/i;
const UNXA_ASM=/\bASSUMES\b/;const UNXA_UNA=/\bunanswered\b|\bno\s+answer\b|\bnot\s+answered\b/i;
function unxaL1(blk){const t=String(blk==null?'':blk).replace(/\*\*/g,'').replace(/__/g,'');const R=[...t.matchAll(LB_REF)].map(m=>({k:m[0].replace(/\.\s/,' '),a:m.index,b:m.index+m[0].length}));
 for(const m of t.matchAll(/["“][^"”\n]{4,}?["”]|(?<=^|[\s(:])['‘][^'’\n]{4,}?['’](?=$|[\s.,;:)\]])/g)){const a=m.index,b=a+m[0].length;const aft=R.find(r=>r.a>=b&&r.a-b<=4&&/^[\s(]*$/.test(t.slice(b,r.a)));const bef=R.filter(r=>r.b<=a&&a-r.b<=80).pop();const r=aft||bef;
  if(r)return {ref:r.k,q:m[0].slice(1,-1)};}return null;}function unxaL1s(blk){const out=[];const seen=new Set();const push=(r,q)=>{if(!r||!q||seen.has(q))return;seen.add(q);out.push({ref:r,q});};const p0=unxaL1(blk);if(p0)push(p0.ref,p0.q);const ls=String(blk==null?'':blk).split('\n').filter(l=>!/^\s*[*_]*(?:\[L[24]\]|MEANS\b)/i.test(l)).join('\n').replace(/\*\*/g,'').replace(/__/g,'');const R=[...ls.matchAll(LB_REF)].map(m=>({k:m[0].replace(/\.\s/,' '),a:m.index,b:m.index+m[0].length}));for(const m of ls.matchAll(/["\u201c][^"\u201d\n]{4,}?["\u201d]|(?<=^|[\s(:])['\u2018][^'\u2019\n]{4,}?['\u2019](?=$|[\s.,;:)\]])/g)){const a=m.index,b=a+m[0].length;const aft=R.find(r=>r.a>=b&&r.a-b<=4&&/^[\s(]*$/.test(ls.slice(b,r.a)));const bef=R.filter(r=>r.b<=a&&a-r.b<=80).pop();const r=aft||bef;const q=m[0].slice(1,-1);if(r&&UNX_MW(q).split(' ').filter(Boolean).length>=6)push(r.k,q);}return out;}
const unxaHead=s=>{const m=String(s).match(/^([\s\S]*[.;)])\s*[^.;)]{0,40}$/);return m?m[1]:String(s);};
function unxaAct(cl){const f=String(cl==null?'':cl).replace(/^[\s\S]*?\bASSUMES\b\s*:?/,'').split(/--\s*ROWS\s+GIVE|\bROWS\s+GIVE\b/i)[0];
 const m=f.match(/\b(?:knew|knows?|knoweth|known|knowing|begat|begot|begets?|begotten|begetting|conceived?|conceives|conceiving)\b(?!\s*(?:of|that|as)\b)/i);return m?m[0]:'';}
function unxAcFail(TX,ref,RK){if(typeof TX!=='string'||!ref||!RK)return false;const rf=String(ref).replace(/\s+/g,'\\s+').replace(/\./g,'\\.');const re=new RegExp('^[\\s>*_-]*ANSWER\\s+CHECK\\s*:?[\\s*_]*'+rf+'(?!\\s*[-–]?\\d)(?![0-9])[\\s*_]*--\\s*\\[?\\s*'+RK+'\\s*\\]?(?![A-Za-z0-9])','i');let f=0,m=0;for(const l of TX.split('\n')){if(!re.test(l))continue;const i=l.search(/--\s*ANSWER\s*:/i);if(i<0)continue;const g=l.slice(i+2).match(/--\s*\**\s*([A-Z]{3,})\b/);if(!g)continue;if(g[1]==='MEETS')m++;else if(g[1]==='MISSES'||g[1]==='FAILS')f++;}return f>0&&m===0;} /* pkgU72 rev 2: under ruling 372 an answer the judge's own ANSWER CHECK grades MISSES or FAILS leaves the witness unanswered, so K-UNX-A path B does not ask to drop that count; the round tag must follow the reference directly, and the grade is the first capitalised word after the ANSWER label */
function unxaCheck(all,blk,k,P,TX,RK){if(all.some(z=>UNXA_HARD.test(unxaHead(z.seg))))return null;if(all.some(z=>/footing\s+borrowed\s+from\s+contested\s+Links?\s+\d/i.test(z.seg)))return null; /* pkgBFX: a borrowed-footing count is not an ASSUMES charge */if(k.length<2)return null;
 const A=all.filter(z=>UNXA_ASM.test(z.seg)),B=all.filter(z=>UNXA_UNA.test(z.seg));
 if(A.length){const cl=A.map(z=>z.seg.slice(z.seg.search(UNXA_ASM))).join(' ');const asm=unxaAct(cl);const l1=k.includes('L1')?unxaL1(blk):null;const l1s=l1?unxaL1s(blk):[];const segTxt=all.map(z=>z.seg).join(' ');const ua=!!(l1&&!l1s.some(v=>UNX_MRUN(segTxt,v.q,6)));let __af=null;if(ua&&!asm){try{__af=__af330(A.map(z=>z.seg).join(' '),unxaCheck.__side,unxaCheck.__R);}catch(e){__af=null;}if(__af&&__af.ok)unxaCheck.__afok=__af;} /* pkgAFF ASK 330 */
  if((ua&&!(__af&&__af.ok))||asm)return {a:ua?'ASSUMES':'ASM',asm,l1:l1||unxaL1(blk),seg:A[0].seg};}
 if(B.length){const BL=String(blk).split('\n');const L=BL.filter(l=>/\bMEANS\b/.test(l));
  const sub=p=>{const i=BL.findIndex(l=>/\bMEANS\b/.test(l)&&UNX_MRUN(l,p.means,8));if(i<0)return '';let e=BL.findIndex((l,x)=>x>i&&/\bMEANS\b/.test(l));return BL.slice(i,e<0?BL.length:e).join('\n');};
  for(const z of B){const sg=z.seg.replace(/\s+/g,' '),hd=sg.split(/[\[(]\s*L[1-4]\s*[\])]/i)[0],hp=P.filter(p=>{const ref=p.ref.replace(/\s+/g,'\\s+').replace(/\./g,'\\.');return new RegExp('\\b'+ref+'\\b(?!\\s*[-\u2013]?\\d)').test(hd)||UNX_MRUN(hd,p.means,8);});if(hp.some(p=>L.some(l=>UNX_MRUN(l,p.means,8))&&unxAcFail(TX,p.ref,RK)))return null;for(const p of hp){
   if(L.some(l=>UNX_MRUN(l,p.means,8))&&!unxAcFail(TX,p.ref,RK))return {a:'UNANSWERED',press:p,l1:unxaL1(sub(p))||unxaL1(blk),seg:z.seg};}}}
 return null;}
function unxLack(s,kinds){const t=String(s||'').replace(/["“][^"”]*["”]/g,' ');const have=new Set((kinds||[]).map(k=>(String(k).match(/[1-4]/)||[''])[0]));const named=[];
 for(const m of t.matchAll(/\[?\bL([1-4])\b\]?/g)){const pre=t.slice(Math.max(0,m.index-40),m.index).split(/[.;]/).pop().split(/\b(?:despite|though|although|even\s+with)\b/i).pop();const post=t.slice(m.index+m[0].length,m.index+m[0].length+60).split(/[.;]/)[0];
  const preC=pre.replace(/\b(?:no|not|never|nor|neither|without)\s+(?:(?:is|are|was|were|be|been|a|an|any|the|for|from|because\s+of|of)\s+){0,3}(?:lack(?:s|ed|ing)?|missing|absent|without|absence(?:\s+of)?)\b|\b(?:does|do|did|has|have|had)\s+(?:not|never)\s+(?:(?:a|an|any)\s+)?(?:lack(?:s|ed|ing)?|missing|absent|without)\b/gi,' ');
  const postNeg=/^\s*[\])]*\s*(?:(?!(?:L[1-4]|but|and|or|though|although|despite)\b)[A-Za-z-]+\s+){0,2}(?:layer\s+)?(?:(?:is|are|was|were)\s+)?\b(?:not|no|never)\s+(?:a\s+|an\s+)?(?:missing|absent|lacked|lacking)\b/i.test(post);
  if(/\b(?:no|not|nothing|lacks?|lacking|without|missing|absent|never|nor|neither|fails?)\b[^\[]*$/i.test(preC)||(!postNeg&&(/^\s*[\])]*\s*(?:(?!(?:L[1-4]|but|and|or|though|although|despite)\b)[A-Za-z-]+\s+){0,2}(?:layer\s+)?(?:(?:is|are)\s+)?(?:missing|absent|lacking|not\s+(?:exhibited|shown|given|present|there))\b/i.test(post)||/^[^\[]{0,30}?\b(?:does|do|did|is|are)\s+not\b|^[^\[]{0,30}?\bfails?\b/i.test(post))))named.push(m[1]);}
 return {named,missing:named.filter(n=>n==='4'||!have.has(n))};}
function bkcKeep2024(side,j,all,ua){/* pkgBKC (ASK 313, W1 6640, W2 6642, W3 6641): no K-UNX item on an ASSUMES ground when E-ASSUME holds a BOTH NOT STATED fact for the same side and premise and the judge's own ASSUMES clause shares 2 or more content words with that fact, one of them not a proper name. Reads only the Assume Check Record text and the judge's count line (Ruling 383). */try{if(!ua||!(ua.asm||ua.a==='ASSUMES'))return ua;let F=[],FA=[];try{const a=$('Assume Check Record');if(a&&a.isExecuted){FA=(((a.first().json||{}).acx||{}).facts||[]).filter(f=>f&&f.both_not_stated&&f.side===side);F=FA.filter(f=>+f.n===+j);}}catch(e){F=[];FA=[];}if(!F.length&&!FA.length)return ua; const cl=(all||[]).map(z=>[...String(z.seg||'').matchAll(/\bASSUMES\b\s*:?\s*([^]*?)(?=\s+(?:--|—|–)\s+|\bROWS\s+GIVE\b|$)/gi)].map(m=>m[1]).join(' ')).join(' ');if(!cl.trim())return ua; if(typeof acx531Same==='function')F=F.concat(FA.filter(f=>+f.n!==+j&&acx531Same(f.fact,cl))); /* ASK 531 change 5b (pkgACX): a fact under another number that the same-fact test ties to this ASSUMES clause; the word test below still applies */if(!F.length)return ua; const SW=new Set('the and that this with from into unto upon for not are was were his her its their who whom which what when where than then also only both all any one there here have has had been being of to in on at by is be it as or an a he she they them him'.split(' ')); const ws=t=>{const o=new Map();for(const m of String(t||'').replace(/[’']s\b/g,'').matchAll(/[A-Za-z]+/g)){const w=m[0].toLowerCase();if(w.length<3||SW.has(w))continue;const cap=/^[A-Z]/.test(m[0]);o.set(w,(o.get(w)||false)||cap);}return o;}; const C=ws(cl);for(const f of F){const W=ws(f.fact);const sh=[...W.keys()].filter(w=>C.has(w));if(sh.length>=2&&sh.some(w=>!W.get(w)&&!C.get(w)))return null;}return ua;}catch(e){return ua;}} function kunxLines(text,ptext){const items=[],marks=[];if(typeof text!=='string'||!(typeof ptext==='string'||(ptext&&typeof ptext==='object')))return {items,marks};let R;try{R=typeof ptext==='string'?ciRounds(ptext):ptext;}catch(e){return {items,marks};}
 for(const side of ['DEFENDER','CHALLENGER']){const rk=side==='CHALLENGER'?'DR3':'CR3';const sec=ciCountSection(text,side);if(!sec||typeof R[rk]!=='string')continue;
  const n0=+((sec.match(/:\s*(\d+)/)||[])[1]||0);const lab=side==='DEFENDER'?'CONCEDED LINKS':'CHALLENGER CONCEDED LINKS';if(!(n0>=1))continue;
  const SG=unxSegs(sec);const PR=unxPresses(side==='CHALLENGER'?R.CR3:R.DR3);const segsOf=j=>SG.filter(s=>s.ns.includes(j));
  for(const s of SG){if(!/\bUNEXHIBITED\b/.test(s.seg)||/\b(?:not|never|no\s+longer)\s+UNEXHIBITED\b/i.test(s.seg))continue;
   for(const j of s.ns){if(!bfx544Block(R[rk],j)){let mx=0;for(let q=1;q<j;q++)if(bfx544Block(R[rk],q))mx=q; /* pkgBFX */if(mx&&j>mx){if(typeof acx531R2Charge==='function'&&acx531R2Charge(side,j))continue; /* ASK 531 change 5a (pkgACX): a round 2 charge numbered 91 and up is in the list */const id=side+' premise '+j;if(!items.some(x=>x.link===id)){const why='counted UNEXHIBITED in '+lab+' as premise '+j+', but the list against the '+side.toLowerCase()+' has premises 1 to '+mx+' (pkgBFX, ASK 266)';items.push({rule:'K-UNX',a:'RANGE',side,link:id,premise:j,kinds:[],conc:n0,l1:'',l1ref:'',press:'',why,line:id+': '+why+'. Write a CHANGE TO for the '+lab+' line that gives each counted premise its number in the list (1 to '+mx+'), or write a CORRECTED COUNT for '+lab+' without this premise. A KEEP does not cure it. Your count: '+s.seg.replace(/\s+/g,' ').trim().slice(0,400)});marks.push('[AUDIT v49: DEBATE RULE VIOLATION (K-UNX) -- '+id+': '+why+'. TRIAL rule: answer it in the cure; it removes no seat; not counted in audit_flags.]');}continue;}}const all=segsOf(j);if(all.some(z=>UNX_OTHER.test(z.seg))){const bk=lbBlockText(R[rk],j);unxaCheck.__side=side;unxaCheck.__R=R;unxaCheck.__afok=null;const ua=bkcKeep2024(side,j,all,bk?unxaCheck(all,bk,lbFoot(bk,true),PR.filter(p=>p.n===j),text,rk):null); /* pkgBKC */if(!ua&&unxaCheck.__afok){marks.push('[AUDIT v55: ASSUMED FACT FORM PASSED (ASK 330, ruling 460) -- '+side+' premise '+j+': '+unxaCheck.__afok.why+'; no K-UNX item; the count stands. Whether the side laid out a chain to that fact is left to the judge\'s reading; code does not test it. Record-only; not counted in audit_flags.]');} /* pkgAFF */
    if(ua){const id=side+' premise '+j;if(!items.some(x=>x.link===id)){const k=lbFoot(bk,true);const L1=ua.l1?ua.l1.ref+' "'+ua.l1.q.slice(0,160)+'"':'';
     const why=(ua.asm?'counted UNEXHIBITED in '+lab+' on an ASSUMES ground that names an act the link infers ("'+ua.asm+'"); an inferred act, such as a begetting or a knowing, is never an ASSUMES'+(ua.a==='ASM'?'':'; and it is '):'')+(ua.a==='ASM'?'':ua.a==='ASSUMES'?'counted UNEXHIBITED in '+lab+' on an ASSUMES ground, but its ['+rk+'] block exhibits '+k.join(' and ')+' and the ASSUMES clause does not quote the block\'s [L1] '+L1
      :'counted UNEXHIBITED in '+lab+' as unanswered, but its ['+rk+'] block quotes the MEANS of the press '+ua.press.ref+' under a MEANS line and answers it with '+k.join(' and '));
     items.push({rule:'K-UNX',a:ua.a,asm:ua.asm||'',side,link:id,premise:j,kinds:k,conc:n0,l1:ua.l1?ua.l1.q:'',l1ref:ua.l1?ua.l1.ref:'',press:ua.press?ua.press.ref:'',why,line:id+': '+why+'. Quote the block\'s [L1]'+(L1?' ('+L1+')':'')+(ua.a==='UNANSWERED'?' answering that press':'')+' in a STATEMENT for this item and name the layer the block lacks ("[L1]", "[L2]", "[L3]" or "[L4]", one the block does not exhibit; a failure of fit is not a missing layer), or write a CORRECTED COUNT for '+lab+' without this premise and grade its fit at the collision (a FORCED line, ruling 411). Write that grade as the pair\'s own line under COLLISION POINTS, in place of the pair\'s earlier line, never inside the CONCEDED LINKS line. A KEEP does not cure it. Your count: '+ua.seg.replace(/\s+/g,' ').trim().slice(0,400)});
     if(ua.asm){const it=items[items.length-1];it.line=id+': '+why+'. In a STATEMENT for this item write ASSUMES: <the given fact the step takes for granted, not what the link infers>'+(ua.a==='ASSUMES'?' and quote the block\'s [L1]'+(L1?' ('+L1+')':'')+', naming what that verse lacks for the step':'')+'; or write a CORRECTED COUNT for '+lab+' without this premise and grade its fit at the collision (a FORCED line, ruling 411). Write that grade as the pair\'s own line under COLLISION POINTS, in place of the pair\'s earlier line, never inside the CONCEDED LINKS line. A KEEP does not cure it. Your count: '+ua.seg.replace(/\s+/g,' ').trim().slice(0,400);}
     marks.push('[AUDIT v49: DEBATE RULE VIOLATION (K-UNX) -- '+id+': '+why+'. TRIAL rule: answer it in the cure; it removes no seat; not counted in audit_flags.]');}}
    if(!ua&&bk){const kk=lbFoot(bk,true);/* pkgKGA (ASK 323, a2): [Ln] tokens inside an ASSUMES clause are not read as a named missing layer here; the clause runs from ASSUMES to " -- ", ROWS GIVE or the end (as pkgBKC reads it). Other unxLack callers are unchanged. */ const __kga=s=>String(s).replace(/\bASSUMES\b[^]*?(?=\s+(?:--|—|–)\s+|\bROWS\s+GIVE\b|$)/g,m=>m.replace(/\[L[1-4]\]/g,''));const nl=all.map(z=>unxLack(__kga(z.seg),kk));const nm=[...new Set([].concat(...nl.map(r=>r.named)))].sort();
     if(kk.length>=2&&nm.length&&nl.every(r=>!r.missing.length)){const id=side+' premise '+j;if(!items.some(x=>x.link===id)){const z0=all[0];
      const why='counted UNEXHIBITED in '+lab+' saying the block lacks '+nm.map(n=>'[L'+n+']').join(' and ')+', but its ['+rk+'] block exhibits '+kk.join(' and ')+'; the count names no layer the block lacks';
      items.push({rule:'K-UNX',side,link:id,premise:j,kinds:kk,conc:n0,lack:nm,why,line:id+': '+why+'. Name the missing layer in a STATEMENT for this item ("[L1]", "[L2]", "[L3]" or "[L4]", one the block does not exhibit); or, if the step takes for granted a fact no row in the rounds gives, write the assumed-fact form (ruling 460), three parts in this order, each separated by " -- " (a space, two hyphens, a space): STEP: "<the step\'s words, quoted exactly from the '+side.toLowerCase()+'\'s own rounds>" -- ASSUMES: <one given fact> -- ROWS GIVE: <book chapter:verse> "<that verse\'s own words, quoted>". The ASSUMES must be one fact, not a contested conclusion or an inferred act, and each ROWS GIVE verse must be one cited in the rounds; or write a CORRECTED COUNT for '+lab+' without this premise and grade its fit at the collision (a FORCED line, ruling 411). Write that grade as the pair\'s own line under COLLISION POINTS, in place of the pair\'s earlier line, never inside the CONCEDED LINKS line. Your count: '+z0.seg.replace(/\s+/g,' ').trim().slice(0,400)});
      marks.push('[AUDIT v49: DEBATE RULE VIOLATION (K-UNX) -- '+id+': '+why+'. TRIAL rule: answer it in the cure; it removes no seat; not counted in audit_flags.]');}}}
    continue;}const blk=lbBlockText(R[rk],j);if(!blk)continue;const k=lbFoot(blk,true);if(k.length<2)continue;if(all.some(z=>unxMeansGround(z.seg,blk,PR.filter(p=>p.n===j))))continue;if(all.some(z=>unxNamed(z.seg,k).missing.length))continue;
    const id=side+' premise '+j;if(items.some(x=>x.link===id))continue;if([...PR,...unxPresses(side==='CHALLENGER'?R.CR2:R.DR2)].filter(p=>p.n===j).some(p=>unxAcFail(text,p.ref,rk)||unxAcFail(text,p.ref,rk.slice(0,2)+'[2-4]')))continue;/* ASK 520: a press of this premise (pressed in round 2 or round 3) the judge's own ANSWER CHECK grades MISSES or FAILS leaves the witness unanswered (ruling 372), so Commitment 5 counts it; no K-UNX item. ASK 542: or any of the side's round 2 to 4 tags */const why='counted UNEXHIBITED in '+lab+', but its ['+rk+'] block exhibits '+k.join(' and ')+' and the count names no layer the block lacks';
    items.push({rule:'K-UNX',side,link:id,premise:j,kinds:k,conc:n0,why,line:id+': '+why+'. Name the missing layer in a STATEMENT for this item ("[L1]", "[L2]", "[L3]" or "[L4]", one the block does not exhibit); or, if the step takes for granted a fact no row in the rounds gives, write the assumed-fact form (ruling 460), three parts in this order, each separated by " -- " (a space, two hyphens, a space): STEP: "<the step\'s words, quoted exactly from the '+side.toLowerCase()+'\'s own rounds>" -- ASSUMES: <one given fact> -- ROWS GIVE: <book chapter:verse> "<that verse\'s own words, quoted>". The ASSUMES must be one fact, not a contested conclusion or an inferred act, and each ROWS GIVE verse must be one cited in the rounds; or write a CORRECTED COUNT for '+lab+' without this premise and grade its fit at the collision (a FORCED line, ruling 411). Write that grade as the pair\'s own line under COLLISION POINTS, in place of the pair\'s earlier line, never inside the CONCEDED LINKS line. Your count: '+s.seg.replace(/\s+/g,' ').trim().slice(0,400)});
    marks.push('[AUDIT v49: DEBATE RULE VIOLATION (K-UNX) -- '+id+': '+why+'. TRIAL rule: answer it in the cure; it removes no seat; not counted in audit_flags.]');}}}
 return {items,marks};}
const KR_LINE=/^\s*(?:[-•]|\d+[.)])?\s*REFERENCE\s*:\s*(.+?)\s*(?:--|—|–)\s*\[?\s*((?:CR|DR)[1-4])\s*\]?\s*(?:--|—|–)\s*(CONFIRMED|NOT CONFIRMED)\s*(?:--|—|–)\s*["“](.+?)["”]\s*\/\s*["“](.+?)["”]\s*\.?\s*$/i;
function krLines(text,R){const items=[],marks=[];const T=String(text||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');const lines=T.split('\n').map(x=>x.trim()).filter(l=>/^(?:[-•]|\d+[.)])?\s*REFERENCE\s*:/i.test(l));
 for(const side of ['DEFENDER','CHALLENGER']){const PL=pwList(R,side);if(!PL)continue;
  for(const p of PL)for(const v of (p.cls||[]).filter(c=>c.cls==='PROVEN BY REFERENCE')){const id=side+' premise '+p.n;if(items.some(y=>y.link===id))continue;const own=lines.filter(l=>ciKeys(l).has(v.key));
   if(!own.length){items.push({rule:'K-R',side,link:id,key:v.key,premise:p.n,line:'premise '+p.n+': '+v.key+' is PROVEN BY REFERENCE (PROVEN IN ['+v.round+']) and has no REFERENCE line',means:v.means,round:v.round,why:'no REFERENCE line'});
    marks.push('[AUDIT v28: DEBATE RULE VIOLATION (K-R) -- '+id+': '+v.key+' is proven by reference to ['+v.round+'] and the seat wrote no REFERENCE line confirming or refusing the meaning (ruling 399). TRIAL rule: answer it in the cure; it removes no seat. REVIEW THIS ROW.]');continue;}
   const m=own[0].match(KR_LINE);const bad=[];
   if(!m)bad.push('the REFERENCE line is not in the form REFERENCE: <press> -- [<round>] -- CONFIRMED | NOT CONFIRMED -- "<block meaning>" / "<MEANS sentence>"');
   else{const rk=m[2].toUpperCase();if(rk!==v.round)bad.push('it names ['+rk+'], the press names ['+v.round+']');if(typeof R[rk]!=='string'||!ciFound(m[4],R[rk]))bad.push('its first quotation is not in ['+rk+']');if(!v.means||!ciFound(m[5],v.means))bad.push('its second quotation is not the press\'s MEANS sentence');}
   if(!bad.length)continue;items.push({rule:'K-R',side,link:id,key:v.key,premise:p.n,line:own[0].slice(0,600),means:v.means,round:v.round,why:bad.join('; ')});
   marks.push('[AUDIT v28: DEBATE RULE VIOLATION (K-R) -- '+id+': '+v.key+': '+bad.join('; ')+'. TRIAL rule: answer it in the cure; it removes no seat. REVIEW THIS ROW.]');}}
 return {items,marks};}
/* ASK 533 (W1 plan rev 1, W2 PASS 10763): K-GLS, a judge's [L2] gloss on a collision line held to the 1611 KJV's renderings of its number. TRIAL, list only: it voids nothing and sets no count; silence does not count (enfSilent). */ function kl2gLines(text,REN0){const items=[],marks=[];let REN=REN0||null;if(!REN){try{if(typeof $==='function'){const __n=$('L2 Count Plan');if(__n&&__n.isExecuted){const e=__n.first().json.e340;REN=e&&e.ren&&typeof e.ren==='object'?e.ren:null;}}}catch(e){REN=null;}} const T=String(text||'').replace(/\\n/g,'\n');const LN=T.split('\n').filter(l=>/\[L2\]/.test(l)&&/^\s*(?:[-•]|\d+[.)])?\s*[*_]*\s*D\d+\s+vs\.?\s+C\d+/i.test(l));if(!LN.length)return {items,marks}; const F=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');const FW=new Set('a an the of to in on at by for from with into upon unto out up down over under was were is are be been being he she it they him her his its their one oneself self also therefore and or as that which who whom whose this these those own not no'.split(' ')); const forms=p=>{const o=new Set([p]);const ws=p.split(' ');const l=ws.pop();const pre=ws.length?ws.join(' ')+' ':'';for(const v of [l+'s',l+'es',l.replace(/y$/,'ies'),l.replace(/ies$/,'y'),l.replace(/es$/,''),l.replace(/s$/,''),/^.{2,}[^e]e$/.test(l)?l+'d':'',l+'ed',/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(l)?l+l.slice(-1)+'ed':'',l.replace(/y$/,'ied'),l.replace(/ied$/,'y'),/^.{3,}ed$/.test(l)?l.replace(/ed$/,''):'',/^.{2,}[^e]ed$/.test(l)?l.replace(/d$/,''):'',l.replace(/([^aeiou])\1ed$/,'$1')])if(v)o.add(pre+v);return [...o];}; let gl=0,pc=0,nr=0; for(const l of LN){const id=((l.match(/D\d+\s+vs\.?\s+C\d+/i)||[''])[0]).replace(/\s+vs\.?\s+/i,' vs ');if(!id)continue;const bad=[]; for(const m of l.matchAll(/\[L2\]([^|\[(]{0,60}?)\(\s*([GH])0*(\d{1,5})\s*,\s*([^)]{1,200})\)/g)){gl++;const num=m[2].toUpperCase()+m[3];const R0=REN?REN[num]:null;if(!R0||!Array.isArray(R0.w)){nr++;continue;}const W=new Set(R0.w),PH=new Set(R0.ph||[]);const own=F(m[1].replace(/[*_`"“”]/g,''));const lt=String(R0.lt||''); for(const raw of m[4].split(/[,;]/)){const part=raw.replace(/["“”‘’*_`]/g,'').replace(/\s+/g,' ').trim().toLowerCase();if(!part)continue;const fp=F(part),fq=fp.replace(/^h[ae]/,'');if(fp===own||fq===own||(lt&&(fp===lt||fq===lt)))continue;const cw=part.split(/[^a-z'-]+/).filter(w=>w&&!FW.has(w));if(!cw.length)continue;pc++; const hit=forms(part).some(f=>f.includes(' ')?PH.has(f):W.has(f))||cw.some(w=>forms(w).some(f=>W.has(f)));if(hit)continue;const g=String(R0.lg||'').toLowerCase();const lex=!!g&&cw.every(w=>new RegExp('\\b'+w.replace(/[^a-z']/g,'')+'\\b').test(g));bad.push({num,part,lex});}} if(!bad.length)continue; let it=items.find(x=>x.link===id);if(!it){it={rule:'K-GLS',side:'BOTH',link:id,src:l.trim().slice(0,600),bad:[],ren:{}};items.push(it);} for(const b of bad){if(!it.bad.some(y=>y.num===b.num&&y.part===b.part))it.bad.push(b);if(!it.ren[b.num])it.ren[b.num]=REN[b.num];}} for(const it of items){const nums=[...new Set(it.bad.map(b=>b.num))];const rw=n=>{const w=it.ren[n].w;return w.slice(0,24).join(', ')+(w.length>24?' and '+(w.length-24)+' more':'');}; it.why=it.bad.map(b=>"the [L2] gloss '"+b.part+"' for "+b.num+' is not a KJV rendering of '+b.num+(b.lex?' (LEXICON WORDING: the lexicon gloss holds it)':'')).join('; ')+'; '+nums.map(n=>'the 1611 KJV renders '+n+': '+rw(n)).join('; '); it.line=it.src+' -- '+it.why+'. Grade this line on the KJV renderings of '+nums.join(' and ')+' read with the verses the line cites: RESTATE the line with its [L2] in those renderings, or RETRACT it. This item voids nothing and sets no count.';delete it.src;delete it.bad;} if(gl&&REN0==null)marks.push('[AUDIT v66: [L2] GLOSS NOT A KJV RENDERING (K-GLS; TRIAL, list only) -- '+gl+' [L2] glosses read on collision lines; '+pc+' parts checked; '+items.length+' items raised'+(items.length?' ('+items.map(x=>x.link).join(', ')+')':'')+'; '+nr+' NOT READ (no KJV renderings read for the number this run)'+(REN?'':'; the renderings export was not found')+']'); return {items,marks};} function kl2Lines(text,L2D){const items=[],marks=[];if(!L2D||!Array.isArray(L2D.ow)||typeof L2C==='undefined')return {items,marks};
 const T=String(text||'').replace(/\\n/g,'\n');const rounds=[];T.split('\n').forEach((l,i)=>{if(/\[L2\]/.test(l)&&/^\s*(?:[-•]|\d+[.)])?\s*[*_]*\s*D\d+\s+vs\.?\s+C\d+/i.test(l))rounds.push(['JUDGE','line '+(i+1),l]);});
 if(!rounds.length)return {items,marks};const R=L2C.check(L2C.tags(rounds),L2D.ow,L2D.lex,L2D.read);
 for(const t of R){if(t.status!=='NOT COUNTED')continue;const id=(t.seg.match(/D\d+\s+vs\.?\s+C\d+/i)||[null])[0]||(rounds.find(r=>r[1]===t.round)[2].match(/D\d+\s+vs\.?\s+C\d+/i)||['L2'])[0];const lk=String(id).replace(/\s+vs\.?\s+/i,' vs ');
  if(items.some(x=>x.link===lk))continue;items.push({rule:'K-L2',side:'BOTH',link:lk,line:rounds.find(r=>r[1]===t.round)[2].trim().slice(0,600),why:t.why});
  marks.push('[AUDIT v28: DEBATE RULE VIOLATION (K-L2) -- '+lk+': an [L2] of the seat\'s own ground is NOT COUNTED ('+t.why.replace(/[\[\]]/g,'')+'); a NOT COUNTED [L2] voids that ground. TRIAL rule: answer it in the cure; it removes no seat. REVIEW THIS ROW.]');}
 return {items,marks};}
let raw=$input.first().json?.choices?.[0]?.message?.content||'UNKNOWN';const raw0=raw;const prev=$('Build Independent Verdict').first().json;
/* pkgRI2 (reader item 2): the verdict's own lines are read by the shared reader first; each old regex below runs only where the reader reads no line of that form. */
const __ivR=(()=>{const o=[];try{for(const l0 of String(raw0).split('\n')){const l=l0.replace(/^[ \t]*LINE[ \t]+\d+[ \t]*,?[ \t]*EXACTLY[ \t]*:[ \t]*/i,'');const r=__RL.readLine(l);if(r&&r.form&&!(r.f&&r.f.restated))o.push({form:r.form,f:r.f||{},line:l0});}}catch(e){}return o;})();
const __ivF=(form,pred)=>__ivR.find(x=>x.form===form&&(!pred||pred(x.f)))||null;
const D='[\\s‐-―−-]';
const upper=raw.toUpperCase().replace(/[*_`]+/g,'').replace(/(^|\n)[ \t]*LINE[ \t]+\d+[ \t]*,?[ \t]*EXACTLY[ \t]*:[ \t]*/g,'$1');
const upperV=upper.replace(/(^|\n)[ \t]*CLAUSE[^\n]*/g,'$1XCLAUSELINEX');const head=upperV.slice(0,200);const pos=(w)=>{const m=head.match(new RegExp('\\b'+w+'\\b'));return m?m.index:Infinity;};const pB=pos('BROKEN'),pP=pos('PARTIAL'),pH=pos('HELD');let verdict;if(raw==='UNKNOWN'){verdict='UNKNOWN';}else if(pB!==Infinity||pP!==Infinity||pH!==Infinity){verdict=(pB<=pP&&pB<=pH)?'BROKEN':(pP<=pH)?'PARTIAL':'HELD';}else{const vm=upperV.match(new RegExp('VERDICT[\\s:'+D.slice(3,-1)+']*\\b(HELD|PARTIAL|BROKEN)\\b'));verdict=vm?vm[1]:'UNKNOWN';}
if(verdict==='UNKNOWN'){raw+='\n\n[EXTRACTOR v3: NO PARSEABLE VERDICT - verdict_tag=UNKNOWN (fail-closed). REVIEW THIS ROW.]';}
if($input.first().json?.choices?.[0]?.finish_reason==='length'){raw+='\n\n[TRUNCATED: finish_reason=length -- raise max_tokens. REVIEW THIS ROW.]';}
const STAND='(SELF'+D+'SUPPORTED|PROP'+D+'DEPENDENT|COLLAPSED)';const SEP='[\\s:'+D.slice(3,-1)+']*?';
const norm=(s)=>s.replace(/[\s‐-―−]/,'-');
const anchStand=(label)=>{const l=upper.match(new RegExp('(^|\\n)[ \\t]*'+label+'\\s+STANDING'+SEP+STAND));if(l)return{v:norm(l[2]),fb:false};const a=upper.match(new RegExp(label+'\\s+STANDING'+SEP+STAND));return a?{v:norm(a[1]),fb:true}:{v:'UNGRADED',fb:false};};const dsR=anchStand('DEFENSE');let defense_standing=dsR.v;if(dsR.fb){raw+='\n\n[EXTRACTOR v14: DEFENSE STANDING TAKEN FROM PROSE, NO LINE-ANCHORED LABEL. REVIEW THIS ROW.]';}
const upperD=upper.replace(/CHALLENGER\s+CONCEDED\s+LINKS/g,'XCHALLENGERCONCEDEDLINKSX');const clLine=upperD.match(new RegExp('(^|\\n)[ \\t]*CONCEDED\\s+LINKS'+SEP+'([0-9]+)'));const clAny=upperD.match(new RegExp('CONCEDED\\s+LINKS'+SEP+'([0-9]+)'));const __cD=__ivF('CONCEDED',f=>f.side==='DEFENDER'&&Number.isInteger(f.n));let conceded_links=__cD?__cD.f.n:(clLine?parseInt(clLine[2],10):(clAny?parseInt(clAny[1],10):null));const clFellBack=(!__cD&&!clLine&&!!clAny); /* pkgRI2 */
if(defense_standing==='UNGRADED'){raw+='\n\n[EXTRACTOR: NO DEFENSE STANDING LINE FOUND - defense_standing=UNGRADED. REVIEW THIS ROW.]';}
if(defense_standing!=='UNGRADED'&&conceded_links===null){raw+='\n\n[EXTRACTOR: DEFENSE STANDING PRESENT BUT NO CONCEDED LINKS INTEGER - conceded_links=null. REVIEW THIS ROW.]';}
const csR=anchStand('CHALLENGE');let challenge_standing=csR.v;if(csR.fb){raw+='\n\n[EXTRACTOR v14: CHALLENGE STANDING TAKEN FROM PROSE, NO LINE-ANCHORED LABEL. REVIEW THIS ROW.]';}
const cclLine=upper.match(new RegExp('(^|\\n)[ \\t]*CHALLENGER\\s+CONCEDED\\s+LINKS'+SEP+'([0-9]+)'));const cclAny=upper.match(new RegExp('CHALLENGER\\s+CONCEDED\\s+LINKS'+SEP+'([0-9]+)'));const __cC=__ivF('CONCEDED',f=>f.side==='CHALLENGER'&&Number.isInteger(f.n));let challenger_conceded_links=__cC?__cC.f.n:(cclLine?parseInt(cclLine[2],10):(cclAny?parseInt(cclAny[1],10):null));const cclFellBack=(!__cC&&!cclLine&&!!cclAny); /* pkgRI2 */
if(challenge_standing==='UNGRADED'){raw+='\n\n[EXTRACTOR: NO CHALLENGE STANDING LINE FOUND - challenge_standing=UNGRADED. REVIEW THIS ROW.]';}
if(challenge_standing!=='UNGRADED'&&challenger_conceded_links===null){raw+='\n\n[EXTRACTOR: CHALLENGE STANDING PRESENT BUT NO CHALLENGER CONCEDED LINKS INTEGER - challenger_conceded_links=null. REVIEW THIS ROW.]';}
if(clFellBack){raw+='\n\n[EXTRACTOR v7: CONCEDED LINKS INTEGER TAKEN FROM MID-SENTENCE PROSE, NO LINE-ANCHORED LABEL FOUND. REVIEW THIS ROW.]';}
const K3=(()=>{const g=(label,given)=>{if(given==='UNGRADED')return null;const m=upper.match(new RegExp('(^|\\n)[ \\t]*'+label+'\\s+STANDING'+SEP+STAND+'([^\\n]*)'))||upper.match(new RegExp(label+'\\s+STANDING'+SEP+STAND+'([^\\n]*)'));if(!m)return null;
  const q=m[m.length-1].match(/^[\s:,;.(‐-―−-]*L\s*=\s*([0-9]+)[\s,;]*C\s*=\s*([0-9]+)(?![0-9])/);if(!q)return null;const L=parseInt(q[1],10),c=parseInt(q[2],10);const calc=(2*c>L)?'COLLAPSED':'not COLLAPSED';
  return ((given==='COLLAPSED')!==(2*c>L))?{given,L,c,calc}:null;};return {d:g('DEFENSE',defense_standing),c:g('CHALLENGE',challenge_standing)};})();
if(K3.d){raw+='\n\n[EXTRACTOR v18: STANDING COUNT -- DEFENSE STANDING '+K3.d.given+' but L='+K3.d.L+' c='+K3.d.c+' gives '+K3.d.calc+'. REVIEW THIS ROW.]';}
if(K3.c){raw+='\n\n[EXTRACTOR v18: STANDING COUNT -- CHALLENGE STANDING '+K3.c.given+' but L='+K3.c.L+' c='+K3.c.c+' gives '+K3.c.calc+'. REVIEW THIS ROW.]';}
if(cclFellBack){raw+='\n\n[EXTRACTOR v7: CHALLENGER CONCEDED LINKS INTEGER TAKEN FROM MID-SENTENCE PROSE, NO LINE-ANCHORED LABEL FOUND. REVIEW THIS ROW.]';}
const clauseLineM=upper.match(new RegExp('(^|\\n)([ \\t]*CLAUSE'+SEP+'(?:BROKEN-1|BROKEN-2|PARTIAL-1|PARTIAL-2|HELD-1)[^\\n]*)'));
const clauseLine=clauseLineM?clauseLineM[2]:null;
const clauseM=clauseLine?clauseLine.match(new RegExp('CLAUSE'+SEP+'(BROKEN-1|BROKEN-2|PARTIAL-1|PARTIAL-2|HELD-1)')):null;
const clause=clauseM?clauseM[1]:null;const fam=clause?clause.split('-')[0]:null;
const NWK=/N\s*=\s*([0-9]+)\s+W\s*=\s*([0-9]+)\s+K\s*=\s*([0-9]+)/;
let nwk=clauseLine?clauseLine.match(NWK):null;let nwkFellBack=false;
if(!nwk){const a=upper.match(NWK);if(a){nwk=a;nwkFellBack=true;}}
const n=nwk?parseInt(nwk[1],10):null,w=nwk?parseInt(nwk[2],10):null,k=nwk?parseInt(nwk[3],10):null;
if(nwkFellBack){raw+='\n\n[EXTRACTOR v14: n/w/k TAKEN FROM PROSE, NOT FROM THE CLAUSE LINE. REVIEW THIS ROW.]';}
const resultM=upper.match(new RegExp('(^|\\n)[ \\t]*RESULT'+SEP+'(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)'));
const verdict_result=resultM?resultM[2]:null;
const collisionsPresent=/(^|\n)[ \t]*COLLISION POINTS/.test(upper);
const collLines=upper.split('\n').filter(L=>/^[ \t]*(?:[-•]|\d+[.)])?[ \t]*D\d+\s+VS\.?\s+C\d+\b/.test(L)||/^[ \t]*COLLISION POINTS[ \t]*:?[ \t]*(?:[-•]|\d+[.)])?[ \t]*D\d+\s+VS\.?\s+C\d+\b/.test(L));
const colSec=(()=>{const L=upper.split('\n');const i=L.findIndex(x=>/^[ \t]*(?:#+[ \t]*|[-•][ \t]*)?COLLISION POINTS\b/.test(x));if(i<0)return null;const out=[];const f=L[i].replace(/^[ \t]*(?:#+[ \t]*|[-•][ \t]*)?COLLISION POINTS[ \t]*:?/,'');if(f.trim())out.push(f);for(let j=i+1;j<L.length;j++){const x=L[j];if(/^[ \t]*(?:#+[ \t]*|[-•][ \t]*)?(CITATION CHECK|OUT-OF-ROUND CONCESSIONS|CHALLENGER CHAIN MARK|KEYSTONE|CLAUSE|RESULT|DEFENSE STANDING|CHALLENGE STANDING|CONCEDED LINKS|CHALLENGER CONCEDED LINKS|LINK AUDIT)\b/.test(x))break;if(/^[ \t]*\[(EXTRACTOR|REVIEW|TRUNCATED|AUDIT)/.test(x))break;out.push(x);}return out;})();
const colMap={};const colUnparsed=[];const colOff=[];  let chBroken=0;const colWB=new Set();
if(colSec){for(const x0 of colSec){const x=x0.trim();if(!x)continue;{let __r=null;try{__r=__RL.readLine(x);}catch(e){__r=null;}const __g=(__r&&__r.f&&!__r.f.restated&&(__r.form==='COLLISION'||__r.form==='LINK STATE'))?String(__r.f.grade||''):'';const __id=__g?+((String(__r.form==='COLLISION'?__r.f.pair:__r.f.link).match(/^D(\d+)\b/)||[])[1]):NaN; /* pkgRI2: the shared reader first; the old read below takes a line it refuses */
  if(__id>0&&/^(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)$/.test(__g)){if(/WITHDRAWN AFTER AN UNANSWERED WITNESS/.test(x))colWB.add(__id);if(__g==='CHALLENGER LINK BROKEN')chBroken++;(colMap[__id]=colMap[__id]||[]).push(__g);continue;}}const m=x.match(/^(?:[-•]|\d+[.)])?\s*D(\d+)\b\s*:?\s*(?:D\1\b\s*)?(.*)$/);if(!m){ if(/^(?:[-•*]|\d+[.)])?\s*\**\s*[DC]\d+\b/.test(x))colUnparsed.push(x.slice(0,60));continue;}const rest=m[2];if(/WITHDRAWN AFTER AN UNANSWERED WITNESS/.test(rest))colWB.add(+m[1]);let st=null;if(/^VS\.?\s/.test(rest)){const g=rest.match(/(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|DEFENDER LINK STANDS)/);st=g?g[1]:null;if(st==='DEFENDER LINK STANDS'){st='STANDS';colOff.push(+m[1]);}  }else{const g=rest.match(/^(WITHDRAWN|STANDS)\b/);st=g?g[1]:null;}if(!st){colUnparsed.push(x.slice(0,60));continue;}if(st==='CHALLENGER LINK BROKEN')chBroken++;(colMap[+m[1]]=colMap[+m[1]]||[]).push(st);}}
const colState=(i)=>{const a=colMap[i];if(!a)return null;const w=a.includes('WITHDRAWN'),b=a.includes('DEFENDER LINK BROKEN');return (w&&b)?'CONFLICT':w?'WITHDRAWN':b?'BROKEN':'STANDS';};
const colIds=Object.keys(colMap).map(Number).sort((a,b)=>a-b);
const dw=colIds.filter(i=>colState(i)==='WITHDRAWN'||colWB.has(i)).length;  const dk=colIds.filter(i=>colState(i)==='BROKEN').length;
const defBroken=dk;
const newFormat=!!(clause||verdict_result||collisionsPresent||nwk);
if(newFormat){
 if(!clause){raw+='\n\n[EXTRACTOR v14: NEW FORMAT PRESENT BUT NO CLAUSE LINE - clause=null. REVIEW THIS ROW.]';}
 if(!verdict_result){raw+='\n\n[EXTRACTOR v14: NEW FORMAT PRESENT BUT NO RESULT LINE - result=null. REVIEW THIS ROW.]';}
 if(!nwk){raw+='\n\n[EXTRACTOR v14: NEW FORMAT PRESENT BUT NO n/w/k TRIPLE. REVIEW THIS ROW.]';}
 if(!collisionsPresent){raw+='\n\n[EXTRACTOR v14: NEW FORMAT PRESENT BUT NO COLLISION POINTS LINE. REVIEW THIS ROW.]';}
}
let verdict_rejected=false;const rej=(m)=>{verdict_rejected=true;raw+='\n\n[EXTRACTOR v14 ILLEGAL: '+m+' REVIEW THIS ROW.]';};
if(defense_standing==='SELF-SUPPORTED'&&defBroken>0){rej('DEFENSE SELF-SUPPORTED WITH '+defBroken+' DEFENDER LINK BROKEN.');}
if(challenge_standing==='SELF-SUPPORTED'&&chBroken>0){rej('CHALLENGE SELF-SUPPORTED WITH '+chBroken+' CHALLENGER LINK BROKEN.');}
if(defense_standing==='SELF-SUPPORTED'&&challenge_standing==='SELF-SUPPORTED'&&(defBroken+chBroken)>0){rej('MUTUAL SELF-SUPPORTED OVER A COLLISION GRADED BROKEN.');}
const KSM0=upper.match(new RegExp('(^|\\n)[ \\t]*KEYSTONE'+SEP+'D([0-9]+)'+SEP+'(WITHDRAWN|BROKEN|STANDS)(?![A-Z0-9])(?![ \\t]*(?:\\||/|OR[ \\t]))'));
const __kR=__ivF('KEYSTONE',f=>/^D\d+$/.test(String(f.link))&&/^(STANDS|BROKEN|WITHDRAWN)$/.test(String(f.grade)));const KSM=__kR?[__kR.line,'',String(__kR.f.link).slice(1),__kR.f.grade]:KSM0; /* pkgRI2 */
const keystone_link=KSM?parseInt(KSM[2],10):null;
const keystone_state=KSM?KSM[3]:null;
if(!KSM){raw+='\n\n[EXTRACTOR v15: NEW FORMAT PRESENT BUT NO KEYSTONE LINE - keystone=null. REVIEW THIS ROW.]';}
else{
 if(n!==null&&keystone_link!==n){raw+='\n\n[EXTRACTOR v15: KEYSTONE NAMES D'+keystone_link+' BUT CLAUSE n='+n+'. REVIEW THIS ROW.]';}
 const ownM=upper.match(new RegExp('(^|\\n)[ \\t]*D'+keystone_link+SEP+'(WITHDRAWN|STANDS)'));
 const own=ownM?ownM[2]:null;
 if(own&&keystone_state!=='BROKEN'&&keystone_state!==own){raw+='\n\n[EXTRACTOR v15: KEYSTONE SAYS '+keystone_state+' BUT D'+keystone_link+' ITSELF SAYS '+own+'. REVIEW THIS ROW.]';}
 if(keystone_state==='BROKEN'){
  const kb=(colState(keystone_link)==='BROKEN');
  if(!kb){raw+='\n\n[EXTRACTOR v16: KEYSTONE SAYS BROKEN BUT NO COLLISION LINE GRADES D'+keystone_link+' DEFENDER LINK BROKEN. REVIEW THIS ROW.]';}
  if(k===0){raw+='\n\n[EXTRACTOR v16: KEYSTONE SAYS BROKEN BUT THE CLAUSE LINE SAYS k=0. REVIEW THIS ROW.]';}
 }
}
try{for(const __k of KSC.items(String(raw).split('\n').filter(l=>!/^\s*\[(?:AUDIT|EXTRACTOR)\b/.test(l)).join('\n'),prev&&prev.gr2))raw+='\n\n[AUDIT v48: SINGLE JUDGE (second opinion): KEYSTONE CONSISTENCY (E-KSC, Commitment 15; record-only, the single judge has no send-back) -- KEYSTONE D'+__k.n+' STANDS while CONCEDED LINKS counts '+__k.via+' '+__k.tag+'. REVIEW THIS ROW.]';}catch(e){}
const chainCount=(t)=>{if(typeof t!=='string')return null;const L=t.replace(/[‐-―−]/g,'-').split('\n');let hi=-1;
 for(let i=0;i<L.length;i++){if(/^\s*#*\s*\**\s*DECLARED CHAIN\s*:?\s*\**\s*(?:-{1,3}[^\n]*)?:?\s*$/i.test(L[i]))hi=i;}
 if(hi<0)return null;let c=0;
 for(let i=hi+1;i<L.length;i++){const m=L[i].match(/^(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))/i);if(!m)continue;if(parseInt(m[1],10)===c+1)c++;else break;}
 return c;};
const chain_count=chainCount(prev&&prev.cr1);
const chain_lines=(()=>{const t=prev&&prev.cr1;if(typeof t!=='string')return [];const L=t.replace(/[‐-―−]/g,'-').split('\n');let hi=-1;
 for(let i=0;i<L.length;i++){if(/^\s*#*\s*\**\s*DECLARED CHAIN\s*:?\s*\**\s*(?:-{1,3}[^\n]*)?:?\s*$/i.test(L[i]))hi=i;}
 if(hi<0)return [];const out=[];let c=0;
 for(let i=hi+1;i<L.length;i++){const m=L[i].match(/^(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))/i);if(!m)continue;if(parseInt(m[1],10)===c+1){c++;out.push(L[i].slice(0,60));}else break;}
 return out;})();
if(n===null||chain_count===null||n!==chain_count){raw+='\n\n[EXTRACTOR v15: N CHECK - CLAUSE n='+n+' AGAINST DECLARED CHAIN COUNT '+chain_count+'. REVIEW THIS ROW.]';}
const PCRE=/(^|\n)[ \t]*PREMISE COUNT[ \t:]*([0-9]+)[ \t\r]*(?=\n|$)/g;
const pcSrc=(typeof prev.gr2==='string'?prev.gr2:'').toUpperCase().replace(/[*_`]+/g,'');
let pcM=null;{let m;PCRE.lastIndex=0;while((m=PCRE.exec(pcSrc))!==null){pcM=m;if(m.index===PCRE.lastIndex)PCRE.lastIndex++;}}
const premise_count=pcM?parseInt(pcM[2],10):null;
const seqCount=(t,head)=>{if(typeof t!=='string')return null;const L=t.replace(/[‐-―−]/g,'-').split('\n');let hi=-1;
 for(let i=0;i<L.length;i++){if(head.test(L[i]))hi=i;}
 if(hi<0)return null;let c=0;
 for(let i=hi+1;i<L.length;i++){if(/^\s*(?:#+\s*)?\**\s*PREMISE COUNT/i.test(L[i]))break;   const m=L[i].match(/^(?:#+\s*)?\**([0-9]+)\./);if(!m){if(/^(?:#+\s*)?\**\s*LINK\s+(?:\d+|none)\s*:/i.test(L[i]))c++;continue;}if(parseInt(m[1],10)===c+1)c++;else break;}
 return c;};
const premise_sequence=seqCount(prev&&prev.gr2,/^\s*#*\s*\**\s*UNSUPPORTED-L4 PREMISES\s*:?\s*\**\s*:?\s*$/i);
const seqLines=(t,head)=>{if(typeof t!=='string')return [];const L=t.replace(/[‐-―−]/g,'-').split('\n');let hi=-1;
 for(let i=0;i<L.length;i++){if(head.test(L[i]))hi=i;}
 if(hi<0)return [];const out=[];let c=0;
 for(let i=hi+1;i<L.length;i++){if(/^\s*(?:#+\s*)?\**\s*PREMISE COUNT/i.test(L[i]))break;   const m=L[i].match(/^(?:#+\s*)?\**([0-9]+)\./);if(!m){if(/^(?:#+\s*)?\**\s*LINK\s+(?:\d+|none)\s*:/i.test(L[i])){c++;out.push(L[i].slice(0,60));}continue;}if(parseInt(m[1],10)===c+1){c++;out.push(L[i].slice(0,60));}else break;}
 return out;};
const premise_lines=seqLines(prev&&prev.gr2,/^\s*#*\s*\**\s*UNSUPPORTED-L4 PREMISES\s*:?\s*\**\s*:?\s*$/i);
if(premise_count===null){raw+='\n\n[EXTRACTOR v15: NO PREMISE COUNT LINE - premise_count=null. REVIEW THIS ROW.]';}
if(premise_count!==null&&premise_sequence!==null&&premise_count!==premise_sequence){raw+='\n\n[EXTRACTOR v15: SELF-REPORT - PREMISE COUNT '+premise_count+' AGAINST THE CHALLENGERS OWN LIST OF '+premise_sequence+'. REVIEW THIS ROW.]';}
raw+='\n\n[EXTRACTOR v15 COUNTED LINES, CHAIN ('+chain_count+'): '+chain_lines.join(' | ')+']';
raw+='\n\n[EXTRACTOR v16 COUNTED LINES, PREMISES ('+premise_sequence+'): '+premise_lines.join(' | ')+']';
if(clause&&n!==null&&w!==null&&k!==null){
 const expect=(k>=1)?'BROKEN-1':((2*w>n||keystone_state==='WITHDRAWN')?'BROKEN-2':((w>=1)?'PARTIAL-1':((defense_standing==='COLLAPSED')?'PARTIAL-2':'HELD-1')));
 if(clause!==expect){rej('CLAUSE '+clause+' AGAINST ITS OWN COUNTS n='+n+' w='+w+' k='+k+' ds='+defense_standing+', WHICH GIVE '+expect+'.');}
}
if(clause&&verdict!=='UNKNOWN'&&verdict!==fam){rej('LINE 1 '+verdict+' AGAINST CLAUSE '+clause+'.');}
if(verdict_result){
 if(verdict==='BROKEN'&&verdict_result!=='CHALLENGER WINS'){rej('BROKEN WITH RESULT '+verdict_result+'.');}
 if(verdict==='PARTIAL'&&verdict_result==='CHALLENGER WINS'){rej('PARTIAL WITH RESULT '+verdict_result+'.');}
 if(verdict==='HELD'&&verdict_result==='CHALLENGER WINS'){rej('HELD WITH RESULT CHALLENGER WINS.');}
}
if(k!==null&&collisionsPresent&&k!==defBroken){rej('STATED k='+k+' AGAINST '+defBroken+' DEFENDER LINK BROKEN ON COLLISION POINTS.');}
if(colSec){
 if(n!==null){for(let i=1;i<=n;i++){if(!colMap[i]){raw+='\n\n[AUDIT v18: COLLISION POINTS CARRIES NO ENTRY FOR D'+i+' OF n='+n+'. REVIEW THIS ROW.]';}}
  const extra=colIds.filter(i=>i>n);if(extra.length){raw+='\n\n[AUDIT v18: COLLISION POINTS NAMES D'+extra.join(', D')+' BEYOND n='+n+'. REVIEW THIS ROW.]';}}
 for(const i of colIds){if(colState(i)==='CONFLICT'){raw+='\n\n[AUDIT v18: D'+i+' IS BOTH WITHDRAWN AND DEFENDER LINK BROKEN ON COLLISION POINTS. REVIEW THIS ROW.]';}}
 for(const u of colUnparsed){raw+='\n\n[AUDIT v18: COLLISION POINTS ENTRY NOT READ: "'+u+'". REVIEW THIS ROW.]';}
 for(const i of colOff){raw+='\n\n[AUDIT v18: D'+i+' GRADED WITH THE OFF-LIST WORDING "DEFENDER LINK STANDS"; READ AS STANDS. REVIEW THIS ROW.]';}
 if(w!==null&&dw!==w){raw+='\n\n[AUDIT v18: CLAUSE w='+w+' BUT COLLISION POINTS WITHDRAWS '+dw+'. REVIEW THIS ROW.]';}
}
raw+='\n\n[AUDIT v18 COLLISION MAP: '+(colSec?colIds.map(i=>'D'+i+'='+colState(i)+(colWB.has(i)?'(WITHDRAWN AFTER WITNESS)':'')).join(' ')+' | w='+dw+' k='+dk:'NO COLLISION POINTS SECTION')+']';
const itemIds=(it)=>{const ids=[];let m;const r1=/\b(?:D|C|LR)(\d+[A-Z]?)\b/g;while((m=r1.exec(it))!==null)ids.push('L'+m[1]);
 const r2=/\bLINKS?\s+((?:\d+[A-Z]?|NONE)(?:\s*(?:,\s*AND|,|AND|–|-|TO)\s*(?:\d+[A-Z]?))*)/g;
 while((m=r2.exec(it))!==null){const body=m[1];if(/^NONE/.test(body)){ids.push('NONE#'+ids.length);continue;}
  const parts=body.split(/\s*(?:,\s*AND|,|AND)\s*/);for(const p of parts){const rg=p.match(/^(\d+)\s*(?:–|-|TO)\s*(\d+)$/);if(rg){for(let q=+rg[1];q<=+rg[2];q++)ids.push('L'+q);}else if(p.trim())ids.push('L'+p.trim());}}
 const u=new Set(ids.filter(x=>!/^NONE#/.test(x)));return u.size+ids.filter(x=>/^NONE#/.test(x)).length;};
const TAGC=/\bCONCEDED\s*\(?\s*(?:STATED|CONDITIONAL)\b|\bUNEXHIBITED\s*\(/;
const deriveConc=(line)=>{if(line===null)return null;let nC=0,nV=0,tags=0;for(const it of line.split(/;|\.\s+(?=[A-Z\[])/)){const isV=/\bVOID\b/.test(it)&&!/\b(?:NONE|NO|NOT|NOTHING|NEITHER)\b(?:\s+[A-Z]+){0,2}\s+VOID\b/.test(it);const isT=TAGC.test(it);if(!isV&&!isT)continue;tags++;const c=Math.max(1,itemIds(it));if(isV)nV+=c;else nC+=c;}return {nC,nV,tags};};
const concLine=(src,lab)=>{const m=src.match(new RegExp('(^|\\n)[ \\t]*'+lab+SEP+'(?:[0-9]+)?([^\\n]*)'));return m?m[2]:null;};
const dDef=deriveConc(concLine(upperD,'CONCEDED\\s+LINKS'));const dCh=deriveConc(concLine(upper,'CHALLENGER\\s+CONCEDED\\s+LINKS'));
let defVoid=dDef?dDef.nV:0,chVoid=dCh?dCh.nV:0;
const applyConc=(d,stated,side)=>{if(!d)return stated;if(d.tags===0){if(stated!==null&&stated>0){raw+='\n\n[AUDIT v18: '+side+' CONCEDED '+stated+' STATED BUT NO TAGGED ITEM PARSED; STATED VALUE KEPT. REVIEW THIS ROW.]';return stated;}return (stated===null)?null:0;}if(stated!==null&&stated!==d.nC){raw+='\n\n[AUDIT v19: '+side+' CONCEDED ITEMIZATION COUNTS '+d.nC+' BUT JUDGE STATED '+stated+'. STATED VALUE STORED. REVIEW THIS ROW.]';return stated;}return d.nC;};
conceded_links=applyConc(dDef,conceded_links,'DEFENDER');challenger_conceded_links=applyConc(dCh,challenger_conceded_links,'CHALLENGER');
if(defense_standing==='SELF-SUPPORTED'&&conceded_links>0){rej('DEFENSE SELF-SUPPORTED WITH '+conceded_links+' CONCEDED LINKS.');}
if(challenge_standing==='SELF-SUPPORTED'&&challenger_conceded_links>0){rej('CHALLENGE SELF-SUPPORTED WITH '+challenger_conceded_links+' CHALLENGER CONCEDED LINKS.');}
if(defVoid||chVoid){raw+='\n\n[AUDIT v18 VOID: defender '+defVoid+', challenger '+chVoid+' (excluded from both counts)]';}
const K2=(()=>{const DM=(s)=>String(s||'').replace(/[‐-―−]/g,'-');
 const gL=DM(prev&&prev.gr2).split('\n');let gh=-1;for(let i=0;i<gL.length;i++){if(/^\s*#*\s*\**\s*UNSUPPORTED-L4 PREMISES\s*:?\s*\**\s*:?\s*$/i.test(gL[i]))gh=i;}
 const labs=[];if(gh>=0){let c=0;for(let i=gh+1;i<gL.length;i++){if(/^\s*(?:#+\s*)?\**\s*PREMISE COUNT/i.test(gL[i]))break;const m=gL[i].match(/^(?:#+\s*)?\**([0-9]+)\./);if(!m){const lk=gL[i].replace(/[*_`]+/g,'').match(/^(?:#+\s*)?\s*LINK\s+([0-9]+|NONE)\s*:/i);if(lk){c++;labs.push(lk[1].toUpperCase());}continue;}  if(parseInt(m[1],10)!==c+1)break;c++;const lm=gL[i].replace(/[*_`]+/g,'').match(/^(?:#+\s*)?[0-9]+\.\s*LINK\s*([0-9]+|NONE)\b/i);labs.push(lm?lm[1].toUpperCase():null);}}
 const ent=[];const seen=new Set();
 for(const x of DM(prev&&prev.cr3).replace(/[*_`]+/g,'').toUpperCase().split('\n')){if(/^[ \t#>]*CHALLENGER.{0,2}S UNSUPPORTED-L4 PREMISES[ \t:]*$/.test(x))break;
  const m=x.match(/^[ \t#>•-]*LINK[ \t]+([0-9]+|NONE)[ \t]*(?:\[[ \t]*PREMISE[ \t]*([0-9]+)[ \t]*\])?[ \t]*:?[ \t]*(SUPPORTED|CONCEDED)\b/);if(!m)continue;
  const key=m[1]+'#'+(m[2]||'');if(seen.has(key+'#'+m[3]))continue;seen.add(key+'#'+m[3]);ent.push({lab:m[1],p:m[2]?+m[2]:null,st:m[3],key});}
 const keys=[...new Set(ent.map(e=>e.key))];const kl=keys.map(x=>x.split('#')[0]);const ms=(a)=>a.slice().sort().join(',');
 const pmode=ent.length>0&&ent.every(e=>e.p===null)&&keys.length===labs.length&&kl.every((x,i)=>x===String(i+1))&&labs.every(x=>x!==null)&&ms(labs)!==ms(kl);
 if(pmode){for(const e of ent){e.lab=labs[+e.lab-1];}}
 const conc=new Set(ent.filter(e=>e.st==='CONCEDED'&&/^[0-9]+$/.test(e.lab)).map(e=>+e.lab));const sup=new Set(ent.filter(e=>e.st==='SUPPORTED'&&/^[0-9]+$/.test(e.lab)).map(e=>+e.lab));
 const vIds=new Set();const cl=concLine(upperD,'CONCEDED\\s+LINKS');
 if(cl!==null){for(const it of cl.split(/;|\.\s+(?=[A-Z\[])/)){const isV=/\bVOID\b/.test(it)&&!/\b(?:NONE|NO|NOT|NOTHING|NEITHER)\b(?:\s+[A-Z]+){0,2}\s+VOID\b/.test(it);if(!isV)continue;
  let m;const r1=/\b(?:D|C|LR)(\d+)\b/g;while((m=r1.exec(it))!==null)vIds.add(+m[1]);
  const r2=/\b(LINKS?|PREMISES?)\s+(\d+(?:\s*(?:,\s*AND|,|AND|–|-|TO)\s*\d+)*)/g;
  while((m=r2.exec(it))!==null){const ids=[];for(const p of m[2].split(/\s*(?:,\s*AND|,|AND)\s*/)){const rg=p.match(/^(\d+)\s*(?:–|-|TO)\s*(\d+)$/);if(rg){for(let q=+rg[1];q<=+rg[2];q++)ids.push(q);}else if(/^\d+$/.test(p.trim()))ids.push(+p.trim());}
   for(const q of ids){if(/^PREMISE/.test(m[1])){const lb=labs[q-1];if(lb&&/^[0-9]+$/.test(lb))vIds.add(+lb);}else vIds.add(q);}}}}
 const nD=(chain_count!==null)?chain_count:n;const stands=(i)=>{if(colWB.has(i))return false;const s=colState(i);return s==='STANDS'||(s===null&&keystone_link===i&&keystone_state==='STANDS');};
 const miss=[],seq=[];if(nD!==null){for(let i=1;i<=nD;i++){if(!conc.has(i)||!stands(i)||vIds.has(i))continue;if(sup.has(i))seq.push([i,1]);else{miss.push(i);seq.push([i,0]);}}}
 return {miss,seq};})();
for(const [i,sp] of K2.seq){raw+=sp?'\n\n[EXTRACTOR v18: SPLIT LINK D'+i+' -- CR3 concedes and supports premises mapped to it. REVIEW THIS ROW.]':'\n\n[EXTRACTOR v18: WITHDRAWN MISSED D'+i+' -- CR3 states LINK '+i+': CONCEDED; the judge marks it STANDS. REVIEW THIS ROW.]';}
if(K2.miss.length&&clause&&n!==null&&w!==null&&k!==null){
 const E=(ww,ks)=>(k>=1)?'BROKEN-1':((2*ww>n||ks==='WITHDRAWN')?'BROKEN-2':((ww>=1)?'PARTIAL-1':((defense_standing==='COLLAPSED')?'PARTIAL-2':'HELD-1')));
 const ks2=(keystone_state==='STANDS'&&K2.miss.includes(keystone_link))?'WITHDRAWN':keystone_state;const e1=E(w,keystone_state),e2=E(w+K2.miss.length,ks2);
 if(e2!==e1&&clause!==e2){rej('CLAUSE '+clause+' AGAINST ITS OWN COUNTS WITH THE WITHDRAWALS CR3 STATES AND THE JUDGE MISSED (D'+K2.miss.join(', D')+'): n='+n+' w='+w+'+'+K2.miss.length+' k='+k+' keystone='+ks2+' ds='+defense_standing+', WHICH GIVE '+e2+'.');}
 if(e2!==e1){const w2=e2.split('-')[0];if(w2!==verdict){raw+='\n\n[AUDIT v22: WITHDRAWAL COUNTED -- D'+K2.miss.join(', D')+' stated CONCEDED in CR3 and marked STANDS by the judge, counted withdrawn: gives '+e2+'; ORIGINAL: '+verdict+'; COUNTED: '+w2+']';verdict=w2;}}
}
if(K3.d&&clause&&n!==null&&w!==null&&k!==null){const wa=w+K2.miss.length,ksa=(keystone_state==='STANDS'&&K2.miss.includes(keystone_link))?'WITHDRAWN':keystone_state;
 const EK=(ds)=>(k>=1)?'BROKEN-1':((2*wa>n||ksa==='WITHDRAWN')?'BROKEN-2':((wa>=1)?'PARTIAL-1':((ds==='COLLAPSED')?'PARTIAL-2':'HELD-1')));const ecK=EK(K3.d.calc);
 if(ecK!==EK(defense_standing)&&clause!==ecK){rej('CLAUSE '+clause+' AGAINST ITS OWN COUNTS WITH THE DEFENSE STANDING ITS L AND c GIVE (L='+K3.d.L+' c='+K3.d.c+' ds='+K3.d.calc+') n='+n+' w='+wa+' k='+k+' keystone='+ksa+', WHICH GIVE '+ecK+'.');}
}
const asked=(prev&&(prev.audit_prompt==='W1-A1'||prev.audit_prompt==='ODV1-A1'||prev.audit_prompt==='ODV1-A2'));
const askedD=(prev&&prev.audit_prompt==='ODV1-A2');
const src0=raw0.replace(/[*_`]+/g,'');
const oorSec=src0.match(/^[ \t]*(?:#+[ \t]*|[-•][ \t]*)?OUT-OF-ROUND CONCESSIONS[ \t]*:?[ \t]*\n?([\s\S]*?)(?=\n[ \t]*(?:#+[ \t]*|[-•][ \t]*)?(?:DEFENDER CHAIN MARK|CHALLENGER CHAIN MARK|CITATION CHECK|COLLISION POINTS)\b|(?![\s\S]))/im);
let out_of_round_concessions=null,out_of_round_detail=null;
if(oorSec){const b=(oorSec[1]||'').trim();if(/^NONE\b/i.test(b)){out_of_round_concessions=0;}else{const ls=b.split('\n').map(s=>s.replace(/^[-•\s]+/,'').trim()).filter(s=>s.length>0);const form=ls.filter(s=>/^(DEFENDER|CHALLENGER)[ \t]*\|/i.test(s));const off=ls.filter(s=>!/^(DEFENDER|CHALLENGER)[ \t]*\|/i.test(s));out_of_round_concessions=form.length;out_of_round_detail=form.length?form.join('\n'):null;for(const s of off){raw+='\n\n[AUDIT v18: OUT-OF-ROUND LINE NOT IN THE ASKED FORM, NOT COUNTED: "'+s.slice(0,60)+'". REVIEW THIS ROW.]';}}}
if(out_of_round_concessions===null){raw+=asked?'\n\n[AUDIT v18: OUT-OF-ROUND CONCESSIONS SECTION ABSENT FROM A PROMPT THAT ASKS FOR IT. REVIEW THIS ROW.]':'\n\n[AUDIT v18: OUT-OF-ROUND CONCESSIONS not asked by the prompt that produced this text; null recorded, no flag.]';}
const ccmM=src0.match(/^[ \t]*(?:#+[ \t]*|[-•][ \t]*)?CHALLENGER CHAIN MARK[ \t]*:?[ \t]*(FOOTED|FORGED|STRAINED|SLACK)\b/im);
const __mC=__ivF('CHAIN MARK',f=>f.side==='CHALLENGER'&&/^(FOOTED|FORGED|STRAINED|SLACK)$/.test(f.mark));let challenger_chain_mark=__mC?__mC.f.mark:(ccmM?ccmM[1].toUpperCase():null); /* pkgRI2 */
if(challenger_chain_mark==='FORGED')challenger_chain_mark='FOOTED';
const dcmM=src0.match(/^[ \t]*(?:#+[ \t]*|[-•][ \t]*)?DEFENDER CHAIN MARK[ \t]*:?[ \t]*(FOOTED|FORGED|STRAINED|SLACK)\b/im);
const __mD=__ivF('CHAIN MARK',f=>f.side==='DEFENDER'&&/^(FOOTED|FORGED|STRAINED|SLACK)$/.test(f.mark));let defender_chain_mark=__mD?__mD.f.mark:(dcmM?dcmM[1].toUpperCase():null); /* pkgRI2 */
if(defender_chain_mark==='FORGED')defender_chain_mark='FOOTED';
if(challenger_chain_mark===null){raw+=asked?'\n\n[AUDIT v18: CHALLENGER CHAIN MARK LINE ABSENT FROM A PROMPT THAT ASKS FOR IT. REVIEW THIS ROW.]':'\n\n[AUDIT v18: CHALLENGER CHAIN MARK not asked by the prompt that produced this text; null recorded, no flag.]';}
if(defender_chain_mark===null){raw+=askedD?'\n\n[AUDIT v20: DEFENDER CHAIN MARK LINE ABSENT FROM A PROMPT THAT ASKS FOR IT. REVIEW THIS ROW.]':'\n\n[AUDIT v20: DEFENDER CHAIN MARK not asked by the prompt that produced this text; null recorded, no flag.]';}
const REFP=(()=>{const BOOKS="Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|1 Samuel|2 Samuel|1 Kings|2 Kings|1 Chronicles|2 Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Solomon|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 Thessalonians|2 Thessalonians|1 Timothy|2 Timothy|Titus|Philemon|Hebrews|James|1 Peter|2 Peter|1 John|2 John|3 John|Jude|Revelation".split('|');
 const key=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');const BK={};BOOKS.forEach(b=>{BK[key(b)]=b;});
 Object.assign(BK,{psalm:'Psalms',song:'Song of Solomon',songofsongs:'Song of Solomon',canticles:'Song of Solomon',revelations:'Revelation',gen:'Genesis',exod:'Exodus',exo:'Exodus',ex:'Exodus',lev:'Leviticus',num:'Numbers',deut:'Deuteronomy',dt:'Deuteronomy',josh:'Joshua',judg:'Judges',jdg:'Judges','1sam':'1 Samuel','2sam':'2 Samuel','1kgs':'1 Kings','2kgs':'2 Kings','1chr':'1 Chronicles','2chr':'2 Chronicles','1chron':'1 Chronicles','2chron':'2 Chronicles',neh:'Nehemiah',esth:'Esther',ps:'Psalms',psa:'Psalms',prov:'Proverbs',eccl:'Ecclesiastes',eccles:'Ecclesiastes',isa:'Isaiah',jer:'Jeremiah',lam:'Lamentations',ezek:'Ezekiel',dan:'Daniel',hos:'Hosea',obad:'Obadiah',mic:'Micah',nah:'Nahum',hab:'Habakkuk',zeph:'Zephaniah',hag:'Haggai',zech:'Zechariah',mal:'Malachi',matt:'Matthew',mt:'Matthew',mk:'Mark',lk:'Luke',jn:'John',rom:'Romans','1cor':'1 Corinthians','2cor':'2 Corinthians',gal:'Galatians',eph:'Ephesians',phil:'Philippians',col:'Colossians','1thess':'1 Thessalonians','2thess':'2 Thessalonians','1tim':'1 Timothy','2tim':'2 Timothy',tit:'Titus',phlm:'Philemon',philem:'Philemon',heb:'Hebrews',jas:'James','1pet':'1 Peter','2pet':'2 Peter','1jn':'1 John','2jn':'2 John','3jn':'3 John',rev:'Revelation'});
 const book=x=>{if(!x)return null;let b=BK[key(x)];if(!b){const w=String(x).split(/\s/).pop();b=BK[key(w)]||null;}return b;};
 const HEAD=/(?<![A-Za-z0-9:])(?:((?:[1-3]\s)?[A-Z][A-Za-z]+(?:\s(?:of\s)?[A-Z][A-Za-z]+)?)\.?\s)?(\d{1,3}):(\d{1,3})/g;
 const RNG=/^\s?[–—-]\s?(\d{1,3})(?!\d|:\d)/, FULL=/^\s?,\s?(\d{1,3}):(\d{1,3})(?!\d)/, BARE=/^\s?(?:(?:,\s?(?:and\s)?|;)(\d{1,3})(?!\d|:\d)|\s(?:and|&)\s(\d{1,3})(?!\d|:\d)(?=\s*(?:$|[,;.:()\[\]!?'"“”‘’]|[–—-]|and\s+\d|&\s*\d)))/;
 const SENT=/[.!?]["”'’)\]]*\s+(?=["“'‘(\[]*[A-Z])|\n/;
 const parse=(t,o)=>{const T=String(t||'');const sc=!!(o&&o.scoped);const out=[];
  const PO=[...T.matchAll(/(?<![A-Za-z0-9])((?:[1-3]\s)?[A-Z][A-Za-z]+)['’]s\b/g)].map(x=>({at:x.index,b:BK[key(x[1])]||null})).filter(x=>x.b);let pi=0,lastBook=null,lastAt=-1;
  HEAD.lastIndex=0;let m;while((m=HEAD.exec(T))){const b=book(m[1]);
   while(pi<PO.length&&PO[pi].at<m.index){if(PO[pi].at>lastAt){lastBook=PO[pi].b;lastAt=PO[pi].at;}pi++;}
   const ctx=b||((sc&&(lastAt<0||SENT.test(T.slice(lastAt,m.index))))?null:lastBook);if(b){lastBook=b;lastAt=m.index;}
   let c=+m[2];const items=[{book:b,ctx,c,v1:+m[3],v2:+m[3],at:m.index,pos:m.index+(m[1]?m[1].length+1:0),head:true}];let i=m.index+m[0].length,x;
   for(;;){const rest=T.slice(i);
    if((x=rest.match(RNG))){const it=items[items.length-1];const z=+x[1];if(z>it.v2)it.v2=z;i+=x[0].length;continue;}
    if((x=rest.match(FULL))){c=+x[1];items.push({book:b,ctx,c,v1:+x[2],v2:+x[2],at:m.index,pos:i+x[0].search(/\d/),head:false});i+=x[0].length;continue;}
    if((x=rest.match(BARE))){const n=+(x[1]||x[2]);{const nb=(rest.slice(x[0].length).match(/^\s+([A-Z][A-Za-z]+)/)||[])[1];if(nb&&(BK[key(n+nb)]||(n<=3&&/^\s+[A-Z][A-Za-z]+\.?\s+\d{1,3}:\d/.test(rest.slice(x[0].length)))||!/^\s?[,;]/.test(x[0])))break;}const nw=(rest.slice(x[0].length).match(/^\s+([a-z]+)\b/)||[])[1];if(!(n<=items[items.length-1].v2&&nw&&!/^(and|or|nor|vs|with|to|in|of|for|as|at|by|on|from|than|is|are|was|were)$/.test(nw))){items.push({book:b,ctx,c,v1:n,v2:n,at:m.index,pos:i+x[0].search(/\d/),head:false});i+=x[0].length;continue;}}
    break;}
   HEAD.lastIndex=i;items.forEach(it=>{it.label=it.c+':'+it.v1+(it.v2>it.v1?'-'+it.v2:'');it.end=i;out.push(it);});}
  return out;};
 const CE={};"31,25,24,26,32,22,24,22,29,32,32,20,18,24,21,16,27,33,38,18,34,24,20,67,34,35,46,22,35,43,55,32,20,31,29,43,36,30,23,23,57,38,34,34,28,34,31,22,33,26;22,25,22,31,23,30,25,32,35,29,10,51,22,31,27,36,16,27,25,26,36,31,33,18,40,37,21,43,46,38,18,35,23,35,35,38,29,31,43,38;17,16,17,35,19,30,38,36,24,20,47,8,59,57,33,34,16,30,37,27,24,33,44,23,55,46,34;54,34,51,49,31,27,89,26,23,36,35,16,33,45,41,50,13,32,22,29,35,41,30,25,18,65,23,31,40,16,54,42,56,29,34,13;46,37,29,49,33,25,26,20,29,22,32,32,18,29,23,22,20,22,21,20,23,30,25,22,19,19,26,68,29,20,30,52,29,12;18,24,17,24,15,27,26,35,27,43,23,24,33,15,63,10,18,28,51,9,45,34,16,33;36,23,31,24,31,40,25,35,57,18,40,15,25,20,20,31,13,31,30,48,25;22,23,18,22;28,36,21,22,12,21,17,22,27,27,15,25,23,52,35,23,58,30,24,42,15,23,29,22,44,25,12,25,11,31,13;27,32,39,12,25,23,29,18,13,19,27,31,39,33,37,23,29,33,43,26,22,51,39,25;53,46,28,34,18,38,51,66,28,29,43,33,34,31,34,34,24,46,21,43,29,53;18,25,27,44,27,33,20,29,37,36,21,21,25,29,38,20,41,37,37,21,26,20,37,20,30;54,55,24,43,26,81,40,40,44,14,47,40,14,17,29,43,27,17,19,8,30,19,32,31,31,32,34,21,30;17,18,17,22,14,42,22,18,31,19,23,16,22,15,19,14,19,34,11,37,20,12,21,27,28,23,9,27,36,27,21,33,25,33,27,23;11,70,13,24,17,22,28,36,15,44;11,20,32,23,19,19,73,18,38,39,36,47,31;22,23,15,17,14,14,10,17,32,3;22,13,26,21,27,30,21,22,35,22,20,25,28,22,35,22,16,21,29,29,34,30,17,25,6,14,23,28,25,31,40,22,33,37,16,33,24,41,30,24,34,17;6,12,8,8,12,10,17,9,20,18,7,8,6,7,5,11,15,50,14,9,13,31,6,10,22,12,14,9,11,12,24,11,22,22,28,12,40,22,13,17,13,11,5,26,17,11,9,14,20,23,19,9,6,7,23,13,11,11,17,12,8,12,11,10,13,20,7,35,36,5,24,20,28,23,10,12,20,72,13,19,16,8,18,12,13,17,7,18,52,17,16,15,5,23,11,13,12,9,9,5,8,28,22,35,45,48,43,13,31,7,10,10,9,8,18,19,2,29,176,7,8,9,4,8,5,6,5,6,8,8,3,18,3,3,21,26,9,8,24,13,10,7,12,15,21,10,20,14,9,6;33,22,35,27,23,35,27,36,18,32,31,28,25,35,33,33,28,24,29,30,31,29,35,34,28,28,27,28,27,33,31;18,26,22,16,20,12,29,17,18,20,10,14;17,17,11,16,16,13,13,14;31,22,26,6,30,13,25,22,21,34,16,6,22,32,9,14,14,7,25,6,17,25,18,23,12,21,13,29,24,33,9,20,24,17,10,22,38,22,8,31,29,25,28,28,25,13,15,22,26,11,23,15,12,17,13,12,21,14,21,22,11,12,19,12,25,24;19,37,25,31,31,30,34,22,26,25,23,17,27,22,21,21,27,23,15,18,14,30,40,10,38,24,22,17,32,24,40,44,26,22,19,32,21,28,18,16,18,22,13,30,5,28,7,47,39,46,64,34;22,22,66,22,22;28,10,27,17,17,14,27,18,11,22,25,28,23,23,8,63,24,32,14,49,32,31,49,27,17,21,36,26,21,26,18,32,33,31,15,38,28,23,29,49,26,20,27,31,25,24,23,35;21,49,30,37,31,28,28,27,27,21,45,13;11,23,5,19,15,11,16,14,17,15,12,14,16,9;20,32,21;15,16,15,13,27,14,17,14,15;21;17,10,10,11;16,13,12,13,15,16,20;15,13,19;17,20,19;18,15,20;15,23;21,13,10,14,11,15,14,23,17,12,17,14,9,21;14,17,18,6;25,23,17,25,48,34,29,34,38,42,30,50,58,36,39,28,27,35,30,34,46,46,39,51,46,75,66,20;45,28,35,41,43,56,37,38,50,52,33,44,37,72,47,20;80,52,38,44,39,49,50,56,62,42,54,59,35,35,32,31,37,43,48,47,38,71,56,53;51,25,36,54,47,71,53,59,41,42,57,50,38,31,27,33,26,40,42,31,25;26,47,26,37,42,15,60,40,43,48,30,25,52,28,41,40,34,28,41,38,40,30,35,27,27,32,44,31;32,29,31,25,21,23,25,39,33,21,36,21,14,23,33,27;31,16,23,21,13,20,40,13,27,33,34,31,13,40,58,24;24,17,18,18,21,18,16,24,15,18,33,21,14;24,21,29,31,26,18;23,22,21,32,33,24;30,30,21,23;29,23,25,18;10,20,13,18,28;12,17,18;20,15,16,16,25,21;18,26,17,22;16,15,15;25;14,18,19,16,14,20,28,13,28,39,40,29,25;27,26,18,17,20;25,25,22,19,14;21,22,18;10,29,24,21,21;13;14;25;20,29,22,11,14,17,17,13,21,11,19,17,18,20,8,21,18,24,21,15,27,21".split(';').forEach((s,i)=>{CE[BOOKS[i]]=s.split(',').map(Number);});const keys=(t,o)=>{const cap=(o&&o.cap)||30;const RF=o&&Array.isArray(o.refused)?o.refused:null,CT=o&&Array.isArray(o.cut)?o.cut:null;const out=[];for(const r of parse(t,o)){const b=r.book||r.ctx;if(!b)continue;let v2=r.v2;if(!r.book){const mx=(CE[b]||[])[r.c-1];if(!mx||r.v1<1||r.v1>mx){if(RF)RF.push(b+' '+r.label);continue;}if(v2>mx)v2=mx;}let z=v2;if(z-r.v1>cap){z=r.v1+cap;if(CT)CT.push(b+' '+r.label+' (cut at '+(cap+1)+')');}for(let v=r.v1;v<=z;v++)out.push({key:b+' '+r.c+':'+v,pos:r.at,ref:b+' '+r.label});}return out;};
 return {parse,keys,book,BK,BOOKS};})();
const ENF_STATUS={'K-B':'LIVE','K-C':'LIVE','K-G1':'LIVE','K-G3':'LIVE','K-G4':'LIVE','K-G6':'LIVE','K-G7':'LIVE','K-G8':'LIVE','K-N':'LIVE','K-S':'LIVE','K-SC':'LIVE',
 'K-LB':'TRIAL','K-G9':'TRIAL','K-G10':'TRIAL','K-G11':'TRIAL','K-V':'LIVE','K-S2':'TRIAL','K-LXX':'TRIAL','K-P':'TRIAL','K-F':'LIVE','K-FC':'TRIAL','K-FF':'TRIAL','K-UNX':'TRIAL','K-R':'TRIAL','K-L2':'TRIAL','K-W':'LIVE','K-S3':'LIVE','C4-RENUM':'TRIAL','C4-PRESS':'TRIAL','K-CON':'LIVE','K-CMT':'LIVE','K-CMTL':'TRIAL','K-RUL':'TRIAL','K-KJV':'TRIAL','K-AG':'TRIAL','K-ML':'TRIAL','K-SU':'TRIAL','K-RUD':'TRIAL','K-GLS':'TRIAL'};





const DRV_REF=/(?:[1-3]\s)?[A-Z][a-z]+\.?\s\d{1,3}:\d{1,3}/;
const DRV_REF_END=/(?:[1-3]\s)?[A-Z][a-z]+\.?\s\d{1,3}:\d{1,3}(?:\s?[-–]\s?\d{1,3})?[\s*_]*$/;
const DRV_SRC=/[֐-׿Ā-ɏÂÊÎÔÛâêîôû̀-ͯͰ-ϿḀ-ỿἀ-῿ʾʿ]|\b[GH]\d{2,5}\b/;
const DRV_QUOTE=/(?:^|[\s(\[{"“'‘:,;—–-])(?:["“][^"”\n]{4,}?["”]|['‘][^\n]{4,}?['’])(?=$|[\s.,;:!?)\]}"”'’—–-])/;
const DRV_NEG=/\b(?:no|without|lacks?|lacking|not)\s+(?:\[L[1-4]\]\s*(?:or|and|\/)\s*)*$/i;
const DRV_TL_STOP=/^(?:the|a|an|and|or|of|in|on|at|to|for|with|by|from|this|that|these|those|its|his|her|their|our|your|word|words|term|terms|verb|verbs|noun|nouns|root|roots|lexical|lexicon|ground|grounds|sense|meaning|greek|hebrew|aramaic|same|no|not|none|see|cf|which|where|who|is|are|was|were|be|been|as|it|he|she|they|we|i|but|if|so|also|only|both|each|every|any|all|text|verse|row|rows|layer|link|chain|here|there|than|then|when|while|after|before|under|over|into|upon|unto|thee|thou|thy|ye|hath|shall|unto)$/i;
const DRV_TL_AFTER=/^\s*[*_]*\s*(?:(?:Greek|Hebrew|Aramaic)\s+)?[*_]*([a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}(?:\s+[a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}){0,2})[*_]*\s*(?:\(\s*[^()\n]{2,80}\)|,\s*["“]?[a-z]|:\s*["“]?[a-z]|=\s*["“]?[a-z]|\s+(?:meaning|means|i\.e\.)\b)/;
const DRV_TL_BEFORE=/(?:^|[\s(,;])[*_]*([a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}(?:\s+[a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}){0,2})[*_]*\s*\(\s*[^()\n]{2,80}\)\s*$/;
const DRV_TL_ANY=/(?:^|[\s(,;:"“'‘])[*_]*([a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}(?:\s+[a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}){0,2})[*_]*\s*\(\s*([a-z][^()\n]{1,80}?)\s*\)/g;
const DRV_TL_PAIR=/\(\s*[*_]*([a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}(?:\s+[a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}){0,2})[*_]*\s*,\s*([a-z][a-z'’ -]{1,40}?)\s*\)/g;

function drvLayers(text){return lbFoot(text,true);}


const drvKinds=(line)=>drvLayers(line);
const DRV_WORDS=/\b(?:unanswered|not answered|unnamed|not named|none named|neither named|unaddressed)\b/i;const drvStripQ=(()=>{const oq=String.fromCharCode(0x201c),cq=String.fromCharCode(0x201d),os=String.fromCharCode(0x2018),cs=String.fromCharCode(0x2019);const re=new RegExp('"[^"]*"|'+oq+'[^'+cq+']*'+cq+'|(^|[\\s(\\[])[\''+os+'](?:[^\''+os+cs+']|[\''+cs+'](?=[A-Za-z]))*?[\''+cs+'](?=$|[\\s.,;:!?)\\]])','g');return s=>String(s||'').replace(/\\+"/g,'"').replace(re,'$1 ');})();
const DRV_STATE=/\b(?:do|does|did)\s+not\s+state\b|\bnot\s+stated\b|\bnever\s+states?\b|\bneither\s+states?\b|\bnor\s+states?\b|\bno\s+(?:\S+\s+){0,4}?(?:verse|row|witness|quotation|passage|text)s?\b(?:\s+\S+){0,4}?\s+(?:states?|names?)\b|\bno\s+\[L[1-4]\](?:\s*\/\s*\[L[1-4]\])*\s+(?:states?|names?)\b|\b(?:met\s+by|without)\s+any\s+(?:verse|row|witness|quotation)\s+that\s+(?:states?|names?)\b/i;
const DRV_ANS=/[\[(](?:CR[2-4]|DR[1-3])\b/i;
const DRV_BARE=/\b(?:in|at|by|from)\s+(?:CR[2-4]|DR[1-3])\b/i;
const DRV_UNANS=[/\b(?:was|were|is|are)\s+(?:left\s+)?(?:not\s+named|unnamed|unanswered|not\s+answered)\b/gi,/,\s*not\s+named\b/gi,/\bleft\s+(?:\S+\s+){1,8}?unnamed\b/gi,/\bunanswered\s+(?:[1-3]\s+)?[A-Z][a-z]+\s+\d+:\d+/g,/\bthe\s+unanswered\s+[a-z]+/gi];
const DRV_UNEG=/\b(?:no|neither|nor|not|never|without|cannot)\b/i;
function drvUnans(line){for(const rx of DRV_UNANS){rx.lastIndex=0;let m;while((m=rx.exec(line))){const pre=line.slice(0,m.index);
  const cl=pre.split(/;|\.(?=\s)|--|—/).pop();if(!DRV_UNEG.test(cl))return m[0];}}return null;}
function drvPromptText(body){try{const b=body||{};const out=[];if(b.systemInstruction&&b.systemInstruction.parts)b.systemInstruction.parts.forEach(p=>out.push(String(p.text||'')));
 (b.messages||[]).filter((m,i,a)=>{const tx=x=>typeof x==='string'?x:Array.isArray(x)?x.map(p=>p&&p.text||'').join(''):'';const H=/^POSTURE (?:FOR ACCEPTANCE|RETURNED)/;if(m&&m.role==='user')return !H.test(tx(m.content));if(m&&m.role==='assistant'){const p=a[i-1];return !(p&&p.role==='user'&&H.test(tx(p.content)));}return true;}).forEach(m=>{const c=m&&m.content;if(typeof c==='string')out.push(c);else if(Array.isArray(c))c.forEach(p=>out.push(p&&typeof p.text==='string'?p.text:JSON.stringify(p)));else out.push(JSON.stringify(c));});(b.contents||[]).forEach(c=>(c.parts||[]).forEach(p=>out.push(String(p.text||''))));return out.join('\n');}catch(e){return '';}}
function drvLedgerN(ptext,side){if(typeof ptext!=='string')return null;const i=drvLabAt(ptext,'DEFENDER',0);const j=i<0?-1:drvLabAt(ptext,'CHALLENGER',i);
 const k=j<0?-1:ptext.indexOf('A verse marked NOT NAMED',j);if(i<0||j<0||k<0)return null;const n=(side==='DEFENDER'?ptext.slice(i,j):ptext.slice(j,k)).split('\n').filter(l=>/^\s*premise \d+/.test(l)).length;return n||null;}
function drvCPA(val,max){if(val===undefined||val===null)return {present:false,why:'absent'};
 if(!Array.isArray(val)||!val.every(x=>Number.isInteger(x)&&x>=1&&(!max||x<=max))){let r;try{r=JSON.stringify(val);}catch(e){r=String(val);}return {present:false,why:'invalid',raw:String(r).slice(0,200)};}
 return {present:true,set:new Set(val),line:JSON.stringify(val)};}
function drvLinkMap(ptext){if(typeof ptext!=='string')return null;const i=drvLabAt(ptext,'DEFENDER',0);const j=i<0?-1:drvLabAt(ptext,'CHALLENGER',i);
 if(i<0||j<0)return null;const M={};let any=false;for(const l of ptext.slice(i,j).split('\n')){const m=l.trim().match(/^premise (\d+) \(LINK (\d+)\)/);if(m){any=true;(M[+m[2]]=M[+m[2]]||[]).push(+m[1]);}}
 return any?M:null;}
const drvCountLine=(T,side)=>{const re=side==='DEFENDER'?/^[ \t>#-]*CONCEDED LINKS[ \t]*:.*/i:/^[ \t>#-]*CHALLENGER CONCEDED LINKS[ \t]*:.*/i;for(const l of String(T).split('\n')){const rr=ri3Count2024(l,side);if(rr===null?re.test(l):rr)return rr===null?l.match(re)[0]:l.match(/^.*/)[0];}return null;}; /* pkgRI3B */
const DRV_WORDS7=/\b(?:unanswered|not answered|unnamed|not named|never named|none named|neither named|unaddressed|unexhibited)\b/i;
function drvBroken(text,dConc,dStand,prior,cConc,cStand,ptext,CPV){const items=[],marks=[];if(typeof text!=='string')return {items,marks};const T=text.replace(/[*_`]+/g,'');
 const cl=drvCountLine(T,'DEFENDER');const lm=ri3StandL2024(T,'DEFENSE',/^[ \t>#-]*DEFENSE STANDING[ \t]*:[^\n]*?\bL\s*=\s*(\d+)/i); /* pkgRI3B */const L=drvLedgerN(ptext,'DEFENDER')||(lm?+lm[1]:null);
 const cm=ri3StandL2024(T,'CHALLENGE',/^[ \t>#-]*CHALLENGE STANDING[ \t]*:[^\n]*?\bL\s*=\s*(\d+)/i); /* pkgRI3B */const LC=drvLedgerN(ptext,'CHALLENGER')||(cm?+cm[1]:null);
 const LK=drvLinkMap(ptext);const CP={DEFENDER:drvCPA(CPV&&CPV.DEFENDER,drvLedgerN(ptext,'DEFENDER')),CHALLENGER:drvCPA(CPV&&CPV.CHALLENGER,drvLedgerN(ptext,'CHALLENGER'))};
 for(const sd of ['DEFENDER','CHALLENGER']){const cp=CP[sd],sc=sd==='DEFENDER'?dConc:cConc;if(typeof sc!=='number')continue;
  if(!cp.present){marks.push('[AUDIT v21: COUNTED PREMISES '+sd+' FIELD '+(cp.why==='invalid'?'INVALID: '+String(cp.raw||'').replace(/\[/g,'(').replace(/\]/g,')'):'ABSENT')+' -- the checks by number fall back to the stated count (A).]');continue;}
  if(typeof sc==='number'&&cp.set.size!==sc){items.push({rule:'K-G8',side:sd,link:sd+' COUNTED PREMISES',line:cp.line,premise:null,conc:cp.set.size,st:sd==='DEFENDER'?dStand:cStand,L:sd==='DEFENDER'?L:LC});
   marks.push('[AUDIT v21: DEBATE RULE VIOLATION (K-G8) -- counted_premises_'+sd.toLowerCase()+' lists '+cp.set.size+' premise(s) while the count is '+sc+'. REVIEW THIS ROW.]');}}
 const dBase=CP.DEFENDER.present?CP.DEFENDER.set.size:dConc;const cZero=cConc===0;
 for(const line of text.split('\n')){const u=line.toUpperCase().replace(/[*_`]+/g,'').trim();
  const m=u.match(/^(?:[-•]|\d+[.)])?\s*D(\d+)\b\s*:?\s*(?:D\1\b\s*)?(.*)$/);if(!m||!/^VS\.?\s/.test(m[2]))continue;
  const g=m[2].match(/(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED)/);if(!g||g[1]==='UNDERDETERMINED')continue;
  const id=(u.match(/^(?:[-•]|\d+[.)])?\s*(D\d+\s+VS\.?\s+C\d+)/)||[null,'D'+m[1]])[1].replace(/\s+VS\.?\s+/,' vs ');const n=+m[1];
  if((prior||[]).some(x=>x.rule==='K-G1'&&x.link===id))continue;
  if(g[1]==='CHALLENGER LINK BROKEN'){if(!cZero||!DRV_WORDS7.test(drvStripQ(line)))continue;
   items.push({rule:'K-G7',side:'CHALLENGER',link:id,line,premise:null,conc:cConc,st:cStand,L:LC});
   marks.push('[AUDIT v21: DEBATE RULE VIOLATION (K-G7) -- '+id+' CHALLENGER LINK BROKEN for a pressed witness (under PRESSED WITH, ruling 392) left unanswered while CHALLENGER CONCEDED LINKS is 0. REVIEW THIS ROW.]');continue;}
  if(typeof dConc!=='number')continue;const ps=LK?(LK[n]||[]):[n];const viaA=!CP.DEFENDER.present||!ps.length;
  if(viaA){if(dConc!==0)continue;}else if(ps.some(q=>CP.DEFENDER.set.has(q)))continue;
  items.push({rule:'K-G7',side:'DEFENDER',link:id,line,premise:ps.length?ps[0]:null,conc:dBase,st:dStand,L});
  marks.push('[AUDIT v21: DEBATE RULE VIOLATION (K-G7) -- '+id+' DEFENDER LINK BROKEN while '+(viaA?'CONCEDED LINKS is 0':'counted_premises_defender does not list premise '+ps.join(' or '))+'. REVIEW THIS ROW.]');}
 return {items,marks};}


const lbVoidList=v=>({all:!!v.all,set:[...v.set]});
function drvLedger(text,ptext,dConc,cConc,dStand,cStand,CPV){const items=[],marks=[];if(typeof text!=='string'||typeof ptext!=='string')return {items,marks};
 const i=drvLabAt(ptext,'DEFENDER',0);const j=i<0?-1:drvLabAt(ptext,'CHALLENGER',i);const k=j<0?-1:ptext.indexOf('A verse marked NOT NAMED',j);
 if(i<0||j<0||k<0)return {items,marks};
 const prem=s=>s.split('\n').map(l=>l.trim()).filter(l=>/^premise \d+/.test(l));const LG={DEFENDER:prem(ptext.slice(i,j)),CHALLENGER:prem(ptext.slice(j,k))};
 const T=text.replace(/[*_`]+/g,'');
 
 const VD={DEFENDER:lbVoid(text,'DEFENDER'),CHALLENGER:lbVoid(text,'CHALLENGER')};
 for(const side of ['DEFENDER','CHALLENGER']){const cp=drvCPA(CPV&&CPV[side],drvLedgerN(ptext,side));const sc=side==='DEFENDER'?dConc:cConc;if(typeof sc!=='number')continue;
  if(!cp.present&&sc!==0)continue;
  for(const l of LG[side]){const m=l.match(/^premise (\d+)(?: \(LINK (\d+)\))?: .*NOT NAMED: (.+)$/);if(!m||/^none\s*$/i.test(m[3]))continue;
   if(cp.present&&cp.set.has(+m[1]))continue;
   if(VD[side].has(+m[1]))continue;
   const id=side+' premise '+m[1];
   items.push({rule:'K-G6',side,link:id,line:l,conc:cp.present?cp.set.size:sc,st:side==='DEFENDER'?dStand:cStand,L:LG[side].length,void:lbVoidList(VD[side])});
   marks.push('[AUDIT v21: DEBATE RULE VIOLATION (K-G6) -- '+id+(m[2]?' (LINK '+m[2]+')':'')+': the PRESSED-WITNESS LEDGER marks '+m[3].trim()+' NOT NAMED and '+(side==='DEFENDER'?'CONCEDED LINKS':'CHALLENGER CONCEDED LINKS')+' does not count it. REVIEW THIS ROW.]');}}
 return {items,marks};}
const CI_PRESS={DEFENDER:['DR1','DR2'],CHALLENGER:['CR1','CR2','CR3']};
const CI_ANS={DEFENDER:['CR2','CR3','CR4'],CHALLENGER:['DR1','DR2','DR3']};
const CI_ORD=['CR1','DR1','CR2','DR2','CR3','DR3','CR4','DR4'];
const ciQ=s=>String(s==null?'':s).replace(/\\(["'\\nrt])/g,(m,c)=>c==='n'?'\n':c==='t'?'\t':c==='r'?'\r':c).replace(/[*_`]+/g,'').toLowerCase().replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/[—–]/g,'-').replace(/["']/g,'').replace(/\s+/g,' ').trim();
const ciFound=(q,txt)=>{const T=ciQ(txt);const ps=String(q).split(/\.{3}|…/).map(x=>ciQ(x).replace(/^[\s.,;:!?'"-]+|[\s.,;:!?'"-]+$/g,'')).filter(Boolean);return ps.length>0&&ps.join(' ').split(' ').length>=3&&ps.every(x=>T.includes(x));};
const ciKeys=s=>new Set(REFP.keys(String(s||''),{scoped:true,cap:12}).map(k=>k.key));

function ciRounds(ptext){const t=String(ptext||'');const re=/^===\s*\[(CR[1-4]|DR[1-4])\][^\n]*===\s*$/gm;const at=[];let m;while((m=re.exec(t)))at.push({k:m[1],s:m.index,e:m.index+m[0].length});
 const out={};at.forEach((x,i)=>{if(out[x.k]!=null)return;let end=i+1<at.length?at[i+1].s:t.length;const c=t.indexOf('\n\n[CLOSE-ROUND',x.e);if(c>=0&&c<end)end=c;const c7=t.indexOf('\n\n[LINK-ROUND FORMAT CHECK',x.e);if(c7>=0&&c7<end)end=c7;  out[x.k]=t.slice(x.e,end);});return out;}
const CI_LINE=/^\s*(?:[-*•>]|\d+[.)])?\s*(NOT PRESSED|PRESSED)\s*:\s*(.+)$/i;
const CI_PRESSED=/^(.+?)\s*(?:--|—|–)\s*\[?\s*((?:CR|DR)[1-4])\s*\]?\s*(?:--|—|–)\s*["“](.+)["”]\s*(?:--|—|–)\s*(UNANSWERED|ANSWERED\s+IN\s*\[?\s*((?:CR|DR)[1-4])\s*\]?)\s*\.?$/i;





/* pkgRI3 (reader item 3): true/false when the shared reader reads the line as a CONCEDED count line (for this side / the other side); null when it reads no CONCEDED form, so the old regex decides */
function ri3Count2024(l,side){try{const r=__RL.readLine(String(l==null?'':l));if(r&&r.form==='CONCEDED'&&r.f&&!r.f.restated&&(r.f.side==='DEFENDER'||r.f.side==='CHALLENGER'))return r.f.side===side;}catch(e){}return null;}
/* pkgRI3 part B: the reader's CONCEDED head {side,n} (null: no CONCEDED form, or RESTATED); the first line giving the side's STANDING L (reader STANDING first, else the old one-line regex) */

function ri3StandL2024(T,side,re){for(const l of String(T==null?'':T).split('\n')){let r=null;try{r=__RL.readLine(l);}catch(e){r=null;}
 if(r&&r.form==='STANDING'&&r.f&&!r.f.restated){if(r.f.side===side&&r.f.L!=null)return [l,String(r.f.L)];continue;}const m=l.match(re);if(m)return m;}return null;}
function ciCountSection(text,side){const T=String(text||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');const L=T.split('\n');const head=side==='DEFENDER'?/^[ \t>#-]*CONCEDED LINKS[ \t]*:/i:/^[ \t>#-]*CHALLENGER CONCEDED LINKS[ \t]*:/i;
 const STOP=/^[ \t>#-]*(?:(?:CHALLENGE STANDING|DEFENSE STANDING|CHALLENGER CONCEDED LINKS|CONCEDED LINKS|COLLISION POINTS|CITATION CHECK|OUT-OF-ROUND|DEFENDER CHAIN MARK|CHALLENGER CHAIN MARK|KEYSTONE|CLAUSE|RESULT|CITED-IN RULINGS|NOT PRESSED|PRESSED|REASONING|VERDICT|FLOATING\s*\[?L4\]?)\b|FOOTING\s*:|RULING\s*(?:--|\u2014|\u2013|-|:))/i;
 const i=L.findIndex(l=>{const rr=ri3Count2024(l,side);return rr===null?head.test(l):rr;});if(i<0)return null;const out=[L[i]];for(const l of L.slice(i+1)){if(STOP.test(l))break;out.push(l);}return out.join('\n');}

const PW_CAP=8;
const PW_ROUND={DEFENDER:'DR2',CHALLENGER:'CR3'};
const pwHead=side=>side==='CHALLENGER'?/CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi:/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi; function lnr626(s){s=String(s||'');if(/PREMISE COUNT:\s*\**\s*0\b/i.test(s))return false;return s.split('\n').slice(1).some(l=>/[A-Za-z]{3,}/.test(l)&&!/^\W*(?:none|no premises?)\b/i.test(l));} /* ASK 626 */
function pwList(R,side){const t=String((R&&R[PW_ROUND[side]])||'');let i=-1;for(const m of t.matchAll(pwHead(side)))i=m.index;if(i<0)return null;
 const its=t.slice(i).split(/\n(?=\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:))/i).reduce((a,x,i,A)=>{const H=y=>/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:)/i.test(y)&&(a.f===null||a.f===/^\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\s*$/.test(x)&&i+1<A.length&&H(A[i+1])))a.p[a.p.length-1]+='\n'+x;return a;},{p:[],f:null}).p; /* ASK 626 */
 if(!its.length&&lnr626(t.slice(i)))return null; /* ASK 626 (pwList only; LIB 998 is shared with kvCharges and kvUni): a list under its heading that the system reads no premise from is no list to the K checks (no K-G10, K-P, K-R or broken-press item, no count from it) */ return its.map((x,k)=>{const j=x.search(/PRESSED WITH\s*:/i);let seg=j<0?'':x.slice(j);const b=seg.search(/\n\s*\n/);if(b>=0)seg=seg.slice(0,b);
  const body=seg.replace(/^PRESSED WITH\s*:\s*/i,'');const none=/^[\s*_]*none\b/i.test(body);
  const K=none||j<0?[]:[...ciKeys(body)];
  const P=(none||j<0||typeof PRS==='undefined')?null:PRS.premise(seg,R,PW_ROUND[side],(typeof PRS_L2BAD!=='undefined'?PRS_L2BAD:null));const H=P?[...P.verses.map(v=>v.key),...P.over]:K;  const all=new Set(H.slice(0,PW_CAP));
  const pv=P?new Set(P.verses.filter(v=>v.cls!=='UNPROVEN').map(v=>v.key)):all;
  return {n:k+1,has:j>=0,seg:none?'':seg,keys:new Set([...all].filter(z=>pv.has(z))),all,unproven:[...all].filter(z=>!pv.has(z)),cls:P?P.verses:[],over:H.slice(PW_CAP)};});}
const PW_SEG=/(^|\n|[;.]\s+|--\s*|—\s*|:\s+)(?:[-•>]\s*)?(?:\d+[.)]\s*)?[*_]*\s*(?:(?:the\s+)?(defender|challenger)(?:'s|’s)?\s+)?premises?\s+(\d+(?:\s*(?:-|\u2013|\u2014|to|through)\s*\d+)?(?:(?:\s*,\s*(?:and\s+)?|\s+and\s+|\s*&\s*)\d+(?:\s*(?:-|\u2013|\u2014|to|through)\s*\d+)?)*)\b(?:\s*\(LINK\s+(?:\d+|none)\))?[*_]*(?=\s*(?:is\b|are\b|:|--|—|\(|UNEXHIBITED|CONCEDED|VOID|SUPPORTED|SPARED|STANDS|NOT\b))/gi; /* pkgPWR, ASK 306 */ function pwNums2024(s){const o=[];for(const p of String(s||'').split(/\s*(?:,|\band\b|&)\s*/)){const r=p.match(/^(\d+)\s*(?:-|\u2013|\u2014|to|through)\s*(\d+)$/);if(r){const a=+r[1],b=+r[2];if(b>=a&&b-a<=20){for(let n=a;n<=b;n++)o.push(n);continue;}}const n=parseInt(p,10);if(n>0)o.push(n);}return o;} function pwOwn2024(w){return !w?null:/^defender$/i.test(w)?'CHALLENGER':'DEFENDER';}
const PW_WIT=/unanswer|unnamed|not named|no later|pressed|witness|ruling 372|\b372\b/i;
const PW_FOOT=/\bexhibit|\bfooting\b|\[L[1-3]\]|\bquotations\b|prior layers?/i;
const PW_UNANS=/unanswer|unnamed|not named|no later|not answered|receives no|\bleft\b|leaving|names or answers|without (?:an |any )?answer/i;
const PW_FOOTGROUND=/fewer than two|exhibits? only|only \[L[1-3]\]|no (?:layer )?footing|inadequate footing|one layer kind|single layer/i;
function pwSegments(text,side){const cs=ciCountSection(text,side);if(!cs)return [];const at=[];let m;PW_SEG.lastIndex=0;
 while((m=PW_SEG.exec(cs))){const own=pwOwn2024(m[2]);if(own&&own!==side)continue;at.push({i:m.index+m[1].length,ns:pwNums2024(m[3])});}
 return at.map((x,k)=>{const seg=cs.slice(x.i,k+1<at.length?at[k+1].i:cs.length);const wit=/UNEXHIBITED/.test(seg)&&PW_WIT.test(seg);
  const cl=seg.split(/;\s+|,\s+(?:and|but|while|whereas)\s+|(?<=[.!?]["”'’)]?)\s+(?=[\[("“A-Z])|\s+and\s+(?=(?:it\s+|that\s+block\s+|the\s+block\s+|only\s+)?(?:exhibit|offer|show|rest|give)s?\b)|\s+but\s+(?=(?:it\s+|only\s+)?exhibit)/);
  const keys=new Set();if(wit)for(const c of cl){if(PW_FOOT.test(c)||!PW_UNANS.test(c))continue;for(const k0 of ciKeys(c))keys.add(k0);}
  return {ns:x.ns,seg:seg.trim(),wit,foot:PW_FOOTGROUND.test(seg),keys:[...keys]};});}
const PW_ORD=['CR1','DR1','CR2','DR2','CR3','DR3','CR4','DR4'];
const PW_PRESSR={DEFENDER:['DR1','DR2'],CHALLENGER:['CR1','CR2','CR3']};
const PW_ANSR={DEFENDER:['CR2','CR3','CR4'],CHALLENGER:['DR1','DR2','DR3']};
const pwClauses=s=>String(s||'').split(/;\s+|,\s+(?:and|but|while|whereas)\s+|(?<=[.!?]["”'’)]?)\s+(?=[\[("“A-Z])|\s+and\s+(?=(?:it\s+|that\s+block\s+|the\s+block\s+|only\s+)?(?:exhibit|offer|show|rest|give)s?\b)|\s+but\s+(?=(?:it\s+|only\s+)?exhibit)/);
const pwUnans=s=>{const K=new Set();for(const c of pwClauses(s)){if(PW_FOOT.test(c)||!PW_UNANS.test(c))continue;for(const k of ciKeys(c))K.add(k);}return [...K];};
function pwAnswered(k,side,R){const pr=PW_PRESSR[side].filter(r=>typeof R[r]==='string'&&ciKeys(R[r]).has(k));if(!pr.length)return false;const first=Math.min(...pr.map(r=>PW_ORD.indexOf(r)));
 return PW_ANSR[side].some(r=>PW_ORD.indexOf(r)>first&&typeof R[r]==='string'&&ciKeys(R[r]).has(k));}
function drvBrokenPW(text,R){const items=[],marks=[];const T=String(text||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');const seen=new Set();const PWS={};
 for(const raw of T.split('\n')){const l=raw.trim();const m=l.match(/^(?:[-•]|\d+[.)])?\s*D(\d+)\s+vs\.?\s+C(\d+)\b/i);if(!m)continue;const g=(l.match(/(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED)/)||[])[1];
  if(!g||g==='UNDERDETERMINED')continue;const side=g.split(' ')[0];const id='D'+m[1]+' vs C'+m[2];if(seen.has(id+side))continue;seen.add(id+side);
  if(!PWS[side]){const PL=pwList(R,side);PWS[side]=PL?new Set(PL.flatMap(p=>[...p.keys])):null;PWS[side+'A']=PL?new Set(PL.flatMap(p=>[...(p.all||p.keys)])):null;}const PW=PWS[side];if(!PW)continue;const PA=PWS[side+'A']||PW;
  const U=pwUnans(l);if(!U.length||U.some(k=>PW.has(k)))continue;
  const other=[...ciKeys(l)].filter(k=>PW.has(k)&&!pwAnswered(k,side,R));if(other.length)continue;
  const named=[...ciKeys(l)].filter(k=>PW.has(k));
  const kp=U.some(k=>PA.has(k));
  items.push({rule:kp?'K-P':'K-G11',side,link:id,line:l.slice(0,600),verses:U,pwNamed:named,pwk:[...PW]});
  if(kp){marks.push('[AUDIT v28: DEBATE RULE VIOLATION (K-P) -- '+id+' '+g+' rests, as unanswered, only on '+U.join(', ')+', presses the ledger marks UNPROVEN or carries under no PRESSED WITH; ruling 398: only a proven press is a witness, and an unproven press left unanswered is no BROKEN ground. TRIAL rule: answer it in the cure with RETRACTED for that line, with its reason (the round in brackets, then its words quoted or the verse it cites), and the one CORRECTED RESULT of your whole reply, or with one RESTATED line for it that is not graded LINK BROKEN, or with one RESTATED LINK BROKEN line that names, as left unanswered, a verse that the list against that side carries under PRESSED WITH: and the ledger marks PROVEN or PROVEN BY REFERENCE; it removes no seat. REVIEW THIS ROW.]');continue;}
  marks.push('[AUDIT v26: DEBATE RULE VIOLATION (K-G11) -- '+id+' '+g+' rests, as unanswered, only on '+U.join(', ')+', which no premise of the list against the '+side.toLowerCase()+' (the list that closes '+PW_ROUND[side]+') carries under PRESSED WITH'+(named.length?'; the verses of the line that list carries ('+named.join(', ')+') are each named in a later '+side.toLowerCase()+' round':'')+'. Ruling 392: a verse pressed without a premise is no BROKEN ground. TRIAL rule: answer it in the cure with RETRACTED for that line, with its reason (the round in brackets, then its words quoted or the verse it cites), and the one CORRECTED RESULT of your whole reply, or with one RESTATED line for it that is not graded LINK BROKEN, or with one RESTATED LINK BROKEN line that names, as left unanswered, a verse that the list against that side carries under PRESSED WITH: and the ledger marks PROVEN or PROVEN BY REFERENCE; it removes no seat. REVIEW THIS ROW.]');}
 return {items,marks};}
const KV_KIND=/\bnegations?\b|\bnegative\b|\buniversals?\b|\bclaim\b[^.;]{0,60}\b(?:quote|quoted|quotation)\b[^.;]{0,40}\b(?:do(?:es)?\s+not|never)\s+(?:[a-z]+\s+)?make|\bgo(?:es)?\s+beyond\s+(?:the\s+)?(?:quoted?\b|quotation\b|['‘"“])|\bclaim\b[^.;]{0,30}\bnot\s+(?:made|in)\b[^.;]{0,20}\b(?:quote|quoted|quotation)\b/i; const KV_EXCL=/\bexclu(?:sions?|des?|ding)\b[^.;]{0,40}\b(?:quote|quoted|quotation)\b[^.;]{0,40}\b(?:do(?:es)?\s+not|never)\s+(?:[a-z]+\s+)?(?:makes?|excludes?)\b\s*(?=$|[.;,:)\]])|\b(?:quote|quoted|quotation)\b[^.;]{0,60}\b(?:do(?:es)?\s+not|never)\s+(?:[a-z]+\s+)?(?:makes?|excludes?)\b\s+(?:that|this|the|such|an|any)\s+\bexclu(?:sions?|des?|ding)\b\s*(?=$|[.;,:)\]])/i; /* ASK 376: a K-V ruling may name the kind as an exclusion the quote's words do not make; tested on the masked copy only */
const KV_NOQ=/\bno\s+verbatim\s+quot|\bnot\s+(?:found\s+)?verbatim\b|\bquot(?:e|ation)\s+(?:is\s+)?not\s+found\b|\bwithout\s+a\s+verbatim\s+quot/i;
const kvNorm=s=>String(s==null?'':s).toLowerCase().replace(/[“”"‘’'`*_]/g,'').replace(/[—–-]/g,' ').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
const kvQuotes=s=>{const t=String(s||'');const out=[];for(const m of t.matchAll(/["“]([^"”\n]{1,240})["”]/g))out.push(m[1]);for(const m of t.matchAll(/(?:^|[\s(\[:;,])['‘]((?:[^'’\n]|['’](?=[A-Za-z])){2,160}?)['’](?=$|[\s.,;:!?)\]])/g))out.push(m[1]); return out.map(q=>q.trim()).filter(q=>kvNorm(q).length>=2);};
function kvCharges(R,side){const t=String((R&&R[PW_ROUND[side]])||'');let i=-1;for(const m of t.matchAll(pwHead(side)))i=m.index;if(i<0)return null;
 const its=t.slice(i).split(/\n(?=\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:))/i).reduce((a,x,i,A)=>{const H=y=>/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:)/i.test(y)&&(a.f===null||a.f===/^\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\s*$/.test(x)&&i+1<A.length&&H(A[i+1])))a.p[a.p.length-1]+='\n'+x;return a;},{p:[],f:null}).p; /* ASK 626 */
 return its.map((x,k)=>{const j=x.search(/PRESSED WITH\s*:/i);const pre=j<0?x:x.slice(0,j);const ch=pre.replace(/["“][^"”]*["”]/g,' | ').replace(/(^|[\s(\[:;,])['‘][^'’\n]{2,}?['’](?=$|[\s.,;:!?)\]])/g,'$1 | ');return {n:k+1,charge:' '+kvNorm(ch)+' ',full:' '+kvNorm(pre)+' ',qs:kvQuotes(pre).map(kvNorm)};});}
function kvpOwn2024(seg,ns,out){try{const S=String(seg);let t=S,m;const RX=/(^|[\s,;(])(premises?\s+(\d+(?:(?:\s*,\s*(?:and\s+)?|\s+and\s+|\s*&\s*)\d+)*)\s+(?:is|are|was|were)\s+(?:also\s+|ruled\s+|thus\s+)?VOID\b)/gi;
 while((m=RX.exec(S))){const nn=m[3].split(/\s*(?:,|and|&)\s*/).map(Number).filter(n=>n>0);if(!nn.length||nn.some(n=>(ns||[]).includes(n)))continue;t=t.replace(m[2],' ');out.push({ns:nn,seg:S.slice(m.index+m[1].length).trim()});}
 return t;}catch(e){return String(seg);}}
function kvSegments(text,side){const T=String(text||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');const cs=ciCountSection(T,side)||'';const st=(T.match(new RegExp('^[ \\t>#-]*'+(side==='DEFENDER'?'DEFENSE':'CHALLENGE')+' STANDING[^\\n]*','mi'))||[''])[0],st2=(T.match(new RegExp('^[ \\t>#-]*'+(side==='DEFENDER'?'CHALLENGE':'DEFENSE')+' STANDING[^\\n]*','mi'))||[''])[0];
 const out=[];for(const src of [cs,st,st2]){if(!src)continue;const at=[];let m;PW_SEG.lastIndex=0;while((m=PW_SEG.exec(src))){const own=pwOwn2024(m[2]);if(own?own!==side:src===st2)continue;at.push({i:m.index+m[1].length,ns:pwNums2024(m[3])});}
  at.forEach((x,k)=>{const seg=src.slice(x.i,k+1<at.length?at[k+1].i:src.length);if(!/\bVOID\b/.test(kvpOwn2024(seg,x.ns,out))||((s0=>!/\bVOID\b/.test(s0)&&/\b(?:UNEXHIBITED|SPARED|STANDS|SUPPORTED|CONCEDED|NARROWED|COUNTED)\b/i.test(s0))(seg.split(/(?<=[.!?])\s+/)[0])) ||!/\bVOID\b/.test(String(seg).replace(/(?:\b(?:(?:not|never)\s+(?:be\s+|been\s+|ruled\s+|(?:(?!(?:only|merely|just|simply|solely|because|since|but|yet|even|if|unless|whether)\b)[\w'\u2019-]+\s+)?(?:as|[\w'\u2019-]+(?:ed|en)|held|found|shown|made|kept|left|read)\s+(?:as\s+)?)?|no\s+longer\s+(?:be\s+|been\s+)?(?:(?:as|[\w'\u2019-]+(?:ed|en)|held|found|shown|made|kept|left|read)\s+)?(?:as\s+)?)VOID\b(?!\s+of\b))(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))|(?:\bno\s+(?:[A-Za-z]+\s+){0,3}(?:premise|charge|link)s?(?:\s+of\s+the\s+[A-Za-z]+)?\s+(?:is|are|was|were|stands?)\s+(?:ruled\s+)?VOID\b)(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))|(?:\bnone\s+(?:of\s+(?:the\s+|them\s*)(?:[A-Za-z]+\s+){0,3}(?:(?:premise|charge|link)s?\s+)?)?(?:is|are|was|were)\s+(?:ruled\s+)?VOID\b)(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))|(?:\b(?:rule|ruled|rules|find|finds|found)\s+no\s+(?:[A-Za-z]+\s+){0,3}(?:premise|charge|link)s?\s+VOID\b)(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))|(?:\bneither\b[^.;:]{0,60}?\b(?:is|are)\s+VOID\b)(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))|(?:\bnothing\s+(?:is\s+|was\s+)?(?:ruled\s+)?VOID\b)(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))/gim,' ')))return;  out.push({ns:x.ns,seg:seg.trim()});});}
 return out;}
const KV_UNI=/^(?:only|never|all|none|no|not|every|always|alone|nothing|nowhere|neither|nor|without|cannot|any|reversed|excludes?|excluded)$/;
function kvUni(R,side){const t=String((R&&R[PW_ROUND[side]])||'');let i=-1;for(const m of t.matchAll(pwHead(side)))i=m.index;if(i<0)return [];
 const its=t.slice(i).split(/\n(?=\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:))/i).reduce((a,x,i,A)=>{const H=y=>/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:)/i.test(y)&&(a.f===null||a.f===/^\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\s*$/.test(x)&&i+1<A.length&&H(A[i+1])))a.p[a.p.length-1]+='\n'+x;return a;},{p:[],f:null}).p; /* ASK 626 */
 return its.map((x,k)=>{const j=x.search(/PRESSED WITH\s*:/i);const pre=(j<0?x:x.slice(0,j)).replace(/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:)/i,'');const qs=kvQuotes(pre).map(kvNorm);const qw=new Set(qs.join(' ').split(' ')); /* ASK 626 */
  const ch=kvNorm(pre.replace(/["“][^"”]*["”]/g,' ').replace(/(^|[\s(\[:;,])['‘][^'’\n]{2,}?['’](?=$|[\s.,;:!?)\]])/g,'$1 '));const w=[...new Set(ch.split(' ').filter(x=>KV_UNI.test(x)&&!qw.has(x)))];return {n:k+1,words:w};});}
function kvNames(seg,words){const S=String(seg);return (words||[]).find(w=>{const st=w.replace(/(?:ed|es|s)$/,'');const loose=!/^(?:no|not|any|all|nor)$/.test(w);
 return new RegExp('["“\'‘]'+w+'["”\'’]|\\b'+w.toUpperCase()+'\\b|\\b(?:the\\s+word|adds?|added|universal|negation)\\s+["“\'‘]?'+w+'\\b','').test(S)||(loose&&new RegExp('\\b'+st+'[a-z]{0,3}\\b','i').test(S));})||null;}
function kvRulingOk(seg,n,CH,UNI,R,side){if(KV_NOQ.test(seg)){const vb=kvVerb2024(n,CH,R,side);if(vb)return {ok:false,kind:false,q:null,vb};return {ok:true,why:'no verbatim quote'};}const kvM=String(seg).replace(/["“][^"”\n]*["”]/g,'"Q"').replace(/(^|[\s(\[:;,])['‘](?:[^'’\n]|['’](?=[A-Za-z]))+?['’](?=$|[\s.,;:!?)\]])/g,"$1'Q'");const kind=KV_KIND.test(seg)||KV_KIND.test(kvM)||KV_EXCL.test(kvM); /* ASK 376 */ const c=(CH||[]).find(p=>p.n===n);
 const q=c?kvQuotes(seg).find(q=>c.charge.includes(' '+kvNorm(q)+' ')||(c.full&&c.full.includes(' '+kvNorm(q)+' ')&&!(c.qs||[]).some(z=>(' '+z+' ').includes(' '+kvNorm(q)+' ')))):null;  if(kind&&q)return {ok:true,kind,q};const u=(UNI||[]).find(p=>p.n===n);const w=u?kvNames(seg,u.words):null;
 return w?{ok:true,kind:true,q:w,why:'names the word '+w}:{ok:false,kind,q:q||null};} function kvVerb2024(n,CH,R,side){try{if(!R||!side)return null;const c=(CH||[]).find(p=>p.n===n);if(!c||!c.qs||!c.qs.length)return null;const opp=side==='DEFENDER'?['CR1','CR2']:['DR1','DR2'];const T=opp.filter(k=>typeof R[k]==='string').map(k=>[k,' '+kvNorm(R[k])+' ']);if(!T.length)return null;for(const q of c.qs){if(q.split(' ').length<4)continue;const h=T.find(([k,t])=>t.includes(' '+q+' '));if(h)return {round:h[0],q};}return null;}catch(e){return null;}} /* pkgVBC2, ASK 299 */
function drvVoid(text,ptext,dConc,cConc,dStand,cStand,LN){const items=[],marks=[];if(typeof text!=='string'||typeof ptext!=='string')return {items,marks};const R=ciRounds(ptext);let read=0;
 for(const side of ['DEFENDER','CHALLENGER']){const CH=kvCharges(R,side);if(!CH)continue;const UNI=kvUni(R,side);const done=new Set();
  for(const sg of kvSegments(text,side))for(const n of sg.ns){if(done.has(n)||n>CH.length)continue;done.add(n);read++;const v=kvRulingOk(sg.seg,n,CH,UNI,R,side);if(v.ok)continue;
   const id=side+' premise '+n;const miss=v.vb?'calls premise '+n+' not verbatim; the engine finds its quote word for word in ['+v.vb.round+']: "'+v.vb.q.slice(0,160)+'" (pkgVBC2, ASK 299)':(v.q?'':'quotes no charge words of premise '+n+' that go beyond its quote')+(!v.q&&!v.kind?' and ':'')+(v.kind?'':'names no kind (a negation, a universal, or a claim the words of the quote do not make)');
   items.push({rule:'K-V',side,link:id,premise:n,line:'premise '+n+' ruled VOID: '+sg.seg.replace(/\s+/g,' ').slice(0,400)+' -- the ruling '+miss,conc:side==='DEFENDER'?dConc:cConc,st:side==='DEFENDER'?dStand:cStand,L:(LN&&LN[side])||CH.length});
   marks.push('[AUDIT v26: DEBATE RULE VIOLATION (K-V) -- '+id+': ruled VOID, but the ruling '+miss+(()=>{const u=UNI.find(p=>p.n===n);return u&&u.words.length?' The system\'s universal test found in its charge, not in its quote: '+u.words.join(', ').toUpperCase()+'.':' The system\'s universal test found no negation or universal word in its charge that its quote lacks.';})()+' A charge is VOID as stronger than its quote only when it asserts what the quote does not; the ruling names the word that makes it stronger (as the universal test lists it) or quotes those charge words and names the kind. LIVE rule: left uncured after the cure, it removes the seat. REVIEW THIS ROW.]');}}
 if(!items.length&&read)marks.push('[AUDIT v26: K-V PASS: '+read+' VOID ruling'+(read===1?'':'s')+' read; each quotes the charge words and names the kind; LIVE rule]');
 return {items,marks};}
const LXX_RX=/\bSeptuagint\b|\bLXX\b|\bGreek\s+Old\s+Testament\b|\bGreek\s+(?:translation|version)\s+of\s+the\s+(?:Old\s+Testament|Hebrew)\b/i;
const LXX_REFUSE=/\bnot\s+(?:the\s+Hebrew|footing|a\s+KJV)|\bis\s+not\b|\brefus|\bno\s+weight\b|\bstrik|\bwithdr[ae]w|\bnot\s+(?:rest|stand)|\bcannot\b|\bnever\b/i;
function lxxScan(R){const out=[];for(const rk of ['CR1','DR1','CR2','DR2','CR3','DR3','CR4','DR4']){const t=String((R&&R[rk])||'');if(!t)continue;
  for(const s0 of t.replace(/[*_]+/g,'').split(/\n+|(?<=[.!?]["”’']?)\s+(?=[A-Z\[(])/)){const s=s0.trim();if(!LXX_RX.test(s)||LXX_REFUSE.test(s))continue;const ref=(s.match(/(?:[1-3]\s)?[A-Z][a-z]+\.?\s\d{1,3}:\d{1,3}/)||[])[0];if(!ref)continue;
   out.push({round:rk,ref,s:s.replace(/\s+/g,' ').slice(0,200)});}}
 return out;}

const LXX_DENY=/\bno\b[^.\n]{0,60}\b(?:Septuagint|LXX)\b[^.\n]{0,60}\b(?:occurred|occur|found|appear(?:ed|s)?|made|cited|used|references?|readings?)\b|\b(?:Septuagint|LXX)\b[^.\n]{0,40}\b(?:none|not\s+(?:cited|used|found|occur))\b|\bno\s+(?:Septuagint|LXX)\b/i;
function drvLxx(text,ptext){const items=[],marks=[];if(typeof text!=='string'||typeof ptext!=='string')return {items,marks};const L=lxxScan(ciRounds(ptext));if(!L.length)return {items,marks};
 const T=netUnwrap(text).replace(/[*_`]+/g,'');const m=T.match(LXX_DENY);if(!m)return {items,marks};const side=/^C/.test(L[0].round)?'DEFENDER':'CHALLENGER';
 const line=(T.split('\n').find(l=>LXX_DENY.test(l))||m[0]).trim();
 items.push({rule:'K-LXX',side,link:'CITATION CHECK',line,lxx:L});
 marks.push('[AUDIT v27: DEBATE RULE VIOLATION (K-LXX) -- CITATION CHECK: the text says no Septuagint reading occurred ("'+m[0].replace(/[\[\]"]/g,'').slice(0,120)+'"), but the system scan found '+L.map(x=>'['+x.round+'] at '+x.ref).join(', ')+'. TRIAL rule: answer it in the cure; it removes no seat. REVIEW THIS ROW.]');
 return {items,marks};}
function drvPressWith(text,ptext,dConc,cConc,dStand,cStand,LN){const items=[],marks=[];if(typeof text!=='string'||typeof ptext!=='string')return {items,marks};
 const R=ciRounds(ptext);let read=0;
 for(const side of ['DEFENDER','CHALLENGER']){const conc=side==='DEFENDER'?dConc:cConc;if(typeof conc!=='number'||conc<1)continue;
  const PL=pwList(R,side);if(!PL)continue;const PW=new Set();PL.forEach(p=>p.keys.forEach(k=>PW.add(k)));const PA=new Set();PL.forEach(p=>(p.all||p.keys).forEach(k=>PA.add(k)));const VD=lbVoid(text,side);
  for(const sg of pwSegments(text,side)){if(!sg.wit)continue;read++;const bad=sg.keys.filter(k=>!PW.has(k));if(!bad.length||bad.length<sg.keys.length||sg.foot)continue;
   for(const n of sg.ns){if(VD.all||VD.set.has(n))continue;const id=side+' premise '+n;if(items.some(y=>y.link===id))continue;
    const kp=bad.some(k=>PA.has(k));
    items.push({rule:kp?'K-P':'K-G10',side,link:id,premise:n,line:'premise '+n+': counted UNEXHIBITED on '+bad.join(', ')+(kp?', which the ledger marks UNPROVEN, not a witness (ruling 398); ':', which no premise of the list that closes ['+PW_ROUND[side]+'] carries under PRESSED WITH; ')+'the count reads: '+sg.seg.replace(/\s+/g,' ').slice(0,360),verses:bad,conc,st:side==='DEFENDER'?dStand:cStand,L:(LN&&LN[side])||PL.length,void:lbVoidList(VD),
     pw:PL.filter(p=>p.has).map(p=>({n:p.n,seg:p.seg.slice(0,1500)}))});
    if(kp)marks.push('[AUDIT v28: DEBATE RULE VIOLATION (K-P) -- '+id+': '+(side==='DEFENDER'?'CONCEDED LINKS':'CHALLENGER CONCEDED LINKS')+' counts it UNEXHIBITED on '+bad.join(', ')+', a press the ledger marks UNPROVEN: it carries no MEANS sentence with an [L2] or [L3] and no checked PROVEN IN reference. Ruling 398: only a proven press is a witness. TRIAL rule: answer it in the cure with CORRECTED COUNT for that side without that premise and the CORRECTED STANDING that count makes true; it removes no seat. REVIEW THIS ROW.]');else
    marks.push('[AUDIT v26: DEBATE RULE VIOLATION (K-G10) -- '+id+': '+(side==='DEFENDER'?'CONCEDED LINKS':'CHALLENGER CONCEDED LINKS')+' counts it UNEXHIBITED on '+bad.join(', ')+', which no premise of the list against the '+side.toLowerCase()+' (the list that closes '+PW_ROUND[side]+') carries under PRESSED WITH. Ruling 392: a press must have a premise behind it; a verse pressed without one is not a witness, and leaving it unanswered never counts. TRIAL rule: answer it in the cure; it removes no seat. REVIEW THIS ROW.]');}}}
 const pass=!items.length;
 {const B=drvBrokenPW(text,R);B.items.forEach(x=>items.push(x));B.marks.forEach(x=>marks.push(x));}
 {const V=drvVoid(text,ptext,dConc,cConc,dStand,cStand,LN);V.items.forEach(x=>items.push(x));V.marks.forEach(x=>marks.push(x));}
 {const X=drvLxx(text,ptext);X.items.forEach(x=>items.push(x));X.marks.forEach(x=>marks.push(x));}
 {const F9=kfLines(text,R);F9.items.forEach(x=>items.push(x));F9.marks.forEach(x=>marks.push(x));}
 {const ML=mlsLines2024(text,R,kkjvRows());ML.items.forEach(x=>items.push(x));ML.marks.forEach(x=>marks.push(x));} /* pkgMLS (ASK 351) */
 {const RD=rudLines2024(text,kkjvRows());RD.items.forEach(x=>items.push(x));RD.marks.forEach(x=>marks.push(x));} /* ASK 354 */
    {const FC=kfcLines(text,R);FC.items.forEach(x=>items.push(x));FC.marks.forEach(x=>marks.push(x));}
    {const FF=kffLines(text,R);FF.items.forEach(x=>items.push(x));FF.marks.forEach(x=>marks.push(x));}
 {const R9=krLines(text,R);R9.items.forEach(x=>items.push(x));R9.marks.forEach(x=>marks.push(x));}
 {const X9=kl2Lines(text,l2Data());X9.items.forEach(x=>items.push(x));X9.marks.forEach(x=>marks.push(x));} {const X10=kl2gLines(text);X10.items.forEach(x=>items.push(x));X10.marks.forEach(x=>marks.push(x));}
 {const W9=kwLines421(text,R);W9.items.forEach(x=>items.push(x));W9.marks.forEach(x=>marks.push(x));}
 if(pass)marks.push('[AUDIT v26: K-G10 PASS: '+read+' UNEXHIBITED witness ground'+(read===1?'':'s')+' read; every witness named is carried under a listed premise\'s PRESSED WITH; TRIAL rule]');
 return {items,marks};}
const lbKinds=block=>lbFoot(block);
function lbBlocks(t,stopRe){let s=String(t||'');if(stopRe){const c=s.search(stopRe);if(c>=0)s=s.slice(0,c);}const H=[...s.matchAll(/^[ \t>*#_-]*LINK\s+(\d+)[^\n]*/gmi)];
 return H.map((h,i)=>({j:i+1,n:+h[1],head:h[0].replace(/^[ \t>*#_-]+/,'').replace(/[*_]+/g,'').trim(),text:s.slice(h.index,i+1<H.length?H[i+1].index:s.length)}));}
function lbVoid(text,side){const T=String(text||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');const out=new Set();let all=false;
 const st=(T.match(new RegExp('^[ \\t>#-]*'+(side==='DEFENDER'?'DEFENSE':'CHALLENGE')+' STANDING[^\\n]*','mi'))||[''])[0];
 const sec=(ciCountSection(T,side)||'')+'\n'+st;
 for(const s of sec.split(/(?<=[.;])\s+|\n/)){if(!/\bVOID\b/.test(s))continue;if(!/\bVOID\b/.test(String(s).replace(/(?:\b(?:not|never)\s+(?:be\s+|been\s+|ruled\s+)?VOID\b)(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))|(?:\bno\s+(?:[A-Za-z]+\s+){0,3}(?:premise|charge|link)s?(?:\s+of\s+the\s+[A-Za-z]+)?\s+(?:is|are|was|were|stands?)\s+(?:ruled\s+)?VOID\b)(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))|(?:\bnone\s+(?:of\s+(?:the\s+|them\s*)(?:[A-Za-z]+\s+){0,3}(?:(?:premise|charge|link)s?\s+)?)?(?:is|are|was|were)\s+(?:ruled\s+)?VOID\b)(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))|(?:\b(?:rule|ruled|rules|find|finds|found)\s+no\s+(?:[A-Za-z]+\s+){0,3}(?:premise|charge|link)s?\s+VOID\b)(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))|(?:\bneither\b[^.;:]{0,60}?\b(?:is|are)\s+VOID\b)(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))|(?:\bnothing\s+(?:is\s+|was\s+)?(?:ruled\s+)?VOID\b)(?!\s*,?\s*(?:except|but|save|besides|other\s+than)\s+(?:for\s+)?(?:premises?\s+)?\d+(?:\s*(?:,|and|or)\s*(?:premises?\s+)?\d+)*\s*(?:[.;:]|$))/gim,' ')))continue;
  const ns=[...s.matchAll(/\bPremises?\s+(\d+(?:\s*(?:,\s*(?:and|or|&)?|and|&|or)\s*\d+)*)/gi)]  .flatMap(m=>m[1].match(/\d+/g).map(Number));
  if(ns.length)ns.forEach(n=>out.add(n));else if(/\b(?:each|all|every|both|the\s+(?:six|five|four|three|two|\d+)\s+(?:charges|premises|links))\b/i.test(s))all=true;}
 return {all,set:out,has:j=>all||out.has(j)};}
function drvBlocks(text,ptext,dConc,cConc,dStand,cStand,CPV,LN){const items=[],marks=[];if(typeof text!=='string'||typeof ptext!=='string')return {items,marks};const R=ciRounds(ptext);
 const S={CHALLENGER:lbBlocks(R.DR3),DEFENDER:lbBlocks(R.CR3,/CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/i)};
 for(const side of ['DEFENDER','CHALLENGER']){const sc=side==='DEFENDER'?dConc:cConc;if(typeof sc!=='number')continue;const cp=drvCPA(CPV&&CPV[side],LN&&LN[side]);if(!cp.present&&sc!==0)continue;const VD=lbVoid(text,side);
  for(const b of S[side]){if(/:\s*\**\s*CONCEDED\b/i.test(b.head)||/^LINK\s+\d+[^:\n]*:\s*\**\s*CONCEDED\b/i.test(b.head))continue;const k=lbKinds(b.text);if(k.length>=2)continue;
   if(cp.present&&cp.set.has(b.j))continue;if(VD.has(b.j))continue;const id=side+' premise '+b.j;
   items.push({rule:'K-LB',side,link:id,premise:b.j,line:'['+(side==='CHALLENGER'?'DR3':'CR3')+'] '+b.head.slice(0,160)+' -- exhibits '+(k.length?k.join(' and '):'no layer kind')+'; fewer than two prior layers',kinds:k,conc:cp.present?cp.set.size:sc,st:side==='DEFENDER'?dStand:cStand,L:(LN&&LN[side])||null,void:lbVoidList(VD)});
   marks.push('[AUDIT v26: DEBATE RULE VIOLATION (K-LB) -- '+id+': the link-round block ('+(side==='CHALLENGER'?'DR3':'CR3')+' LINK '+b.n+') exhibits '+(k.length?k.join(' and '):'no layer kind')+', fewer than two prior layers (the burden rule), and '+(side==='DEFENDER'?'CONCEDED LINKS':'CHALLENGER CONCEDED LINKS')+' does not count it as UNEXHIBITED or rule it VOID. TRIAL rule: answer it in the cure; it removes no seat. REVIEW THIS ROW.]');}}
 return {items,marks};}
const NET_STATE=[
 /\b(?:do|does|did)\s+not\s+(?:\S+\s+){0,4}?(?:state|name|deny|assert(?:(?<!\b(?:that|this|its|the)\s+(?:\[[CD]R\d\]\s+)?quotation\b[^;.]{0,100}assert)|(?!s?\s+(?:the\s+)?added\b)))s?\b/i,
 /\bin\s+(?:its|their)\s+own\s+words\s+(?:state|name|assert|deny)s?\s+no\b/i,
 /\bnot\s+stated\b/i,
 /\bunstated\b/i,
 /\b(?:never|neither|nor)\s+(?:names?|states?)\b/i,
 /\bnone\s+of\s+(?:those|them|these|the)\b[^;.]*?\b(?:states?|names?)\b/i,
 /\bno\s+(?:verse|witness|row|passage)s?\s+(?:\S+\s+){0,3}?(?:states?|names?)\b/i,
 /\b(?:no|neither|nor)\s+(?:\S+\s+){0,2}?(?:verse|witness|row|passage|text)(?:['\u2019]s|s)?\s+own\s+words\s+(?:\S+\s+){0,2}?(?:states?|names?|says?)\b/i,
 /\bnames?\s+no\b/i,
 /\bnames?\b[^;.]{0,60}?\b(?:rather\s+than|not)\b[^;.]{0,30}?\bbegett/i,
 /\bstating\b[^;.]{0,40}?\bin\s+(?:its|their)\s+own\s+words\b/i,
 /\bnowhere\s+(?:states?|names?|says)\b/i,
 /\bno\s+(?:exhibit|passage|text)s?\s+(?:\S+\s+){0,4}?(?:says?|states?)\b/i,
 /\bwithout\s+(?:a\s+single|any|one)\s+(?:\S+\s+){0,2}?(?:text|verse|witness|row|passage)s?\s+(?:stating|naming|that\s+states?)\b/i];
const NET_ANSWER=/((?:defen[cs]e|defender|challenger|rounds?|block|reply|answer|link\s+round|\[?[CD]R\d\]?|\(?[CD]R\d\)?)[^;.]{0,60}?)((?:do|does|did)\s+not\s+(?:\S+\s+){0,4}?name[sd]?|never\s+names?|not\s+named)(?=[^;.]{0,50}?(?:\d+:\d+|witness|verses?|them|those|rows?))/gi;
const NET_ANSWER_R=/(\b(?:which|whom)\s+(?:the\s+)?(?:later\s+)?(?:defen[cs]e|defender|challenger|rounds?|block|reply|link\s+round|\[?\(?[CD]R\d\]?\)?)(?:'s\s+(?:\S+\s+){0,2}?)?\s*)((?:do|does|did)\s+not\s+(?:\S+\s+){0,2}?name[sd]?|never\s+names?)\b/gi;
const NET_ANSWER_U=[/((?:defen[cs]e|defender|challenger|rounds?|block|reply|link\s+round|\[?[CD]R\d\]?|\(?[CD]R\d\)?)[^;.]{0,60}?\b(?:left|leaves|leave)\s+(?:\S+\s+){0,6}?)unstated\b/gi,
 /(\b(?:went|goes|go|was|were|remains?|remained|stays?|stayed)\s+)unstated(?=\s+(?:in|by|at)\s+(?:(?:the\s+)?(?:defen[cs]e|defender|challenger|link\s+round|rounds?)\b|\[?\(?[CD]R\d))/gi];
const NET_QUOTE=/["“][^"”\n]{2,}?["”]/g;
const NET_CONC=/\bCONCEDED\s*\(\s*stated\s*\)/i;
const NET_QUOTE1=/(?<=^|[\s(\[:])'[^'\n]{3,200}?'(?=[\s,.;:)\]]|$)/g;
function netMask(cl){let t=String(cl).replace(NET_QUOTE,'"[quote]"').replace(NET_QUOTE1,"'[quote]'").replace(NET_ANSWER,'$1[answer-check]').replace(NET_ANSWER_R,'$1[answer-check]');for(const rx of NET_ANSWER_U)t=t.replace(rx,'$1[answer-check]');return t;}

const NET_REPORT=/\b(?:stated|granted|says|said|conceded|argued|admitted)\s+that\b|\b(?:conceding|concedes|admitting|admits|granting|grants)\b/i;
const NET_CLAIM=/\b(?:challenger|defender)\s+(?:reads|read|claims|claimed|says|said|argues|argued|takes|took|holds|asserts|asserted|presses|pressed)\b[^;]{0,160}?\b(?:as\s+(?:saying|stating|meaning)|to\s+(?:say|state|mean))\b/i;
const NET_PLURAL=/\b(?:rows|verses|witnesses|speeches|they|these|those|them|none|neither|read\s+together|idiom)\b|\bno\s+(?:verse|witness|row)\b|\b(?:\d?\s?[A-Z][a-z]+\s+\d+:\d+)[^;.]{0,40}?\band\s+(?:\d?\s?[A-Z][a-z]+\s+)?\d+:\d+|\bscripture\b|\bnowhere\b|\bno\s+(?:exhibit|passage|text)s?\b|\ba\s+single\s+(?:\S+\s+)?(?:text|verse|witness|row|passage)\b/i;
const NET_PRECEPT=/\b(?:scriptures?|precept\s+upon\s+precept)\b/i;
const netFoot=s=>/\b(?:[1-3]\s?)?[A-Z][a-z]+\.?\s+\d+:\d+/.test(String(s||''))||/\[L[1-3]\]/.test(String(s||''));const netPrecept=(cl,line)=>NET_PRECEPT.test(cl)&&(netFoot(cl)||netFoot(line));
const NET_HEAD=/^(RESULT|KEYSTONE|DEFENSE STANDING|CHALLENGE STANDING|CHALLENGER CONCEDED LINKS|CONCEDED LINKS|DEFENDER CHAIN MARK|CHALLENGER CHAIN MARK)\s*:/;
const NET_SKIP=/^(?:CLAUSE|CITATION CHECK|COLLISION POINTS)\b/i;
function netSide(cl,at){const sub=cl.slice(Math.max(0,at-90),at);if(/\bneither\s+side|\bboth\s+(?:sides|chains)|\beither\s+way\b/i.test(cl))return 'BOTH';
 const d=sub.search(/\bdefender/i),c=sub.search(/\bchallenger/i);if(d<0&&c<0)return 'CHALLENGER';return d>c?'DEFENDER':'CHALLENGER';}
function netUnwrap(text){let t=String(text||'');const s=t.trim();if(s[0]==='{'){const s2=(!/\}\s*$/.test(s)&&/"\s*$/.test(s))?s+'}':s;  const i=s2.lastIndexOf('}');try{const j=JSON.parse(s2.slice(0,i+1));if(j&&typeof j.reasoning==='string')return j.reasoning;}catch(e){}}return t;}
function netLines(text,links,DL){const out=[];const T=netUnwrap(text).replace(/[*_`]+/g,'');const L=Array.isArray(links)?new Set(links.map(x=>String(x).toUpperCase())):null;
 let inOOR=false,first=true;
 for(const raw of T.split('\n')){const line=raw.trim();if(!line)continue;const u=line.toUpperCase();
  if(/^OUT-OF-ROUND CONCESSIONS\b/.test(u)){inOOR=true;continue;}
  if(inOOR){if(/^(?:DEFENDER|CHALLENGER)\s*\|/.test(u)||/^NONE\b/.test(u))continue;inOOR=false;}
  if(/^(?:DEFENDER|CHALLENGER)\s*\|/.test(u)||line[0]==='['){first=false;continue;}
  let item=null,vs=false;
  const mc=u.match(/^(?:[-•]|\d+[.)])?\s*(D\d+)(?:\s+VS\.?\s+(C\d+))?\b/);
  const mh=u.match(NET_HEAD);
  if(mc){item=mc[1]+(mc[2]?' vs '+mc[2]:'');vs=!!mc[2]&&(!L||L.has(mc[2]));}
  else if(mh)item=mh[1];
  else if(first)item='REASONING';
  first=false;
  if(!item||NET_SKIP.test(u)||(ri5Fd2024(line,'CHAIN MARK','mark')!=null?ri5Fd2024(line,'CHAIN MARK','mark')==='FOOTED':/^(?:DEFENDER|CHALLENGER) CHAIN MARK\s*:\s*FOOTED\b/.test(u)))continue; /* pkgRI6 item 7 */
  const clauses=drvGround(line,DL).split(  /;|(?<=[.!?])\s+(?=[A-Z\[])|\s--\s|\s—\s/);
  for(const cl0 of clauses){const cl=netMask(cl0);if(!NET_STATE.some(rx=>rx.test(cl)))continue;
   const hit=NET_STATE.find(rx=>rx.test(cl));const at=cl.search(hit);if(NET_REPORT.test(cl.slice(0,at))||NET_CONC.test(cl.slice(0,at))||(NET_CLAIM.test(cl.slice(0,at))&&!NET_PLURAL.test(cl)))continue;if(netPrecept(cl0,drvGround(line,DL)))continue;
   if(!vs&&!NET_PLURAL.test(cl))continue;
   out.push({item,side:item==='DEFENDER CHAIN MARK'?'DEFENDER':item==='CHALLENGER CHAIN MARK'?'CHALLENGER':netSide(cl,at),line});break;}}
 return out;}
function drvLabAt(t,side,from){const re=new RegExp('AGAINST THE '+side+', answered in [^:\\n]{0,40}:','g');re.lastIndex=from||0;const m=re.exec(String(t));return m?m.index:-1;}
function drvChainOf(ptext,side){const t=String(ptext||'');const cut=s=>{s=s.replace(/[*_`#]+/g,'').replace(/\s+/g,' ').trim();return s.length>110?s.slice(0,107)+'...':s;};
 if(side==='DEFENDER'){const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const L=[];
  for(const l of t.slice(i).split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(\S.*)$/i);if(m){L.push('LINK '+m[1]+' -- '+cut(m[2]));continue;}if(L.length&&l.trim())break;}
  return L.length?{where:'DECLARED CHAIN',links:L}:null;}
 const i=drvLabAt(t,'CHALLENGER',0);if(i<0)return null;const k=t.indexOf('A verse marked NOT NAMED',i);
 const L=t.slice(i,k<0?t.length:k).split('\n').map(l=>l.trim()).filter(l=>/^premise \d+/.test(l)).map(l=>{const m=l.match(/^premise (\d+)(?: \(LINK \d+\))?:\s*(.*)$/);return 'C'+m[1]+' -- '+cut(m[2].replace(/\s*NOT NAMED:.*$/,''));});
 return L.length?{where:'LEDGER [DR3]',links:L}:null;}
function drvChains(ptext,x){const sides=(/ vs C\d+$/.test(x.link)||x.side==='BOTH')?['DEFENDER','CHALLENGER']:[x.side||'CHALLENGER'];
 return sides.map(sd=>{const c=drvChainOf(ptext,sd);return sd+' CHAIN'+(c?' ('+c.where+'): '+c.links.join('; '):': not found in the prompt; weigh its links as the rounds give them');}).join(' || ');}
const CNT_HEAD=/^[ \t>#-]*(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:/i;
const KN_NARROW=/\b(?:drop(?:s|ped)?\s+(?:any|the|my|that)\s+(?:\S+\s+){0,2}?(?:claim|form|limb|reading)|no\s+longer\s+(?:claim|hold|assert|rest)|(?:do|does)\s+not\s+(?:claim|assert|need)|narrow\w*|limb\s+(?:is\s+)?dropped|\bonly\b|\balone\b)/i;
const KN_SURR=/\b(?:I\s+concede|concede[sd]?\s+(?:the\s+|this\s+)?link|withdraw\w*|surrender\w*|CONCEDED\b|I\s+yield|I\s+grant\s+the\s+link)/i;
function cntItems(text){const out=[];const T=netUnwrap(text).replace(/[*_`]+/g,'');
 for(const raw of T.split('\n')){const line=raw.trim();const h=line.match(CNT_HEAD);if(!h)continue;const label=h[1].toUpperCase();const body=line.slice(h[0].length);
  const qs=[];const masked=body.replace(NET_QUOTE,q=>{qs.push(q);return '"[quote'+(qs.length-1)+']"';});
  for(const p0 of masked.split(/(?=\b[Pp]remises?\s+\d|\bLINK\s+\d+\s*(?:\(|:))/)){const pm=p0.match(/^[Pp]remises?\s+(\d+)(?:\s*\(\s*LINK\s+(\d+)\s*\))?/)||(m2=>m2?[m2[0],m2[2]||m2[1],m2[1]]:null)(p0.match(/^LINK\s+(\d+)\s*(?:\(\s*premise\s+(\d+)\s*\))?/i));if(!pm)continue;
   const quotes=[...p0.matchAll(/"\[quote(\d+)\]"/g)].map(m=>qs[+m[1]]);const one=/^(?:[Pp]remise|LINK)\s/.test(p0);
   const tag=/\bCONCEDED\s*\(\s*stated\s*\)/i.test(p0)?'CONCEDED':(/\bUNEXHIBITED\b/.test(p0)&&!/\b(?:not|never|nor)\s+UNEXHIBITED\b/i.test(p0))?'UNEXHIBITED':(/\bVOID\b/.test(p0)?'VOID':(/\bSUPPORTED\b/.test(p0)?'SUPPORTED':null));
   out.push({label,side:label==='CONCEDED LINKS'?'DEFENDER':'CHALLENGER',n:+pm[1],link:pm[2]?+pm[2]:+pm[1],one,tag,quotes,text:p0.trim(),line});}}
 return out;}
function kwiCut2024(t,i){const old=t.slice(i).split(/(?<=[.!?])\s|\n/)[0].slice(0,220).trim();if(((old.match(/"/g)||[]).length%2)===0)return old;const ln=t.slice(i).split('\n')[0];let q=false;for(let k=0;k<ln.length;k++){const c=ln[k];const nx=ln.slice(k+1);if(c==='"'){q=!q;if(!q&&/[.!?]$/.test(ln.slice(0,k))&&/^(?:\s|$)/.test(nx)){const r=ln.slice(0,k+1).trim();return r.length<=300?r:old;}continue;}if(!q&&/[.!?]/.test(c)&&/^[\u201d')\]]*(?:\s|$)/.test(nx)){const r=(ln.slice(0,k+1)+(nx.match(/^[\u201d')\]]*/)||[''])[0]).trim();return r.length<=300?r:old;}}return old;}
function kwiSq2024(s){let o=false;return String(s).replace(/["\u201c\u201d]/g,c=>c==='\u201c'?'\u2018':c==='\u201d'?'\u2019':((o=!o)?'\u2018':'\u2019'));}
function kwLines421(text,R){const items=[],marks=[];if(!R)return {items,marks};const RX=/\bI\s+(?:(?:also|now|further|readily|freely|fully|plainly|openly|likewise|therefore|thus|hereby|still|so)\s+){0,2}(?:do\s+not\s+claim|no\s+longer\s+claim|no\s+longer\s+rest|do\s+not\s+rest|withdraw|grant|concede|drop|admit|retract|give\s+up|accept(?=\s+that\b)|agree(?=\s+that\b))\b/gi; /* pkgKGL, pkgKAG */
 for(const [side,rks] of [['DEFENDER',['CR2','CR3','CR4']],['CHALLENGER',['DR2','DR3','DR4']]]){let n=0,gn=0;
  for(const rk of rks){const t=String(R[rk]||'').replace(/[*_`]+/g,'');if(!t)continue;let __pe=-1;/* pkgKDN rev 3 */
   for(const m of t.matchAll(RX)){if(/do\s+not\s+rest$/i.test(m[0])&&(!/4$/.test(rk)||m.index<__pe))continue;/* pkgKDN rev 3: closing rounds only; not twice in one quoted sentence */const pg=/^I\s+(?:grant|concede)$/i.test(m[0]);/* pkgKNC */const pre=t.slice(0,m.index);{const ls=pre.lastIndexOf('\n')+1;const le=t.indexOf('\n',m.index);const ln=t.slice(ls,le<0?t.length:le);const bf=t.slice(ls,m.index);if((/^\s*#/.test(ln)&&!/[.!?]["\u201d']?\s*$/.test(ln))||(/(?:^|[.!?:]["\u201d')]?\s+)[\s#>-]*what\s+(?:I\s+(?:\w+\s+){0,2}(?:do\s+not\s+claim|no\s+longer\s+claim|no\s+longer\s+rest|do\s+not\s+rest|withdraw|grant|concede|drop|admit|retract|give\s+up|set\s+aside|release)\s*(?:,\s*(?:and|or)?|and|or)\s*what\s+)*$/i.test(bf)&&(()=>{const h=t.slice(m.index).match(/^I\s+(?:\w+\s+){0,2}(?:do\s+not\s+claim|no\s+longer\s+claim|no\s+longer\s+rest|do\s+not\s+rest|withdraw|grant|concede|drop|admit|retract|give\s+up|set\s+aside|release)(?:\s*(?:,\s*(?:and|or)?|and|or)\s*what\s+I\s+(?:\w+\s+){0,2}(?:do\s+not\s+claim|no\s+longer\s+claim|no\s+longer\s+rest|do\s+not\s+rest|withdraw|grant|concede|drop|admit|retract|give\s+up|set\s+aside|release))*(?:\s+on)?\s*(?:[.!?]|:?[ \t]*(?:\n|$))/i);if(!h)return false;let r=t.slice(m.index+h[0].length);const e=r.search(/\n[ \t]*#|\n[ \t>-]*what\s+I\s+(?:\w+\s+){0,2}(?:do\s+not\s+claim|no\s+longer\s+claim|no\s+longer\s+rest|do\s+not\s+rest|withdraw|grant|concede|drop|admit|retract|give\s+up|set\s+aside|release)/i);if(e>=0)r=r.slice(0,e);return /\bI\s+(?:\w+\s+){0,2}(?:do\s+not\s+claim|no\s+longer\s+claim|no\s+longer\s+rest|do\s+not\s+rest|withdraw|grant|concede|drop|admit|retract|give\s+up|set\s+aside|release)\b/i.test(r);})())/* pkgKWH: heading-shaped "What I grant and what I withdraw." */||((bf.match(/["\u201c\u201d]/g)||[]).length%2===1)||/^(?:\s*,?\s*(?:and\s+|or\s+)?(?:set\s+aside|do\s+not\s+claim|no\s+longer\s+claim|no\s+longer\s+rest|do\s+not\s+rest|withdraw|grant|concede|drop|admit|retract|give\s+up))*\s*(?:none|nothing|no)\b/i.test(t.slice(m.index+m[0].length))||(()=>{const z=bf.replace(/^[\s>*#-]*(?:\[[A-Za-z]{1,3}\d*\][\s:]*)*/,'');const k=[...z.matchAll(/[.!?]["”')\]]?\s+/g)].pop();const ld=(k?z.slice(k.index+k[0].length):z).trim();const sq=t.slice(m.index).split(/(?<=[.!?])["”')\]]?\s/)[0].trim();return /\?["”')\]]?$/.test(sq)||/^(?:if|unless|should|nor)\b[^,;:]*$/i.test(ld);})()/* pkgKGL */||(/(?:accept|agree)$/i.test(m[0])&&/^\s+that\s+(?!(?:it|he|she|they|we|you|this|these|those|there|then|so|is|was)\b)[a-z][\w'’-]*(?:\s+(?:in|of|on)\s+(?:the|a|an)(?:\s+[a-z]+){1,2})?\s*(?:[.;,:!?)]|--|—|–|and\b|against\b)/.test(t.slice(m.index+m[0].length)))/* pkgKAG */){n++;continue;}}  const hd=[...pre.matchAll(/(?:^|\n)[ \t>#-]*((?:LINK\s*\d+|[DC]\d+)\b[^\n:]{0,40}):/gi)].pop();const lab=hd?(hd[1].match(/^(?:LINK\s*\d+|[DC]\d+)\b/i)||[hd[1]])[0].replace(/\s+/g,' ').trim().slice(0,30):'no link heading';
    let s=kwiCut2024(t,m.index);if(/do\s+not\s+rest$/i.test(m[0])&&/^\s+(?:[^\s.!?]+\s+){0,4}?on\s+(?:it|them|this|that|these|those|either|both|one)\b[^.!?\n]{0,60}[.!?]?["\u201d']?\s*$|^\s+on\s*[.!?]?["\u201d']?\s*$/i.test(s.slice(m[0].length))){const tl=(x,n)=>x.length>n?x.slice(x.length-n).replace(/^\S*\s+/,''):x;const iq=p=>{const ln=t.slice(t.lastIndexOf('\n',p-1)+1,p);return (ln.split('"').length-1)%2===1||ln.split('\u201c').length>ln.split('\u201d').length;};const bd=x=>Math.max(t.lastIndexOf('\n',x-1)+1,...[...t.slice(0,x).matchAll(/[.!?]["\u201d']?\s+/g)].filter(z=>!iq(z.index+z[0].length)).map(z=>z.index+z[0].length));/* pkgKDN rev 3 (c) */const l0=bd(m.index);const own=t.slice(l0,m.index);if(/[A-Za-z0-9]/.test(own))s=(tl(own,Math.max(0,300-s.length))+s).trim();else{let q=l0;while(q>0&&/\s/.test(t[q-1]))q--;const pv=q>0?t.slice(bd(q-1),q).trim():'';if(/[A-Za-z0-9]/.test(pv))s=(tl(pv,Math.max(0,300-s.length))+' '+s).trim();else{const nx=t.slice(m.index+s.length).match(/^\s*([^\n]*?[.!?]["\u201d']?)(?=\s|$)/);if(nx&&/[A-Za-z0-9]/.test(nx[1])&&s.length+1+nx[1].length<=300)s=s+' '+nx[1];}/* pkgKDN rev 3 (a) */}}/* pkgKDN: name what "it" is */const pb=/(?:accept|agree)$/i.test(m[0])&&/^\s+that\s*(?:[.!?,;]|--|—|–|as\b)/i.test(s.slice(m[0].length));/* pkgKAG */if(pb||/^\s*(?:it|that|this|so|them|these|those)?\s*[.!?]?["\u201d']?\s*$/i.test(s.slice(m[0].length))){const bnd=x=>Math.max(t.lastIndexOf('\n',x-1)+1,...[...t.slice(0,x).matchAll(/[.!?]["\u201d']?\s+/g)].map(z=>z.index+z[0].length));const ls2=bnd(m.index);const own=t.slice(ls2,m.index).replace(/[,;:\s]*(?:which|as|that|this)?\s*$/i,'');if(/[A-Za-z0-9]/.test(own)){if(pb||!/[A-Za-z0-9]/.test(s.slice(m[0].length)))s=(t.slice(ls2,m.index)+s).slice(0,220).trim();}else{let q=ls2;while(q>0&&/\s/.test(t[q-1]))q--;const pv=q>0?t.slice(bnd(q-1),q).trim():'';if(!/[A-Za-z0-9]/.test(pv)||!(/[.!?]["\u201d')]?$/.test(pv)||/"[^"]{3,}"|\u201c[^\u201d]{3,}\u201d/.test(pv))){n++;continue;}s=(pv+' '+s).slice(0,300).trim();}  }  if(/(?:grant|concede|admit|accept|agree)$/i.test(m[0])&&!/\b(?:[DC][1-9]\d*|(?:LINK|[Ll]ink)\s*\d+|[Pp]remise\s*\d+|P\d+\.\d+)\b/.test(s)){n++;continue;}/* ASK 519: a grant-class sentence that names no link, premise or press is not raised; n still counts it */n++;const id=side+' '+rk+' '+lab+' #'+n;
    __pe=m.index+kwiCut2024(t,m.index).length;/* pkgKDN rev 3 (b) */items.push({rule:'K-W',side,link:id,line:'['+rk+'] '+lab+': "'+kwiSq2024(s)+'"'});
    marks.push('[AUDIT v30: WITHDRAWAL TO ANSWER (K-W; ruling 421) -- '+id+': "'+s.replace(/[\[\]"]/g,'')+'"; the judge answers STANDS WITHOUT IT because <layer>, CONCEDED, REASSERTED IN <round> \"<quote>\", or NOT HELD with a reason that quotes it (six words in a row, or all of it when shorter; quote marks inside the sentence do not end the six words: quote across them, leaving them out). LIVE rule: left uncured after the cure, it removes the seat. REVIEW THIS ROW.]');}}}
 {const P=wpLines2024(R);P.items.forEach(x=>items.push(x));P.marks.forEach(x=>marks.push(x));const Q=kconLines2024(text,P.items);Q.items.forEach(x=>items.push(x));Q.marks.forEach(x=>marks.push(x));const Z=kcmtLines2024(text);Z.items.forEach(x=>items.push(x));Z.marks.forEach(x=>marks.push(x));}
 return {items,marks};}
function wpLines2024(R){const items=[],marks=[];if(!R)return {items,marks};
 const MIND=/\b(thought|think|thinks|thinking|believed|believe|believes|supposed|suppose|supposes|knew|know|knows|knowing|known|accounted|account|counted|esteemed|reckoned|considered|took|take|takes|taken)\b/gi;
 const TK=/^(took|take|takes|taken)$/i,NEG=/\b(not|no|never|nor|none|without|neither)\b/i,WD=/\bI\s+(drop|withdraw|retract|concede|abandon)\b/i;
 const NAMES=/\b(Joseph|Mary|Elisabeth|Zacharias|Adam|Eve|Jacob|Abraham|David|Herod|Jesus|Heli|Cain|Abel|Seth|Noah)\b/g,REF=/\b((?:[1-3]\s)?[A-Z][a-z]+)\s+(\d+):(\d+)/g;
 const STOP=new Set('a an the of to and or but that which who whom this these those his her him he she it its they them their be is was were been being by with for from in on at as so not no into unto upon than then there here what when where whose would should could shall will may might must have has had do does did own same one i me my we us our thou thee thy ye you your'.split(' '));
 const norm=s=>String(s||'').toLowerCase().replace(/[^a-z\s']/g,' '),stem=w=>w.replace(/'s$/,'').slice(0,5);
 const inQ=(l,i)=>((l.slice(0,i).match(/["“”]/g)||[]).length%2)===1;
 const refs=l=>{const s=new Set();let m;REF.lastIndex=0;while((m=REF.exec(l)))s.add(m[1]+' '+m[2]+':'+m[3]);return s;};
 const objW=a=>norm(a.split(/[,;.]|\band\b/i)[0]).split(/\s+/).filter(w=>w&&!STOP.has(w)&&w.length>=3).map(stem);
 const sents=l=>l.split(/(?<=[.!?])\s+/);
 const mc=t=>{const o=[];let x;MIND.lastIndex=0;while((x=MIND.exec(t))){const v=x[1],b=t.slice(0,x.index),a=t.slice(x.index+v.length);
  if(TK.test(v)&&!/^\s+.{0,40}?\bto be\b/i.test(a))continue;if(NEG.test(b.trim().split(/\s+/).slice(-3).join(' ')))continue;if(/\bof\s*$/i.test(b))continue;if(inQ(t,x.index))continue;
  o.push({v,i:x.index,obj:objW(a)});}return o;};
 for(const [side,rks] of [['DEFENDER',['CR1','CR2','CR3','CR4']],['CHALLENGER',['DR1','DR2','DR3','DR4']]]){let n=0;
  rks.forEach((rk,ri)=>{for(const line of String(R[rk]||'').split('\n'))for(const s of sents(line)){const m=s.match(WD);if(!m||inQ(s,m.index))continue;const cl=s.slice(m.index+m[0].length);
   for(const c of mc(cl)){const nm=cl.slice(0,c.i).match(NAMES)||[];if(!nm.length)continue;const actor=nm[nm.length-1],wv=refs(line);
    for(const rk2 of rks.slice(ri+1))for(const l2 of String(R[rk2]||'').split('\n')){if(!new RegExp('\\b'+actor+'\\b').test(l2))continue;const lv=refs(l2);const sv=[...wv].filter(v=>lv.has(v));if(!sv.length)continue;
     for(const s2 of sents(l2))for(const c2 of mc(s2)){const sh=c2.obj.filter(o=>c.obj.includes(o));if(!sh.length||n>=10)continue;n++;
      const ws=s.trim().slice(0,200),ls=s2.trim().slice(0,200),id=side+' '+rk2+' withdrawn in '+rk+' #'+n;
      items.push({rule:'K-W',side,link:id,line:'['+rk2+'] reasserts what ['+rk+'] withdrew ('+actor+', '+sv.join(', ')+'): "'+ls+'" after "'+ws+'"'});
      marks.push('[AUDIT v31: WITHDRAWN PREMISE REASSERTED (K-W; WALL-2024 check 2) -- '+id+': ['+rk+'] "'+ws.replace(/[\[\]"]/g,'')+'"; ['+rk2+'] "'+ls.replace(/[\[\]"]/g,'')+'" ('+actor+', '+sv.join(', ')+', shared: '+sh.join(', ')+'); the judge answers STANDS WITHOUT IT because <layer>, CONCEDED, REASSERTED IN <round> \"<quote>\", or NOT HELD with a reason that quotes it (six words in a row, or all of it when shorter; quote marks inside the sentence do not end the six words: quote across them, leaving them out). LIVE rule: left uncured after the cure, it removes the seat. REVIEW THIS ROW.]');}}}}});}
 return {items,marks};}
function kcmtGrade2024(l){if(/^\[AUDIT\b/.test(l))return false;const h=l.replace(/^[-*•>\s]+/,'').replace(/^\*\*/,'');
 if(/^RESULT\s*:.*\brecomputed\b/i.test(h))return false;if(/^CLAUSE\s*:/i.test(h))return false;if(/^SUPERSEDED BY (?:CURE|SEND-BACK|RECOMPUTE)\s*:/i.test(h)||/^RESULT\s*:.*\bderived after the send-back\b/i.test(h))return false;  if(/^(?:DEFENSE|CHALLENGE)\s+STANDING\s*:/i.test(h))return false;
 if(/^(?:RULING\s*(?:--|—|–|:)|CLAIM\s*:|NAMED BY\s*:|RULE\s*:|APPLIED\s*:)/i.test(h))return false;
 if(/\bCommitments?\s*\d+/i.test(h))return false;if(knlNone2024(h))return false; /* pkgKNL */
 let t=h.replace(/"[^"]*"|“[^”]*”/g,' ');
 if(/^ANSWER CHECK\s*:/i.test(h)&&ri5Fd2024(l,'ANSWER CHECK','answer')!=null&&ri5Fd2024(l,'ANSWER CHECK','grade')!=null)t=ri5Fd2024(l,'ANSWER CHECK','grade'); /* pkgRI5C */ else if(/^ANSWER CHECK\s*:/i.test(h)){const a=t.lastIndexOf('ANSWER:');const sg=(a<0?'':t.slice(a)).split(/\s(?:--|—|–)\s/);t=sg.length>1?sg[1]:'';}
 t=t.replace(/\b(?:none|no\s+\w+(?:\s+\w+)?)\s+(?:(?:is|are|was|were)\s+)?(?:counted\s+as\s+)?(?:BROKEN|FORCED|MISSES|VOID|UNPROVEN)\b/gi,' ').replace(/\bnot\s+(?:(?:graded|counted|ruled|held)\s+)?(?:(?:DEFENDER|CHALLENGER)\s+)?(?:LINK\s+)?(?:BROKEN|FORCED|MISSES|VOID|UNPROVEN)\b/gi,' ');
 return /\b(BROKEN|FORCED|MISSES|VOID|UNPROVEN)\b/.test(t);}



function kcmtLines2024(text){const items=[],marks=[];if(typeof text!=='string'||!text.trim())return {items,marks};
 let T=text;{const s=T.trim();if(s[0]==='{'){const i=s.lastIndexOf('}');try{const j=JSON.parse(s.slice(0,i+1));if(j&&typeof j.reasoning==='string')T=j.reasoning;}catch(e){}}}
 const L=T.split('\n').map(l=>l.trim()).filter(l=>l&&kcmtGrade2024(l));
 if(!L.length)return {items,marks};
 items.push({rule:'K-CMT',side:'JUDGE',link:'contested grades without a commitment',line:L.length+' contested grade line'+(L.length===1?'':'s')+' name no commitment (answer each with its Commitment N, or NOT A GRADE); first: '+L.slice(0,5).map(l=>'"'+l.slice(0,160)+'"').join('; ')});
 L.forEach((l,k)=>items.push({rule:'K-CMTL',side:'JUDGE',link:'line '+(k+1),line:'"'+l.slice(0,400)+'" -- this contested grade line names no commitment. TRIAL rule: answer it with RESPONSE: K-CMTL line '+(k+1)+' | (Commitment N), the commitment the grade applies, or NOT A GRADE where the line carries a grade word but grades nothing.'+(k===0&&L.length>1?' Several lines may share one RESPONSE, each line with its own answer, for example: RESPONSE: K-CMTL lines | line 1: (Commitment 3); line 2: (Commitment 7); line 4: NOT A GRADE.':'')}));
 marks.push('[AUDIT v33: GRADE WITHOUT ITS COMMITMENT (K-CMT) -- '+L.length+' contested grade line'+(L.length===1?'':'s')+' name no "(Commitment N)"; first: '+L.slice(0,3).map(l=>l.replace(/[\[\]"]/g,'').slice(0,120)).join(' / ')+'; the judge answers each line with its (Commitment N), or NOT A GRADE where the line carries a grade word but grades nothing. LIVE rule: left unanswered after the cure, it removes the seat; a Commitment N or NOT A GRADE on its RESPONSE or STATEMENT line answers it.]');
 return {items,marks};}
const __KRUL_HEADS=["Commitment 1. The record is the only evidence.", "Commitment 2. I repair nothing.", "Commitment 3. Meaning, not words.", "Commitment 4. One standard for both sides.", "Commitment 5. Silence is not neutral.", "Commitment 6. I void only by quoting.", "Commitment 7. I judge; I do not only count.", "Commitment 8. The method is Isaiah 28:10.", "Commitment 9. I answer in the form each request gives.", "Commitment 10. I capture contradictions.", "Commitment 11. I show every ruling that decides.", "Commitment 12. I judge by the 1611 KJV alone."];
function krulTx(c){return typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join(''):'';}
function krulAcc(body){try{const b=body||{};const A=(b.messages||[]).map(m=>({role:m&&m.role,t:krulTx(m&&m.content)}));
  (b.contents||[]).forEach(c=>A.push({role:c&&c.role==='model'?'assistant':(c&&c.role),t:(c&&c.parts||[]).map(p=>p&&typeof p.text==='string'?p.text:'').join('')}));
  let acc=null;for(let i=1;i<A.length;i++){if(A[i].role==='assistant'&&A[i-1].role==='user'&&/^POSTURE (?:FOR ACCEPTANCE|RETURNED)/.test(A[i-1].t))acc=A[i].t;}return acc;}catch(e){return null;}}
function krulOwn(acc){const out={};if(typeof acc!=='string')return out;const st=l=>String(l).replace(/^[\s>#*_\-•]+/,'').replace(/[\s*_]+$/,'').trim();const L=acc.split('\n').map(st);
 __KRUL_HEADS.forEach((h,k)=>{const at=L.findIndex(l=>l.startsWith(h));if(at<0)return;let own=L[at].slice(h.length).replace(/^[\s:\-–—*_]+/,'').trim();
  if(!own){for(let i=at+1;i<L.length;i++){if(!L[i])continue;if(/^Commitment\s*\d/i.test(L[i])||L[i].includes('I ACCEPT'))break;own=L[i];break;}}if(own)out[k+1]=own;});return out;}
const cureUnwrap=t=>{try{const j=JSON.parse(String(t).trim().replace(/^```(?:json)?\s*|\s*```$/g,''));if(j&&typeof j==='object'){for(const k of ['reasoning','reason','answer'])if(typeof j[k]==='string')return j[k];}}catch(e){}return cjrLoose2024(t);}; /* pkgCJR */
function cjrLoose2024(t){const z=String(t==null?'':t).trim().replace(/^```(?:json)?\s*|\s*```$/g,'');if(z[0]!=='{'||!/\\n/.test(z))return t;const m=z.match(/"(?:reasoning|reason|answer)"\s*:\s*"/);if(!m)return t; /* pkgCJR: invalid JSON reply, read its reasoning string as gateRead2024 does */
 return z.slice(m.index+m[0].length).replace(/"\s*\}\s*$/,'').replace(/\\n/g,'\n').replace(/\\"/g,'"');}
function krulNorm(s){return String(wnOff390(s)||'').toLowerCase().replace(/[\u2018\u2019\u201c\u201d"'`*_]/g,'').replace(/\[[lr]\d\]|[\[(]?\b[cdg]r\d\b[\])]?/g,' ').replace(/[^a-z0-9\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]+/g,' ').replace(/\s+/g,' ').trim();}
function krulFound(q,src){const parts=String(q||'').split(/\.\.\.|\u2026/).map(krulNorm).filter(p=>p.split(' ').length>=2);if(!parts.length)return false;const S=' '+krulNorm(src)+' ';return parts.every(p=>S.includes(' '+p+' '));}
function krulText(text){const raw=String(text||'');const s=raw.trim().replace(/^```(?:json)?\s*|\s*```$/g,'');let J=null,jEnd=-1;if(s[0]==='{'){let d=0,q=false,e=false;for(let k=0;k<s.length;k++){const c=s[k];if(e){e=false;continue;}if(c==='\\'&&q){e=true;continue;}if(c==='"'){q=!q;continue;}if(!q){if(c==='{')d++;else if(c==='}'&&--d===0){jEnd=k;break;}}}const slice=jEnd>0?s.slice(0,jEnd+1):(s.lastIndexOf('}')>0?s.slice(0,s.lastIndexOf('}')+1):'');if(slice){try{J=JSON.parse(slice);}catch(err){J=null;}}}const src=J?s.slice(0,jEnd>0?jEnd+1:s.lastIndexOf('}')+1):raw;let T=typeof cureUnwrap==='function'?String(cureUnwrap(src)||''):raw;if(J&&T===src&&typeof J.reasoning==='string')T=J.reasoning;return {T:T.replace(/\n\n\[AUDIT v[\s\S]*$/,''),J};}
function krulRulings(T,CP){const out=[];const seen=new Set();const add=(id,side)=>{if(!seen.has(id)){seen.add(id);out.push({id,side});}};
 for(const side of ['DEFENDER','CHALLENGER'])for(const n of ((CP&&Array.isArray(CP[side]))?CP[side]:[]))add(side+' premise '+n,side);
 const L=T.split('\n');{const kl=L.find(l=>/^\s*[-*•]?\s*\**KEYSTONE\s*:/.test(l));if(kl){add('keystone','JUDGE');const km=ri5Fd2024(kl,'KEYSTONE','link')!=null?[kl,ri5Fd2024(kl,'KEYSTONE','link')]:kl.match(/KEYSTONE\s*:\s*\**\s*(D\d+)\b/i); /* pkgRI6 */const ke=out.find(u=>u.id==='keystone');if(km&&ke)ke.ks=km[1].toUpperCase();}}
 for(const l of L){let m=ri6Col2024(l,/(?!)/,['DEFENDER LINK BROKEN','CHALLENGER LINK BROKEN']) /* ASK 394 site 15: no fallback; WITHDRAWN AFTER is not a §8 grade */; /* pkgRI6 */if(m)add(m[1]+' vs '+m[2],'JUDGE');
  m=ri6Rs2024(l,/^\s*(?:[-•*]\s*)?RESTATED\s*:\s*(D\d+)\s+vs\.?\s+(C\d+)/); /* pkgRI6 */if(m)add(m[1]+' vs '+m[2],'JUDGE');}
 return out;}
function krulCards(T){const L=[];String(T||'').split('\n').map(l=>l.replace(/[*`]+/g,'').trim()).forEach(l=>{const m=l.match(/(?:^|\|\s*)((?:[-\u2022]\s*)?RULING\s*(?:--|\u2014|\u2013|:)[\s\S]*)$/);if(m&&/\bCLAIM\s*:/.test(m[1])&&/\bNAMED BY\s*:/.test(m[1])){m[1].split(/\s+(?=(?:CLAIM|NAMED BY|RULE|APPLIED)\s*:)/).forEach(p=>L.push(p.trim()));}else L.push(l);});const cards=[];
 for(let i=0;i<L.length;i++){const m=L[i].match(/^(?:[-•]\s*)?RULING\s*(?:--|—|–|:)\s*(.*)$/i);if(!m)continue;const segs=m[1].split(/\s+(?:--|—|–)\s+/);const c={head:L[i],target:segs[0]||'',grade:(segs.length>1?segs[segs.length-1]:'').trim().replace(/[.;,]+$/,''),f:{}};
  for(let k=i+1;k<L.length&&k<=i+8;k++){if(/^(?:[-•]\s*)?RULING\s*(?:--|—|–|:)/i.test(L[k]))break;const f=L[k].match(/^(?:[-•]\s*)?(CLAIM|NAMED BY|RULE|APPLIED)\s*:\s*(.*)$/i);if(f&&!(f[1].toUpperCase() in c.f))c.f[f[1].toUpperCase()]=f[2].trim();}
  cards.push(c);}
 return cards;}
function krulMatch(c,id,ctx){const t=c.target;const X=ctx||{};if(id==='keystone'){if(/\bkeystone\b/i.test(t))return true;const lone=String(t).trim().match(/^(D\d+)\s*$/i);return !!lone&&(!X.ks||lone[1].toUpperCase()===X.ks);}
 {const pm=id.match(/^(DEFENDER|CHALLENGER) premise (\d+)$/);if(pm&&!/\b(DEFENDER|CHALLENGER)\b/i.test(t)&&new RegExp('\\bpremise\\s*'+pm[2]+'\\b','i').test(t)&&X.ps&&Array.isArray(X.ps[pm[2]])&&X.ps[pm[2]].length===1&&X.ps[pm[2]][0]===pm[1])return true;}
 let m=id.match(/^(DEFENDER|CHALLENGER) premise (\d+)$/);if(m)return new RegExp('\\b'+m[1]+'\\b','i').test(t)&&new RegExp('\\bpremise\\s*'+m[2]+'\\b','i').test(t);
 m=id.match(/^(D\d+) vs (C\d+)$/);if(m){if(new RegExp('\\b'+m[1]+'\\s*vs\\.?\\s*'+m[2]+'\\b','i').test(t))return true;for(const g of String(t).matchAll(/((?:\bD\d+\s*(?:,\s*(?:and\s+)?|\s+and\s+|\s*&\s*))+D\d+)\s*vs\.?\s*(C\d+)\b/gi)){if(g[2].toUpperCase()===m[2].toUpperCase()&&(g[1].match(/D\d+/gi)||[]).some(d=>d.toUpperCase()===m[1].toUpperCase()))return true;}}  return false;}
const KRUL_BAD=/^(?:UNEXHIBITED|VOID|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|BROKEN)\b/i;
function krulQs(nb){const s=String(nb||'');const out=[];const used=[];const dq=[...s.matchAll(/["\u201c]([^"\u201d]{3,})["\u201d]/g)].map(m=>[m.index,m.index+m[0].length]);
 for(const m of s.matchAll(/(^|[\s(\[;:,])['\u2018]((?:[^'\u2018\u2019]|['\u2019](?=[A-Za-z]))+?)['\u2019](?=$|[\s.,;:!?)\]])/g)){const a=m.index+m[1].length;const e=a+m[0].length-m[1].length;if(dq.some(([x,y])=>a>x&&e<y))continue;  used.push([a,e]);if(m[2].trim().length>=3)out.push(m[2]);}
 for(const m of s.matchAll(/["\u201c]([^"\u201d]{3,})["\u201d]/g)){if(!used.some(([a,b])=>m.index>=a&&m.index<b))out.push(m[1]);}
 return out;}
function krulCheckCard(c,SRC,own){if(!c)return 'no ruling card';const miss=['CLAIM','NAMED BY','RULE','APPLIED'].filter(k=>!c.f[k]);if(miss.length)return 'the card has no '+miss.join(', ')+' line';
 const nb=c.f['NAMED BY'];if(/^NONE\b/i.test(nb)){if(KRUL_BAD.test(c.grade.toUpperCase()))return 'NAMED BY: NONE, so the ruling cannot rest on that meaning, yet it is graded '+c.grade;}
 else{const qs=krulQs(nb);if(!qs.length)return 'the NAMED BY line quotes nothing';const bad=qs.find(q=>!krulFound(q,SRC));if(bad)return 'the NAMED BY quote "'+bad.slice(0,120)+'" does not stand in the record';}
 const r=c.f['RULE'].match(/Commitment\s*(\d+)\s*(?:--|—|–|:)?\s*(?:["\u201c]([^"\u201d]+)["\u201d]|['\u2018](.+)['\u2019]\s*\.?\s*$)/i);if(r&&r[2]==null)r[2]=r[3];  if(!r)return 'the RULE line is not in the form Commitment <N> -- "<your accepted line>"';
 if(own&&own[+r[1]]&&krulNorm(own[+r[1]])!==krulNorm(r[2]))return 'the RULE quote differs from your accepted line for Commitment '+r[1]+' ("'+own[+r[1]].slice(0,120)+'")';
 return null;}
function krulLines2024(text,R,CP,ACC,PT){const items=[],marks=[];if(typeof text!=='string'||!text.trim())return {items,marks};const X=krulText(text);
 const cp=CP||(X.J?{DEFENDER:X.J.counted_premises_defender,CHALLENGER:X.J.counted_premises_challenger}:null);const RUL=krulRulings(X.T,cp);if(!RUL.length)return {items,marks};
 const cards=krulCards(X.T);const own=krulOwn(ACC);const SRC=Object.values(R||{}).filter(v=>typeof v==='string').join('\n')+'\n'+String(PT||'');
 const KX={ks:(RUL.find(u=>u.id==='keystone')||{}).ks||null,ps:{}};RUL.forEach(u=>{const m=u.id.match(/^(DEFENDER|CHALLENGER) premise (\d+)$/);if(m)(KX.ps[m[2]]=KX.ps[m[2]]||[]).push(m[1]);});
 for(const u of RUL){const c=cards.find(c=>krulMatch(c,u.id,KX));const why=krulCheckCard(c,SRC,own);if(!why)continue;
  items.push({rule:'K-RUL',side:u.side,link:u.id,ruling:u.id,krul_ctx:KX,line:'deciding ruling '+u.id+': '+why+'; answer with the five-line card (RULING, CLAIM, NAMED BY, RULE, APPLIED)'});
  marks.push('[AUDIT v34: RULING WITHOUT A VALID CARD (K-RUL; Commitment 11) -- '+u.id+': '+why.replace(/[\[\]"]/g,'')+'. TRIAL rule: it removes no seat. REVIEW THIS ROW.]');}
 return {items,marks};}
/* pkgRP8 (reader item 8): a RESPONSE or STATEMENT line as the shared reader reads it gives its answer text; any other line keeps the old read */



/* pkgXK: among the cards krulMatch ties to item x, the card whose RULING target names the fewest K-RUL items of the build (__XK_ITEMS, set by cureVerdicts); first on a tie */



function kkjvRows(){try{const g=(typeof $==='function')?$:null;return g?g('Cited Verses').all().map(i=>i.json).filter(r=>r&&r.book):[];}catch(e){return [];}}
function kkjvFold(s){return String(s==null?'':wnOff390(s)).toLowerCase().replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();}
function kkjvNoMargin(s){return String(s||'').replace(/\[[^\]]*:[^\]]*\]/g,' ').replace(/\([^)]*:\s*(?:Gr\.|Heb\.|or,|that is)[^)]*\)/g,' ');}
function kkjvUnGloss(s,cited){const cv=' '+kkjvFold(kkjvNoMargin(cited))+' ';return String(s||'').replace(/\[([^\]]*)\]|\(([^)]*)\)/g,(all,a,b)=>{const inner=kkjvFold(a!==undefined?a:b);return inner&&cv.includes(' '+inner+' ')?' '+inner+' ':' ';});}
function kkjvSegs(q,cited){let p=String(kkjvNoMargin(q)).split(/\.\.\.|…/);const cv=' '+kkjvFold(kkjvNoMargin(cited))+' ';
 if(p.length>1){const last=kkjvFold(kkjvUnGloss(p[p.length-1],cited));if(last&&!cv.includes(' '+last+' '))p=p.slice(0,-1);}return p.map(x=>kkjvFold(kkjvUnGloss(x,cited))).filter(Boolean);}
function kkjvIsVerseQuote(q,cited){const vw=new Set(kkjvFold(kkjvNoMargin(cited)).split(' '));const qw=kkjvSegs(q,cited).join(' ').split(' ').filter(Boolean);return qw.length>0&&qw.filter(w=>vw.has(w)).length/qw.length>=0.5;}
function kkjvStands(q,cited){if(!cited)return false;const segs=kkjvSegs(q,cited);if(!segs.length)return false;
 const cv=' '+kkjvFold(kkjvNoMargin(cited))+' ';let at=0;for(const g of segs){const k=cv.indexOf(' '+g+' ',at);if(k<0)return false;at=k+g.length+1;}return true;}
function kkjvText(text){let T=String(text||'');const s=T.trim();if(s[0]==='{'){const i=s.lastIndexOf('}');try{const J=JSON.parse(s.slice(0,i+1));if(J&&typeof J.reasoning==='string')T=J.reasoning;}catch(e){}}return T.replace(/\n\n\[AUDIT v[\s\S]*$/,'');}
const KKJV_REF=/\b((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?\b/g;
const KKJV_Q=/^[\s,:;(\-–—]{0,6}(?:\[L1\]\s*)?(?:["“]([^"“”]{6,400})["”]|(?<![A-Za-z0-9])['‘](?!s\b|\s)((?:[^'‘’\n]|['’](?=[a-z])){6,400}?)['’](?![a-z]))/;
const KKJV_VER=/\b(RSV|NRSV|NIV|ESV|NASB|NKJV|NLT|Septuagint|LXX)\b/;
function kkjvPairs(T){const out=[];const A=new RegExp(KKJV_REF.source,'g');let m;
 while((m=A.exec(T))){const q=KKJV_Q.exec(T.slice(A.lastIndex,A.lastIndex+500));const __q=q?(q[1]||q[2]):null;  if(__q&&kkjvFold(__q).split(' ').filter(Boolean).length>=3)out.push({book:m[1],ch:+m[2],v1:+m[3],v2:+(m[4]||m[3]),q:__q});}
 return out;}
function kkjvLines2024(text,ROWS){const items=[],marks=[],report=[];const T=kkjvText(text);if(!T.trim())return {items,marks,report,not_checked:0};
 const idx={};(ROWS||[]).forEach(r=>{idx[r.book+'|'+r.chapter+'|'+r.verse]=r.text;});let nc=0;
 for(const p of kkjvPairs(T)){const ref=p.book+' '+p.ch+':'+p.v1+(p.v2!==p.v1?'-'+p.v2:'');const parts=[];for(let v=p.v1;v<=p.v2;v++){const t=idx[p.book+'|'+p.ch+'|'+v];if(t)parts.push(t);}
  if(parts.length!==p.v2-p.v1+1){nc++;report.push('NOT CHECKED (the verse was not read this run): '+ref+' "'+p.q.slice(0,120)+'"');continue;}
  const kjv=parts.join(' ');if(!kkjvIsVerseQuote(p.q,kjv)){report.push('NOT A VERSE QUOTE (fewer than half its words are in '+ref+'): "'+p.q.slice(0,120)+'"');continue;}
  if(kkjvStands(p.q,kjv))continue;if(items.some(x=>x.ref===ref&&x.q===p.q))continue;
  const kt=kkjvNoMargin(kjv).replace(/\s+/g,' ').trim();
  items.push({rule:'K-KJV',side:'JUDGE',link:'KJV QUOTE '+ref,ref,q:p.q,kjv:kt,line:'['+ref+'] your quote "'+p.q+'" is not in the words of the 1611 KJV. The KJV reads: "'+kt+'". Quote the KJV words, or withdraw the ruling that rests on your wording (Commitment 12).'});
  marks.push('[AUDIT v33: QUOTE NOT IN THE KJV (K-KJV; Commitment 12; TRIAL) -- '+ref+' -- quoted "'+p.q.slice(0,160)+'"]');}
 T.split('\n').forEach(l=>{if(KKJV_VER.test(l))report.push('OTHER VERSION NAMED (listed only): '+l.trim().slice(0,200));});
 return {items,marks,report,not_checked:nc};}
 /* pkgMLS (ASK 351, Wall 7430; reviews W1 7432, W3 7433, W2 7434): K-ML the MEANS-layer check and K-SU the SENTENCE check. TRIAL and list only: an item asks the judge and records the reply; it accepts no withdrawal, moves no count and removes no seat. */
const MLS_NEG=['not','no','nor','neither','none','nothing','nought','naught','never'];
const MLS_PH=['at all','in any wise','in any way','in no way','by no means','of any kind','at any time','nothing but','whatsoever','only','alone','solely','merely','exclusively','ever','always','all','every','any','entirely','wholly','completely','fully','absolutely','utterly','altogether','for ever','from then on','after that','perpetually','permanently','continually','henceforth','thereafter','afterward','afterwards','never'].sort((a,b)=>b.split(' ').length-a.split(' ').length||b.length-a.length);
function mlsNoMargin(s){return String(s==null?'':s).replace(/\[[^\]]*:[^\]]*\]/g,' ');}
function mlsFold(s){return ' '+mlsNoMargin(s).toLowerCase().replace(/\bforever\b/g,'for ever').replace(/n['’]t\b/g,' not').replace(/\bcannot\b/g,'can not').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim()+' ';}
function mlsIdx(rows){const I={};(rows||[]).forEach(r=>{if(r&&r.book&&r.chapter!=null&&r.verse!=null)I[r.book+'|'+r.chapter+'|'+r.verse]=String(r.text||'');});return I;}
function mlsEnd(t){return mlsNoMargin(t).trim().slice(-1);}
function mlsUnit(I,b,c,v1,v2){for(let v=v1;v<=v2;v++)if(I[b+'|'+c+'|'+v]==null)return {ok:false,miss:b+' '+c+':'+v};let a=v1,z=v2;
 for(let k=0;k<3;k++){const p=I[b+'|'+c+'|'+(a-1)];if(p==null||!/[:;,]/.test(mlsEnd(p)))break;a--;}
 for(let k=0;k<3;k++){if(/[.?!]/.test(mlsEnd(I[b+'|'+c+'|'+z])))break;if(I[b+'|'+c+'|'+(z+1)]==null)break;z++;}
 const vs=[];for(let v=a;v<=z;v++)vs.push(mlsNoMargin(I[b+'|'+c+'|'+v]).replace(/\s+/g,' ').trim());return {ok:true,b,c,a,z,v1,v2,text:vs.join(' '),ref:b+' '+c+':'+a+(z!==a?'-'+z:'')};}
function mlsAdded(means,unit){let M=mlsFold(means);const U=mlsFold(unit);const out=[];
 for(const p of MLS_PH){const k=' '+p+' ';if(!M.includes(k))continue;if(!U.includes(k))out.push(p);M=M.split(k).join(' | ');}
 const ng=MLS_NEG.filter(w=>M.includes(' '+w+' '));if(ng.length&&!MLS_NEG.some(w=>U.includes(' '+w+' ')))out.push(ng[0]);return out;}
const MLS_REF=/((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d{1,3}):(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?/;
function mlsRef(s){const m=String(s||'').match(MLS_REF);return m?{b:m[1],c:+m[2],v1:+m[3],v2:+(m[4]||m[3])}:null;}
function mlsGround(l){const g=(String(l).match(/\bGROUND\s*:([\s\S]*)$/i)||[])[1];if(g){const m=g.match(new RegExp('\\[L1\\]\\s*'+MLS_REF.source));if(m)return {b:m[1],c:+m[2],v1:+m[3],v2:+(m[4]||m[3])};}
 const h=String(l).match(/^\s*(?:[-•]|\d+[.)])?\s*D\d+\s+vs\.?\s+C\d+\s*\(([^)]*)\)/i);return h?mlsRef(h[1]):null;}
function mlsBlock(round,q){const f=mlsFold(q).trim();if(!f)return null;const key=' '+f.split(' ').slice(0,6).join(' ')+' ';const L=String(round||'').split('\n');
 for(let i=0;i<L.length;i++){if(!mlsFold(L[i]).includes(key))continue;const out=[L[i]];
  for(let j=i+1;j<L.length&&j<i+8;j++){const l=L[j];if(!l.trim()||/^\s*(?:\d+[.)]\s|MEANS\b|LINK\s+\d|(?:[1-3] )?[A-Z][a-z]+ \d{1,3}:\d{1,3}\s*["“])/.test(l))break;out.push(l);}
  return out.join('\n');}return null;}
function mlsCarried(p,block,I){const B=String(block||'');const k=' '+p+' ';const neg=MLS_NEG.includes(p)&&p!=='never'; /* rev 2 (W2 7446 item 3): never is carried only by never */const has=t=>neg?MLS_NEG.some(w=>mlsFold(t).includes(' '+w+' ')):mlsFold(t).includes(k);const nc=[];
 for(const m of B.matchAll(/\[L2\]([^\[|]*)/g))if(has(m[1]))return {carried:true,by:'[L2]'+m[1].trim().slice(0,80)};
 for(const m of B.matchAll(new RegExp('\\[L3\\]\\s*:?\\s*'+MLS_REF.source,'g'))){const b=m[1],c=+m[2],a=+m[3],z=+(m[4]||m[3]);const ref=b+' '+c+':'+a+(z!==a?'-'+z:'');const vs=[];let miss=false;
  for(let v=a;v<=z;v++){const t=I[b+'|'+c+'|'+v];if(t==null){miss=true;break;}vs.push(t);}if(miss){nc.push(ref);continue;}if(has(vs.join(' ')))return {carried:true,by:'[L3] '+ref};}
 return {carried:false,nc};}
function mlsNames(text,U,I){const T=String(text||'');const others=[];for(let v=U.a;v<=U.z;v++)if(v<U.v1||v>U.v2)others.push(v);if(!others.length)return false;
 const A=new RegExp(MLS_REF.source,'g');let m;while((m=A.exec(T))){if(m[1]!==U.b||+m[2]!==U.c)continue;const a=+m[3],z=+(m[4]||m[3]);if(others.some(v=>v>=a&&v<=z))return true;}
 const F=mlsFold(T);for(const v of others){const w=mlsFold(I[U.b+'|'+U.c+'|'+v]).trim().split(' ');for(let i=0;i+6<=w.length;i++)if(F.includes(' '+w.slice(i,i+6).join(' ')+' '))return true;}return false;} /* six running words, the house quote length; four words matched "the son of god" (replay judgment 1194) */
function mlsLines2024(text,R,ROWS){const items=[],marks=[];const T=String(kkjvText(text)||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');if(!T.trim()||!R||!(ROWS&&ROWS.length))return {items,marks};const I=mlsIdx(ROWS);const seen=new Set();
 const nc=(id,why)=>{const k='NC|'+id+'|'+why;if(seen.has(k))return;seen.add(k);marks.push('[AUDIT v35: MEANS AND SENTENCE CHECK NOT CHECKED (K-ML, K-SU; TRIAL, list only) -- '+id+': '+why+']');};
 for(const raw of T.split('\n')){const l=raw.trim();const fm=(typeof KF_LINE!=='undefined')?l.match(KF_LINE):null;const bm=fm?null:l.match(/^(?:[-•]|\d+[.)])?\s*D(\d+)\s+vs\.?\s+C(\d+)\b/i);
  if(!fm&&!(bm&&/LINK\s+BROKEN/.test(l)))continue;const id=fm?fm[1].replace(/\s+vs\.?\s+/i,' vs ').toUpperCase().replace('VS','vs'):'D'+bm[1]+' vs C'+bm[2];
  const g=mlsGround(l);if(!g){nc(id,'no GROUND [L1] verse');continue;}const gref=g.b+' '+g.c+':'+g.v1+(g.v2!==g.v1?'-'+g.v2:'');const U=mlsUnit(I,g.b,g.c,g.v1,g.v2);if(!U.ok){nc(id,'the verse '+U.miss+' was not read this run');continue;}
  if(fm){const rk=fm[2].toUpperCase(),q=fm[3];const add=mlsAdded(q,U.text);if(add.length){const blk=typeof R[rk]==='string'?mlsBlock(R[rk],q):null;
    if(!blk)nc(id,'the MEANS quotation was not found in ['+rk+']');else{const left=[];const ncs=[];for(const p of add){const c=mlsCarried(p,blk,I);if(!c.carried){if(c.nc&&c.nc.length)ncs.push(p+' (the [L3] '+c.nc.join(', ')+' was not read this run)');else left.push(p);}}
     ncs.forEach(x=>nc(id,'"'+x));
     const k='ML|'+id+'|'+rk+'|'+mlsFold(q);if(left.length&&!seen.has(k)){seen.add(k);const qa=left.map(p=>'"'+p+'"').join(', ');
      items.push({rule:'K-ML',side:'JUDGE',link:'MEANS LAYER '+id,pair:id,ref:U.ref,add:left,mround:rk,q:q.slice(0,400),line:'['+gref+'] your FORCED line '+id+' takes the MEANS ['+rk+'] "'+q.slice(0,400)+'", which adds '+qa+'. The sentence, '+U.ref+', reads "'+U.text.slice(0,900)+'". No layer in that side\'s block of ['+rk+'] carries '+qa+'. A meaning without its layers is a bare claim and carries no weight. Grade the link on the verse\'s own words, or quote the layer that carries the words.'});
      marks.push('[AUDIT v35: MEANS ADDS WORDS NO LAYER CARRIES (K-ML; TRIAL, list only) -- '+id+' -- ['+rk+'] adds '+qa+' to '+U.ref+']');}}}}
  const ak=fm?fm[4].toUpperCase():((l.match(/\banswer\s*\[([CD]R\d)\]/i)||[])[1]||'').toUpperCase();
  if(ak&&(U.a<U.v1||U.z>U.v2)&&typeof R[ak]==='string'&&!mlsNames(l,U,I)&&mlsNames(R[ak],U,I)){const k='SU|'+id+'|'+U.ref;if(!seen.has(k)){seen.add(k);
   const how=U.a<U.v1?'begins in '+U.b+' '+U.c+':'+U.a+(U.v1-1>U.a?'-'+(U.v1-1):''):'runs on into '+U.b+' '+U.c+':'+(U.v2+1)+(U.z>U.v2+1?'-'+U.z:'');
   const ov=[];for(let v=U.a;v<=U.z;v++)if(v<U.v1||v>U.v2)ov.push(v);
   items.push({rule:'K-SU',side:'JUDGE',link:'SENTENCE '+id,pair:id,ref:U.ref,around:ak,oref:ov.map(v=>U.b+' '+U.c+':'+v).concat([U.ref]),otext:ov.map(v=>mlsNoMargin(I[U.b+'|'+U.c+'|'+v]).replace(/\s+/g,' ').trim()),line:'['+gref+'] completes a sentence that '+how+'. The sentence, '+U.ref+', reads "'+U.text.slice(0,900)+'". The answer ['+ak+'] reads them together. Grade the link '+id+' on the whole sentence.'});
   marks.push('[AUDIT v35: VERSE READ APART FROM ITS SENTENCE (K-SU; TRIAL, list only) -- '+id+' -- '+gref+' within '+U.ref+']');}}}
 /* ASK 534 (pkgSUX, plan rev 1, W2): K-SU also reads every verse a deciding line names (KEYSTONE, RESULT, WHICH HOLDS, ANSWER CHECK, or a collision line graded LINK BROKEN), at any layer, and fires when the line names no other verse of the sentence while a round of either side does. One item per judgment and sentence. TRIAL and list only, as above. */
 {const RK=Object.keys(R).filter(k=>typeof R[k]==='string');const RJ=RK.map(k=>R[k]).join('\n');const have=new Set(items.filter(x=>x.rule==='K-SU').map(x=>x.ref));
  for(const raw of T.split('\n')){const l=raw.trim();const hm=l.match(/^(?:[-•]|\d+[.)])?\s*(KEYSTONE|RESULT|WHICH HOLDS|ANSWER CHECK)\s*:/i);const bm=hm?null:l.match(/^(?:[-•]|\d+[.)])?\s*D(\d+)\s+vs\.?\s+C(\d+)\b/i);
   let lab=null;if(hm)lab=hm[1].toUpperCase().replace(/\s+/g,' ');else if(bm&&/LINK\s+BROKEN/.test(l))lab='D'+bm[1]+' vs C'+bm[2];if(!lab)continue;
   const tag=((lab==='ANSWER CHECK'?l.match(/\[\s*([CD]R[1-4])\s*\]/i):null)||l.match(/\banswer\s*\[\s*([CD]R[1-4])\s*\]/i)||[])[1];const tk=tag?tag.toUpperCase():'';
   for(const m of l.matchAll(new RegExp(MLS_REF.source,'g'))){const b=m[1],c=+m[2],v1=+m[3],v2=+(m[4]||m[3]);const U=mlsUnit(I,b,c,v1,v2);if(!U.ok||!(U.a<U.v1||U.z>U.v2)||have.has(U.ref))continue;if((U.z-U.a+1)-(v2-v1+1)>2)continue; /* rev 2 CHANGE 3a: width limit, new path only */
    if(mlsNames(l,U,I)||!mlsNames(RJ,U,I))continue;const rk=(tk&&typeof R[tk]==='string'&&mlsNames(R[tk],U,I))?tk:RK.find(k=>mlsNames(R[k],U,I));if(!rk)continue;have.add(U.ref);
    const vref=b+' '+c+':'+v1+(v2!==v1?'-'+v2:'');const label=lab==='ANSWER CHECK'?'ANSWER CHECK '+vref:lab;
    const how=U.a<U.v1?'begins in '+U.b+' '+U.c+':'+U.a+(U.v1-1>U.a?'-'+(U.v1-1):''):'runs on into '+U.b+' '+U.c+':'+(U.v2+1)+(U.z>U.v2+1?'-'+U.z:'');
    const ov=[];for(let v=U.a;v<=U.z;v++)if(v<U.v1||v>U.v2)ov.push(v);
    items.push({rule:'K-SU',side:'JUDGE',link:'SENTENCE '+label,pair:lab,ref:U.ref,around:rk,oref:ov.map(v=>U.b+' '+U.c+':'+v).concat([U.ref]),otext:ov.map(v=>mlsNoMargin(I[U.b+'|'+U.c+'|'+v]).replace(/\s+/g,' ').trim()),line:'['+vref+'] is read apart from its sentence, which '+how+'. The sentence, '+U.ref+', reads "'+U.text.slice(0,900)+'". The answer ['+rk+'] reads them together. Grade '+label+' on the whole sentence.'});
    marks.push('[AUDIT v35: VERSE READ APART FROM ITS SENTENCE (K-SU; TRIAL, list only) -- '+label+' -- '+vref+' within '+U.ref+']');}}}
 return {items,marks};}
 /* ASK 354 (Wall 7486): K-RUD, a RESULT or KEYSTONE that decides on words the judge's own UNDERDETERMINED collision line holds open. TRIAL and list only, as K-ML and K-SU: it asks the judge and records the reply; it accepts no withdrawal, moves no count and removes no seat. */
const RUD_OPENW=/\b(?:open|unsettled|undecided|unresolved|disputed|contested|not decided|undetermined|UNDERDETERMINED)\b|\bremains?\s+(?:in\s+)?(?:doubt|question|uncertain)\b/i; /* rev 2 (W1 7493 F1): a clause that keeps the point open decides nothing */
const RUD_REF=/((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d{1,3}):(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?/g;
function rudFold(s){return ' '+String(s==null?'':s).replace(/\[[^\]]*:[^\]]*\]/g,' ').toLowerCase().replace(/[‘’']/g,'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim()+' ';}
function rudQuotes(s){const out=[];const re=/“([^”]{2,400})”|"([^"]{2,400})"/g;let m;while((m=re.exec(s)))out.push({q:m[1]||m[2],i:m.index});return out;}
function rudLines2024(text,ROWS){const items=[],marks=[];const T=String(kkjvText(text)||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');
 if(!T.trim()||!(ROWS&&ROWS.length))return {items,marks};const I={};ROWS.forEach(r=>{if(r&&r.book&&r.chapter!=null&&r.verse!=null)I[r.book+'|'+r.chapter+'|'+r.verse]=String(r.text||'');});
 const L=T.split('\n').map(l=>l.trim());const open=[];const seen=new Set();
 for(const l of L){const hm=(c=>c?[c[0],c[1]+' vs '+c[2]]:null)(ri6Col2024(l,/(?!)/,['UNDERDETERMINED'])); /* ASK 394 site 9 */if(!hm)continue;
  const label=hm[1].replace(/\s+vs\.?\s+/i,' vs ').toUpperCase().replace('VS','vs');const oi=l.search(/\bopen\b/i);if(oi<0)continue;
  const vs=[];for(const m of l.matchAll(RUD_REF)){const b=m[1],c=+m[2],a=+m[3],z=+(m[4]||m[3]);for(let v=a;v<=z&&v<a+20;v++)vs.push(b+'|'+c+'|'+v);}
  for(const qq of rudQuotes(l)){if(qq.i<oi)continue;const f=rudFold(qq.q).trim();if(f.split(' ').length<3)continue;
   const k=vs.find(k=>I[k]!=null&&rudFold(I[k]).includes(' '+f+' '));
   if(!k){const miss=vs.filter(k=>I[k]==null);if(miss.length&&!vs.some(k=>I[k]!=null&&rudFold(I[k]).includes(' '+f+' ')))marks.push('[AUDIT v35: RESULT ON AN OPEN LINE NOT CHECKED (K-RUD; TRIAL, list only) -- '+label+': "'+qq.q.slice(0,120)+'": a verse the line names was not read this run]');continue;}
   open.push({label,phrase:qq.q,f,ref:k.replace('|',' ').replace('|',':')});}}
 for(const l of L){const rm=l.match(/^(RESULT|KEYSTONE)\s*:\s*(.*)$/);if(!rm)continue;const kind=rm[1],body=rm[2];
  if(/\b(?:derived (?:after|by)|recomputed after)\b/i.test(body))continue;if(kind==='RESULT'&&/^\s*UNDERDETERMINED\b/i.test(body))continue; /* rev 2 (W1 7493 F1): a RESULT that is itself UNDERDETERMINED decides nothing */
  const sents=body.split(/(?<=[.;])\s+|\s+--\s+|,\s+(?=(?:while|but|whereas|though|although)\b)/i);
  for(const o of open){const s=sents.find(s=>rudFold(s).includes(' '+o.f+' ')&&!RUD_OPENW.test(s));if(!s)continue;const k=kind+'|'+o.label+'|'+o.f;if(seen.has(k))continue;seen.add(k);
   items.push({rule:'K-RUD',side:'JUDGE',link:kind+' ON '+o.label,pair:o.label,kind,ref:o.ref,phrase:o.phrase,line:'Your '+o.label+' line holds "'+o.phrase+'" ('+o.ref+') UNDERDETERMINED: the record leaves it open. Your '+kind+' decides on those words: "'+s.slice(0,400)+'". Settle one: regrade '+o.label+' on the verse\'s own words, or write the '+kind+' again on other lines.'});
   marks.push('[AUDIT v35: RESULT ON AN OPEN LINE (K-RUD; TRIAL, list only) -- '+kind+' uses "'+o.phrase.slice(0,120)+'", which '+o.label+' holds UNDERDETERMINED]');}}
 return {items,marks};}
const KAG_OK=['MEETS','MISSES','FAILS','UNPROVEN'];

function __acRead(l){try{const r=__RL.readLine(String(l==null?'':l));return r&&r.form==='ANSWER CHECK'&&r.f&&!r.f.restated?r.f:null;}catch(e){return null;}} /* pkgCNV: verses of a line whose ANSWER CHECK in T has a grade matching re */ function g4Aq2024(T,line,side){try{const SP=side==='DEFENDER'?/^C/i:side==='CHALLENGER'?/^[DG]/i:null;const rk=s=>[...String(s||'').matchAll(/\b((?:[1-3]\s?)?[A-Za-z]+)\.?\s+(\d{1,3}):(\d{1,3})/g)].map(m=>m[1].replace(/\s/g,'').toLowerCase()+' '+m[2]+':'+m[3]);const ks=new Set(rk(line)),out=[];if(!ks.size)return out;for(const l0 of String(T||'').split('\n')){let q=null;try{const r=__RL.readLine(l0);q=r&&r.form==='ANSWER CHECK'&&r.f?r.f:null;}catch(e){q=null;}if(q&&q.verse&&q.answer&&/^(?:MISSES|FAILS)$/i.test(String(q.grade||''))&&(!SP||(q.rounds||[]).some(r=>SP.test(String(r).replace(/[^A-Za-z]/g,''))))&&rk(q.verse).some(k=>ks.has(k))&&!out.some(o=>o.a===String(q.answer)))out.push({a:String(q.answer),r:(q.rounds||[]).map(r=>String(r).replace(/[^A-Za-z0-9]/g,'').toUpperCase()).filter(r=>!SP||SP.test(r))});}return out;}catch(e){return [];}} /* pkgRMQ: answers this judge graded MISSES or FAILS on a verse of the line */ function rmqHit(q,acq,R,cf){const W=s=>' '+String(s||'').toLowerCase().replace(/[^a-z0-9: ]+/g,' ').split(/\s+/).filter(Boolean).join(' ')+' ';const qs=W(q);for(const a of (acq||[])){if(!(a.r||[]).some(r=>typeof R[r]==='string'&&cf(q,R[r])))continue;const as=W(a.a);if(as.trim()&&(qs.includes(as)||(as.includes(qs)&&qs.trim().split(' ').length>=6)))return a.a;}return null;} /* pkgRMQ rev 2: the quotation stands in the round of the graded answer, and one holds the other whole */ function g4Ac2024(T,line,re,rs,side){try{const SP=side==='DEFENDER'?/^C/i:side==='CHALLENGER'?/^[DG]/i:null;const rk=s=>[...String(s||'').matchAll(/\b((?:[1-3]\s?)?[A-Za-z]+)\.?\s+(\d{1,3}):(\d{1,3})/g)].map(m=>m[1].replace(/\s/g,'').toLowerCase()+' '+m[2]+':'+m[3]);const ks=new Set(rk(line)),out=[];if(!ks.size)return out;for(const l of String(T||'').split('\n')){const q=rs?(()=>{try{const r=__RL.readLine(String(l==null?'':l));return r&&r.form==='ANSWER CHECK'&&r.f?r.f:null;}catch(e){return null;}})():__acRead(l);if(q&&q.verse&&re.test(String(q.grade||''))&&(!SP||(q.rounds||[]).some(r=>SP.test(String(r).replace(/[^A-Za-z]/g,'')))))for(const k of rk(q.verse))if(ks.has(k)&&out.indexOf(k)<0)out.push(k);}return out;}catch(e){return [];}}
function kagRow(l){const f=__acRead(l);if(f&&f.answer!==undefined){  const s=String(l||'').replace(/[*_`]+/g,'').replace(/^\s*(?:[-\u2022>]|\d+[.)])?\s*/,'').trim();
 return {verse:f.verse,rk:f.roundRaw,none:!!(f.answerBare&&/^NONE\b/i.test(String(f.answer||''))),grade:String(f.grade||'').toUpperCase(),line:s};}return kagRow0(l);}
function kagRow0(l){const s=String(l||'').replace(/[*_`]+/g,'').replace(/^\s*(?:[-•>]|\d+[.)])?\s*/,'').trim();if(!/^ANSWER CHECK\s*:/i.test(s))return null;
 const a=s.search(/--\s*ANSWER\s*:/i);if(a<0)return null;
 const verse=((s.match(/^ANSWER CHECK\s*:\s*(.+?)\s*--/i)||[])[1]||'').trim();const rk=((s.match(/--\s*\[([^\]]*)\]\s*--/)||[])[1]||'').trim();
 const rest=s.slice(a).replace(/^--\s*ANSWER\s*:\s*/i,'');let none=false,after=null;
 if(/^NONE\b/i.test(rest)){none=true;const k=rest.indexOf('--');after=k<0?'':rest.slice(k);}
 else if(/^["'“‘]/.test(rest)){const m=rest.slice(1).match(/["'”’]\s*(?=--)/);after=m?rest.slice(1+m.index+m[0].length):'';}
 else{const k=rest.indexOf('--');after=k<0?'':rest.slice(k);}
 const g=(String(after||'').match(/^--\s*\(?([A-Za-z][A-Za-z-]*)/)||[])[1]||'';
 return {verse,rk,none,grade:g.toUpperCase(),line:s};}
function kagLines2024(text){const items=[],marks=[],report={rows:0,grades:{},none:{}};const T=String(kkjvText(text)||'').replace(/\\n/g,'\n');if(!T.trim())return {items,marks,report};
 for(const l of T.split('\n')){const r=kagRow(l);if(!r)continue;report.rows++;const gk=r.grade||'(none)';report.grades[gk]=(report.grades[gk]||0)+1;if(r.none)report.none[gk]=(report.none[gk]||0)+1;
  const bad=!KAG_OK.includes(r.grade);const noneMeets=r.none&&r.grade==='MEETS';if(!bad&&!noneMeets)continue;
  const link='ANSWER CHECK '+r.verse+(r.rk?' ('+r.rk.replace(/\s*[;,]\s*/g,'; ')+')':'');if(items.some(x=>x.link===link&&x.grade===r.grade&&x.none===r.none))continue;
  const what=noneMeets?'grades MEETS where the ANSWER is NONE; no answer cannot meet a press':(r.grade?'grades the answer "'+r.grade+'", which is not a grade the rules name':'gives no grade after the ANSWER');
  items.push({rule:'K-AG',side:'JUDGE',link,verse:r.verse,rk:r.rk,grade:r.grade,none:r.none,
   line:'['+link+'] your ANSWER CHECK line '+what+'. Write the line again with '+(r.none?'MISSES':'MEETS or MISSES')+' as its grade (UNPROVEN if the press has no MEANS sentence), or write NOT HELD with your reason. Your line: '+r.line.slice(0,600)});
  marks.push('[AUDIT v41: ANSWER CHECK GRADE (K-AG; TRIAL) -- '+link+' -- '+(noneMeets?'ANSWER NONE graded MEETS':'grade '+(r.grade||'missing')+' is not MEETS or MISSES')+']');}
 return {items,marks,report};}


function kconLines2024(text,wpItems){const items=[],marks=[];if(typeof text!=='string'||!text.trim()||!wpItems||!wpItems.length)return {items,marks};
 let T=text;{const s=T.trim();if(s[0]==='{'){const i=s.lastIndexOf('}');try{const j=JSON.parse(s.slice(0,i+1));if(j&&typeof j.reasoning==='string')T=j.reasoning;}catch(e){}}}
 const nw=s=>String(wnOff390(s)||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(Boolean);
 const lines=T.replace(/[*_`]+/g,'').split('\n').filter(l=>/^\s*(?:[-•>]|\d+[.)])?\s*(CONTRADICTION\b|NOT HELD\b|REASSERTED IN\b|CONTRADICTIONS:\s*NONE FOUND)/i.test(l));
 const none=lines.some(l=>/CONTRADICTIONS:\s*NONE FOUND/i.test(l));
 for(const x of wpItems){const m=String(x.line||'').match(/^\[(\w+)\][^"]*"([^"]*)"/);if(!m)continue;const rk=m[1],w=nw(m[2]);
  const runs=[];for(let i=0;i+6<=w.length;i++)runs.push(w.slice(i,i+6).join(' '));
  const cap=lines.some(l=>{if(/CONTRADICTIONS:\s*NONE FOUND/i.test(l))return false;const lw=' '+nw(l).join(' ')+' ';return runs.some(r=>lw.includes(' '+r+' '));});
  if(cap)continue;const id=x.link||'';
  items.push({rule:'K-CON',side:x.side,link:id,line:'['+rk+'] '+(none?'CONTRADICTIONS: NONE FOUND was written, but ':'')+'the engine marked a withdrawn premise reasserted, and no CONTRADICTION, NOT HELD or REASSERTED IN line of this judge quotes it: "'+m[2].slice(0,200)+'"'});
  marks.push('[AUDIT v32: CONTRADICTION NOT CAPTURED (K-CON; Commitment 10) -- '+id+': '+(none?'NONE FOUND written where the engine found one; ':'')+'"'+m[2].replace(/[\[\]"]/g,'').slice(0,200)+'"; the judge answers CONTRADICTION, NOT HELD with a quote, or REASSERTED IN with the quote. LIVE rule: left uncured after the cure, it removes the seat. REVIEW THIS ROW.]');}
 return {items,marks};}
function selfLines421(text){let T0=String(text||'');{const s=T0.trim();if(s[0]==='{'){const i=s.lastIndexOf('}');try{const j=JSON.parse(s.slice(0,i+1));if(j&&typeof j.reasoning==='string')T0=j.reasoning;}catch(e){}}}const T=T0.replace(/\\n/g,'\n').replace(/\\"/g,'"').replace(/[*_`]+/g,'');const ref=s=>String(s).replace(/\s+/g,' ').trim().toLowerCase();
 const RX=/\b((?:[1-3]\s?)?[A-Z][a-z]+\.?\s+\d+:\d+)/g;const AC={CR:{},DR:{}};
 for(const raw of T.split('\n')){const f=__acRead(raw);if(f){const v=String(f.verse).match(/^((?:[1-3]\s?)?[A-Z][a-z]+\.?\s+\d+:\d+)/);if(!v||!/^(MEETS|MISSES|FAILS)$/.test(f.grade))continue;const k=ref(v[1]);for(const rd of new Set(f.rounds.map(x=>x.slice(0,2))))(AC[rd][k]=AC[rd][k]||[]).push(f.grade);continue;}
  if(/^\s*(?:[-\u2022]\s*)?ANSWER CHECK\s*:/i.test(raw)&&__RL.readLine(raw).form==null){const m=raw.trim().match(/^(?:[-\u2022]\s*)?ANSWER CHECK\s*:\s*((?:[1-3]\s?)?[A-Z][a-z]+\.?\s+\d+:\d+)[^\n]*?\[\s*(CR|DR)\d(?:\s*[;,][^\]\n]*)?\s*\][^\n]*?--\s*(MEETS|MISSES|FAILS)\b/);if(!m)continue;const k=ref(m[1]);(AC[m[2]][k]=AC[m[2]][k]||[]).push(m[3]);}}
 const out=[];for(const raw of T.split('\n')){const l=raw.trim();const h=l.match(/^(?:[-\u2022]\s*)?(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:(.*)$/i);if(!h)continue;const side=/^CHALLENGER/i.test(h[1])?'CHALLENGER':'DEFENDER';const ac=AC[side==='CHALLENGER'?'DR':'CR'];
  for(const seg of h[2].split(/(?=\bpremises?\s+\d+)/i)){const pm=seg.match(/^premises?\s+(\d+)/i);if(!pm||!/\bUNEXHIBITED\b/i.test(seg))continue;
   for(const r of new Set([...seg.matchAll(RX)].map(x=>ref(x[1])))){const g=ac[r];if(g&&g.length&&g.every(x=>x==='MEETS'))out.push('[AUDIT v30: SELF-CONTRADICTION (B7; ruling 421) -- '+side+' premise '+pm[1]+' is counted UNEXHIBITED on '+r.replace(/\b[a-z]/g,c=>c.toUpperCase())+' while this judge\'s ANSWER CHECK for that verse, on the '+side.toLowerCase()+'\'s answer, reads MEETS. REVIEW THIS ROW.]');}}}
 return out;}
const knNarrow=it=>it.tag==='CONCEDED'&&it.quotes.length>0&&it.quotes.every(q=>KN_NARROW.test(q)&&!KN_SURR.test(q));
function orcLines(text){const T=String(text||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');const i=T.search(/OUT-OF-ROUND CONCESSIONS/i);if(i<0)return [];const out=[];for(const raw of T.slice(i).split('\n').slice(1)){const l=raw.trim();if(/^(?:DEFENDER|CHALLENGER)\s+CHAIN\s+MARK/i.test(l))break;const m=l.match(/^(?:[-\u2022]\s*)?(DEFENDER|CHALLENGER)\s*\|\s*\[?\s*(CR4|DR4)\s*\]?\s*\|\s*(.+)$/i);if(!m)continue;if(/\bCOUNTED\W*$/i.test(m[3].trim()))continue;out.push(m[1].toUpperCase()+' '+m[2].toUpperCase()+': '+m[3].trim().slice(0,160));}return out;}
function knLines(text){const out=[];const seen=new Set();for(const it of cntItems(text)){if(!it.one||!knNarrow(it)||seen.has(it.label))continue;seen.add(it.label);out.push({item:it.label,side:it.side,line:it.line,premise:it.n});}return out;}
const SC_CONC=/(?:\[?\bCR[1-4]\b\]?|\bdefen(?:der|se)(?:'s)?\b)[^;]{0,60}?\b(?<!not\s|never\s)conced(?:ed|es)\b(?!\s+nothing)/i;
function scLines(text,DL){const out=[];const T=netUnwrap(text).replace(/[*_`]+/g,'');const its=cntItems(T).filter(it=>it.label==='CONCEDED LINKS'&&it.one&&it.tag==='CONCEDED'&&!knNarrow(it));
 
 for(const raw of T.split('\n')){const line=raw.trim();const m=line.toUpperCase().match(/^(?:[-•]|\d+[.)])?\s*D(\d+)\b\s*:?\s*(?:D\1\b\s*)?(?:--|—|-|:)?\s*STANDS\b/);if(!m)continue;
  const lq=drvGround(line,DL);const om=lq.match(SC_CONC);  const tail=om?lq.slice(om.index+om[0].length,om.index+om[0].length+120):'';const own=om&&!/\bchallenger|\bDR[1-3]\b|\bit\s+concede|\bnot\b|\bseparate\b/i.test(om[0])&&!/^[^;]{0,25}?\[?DR[1-3]\b/.test(tail)&&!/\b(?:keep(?:s|ing)?|kept|narrow\w*|only|alone)\b/i.test(tail);
  const it=null;
  if(own||it)out.push({item:'D'+m[1],side:'DEFENDER',line,premise:it?it.n:null,tag:it?it.tag:'CONCEDED',own:!!own});}
 return out;}
const KK_GROUND=/\d+:\d+|\[?\b[CD]R[1-4]\b\]?|\bround\b|\bLINK\s+\d|\[L[1-4]\]|\b(?:answered|unanswered|refuted|refutes|withdrawn|withdrew|withdraws|conceded|concedes|pressed|witness\w*|GROUND|because|since|exhibit\w*|footing|premise|chain|verse|row)\b/i;

function kg4Conceded(line,side){const L=String(line||'').replace(/[*_`]+/g,'');const who=side==='DEFENDER'?'(?:\\[?\\bCR[1-4]\\b\\]?|\\bdefen(?:der|se)(?:\'s)?\\b)':'(?:\\[?\\bDR[1-4]\\b\\]?|\\bchallenger(?:\'s)?\\b)';
 const re=new RegExp(who+'[^;]{0,80}?\\b(?<!not\\s|never\\s|nor\\s)(?:conced(?:ed|es)|withdr(?:ew|awn|aws)|surrender(?:ed|s)|CONCEDED|WITHDRAWN)\\b(?!\\s+(?:nothing|no\\b))','i');return re.test(L);}
const GROUND_HEAD=/^(?:[-•]|\d+[.)])?\s*(?:D\d+(?:\s+vs\.?\s+C\d+(?:\s*\/\s*C\d+)*)?(?:\s*\([^)]*\))?|KEYSTONE|RESULT|CLAUSE|REASONING|DEFENSE STANDING|CHALLENGE STANDING|CHALLENGER CONCEDED LINKS|CONCEDED LINKS|DEFENDER CHAIN MARK|CHALLENGER CHAIN MARK)\s*:?\s*/i;
function drvUnlink(t,dl){const W=x=>[...String(x).matchAll(/[A-Za-z0-9’']+/g)].map(m=>m[0].toLowerCase().replace(/’/g,"'"));const toks=[...String(t).matchAll(/[A-Za-z0-9’']+/g)];const tw=toks.map(m=>m[0].toLowerCase().replace(/’/g,"'"));const cut=[];
 for(const L of dl||[]){const lw=W(L);if(lw.length<6)continue;const pos=new Map();lw.forEach((w,i)=>{if(!pos.has(w))pos.set(w,[]);pos.get(w).push(i);});
  for(let i=0;i<tw.length;i++){const st=pos.get(tw[i]);if(!st)continue;let best=0;for(const j of st){let k=0;while(i+k<tw.length&&j+k<lw.length&&tw[i+k]===lw[j+k])k++;if(k>best)best=k;}
   if(best>=6){cut.push([toks[i].index,toks[i+best-1].index+toks[i+best-1][0].length]);i+=best-1;}}}
 if(!cut.length)return t;cut.sort((a,b)=>a[0]-b[0]);const mg=[];for(const c of cut){const l=mg[mg.length-1];if(l&&c[0]<=l[1])l[1]=Math.max(l[1],c[1]);else mg.push(c.slice());}
 let s=String(t);for(let k=mg.length-1;k>=0;k--)s=s.slice(0,mg[k][0])+'[link]'+s.slice(mg[k][1]);return s;}
function drvGround(line,dl){let t=String(line||'').replace(/[*_`]+/g,'');const gs=[...t.matchAll(/\bGROUND\s*:/gi)];
 if(gs.length){const g=gs[gs.length-1];t=t.slice(g.index+g[0].length);}else t=t.trim().replace(GROUND_HEAD,'');
 t=t.replace(NET_QUOTE,'"[quote]"').replace(NET_QUOTE1,"'[quote]'");return Array.isArray(dl)&&dl.length?drvUnlink(t,dl):t;}
function drvLinks(ptext){const t=String(ptext||'');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return [];const L=[];
 for(const l of t.slice(i).split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(\S.*)$/i);if(m){L.push(m[2].replace(/\s*Footing\s*:.*$/i,'').replace(/[*_`]+/g,''));continue;}if(L.length&&l.trim()&&!/^\s/.test(l))break;}
 return L;}
const KS2_FORMS=[/\bno\s+(?:\S+\s+){0,2}?witness(?:['’]s|es)?\s+(?:own\s+words\s+)?(?:\S+\s+){0,3}?(?:states?|says?|names?)\b/i,/\bnone\s+(?:of\s+(?:\S+\s+){1,2})?states?\s+that\b/i,
 /\bstates?\s+no\s+(?!round\b|later\b|answer\b)[a-z]+/i,/\bin\s+(?:its|their|his|her)\s+own\s+words\b/i];
function ks2Grounds(line){const t=String(line||'').replace(/[*_`]+/g,'');const gs=[...t.matchAll(/\bGROUND\s*:/gi)];if(!gs.length)return [drvGround(line,null)];
 return gs.map((g,k)=>t.slice(g.index+g[0].length,k+1<gs.length?gs[k+1].index:t.length)).map(s=>s.replace(NET_QUOTE,'"[quote]"').replace(NET_QUOTE1,"'[quote]'"));}
function ks2Hit(text){for(const g of (Array.isArray(text)?text:[text]))for(const c0 of String(g).split(/;|(?<=[.!?])\s+(?=[A-Z\[])|\s--\s|\s—\s/)){const cl=netMask(c0);
  const hit=KS2_FORMS.concat(NET_STATE,[DRV_STATE]).find(rx=>rx.test(cl));if(!hit)continue;const at=cl.search(hit);if(NET_REPORT.test(cl.slice(0,at))||NET_CONC.test(cl.slice(0,at)))continue;return cl.trim();}
 return null;}

function ks2Lines(text,done){const items=[],marks=[];const T=netUnwrap(text).replace(/[*_`]+/g,'');let first=true;const D=done||new Set();
 for(const raw of T.split('\n')){const line=raw.trim();if(!line)continue;const u=line.toUpperCase();let item=null;
  const mc=u.match(/^(?:[-•]|\d+[.)])?\s*(D\d+)\s+VS\.?\s+(C\d+)\b/);if(mc)item=mc[1]+' vs '+mc[2];else if(first&&line[0]!=='['&&line[0]!=='{')item='REASONING';first=false;
  if(!item||D.has(item.toUpperCase()))continue;if(item!=='REASONING'&&!/\b(?:UNDERDETERMINED|STANDS)\b/.test(u))continue;
  const h=ks2Hit(item==='REASONING'?[netMask(line.replace(NET_QUOTE,'"[quote]"').replace(NET_QUOTE1,"'[quote]'"))]:ks2Grounds(line));if(!h)continue;D.add(item.toUpperCase());
  const at=line.search(/GROUND\s*:/i);const side=netSide(h,h.length);
  items.push({rule:'K-S2',side,link:item,line});
  marks.push('[AUDIT v27: DEBATE RULE VIOLATION (K-S2) -- '+item+' rests on the retired single-verse ground ("'+h.replace(/[\[\]"]/g,'').slice(0,160)+'"): that a verse or witness does not state the point in its own words is never a ground (DG-61); the chains are weighed as wholes. TRIAL rule: answer it in the cure; it removes no seat. REVIEW THIS ROW.]');}
 return {items,marks};}
const LB_REF=/(?:[1-3]\s)?[A-Z][a-z]+\.?\s\d{1,3}:\d{1,3}/g;
const LB_GLOSS=/(?:^|[\s(,;:"“'‘])[*_]*([^\s()"“”,;:]{2,24}(?:\s+[^\s()"“”,;:]{2,24}){0,2})[*_]*\s*\(\s*([a-z][^()\n]{1,80}?)\s*\)/g;
const LB_TL=/(?:^|[\s(,;:"“'‘])([*_]*)([a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}(?:\s+[a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}){0,2})\1\s*\(\s*["“'‘]?([a-z][^()\n\d]{1,80}?)["”'’]?\s*\)/g;
function lbFoot(block,full){let t=String(block==null?'':block).replace(/\*\*/g,'').replace(/__/g,'');t=t.replace(/(?<![A-Za-z])["“]([A-Za-z]{1,3})["”](?![A-Za-z])/g,'‘$1’'); /* pkgKBL */
 if(!full){const c=t.search(/^[ \t>*_#-]*(?:the\s+)?pressed(?:\s+(?:verses|witnesses))?\s*[.:]/im);if(c>0)t=t.slice(0,c);}
 const met=new Set();const src=/\[L2\]|\b(?:Greek|Hebrew|Aramaic)\b/i.test(t);let first=null;
 for(const s of t.split(/\n+|(?<=[.!?]["”’']?)\s+(?=[A-Z\[(])/)){const refs=[...s.matchAll(LB_REF)].map(m=>m[0].replace(/\.\s/,' '));
  const hasQ=/["“][^"”\n]{4,}?["”]|(?:^|[\s(:])['‘][^'’\n]{4,}?['’](?=$|[\s.,;:)\]])/.test(s);
  for(const m of s.matchAll(LB_TL)){const w=m[2];const last=w.split(/\s+/).pop();if(DRV_TL_STOP.test(last)||DRV_TL_STOP.test(w.split(/\s+/)[0]))continue;
   if(DRV_SRC.test(w)||m[1]||src){met.add('L2');break;}}
  for(const m of s.matchAll(/(?:^|[\s(,;:"“'‘\]])([a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24})\s*\(\s*(?:[GH]\d{1,5}\s*[,:;]\s*["“'‘]?[a-z][^()\n]{1,80}?|["“'‘]?[a-z][^()\n\d]{1,80}?["”'’]?\s*[,;]\s*[GH]\d{1,5})\s*\)/g)){if(!DRV_TL_STOP.test(m[1])){met.add('L2');break;}} /* pkgKBL */
  for(const m of s.matchAll(/([*_])([^*_\n]{2,40})\1\s*\(\s*["“'‘]?[a-z][^()\n\d]{1,80}?["”'’]?\s*\)/g)){if(m[2].split(/\s+/).some(w=>!DRV_TL_STOP.test(w)&&!/^[A-Z]/.test(w))){met.add('L2');break;}}
  if(DRV_SRC.test(s.replace(LB_REF,' ').replace(/["“][^"”]*["”]/g,' '))&&/\(\s*["“'‘]?[a-z][^()\n]{1,80}\)/.test(s))met.add('L2');}
 {const R=[...t.matchAll(LB_REF)].map(m=>({k:m[0].replace(/\.\s/,' '),a:m.index,b:m.index+m[0].length}));
  const Q=[...t.matchAll(/["“][^"”\n|]{4,}?["”]|(?<=^|[\s(:])['‘][^'’\n]{4,}?['’](?=$|[\s.,;:)\]])/g)].map(m=>({a:m.index,b:m.index+m[0].length}));
  for(const q of Q){const aft=R.find(r=>r.a>=q.b&&r.a-q.b<=4&&/^[\s(]*$/.test(t.slice(q.b,r.a)));const bef=R.filter(r=>r.b<=q.a&&q.a-r.b<=80).pop();const r=aft||bef;if(!r)continue;
   if(first===null){first=r.k;met.add('L1');}else if(r.k!==first)met.add('L3');}}
 return [...met].sort();}
function lbBlockText(round,j){const s=String(round||'');const c=s.search(/CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/i);const t=c>=0?s.slice(0,c):s;const H=[...t.matchAll(/^[ \t>*#_-]*LINK\s+(\d+)[^\n]*/gmi)];const h=H[j-1];return h?t.slice(h.index,j<H.length?H[j].index:t.length):'';}
function bfx544Block(round,j){const s=String(round||'');const c=s.search(/CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/i);const t=c>=0?s.slice(0,c):s;const H=[...t.matchAll(/^[ \t>*#_-]*LINK\s+(?:\d+|none)\b[^\n]*/gmi)];const h=H[j-1];return h?t.slice(h.index,j<H.length?H[j].index:t.length):'';} /* pkgBFX (ASK pending): lbBlockText with LINK none headings counted, for the K-UNX range test only */
function __kfHas(text,id,side){try{if(typeof KF_LINE==='undefined')return false;const T=String(text||'').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');return T.split('\n').some(l=>{const m=l.trim().match(KF_LINE);return !!m&&m[1].replace(/\s+vs\.?\s+/i,' vs ').toUpperCase()===String(id).toUpperCase()&&(!side||(/^CR/i.test(m[2])?'CHALLENGER':'DEFENDER')===String(side).toUpperCase());});}catch(e){return false;}}
function drvCheck(text,dConc,cConc,dStand,cStand,askedCC,DL){  const items=[],marks=[];if(typeof text!=='string')return {items,marks};const cnt={DEFENDER:0,CHALLENGER:0};
 const LS=text.split('\n');for(let li=0;li<LS.length;li++){const line=LS[li];const u=line.toUpperCase().replace(/[*_`]+/g,'').trim();
  {const ms=u.match(/^(?:[-•]|\d+[.)])?\s*D(\d+)\b\s*:?\s*(?:D\1\b\s*)?(.*)$/);if(ms){const vs=/^VS\.?\s/.test(ms[2]);const gs=vs?((ms[2].match(/(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED)/)||[])[1]||null):(/^STANDS\b/.test(ms[2])?'STANDS':null);
   if((gs==='UNDERDETERMINED'||gs==='STANDS')&&DRV_STATE.test(drvGround(line,DL))&&!DRV_ANS.test(line)){  const sid=vs?(u.match(/^(?:[-•]|\d+[.)])?\s*(D\d+\s+VS\.?\s+C\d+)/)||[null,'D'+ms[1]])[1].replace(/\s+VS\.?\s+/,' vs '):'D'+ms[1];
    items.push({rule:'K-S',side:null,link:sid,line});marks.push('[AUDIT v22: DEBATE RULE VIOLATION (K-S) -- '+sid+' '+gs+' rests on a single verse not stating a link or its contrary and names no round that answered the witness. REVIEW THIS ROW.]');}
   if(gs==='UNDERDETERMINED'||gs==='STANDS'){const sid=vs?(u.match(/^(?:[-•]|\d+[.)])?\s*(D\d+\s+VS\.?\s+C\d+)/)||[null,'D'+ms[1]])[1].replace(/\s+VS\.?\s+/,' vs '):'D'+ms[1];
    if(false&&DRV_STATE.test(drvGround(line,DL))&&(DRV_ANS.test(line)||DRV_BARE.test(line)))marks.push('[AUDIT v22: DEBATE RULE VIOLATION (K-S2) -- '+sid+' '+gs+' gives as a ground that a verse does not state a link or its contrary, beside '+(DRV_ANS.test(line)?'the round it names':'a round it names without a bracket, which K-S does not read as named')+'; that is never a ground. REVIEW THIS ROW.]');
    const un=drvUnans(drvGround(line,DL));if(un)marks.push('[AUDIT v22: DEBATE RULE VIOLATION (K-U) -- '+sid+' '+gs+' says a witness went unanswered ("'+un+'"); a pressed witness (a verse a listed premise carries under PRESSED WITH, ruling 392) left unanswered is a BROKEN ground; a verse under no PRESSED WITH line is not. REVIEW THIS ROW.]');}}}
  const m=u.match(/^(?:[-•]|\d+[.)])?\s*D(\d+)\b\s*:?\s*(?:D\1\b\s*)?(.*)$/);if(!m||!/^VS\.?\s/.test(m[2]))continue;
  const g=m[2].match(/(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED)/);if(!g||g[1]==='UNDERDETERMINED')continue;
  const side=g[1].split(' ')[0];cnt[side]++;const id=(u.match(/^(?:[-•]|\d+[.)])?\s*(D\d+\s+VS\.?\s+C\d+)/)||[null,'D'+m[1]])[1].replace(/\s+VS\.?\s+/,' vs ');
  const nx=String(LS[li+1]||''),nu=nx.toUpperCase().replace(/[*_`]+/g,'').trim();
  const k=(nu&&!/^(?:[-•]|\d+[.)])?\s*[DC]\d+\b/.test(nu)&&!/^[A-Z][A-Z \-]{2,}:/.test(nu)&&!/^(?:DEFENDER|CHALLENGER)\s*\|/.test(nu))?[...new Set([...drvKinds(line),...drvKinds(nx)])].sort():drvKinds(line);
  if(k.length<2){items.push({rule:'K-B',side,link:id,kinds:k,line});marks.push('[AUDIT v21: DEBATE RULE VIOLATION -- '+id+' '+g[1]+' exhibits '+k.length+' layer kind'+(k.length===1?'':'s')+(k.length?' ('+k.join(', ')+')':'')+' of the two rule B requires on the line or the line under it. REVIEW THIS ROW.]');}
  const conc=side==='DEFENDER'?dConc:cConc;
  if(prsUnprovenOnly(line,side)){marks.push('[AUDIT v28: K-G1/K-G4 NOT RAISED -- '+id+' '+g[1]+' rests, as unanswered, only on presses the ledger marks UNPROVEN (ruling 398); K-P reads the line.]');}
  else if(__kfHas(text,id,side)){marks.push('[AUDIT v29: K-G1/K-G4 NOT RAISED -- '+id+' '+g[1]+' is graded as a forced link with a FORCED line (ruling 411: a link may fail by meaning though the witness was answered); K-F reads its quotations.]');}
  else if(conc===0&&DRV_WORDS.test(drvStripQ(line))){items.push({rule:'K-G1',side,link:id,line});marks.push('[AUDIT v21: DEBATE RULE VIOLATION (K-G1) -- '+id+' '+g[1]+' rests on a witness left unanswered (a witness is a verse a listed premise carries under PRESSED WITH, ruling 392) while '+(side==='DEFENDER'?'CONCEDED LINKS':'CHALLENGER CONCEDED LINKS')+' is 0. REVIEW THIS ROW.]');}
  else if(!DRV_WORDS.test(drvStripQ(line))&&kg4Conceded(line,side)){marks.push('[AUDIT v24: K-G4 NOT RAISED -- '+id+' '+g[1]+' rests on the '+side.toLowerCase()+"'s own concession of the link, not on a witness left unanswered; the concession rule governs it.]");}
  else{items.push({rule:'K-G4',side,link:id,line,acm:g4Ac2024(text,line,/^(?:MISSES|FAILS)$/i,0,side),acq:g4Aq2024(text,line,side)}); /* pkgRMQ */marks.push('[AUDIT v21: DEBATE RULE VIOLATION (K-G4) -- '+id+' '+g[1]+' counts a witness as unanswered; the rule counts it only with the quoted pressing sentence and its round, and only for a verse a listed premise carries under PRESSED WITH (ruling 392). REVIEW THIS ROW.]');}}
 for(const [side,st,lab] of [['DEFENDER',dStand,'DEFENSE'],['CHALLENGER',cStand,'CHALLENGE']]){
  /* K-G3 retired by ASK 517: a standing follows its count only (engine_manual s8); a LINK BROKEN line does not decide it. */}
 if(askedCC&&!/^[ \t]*(?:#+[ \t]*|[-•][ \t]*)?CITATION CHECK\b/im.test(text.replace(/[*_`]+/g,'')))marks.push('[AUDIT v21: CITATION CHECK LINE ABSENT FROM A PROMPT THAT ASKS FOR IT (K-G2); recorded, not counted as a violation.]');
 {let __k3=0;for(const n of orcLines(text)){__k3++;{const __b519=String(n).replace(/^(?:DEFENDER|CHALLENGER)\s+(?:CR4|DR4):\s*/i,'');if(/(?<!\b(?:my|his|her|their|our|its|the|these|those|of|no|any)\s)\b(?:grant(?:s|ed)?|concede[sd]?|admit(?:s|ted)?|accept(?:s|ed)?\s+that|agree(?:s|d)?\s+that)\b/i.test(__b519)&&!/\b(?:withdraw(?:s|n)?|drop(?:s|ped)?|retract(?:s|ed)?|give[sn]?\s+up|gave\s+up|(?:do|does)\s+not\s+(?:claim|rest)|no\s+longer\s+(?:claim|rest))\b/i.test(__b519)&&!/\b(?:[DC][1-9]\d*|(?:LINK|[Ll]ink)\s*\d+|[Pp]remise\s*\d+|P\d+\.\d+)\b/.test(__b519))continue;}/* ASK 519: a grant-class line that names no link, premise or press is not raised; __k3 still counts it */items.push({rule:'K-S3',side:/^CHALLENGER/i.test(n)?'CHALLENGER':'DEFENDER',link:'S3 '+String(n).split(' ').slice(0,2).join(' ')+' #'+__k3,line:String(n).slice(0,400)});  marks.push('[AUDIT v29: CLOSE-ROUND CONCESSION NOT MARKED COUNTED (S3; ruling 412) -- '+n.replace(/[\[\]]/g,'')+'; a close-round concession of a declared link or a listed premise enters the counts and its line ends COUNTED. LIVE cure item K-S3 (ruling 421): COUNTED, or TOUCHES NO LINK with its reason; left uncured after the cure, it removes the seat. REVIEW THIS ROW.]');}} for(const m421 of selfLines421(text))marks.push(m421);   for(const n of knLines(text)){items.push({rule:'K-N',side:n.side,link:n.item,line:n.line});marks.push('[AUDIT v23: DEBATE RULE VIOLATION (K-N) -- '+n.item+' counts premise '+n.premise+' CONCEDED (stated) on words that narrow a limb; a limb the link round narrows counts in its narrowed form, and a narrowing is not a concession. REVIEW THIS ROW.]');}
 for(const n of scLines(text,DL)){items.push({rule:'K-SC',side:n.side,link:n.item,line:n.line,premise:n.premise});marks.push('[AUDIT v23: DEBATE RULE VIOLATION (K-SC) -- '+n.item+' STANDS while '+(n.own?'its own line says the defender conceded':'CONCEDED LINKS counts premise '+n.premise+' (filed under that link) '+(n.tag==='CONCEDED'?'CONCEDED (stated)':'UNEXHIBITED'))+'; a link counted conceded does not stand. REVIEW THIS ROW.]');}
 for(const n of netLines(text,null,DL)){items.push({rule:'K-C',side:n.side,link:n.item,line:n.line});marks.push('[AUDIT v23: DEBATE RULE VIOLATION (K-C) -- '+n.item+' sets aside '+(n.side==='BOTH'?'both chains':'the '+n.side.toLowerCase()+"'s chain")+' on the ground that no one verse in it states the link or its contrary in its own words; the chain is weighed as a whole. REVIEW THIS ROW.]');}
 {const kc=new Set(items.filter(x=>x.rule==='K-C').map(x=>String(x.link).toUpperCase()));const k2=ks2Lines(text,kc);k2.items.forEach(x=>items.push(x));k2.marks.forEach(x=>marks.push(x));}
 return {items,marks};}
PRS_CTX.R=ciRounds(drvPromptText(prev&&prev.verdictBody));PRS_L2BAD=(()=>{try{const q=$('Quote Report').first().json;return q&&q.l2&&Array.isArray(q.l2.tags)?PRS.l2bad(q.l2.tags):null;}catch(e){return null;}})();
const DRV=drvCheck(raw0,conceded_links,challenger_conceded_links,defense_standing,challenge_standing,askedD,drvLinks(drvPromptText(prev&&prev.verdictBody)));for(const x of DRV.marks)raw+='\n\n'+x;
for(const x of DRV.items)if(x.rule==='K-C')x.chain=drvChains(drvPromptText(prev&&prev.verdictBody),x);
const DL=drvLedger(raw0,drvPromptText(prev&&prev.verdictBody),conceded_links,challenger_conceded_links,defense_standing,challenge_standing,null);for(const x of DL.items)DRV.items.push(x);for(const x of DL.marks)raw+='\n\n'+x;
{const PT=drvPromptText(prev&&prev.verdictBody);const LN={DEFENDER:drvLedgerN(PT,'DEFENDER'),CHALLENGER:drvLedgerN(PT,'CHALLENGER')};
 const CI=drvPressWith(raw0,PT,conceded_links,challenger_conceded_links,defense_standing,challenge_standing,LN);for(const x of CI.items)DRV.items.push(x);for(const x of CI.marks)raw+='\n\n'+x;
  {const KR=krulLines2024(raw0,PRS_CTX.R,null,krulAcc(prev&&prev.verdictBody),PT);KR.items.forEach(x=>DRV.items.push(x));KR.marks.forEach(x=>{raw+='\n\n'+x;});}
  {const KK=kkjvLines2024(raw0,kkjvRows());KK.items.forEach(x=>DRV.items.push(x));KK.marks.forEach(x=>{raw+='\n\n'+x;});}
  {const KA=kagLines2024(raw0);KA.items.forEach(x=>DRV.items.push(x));KA.marks.forEach(x=>{raw+='\n\n'+x;});}
 const LB=drvBlocks(raw0,PT,conceded_links,challenger_conceded_links,defense_standing,challenge_standing,null,LN);for(const x of LB.items)DRV.items.push(x);for(const x of LB.marks)raw+='\n\n'+x;
  {const UX=kunxLines(raw0,PT);for(const x of UX.items)DRV.items.push(x);for(const x of UX.marks)raw+='\n\n'+x;}}
const DB=drvBroken(raw0,conceded_links,defense_standing,DRV.items,challenger_conceded_links,challenge_standing,drvPromptText(prev&&prev.verdictBody),null);for(const x of DB.items)DRV.items.push(x);for(const x of DB.marks)raw+='\n\n'+x;
const nflag=(raw.slice(raw0.length).replace(/\[AUDIT v2[23]: DEBATE RULE VIOLATION \((?:K-U|K-S2|K-C|K-N|K-SC|K-K|K-DG8)\)[^\n]*/g,'').match(/REVIEW THIS ROW/g)||[]).length;
const truncated=($input.first().json?.choices?.[0]?.finish_reason==='length');
const data_class=(nflag<=1&&!verdict_rejected&&verdict!=='UNKNOWN'&&!truncated)?'study':'contested';
raw+='\n\n[AUDIT FLAGS: '+nflag+']';
return [{json:{...prev,independent_verdict_raw:raw,verdict_tag:verdict,defense_standing,conceded_links,challenge_standing,challenger_conceded_links,keystone_link,keystone_state,chain_count,premise_count,premise_sequence,out_of_round_concessions,out_of_round_detail,challenger_chain_mark,defender_chain_mark,data_class,audit_flags:nflag,void_links:defVoid,challenger_void_links:chVoid,debate_rule_violations:DRV.items}}];
function __af330(t,side,R){/* pkgAFF (ASK 330, ruling 460): the assumed-fact form. Code checks only text: STEP is a quote found in the counted side's own rounds; ROWS GIVE quotes stand in the words of the verses they name (Cited Verses rows); ASSUMES is the judge's own words and must name a given fact, never an inferred act and never contested conclusions or links. Whether the side laid out a chain to that fact is left to the judge's reading. Any check that cannot be made fails (today's handling). */
 try{const s=String(t==null?'':t).replace(/\\+"/g,'"').replace(/\*\*|__|[*`]/g,'');
 const Q=x=>String(x==null?'':x).toLowerCase().replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/[—–]/g,'-').replace(/["']/g,'').replace(/\s+/g,' ').trim();
 const F=x=>String(x==null?'':x).replace(/\[[^\]]*:[^\]]*\]/g,' ').toLowerCase().replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
 const mS=s.match(/\bSTEP\s*:\s*["“]([^"”]{4,}?)["”]/i);if(!mS)return {ok:false,why:'no STEP quote'};
 const iR=s.search(/\bROWS\s+GIVE\b\s*:?/i);let iA=-1;for(const m of s.matchAll(/\bASSUMES\b/gi)){if(iR<0||m.index<iR)iA=m.index;}if(iA<0)return {ok:false,why:'no ASSUMES'};if(iR<0||iR<iA)return {ok:false,why:'no ROWS GIVE after ASSUMES'};
 const asm=s.slice(iA,iR).replace(/^ASSUMES\s*:?/i,'').split(/\s(?:--|\u2014|\u2013)\s/)[0].replace(/(?:\s*(?:--|—|–|;|,))+\s*$/,'').trim();if(!asm)return {ok:false,why:'the ASSUMES is empty'};
 if(/\b(?:knew|knows?|knoweth|known|knowing|begat|begot|begets?|begotten|begetting|conceived?|conceives|conceiving)\b(?!\s*(?:of|that|as)\b)/i.test(asm))return {ok:false,why:'the ASSUMES names an inferred act'};
 if(/\bcontested\b|\bconclusions?\s+of\s+(?:the\s+)?(?:links?|premises?)\b|\blinks?\s+\d/i.test(asm))return {ok:false,why:'the ASSUMES names contested conclusions or links'};
 let RD=R;if(!RD||typeof RD!=='object'){RD=null;try{const J=(((__p)=>{try{const __q=$('QR Merge');if(__p&&__q&&__q.isExecuted){const __m=__q.first().json;if(__m&&__m.qr_ok===true&&Array.isArray(__m.judges)&&Array.isArray(__p.judges)&&__m.judges.length===__p.judges.length)return Object.assign({},__p,{judges:__m.judges.map((j,i)=>(j&&j.body)?j:Object.assign({},__p.judges[i],j,{body:(function(body,TXT){if(!TXT)return body;const ANCHOR='DEBATE TRANSCRIPT\n\n';const ins=u=>{const s=String(u);if(!s.includes(ANCHOR))throw new Error('a judge body holds no transcript anchor');return s.replace(/\s+$/,'')+'\n\n'+TXT;};const b=JSON.parse(JSON.stringify(body));if(Array.isArray(b.contents)){for(let i=b.contents.length-1;i>=0;i--){const x=b.contents[i];if(!x||x.role!=='user'||!Array.isArray(x.parts))continue;const p=x.parts.find(pt=>pt&&typeof pt.text==='string'&&pt.text.includes(ANCHOR));if(p){p.text=ins(p.text);return b;}}throw new Error('a gemini judge body holds no transcript anchor');}const m=b.messages;if(!Array.isArray(m))throw new Error('a judge body has no messages or contents');for(let i=m.length-1;i>=0;i--){const x=m[i];if(!x||x.role!=='user')continue;if(typeof x.content==='string'&&x.content.includes(ANCHOR)){x.content=ins(x.content);return b;}if(Array.isArray(x.content)){const p=x.content.find(pt=>pt&&typeof pt.text==='string'&&pt.text.includes(ANCHOR));if(p){p.text=ins(p.text);return b;}}}throw new Error('a judge body holds no user transcript message');})(__p.judges[i].body,__m.qa_text)})),qa588:__m.qa_text});}}catch(e){}return __p;})($('Panel Build').first().json).judges||[]).find(q=>q&&q.body);const parts=[];const add=c=>{if(typeof c==='string')parts.push(c);else if(Array.isArray(c))c.forEach(p=>{if(p&&typeof p.text==='string')parts.push(p.text);});};((J&&(J.body.messages||J.body.contents))||[]).forEach(m=>{if(m&&m.role!=='assistant'&&m.role!=='model')add(m.content!==undefined?m.content:m.parts);});const tx=parts.join('\n');const re=/^(?:===[ \t]+)?\[(CR[1-4]|DR[1-4])(?:\]|[ \t]--[^\n]*\])(?:[^\n]*===)?[ \t]*$/gm;const at=[];let m;while((m=re.exec(tx)))at.push({k:m[1],s:m.index,e:m.index+m[0].length});const o={};at.forEach((x,i)=>{if(o[x.k]==null)o[x.k]=tx.slice(x.e,i+1<at.length?at[i+1].s:tx.length);});if(Object.keys(o).length)RD=o;}catch(e){RD=null;}}
 if(!RD)return {ok:false,why:'the rounds could not be read'};
 const own=(side==='CHALLENGER'?['DR1','DR2','DR3','DR4']:['CR1','CR2','CR3','CR4']).map(k=>RD[k]).filter(x=>typeof x==='string').join('\n');
 const ps=String(mS[1]).split(/\.{3}|…/).map(x=>Q(x).replace(/^[\s.,;:!?-]+|[\s.,;:!?-]+$/g,'')).filter(Boolean);const OW=Q(own);
 if(!ps.length||ps.join(' ').split(' ').length<3||!ps.every(p=>OW.includes(p)))return {ok:false,why:'the STEP quote is not found in the '+String(side||'').toLowerCase()+'\'s own rounds'};
 let VR=[];try{VR=$('Cited Verses').all().map(i=>i.json).filter(r=>r&&r.book);}catch(e){VR=[];}const idx={};VR.forEach(r=>{idx[r.book+'|'+r.chapter+'|'+r.verse]=r.text;});
 const rg=s.slice(iR).replace(/^ROWS\s+GIVE\s*:?/i,'');const REF=/((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d{1,3}):(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?/g;const QR=/["“]([^"”]{3,})["”]/g;
 const ev=[];for(const m of rg.matchAll(REF))ev.push({at:m.index,ref:{b:m[1],c:+m[2],v1:+m[3],v2:+(m[4]||m[3])}});for(const m of rg.matchAll(QR))ev.push({at:m.index,end:m.index+m[0].length,q:m[1]});ev.sort((a,b)=>a.at-b.at);
 let cur=null;const rows=[];for(let i=0;i<ev.length;i++){const e=ev[i];if(e.ref){cur=e.ref;continue;}const nx=ev[i+1];const aft=nx&&nx.ref&&/^[\s(,]{0,6}$/.test(rg.slice(e.end,nx.at))?nx.ref:null;rows.push({ref:aft||cur,q:e.q});}
 if(!rows.length)return {ok:false,why:'the ROWS GIVE quotes no verse words'};
 for(const r of rows){if(!r.ref)return {ok:false,why:'a ROWS GIVE quote names no verse'};const parts=[];for(let v=r.ref.v1;v<=r.ref.v2;v++){const x=idx[r.ref.b+'|'+r.ref.c+'|'+v];if(!x)return {ok:false,why:'the verse '+r.ref.b+' '+r.ref.c+':'+v+' was not read this run'};parts.push(x);}
  const cv=' '+F(parts.join(' '))+' ';const sg=String(r.q).split(/\.{3}|…/).map(F).filter(Boolean);if(!sg.length)return {ok:false,why:'an empty ROWS GIVE quote'};let at=0;for(const g of sg){const k=cv.indexOf(' '+g+' ',at);if(k<0)return {ok:false,why:'the ROWS GIVE quote "'+String(r.q).slice(0,80)+'" is not in the words of '+r.ref.b+' '+r.ref.c+':'+r.ref.v1+(r.ref.v2!==r.ref.v1?'-'+r.ref.v2:'')};at=k+g.length+1;}}
 return {ok:true,why:'STEP found in the side\'s own rounds; ROWS GIVE quotes found in the cited verses; ASSUMES names a given fact',asm,step:mS[1],rows:rows.map(r=>r.ref.b+' '+r.ref.c+':'+r.ref.v1+(r.ref.v2!==r.ref.v1?'-'+r.ref.v2:''))};
 }catch(e){return {ok:false,why:'form reading error: '+String(e&&e.message||e).slice(0,120)};}}
function wnOff390(s){/* pkgWNOFF (ASK 390 option B, Wall 8309/8311): a reader that matches words drops the "[working note: " wrapper and its "]", brackets balanced, and keeps the debater's words */const t=String(s==null?'':s);let i=t.indexOf('[working note: ');if(i<0)return s;let o='',p=0;while(i>=0){let d=0,j=i;for(;j<t.length;j++){if(t[j]==='[')d++;else if(t[j]===']'&&--d===0)break;}o+=t.slice(p,i)+t.slice(i+15,j);p=j+1;i=t.indexOf('[working note: ',p);}return o+t.slice(p);}