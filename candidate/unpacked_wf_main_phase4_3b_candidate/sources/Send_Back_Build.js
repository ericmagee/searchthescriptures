function acx531Norm(s){/* ASK 531 (pkgACX, W4): lower case, a possessive 's dropped, letters and digits only */return String(s==null?'':s).replace(/\\+"/g,'"').toLowerCase().replace(/[\u2018\u2019]/g,"'").replace(/'s\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
function acx531Stop(){return new Set(["the", "a", "an", "and", "but", "or", "of", "in", "on", "to", "for", "by", "at", "as", "with", "from", "that", "this", "these", "those", "he", "his", "him", "she", "her", "it", "its", "they", "their", "i", "we", "our", "you", "your", "then", "so", "no", "not", "is", "was", "be", "when", "where", "which", "who", "whom", "matthew", "mark", "luke", "john", "acts", "romans", "genesis", "exodus", "isaiah", "numbers", "ruth", "samuel", "kings", "chronicles", "ezra", "corinthians", "galatians", "hebrews", "psalms", "psalm", "deuteronomy", "leviticus", "jeremiah"]);}
function acx531Content(f){const S=acx531Stop();return [...new Set(acx531Norm(f).split(' ').filter(w=>w.length>3&&!S.has(w)))];}
function acx531Names(f){const S=acx531Stop();const o=[];for(const m of String(f==null?'':f).replace(/["\u201c\u201d]/g,' ').matchAll(/\b([A-Z][a-z]+)(?:['\u2019]s)?\b/g)){const w=m[1].toLowerCase();if(!S.has(w)&&!o.includes(w))o.push(w);}return o;}
function acx531Same(fact,seg){/* THE SAME-FACT TEST (plan 531 rev 1a, section 3.1a): at least two content words of the fact stand in the premise's text, one of them a proper name in the fact */const W=new Set(acx531Norm(seg).split(' '));const sh=acx531Content(fact).filter(w=>W.has(w));const nm=acx531Names(fact);return sh.length>=2&&sh.some(w=>nm.includes(w));}
function acx531Seg(line,k){/* the text a CONCEDED LINKS line gives premise k: from "Premise k" to the next "Premise <n>" */const t=String(line==null?'':line).replace(/\\+"/g,'"').replace(/[*_`]+/g,'');const ps=t.split(/(?=\bPremises?\s+\d+\b)/i).filter(x=>new RegExp('^Premises?\\s+'+k+'\\b','i').test(x));return ps.join(' ');}
function acx531G(l){/* the Assume Check Record reading of a CONCEDED LINKS line (psG), reading 91 and up as well */const g={};let t=String(l==null?'':l).replace(/\\+"/g,'"').replace(/[*_`]+/g,'');const m=t.match(/^\s*(?:[-\u2022]\s*|\d+[.)]\s*)?(DEFENDER\s+|CHALLENGER\s+)?CONCEDED LINKS\s*:\s*(\d+)?\s*(?:--|\u2014|\u2013)?/i);if(!m)return null;t=t.slice(m[0].length);
 t=t.replace(/\([^()]*\)/g,' ').replace(/"[^"\n]*"|\u201c[^\u201d\n]*\u201d/g,q=>/[.!?]\s*["\u201d]$/.test(q)?' . ':' ').replace(/(^|[\s(\[:;,])(['\u2018](?:[^'\u2019\n]|['\u2019](?=[A-Za-z]))+?['\u2019])(?=$|[\s.,;:!?)\]])/g,(x,a,q)=>a+(/[.!?]\s*['\u2019]$/.test(q)?' . ':' '))
  .replace(/\[[^\]]*\]/g,' ').replace(/\b\d+:\d+(?:[-\u2013]\d+)?\b/g,' ').replace(/\b(?:Commitment|Link|LINK|links?)\s+\d+\b/g,' ').replace(/\b[CDL]\d+\b/g,' ').replace(/\b[123]\s+(?:Samuel|Kings|Chronicles|Corinthians|Thessalonians|Timothy|Peter|John)\b/g,' ')
  .replace(/\b(\d)\s*[\u2013\u2014-]\s*(\d)\b/g,(x,a,b)=>{const o=[];for(let i=+a;i<=+b;i++)o.push(i);return o.join(', ');});
 const W=/\b(VOID|UNEXHIBITED|CONCEDED|counted|spared|SUPPORTED|NARROWED|STANDS)\b/ig;
 for(const c0 of t.split(/;|\.(?=\s|$)/)){const c=c0.replace(/\bnone\s+counted\b/ig,' ').replace(/\b(?:(?:are|is|were|was|be|been)\s+)?(?:not|never)\s+counted\b|\buncounted\b/ig,' spared ');W.lastIndex=0;const w=W.exec(c);if(!w)continue;const k=w[1].toUpperCase();const G=k==='VOID'?'VOID':(k==='UNEXHIBITED'||k==='CONCEDED'||k==='COUNTED')?'COUNTED':'SPARED';
  for(const n of (c.match(/\b(?:\d|9\d)\b/g)||[]).map(Number))if(n>0&&!(n in g))g[n]=G;}
 return {side:m[1]&&/^CHALLENGER/i.test(m[1])?'CHALLENGER':'DEFENDER',n:m[2]!=null?+m[2]:null,g};}
function acx531Line(raw,side){for(const l of String(raw==null?'':raw).replace(/\\n/g,'\n').split('\n')){const r=acx531G(l);if(r&&r.side===side)return {line:l.trim(),r};}return null;}
function acx531R2(raw,side,n,fact){/* a round 2 charge: COUNTED when the judge counts premise n, or a premise k of its own whose text carries the same fact */const L=acx531Line(raw,side);if(!L)return {grade:'SPARED',k:null,line:''};if(L.r.g[n]==='COUNTED')return {grade:'COUNTED',k:n,line:L.line};
 const k=Object.keys(L.r.g).map(Number).find(k=>k!==n&&L.r.g[k]==='COUNTED'&&acx531Same(fact,acx531Seg(L.line,k)));return k!=null?{grade:'COUNTED',k,line:L.line}:{grade:'SPARED',k:null,line:L.line};}
function acx531Items(acx,raw){/* ASK 531 (pkgACX): the E-ASSUME items for one seat, only on a run whose E-ASSUME call carried the 524 scope (acx.m524) */if(!acx||!acx.m524||!Array.isArray(acx.facts))return [];const out=[];
 for(const f of acx.facts){if(!f||!f.both_not_stated||f.r2)continue;const L=acx531Line(raw,f.side);
  if(f.r2){const r=acx531R2(raw,f.side,f.n,f.fact);if(r.grade!=='SPARED')continue;}else{const r=L?L.r:null;const g=r?((f.n in r.g)?r.g[f.n]:(!Object.keys(r.g).length&&r.n===0?'SPARED':null)):null;if(g!=='SPARED')continue;}
  out.push({side:f.side,n:f.n,k:f.k||1,fact:f.fact,r2:!!f.r2,line:L?L.line:''});}return out;}
function acx531Acx(){try{const a=$('Assume Check Record');if(!a||!a.isExecuted)return null;return (a.first().json||{}).acx||null;}catch(e){return null;}}
function acx531R2Charge(side,j){/* ASK 531 change 5a (pkgACX): a challenger premise 91 and up that is a round 2 charge both readers find NOT STATED */if(side!=='CHALLENGER'||!(+j>=91))return false;const a=acx531Acx();return !!(a&&Array.isArray(a.facts)&&a.facts.some(f=>f&&f.r2&&f.both_not_stated&&f.side===side&&+f.n===+j));}
function acx531Cure(it,a){/* ASK 531 (pkgACX) cure reading */const x=it.acx||{};const sd=String(x.side||'').toLowerCase();const R=(c,w)=>({status:c?'CURED':'UNCURED',why:w+' (pkgACX, ASK 531)'});
 if(!a||a.ans==='NO ANSWER')return R(false,'no answer to the send-back');
 if(a.ans==='KEEP'){const ac=acx531Acx();const vq=ac&&ac.vq&&Array.isArray(ac.vq[x.side])?ac.vq[x.side]:[];const V=' '+vq.map(acx531Norm).join(' | ')+' ';
  const qs=[...String(a.why||'').replace(/\\+"/g,'"').matchAll(/["\u201c]([^"\u201d]{2,})["\u201d]/g)].map(m=>m[1]);const hit=qs.find(q=>{const n=acx531Norm(q);return n.split(' ').length>=4&&V.includes(' '+n+' ');});
  return hit?R(true,'KEEP quotes verse words found in the '+sd+'\'s quoted verses: "'+hit.slice(0,120)+'"'):R(false,'the KEEP quotes no verse words (4 or more in a row) found in the '+sd+'\'s quoted verses');}
 if(a.ans!=='CHANGE')return R(false,'no KEEP or CHANGE');const to=String(a.to||'');const P=typeof psGrades==='function'?psGrades(to,true):null;
 if(!P||P.side!==x.side)return R(false,'the CHANGE TO is not the '+sd+' CONCEDED LINKS line');const cn=P.g[x.n]==='COUNTED';
 const ks=x.r2?Object.keys(P.g).map(Number).filter(k=>k!==x.n&&P.g[k]==='COUNTED'&&acx531Same(x.fact,acx531Seg(to,k))):[];
 if(cn&&ks.length)return R(false,'the same fact is counted twice (premise '+x.n+' and premise '+ks.join(', ')+')');
 const Q=psGrades(it.line,true);if(Q){const known=k=>(k in Q.g)?Q.g[k]:(!Object.keys(Q.g).length&&Q.n===0?'SPARED':null);const out=Object.keys(P.g).map(Number).filter(k=>k!==x.n&&!ks.includes(k)&&known(k)!=null&&known(k)!==P.g[k]);
  if(out.length)return R(false,'the change regrades premise'+(out.length>1?'s ':' ')+out.join(', ')+', which this item does not name (pkgPS)');}
 if(cn)return R(true,'CHANGE TO counts premise '+x.n);if(ks.length)return R(true,'CHANGE TO counts premise '+ks[0]+', which carries the same fact');return R(false,'the CHANGE TO does not count premise '+x.n+(x.r2?' or a premise of the judge\'s own that carries the same fact':''));}
function acx531Apply(x,to,cu){/* ASK 531 (pkgACX): the apply path for an E-ASSUME change; returns the refusal, or null */const a=x.acx||{};const P=typeof psGrades==='function'?psGrades(to,true):null,Q=typeof psGrades==='function'?psGrades(cu,true):null;
 if(!P)return 'the change for an E-ASSUME item must be the '+String(a.side||'').toLowerCase()+' CONCEDED LINKS line with its label and count (pkgACX)';if(!Q)return null;if(P.side!==Q.side)return 'the change moves the '+Q.side+' CONCEDED LINKS line to the '+P.side+' side (pkgPS)';
 const ks=a.r2?Object.keys(P.g).map(Number).filter(k=>k!==a.n&&P.g[k]==='COUNTED'&&acx531Same(a.fact,acx531Seg(to,k))):[];if(P.g[a.n]==='COUNTED'&&ks.length)return 'the same fact is counted twice (premise '+a.n+' and premise '+ks.join(', ')+'; pkgACX: count it once)';
 const named=new Set([a.n].concat(ks));const known=k=>(k in Q.g)?Q.g[k]:(!Object.keys(Q.g).length&&Q.n===0?'SPARED':null);const out=Object.keys(P.g).map(Number).filter(k=>!named.has(k)&&known(k)!=null&&known(k)!==P.g[k]);
 const jump=P.n!=null&&Q.n!=null&&Math.abs(P.n-Q.n)>named.size;if(out.length||jump)return 'the change regrades '+(out.length?'premise'+(out.length>1?'s ':' ')+out.join(', '):'the count from '+Q.n+' to '+P.n)+', which its item does not name (named: '+[...named].join(', ')+'; pkgPS)';return null;}
const WHL507=(()=>{ /* ASK 507 (operator 01:45 CST 11-20: "The judges must be clearly told at the point of the verdict that they have to look at each side's complete position or link and judge to see which one holds"): WHOLE POSITIONS and WHICH HOLDS, read wherever they stand in the text; the agreement with the verdict word is recorded only (TRIAL) */
 const nl=s=>String(s||'').replace(/\\+"/g,'"').replace(/[*_\x60]+/g,'');
 const PRE='^[ \\t]*(?:[-•>]|#+)?[ \\t]*';
 const DP=new RegExp(PRE+"DEFENDER(?:'|’)?S POSITION\\s*:(.*)$",'im'),CP=new RegExp(PRE+"CHALLENGER(?:'|’)?S POSITION\\s*:(.*)$",'im'),WH=new RegExp(PRE+'WHICH HOLDS\\s*:\\s*(.*)$','im');
 const VW=/^[ \t>#-]*(HELD|PARTIAL|BROKEN)\b/m;
 function verdict(t,tag){const g=String(tag||'').toUpperCase().match(/^(HELD|PARTIAL|BROKEN)/);if(g)return g[1];const m=nl(t).match(VW);return m?m[1].toUpperCase():null;}
 function read(t){const s=nl(t);const d=s.match(DP),c=s.match(CP),w=s.match(WH);const side=w?((w[1].match(/^["“]?\s*(DEFENDER|CHALLENGER)\b/i)||[])[1]||null):null;return {d:d?d[0].trim():null,c:c?c[0].trim():null,w:w?w[0].trim():null,side:side?side.toUpperCase():null,wtext:w?w[1]:''};}
 function form(x){const miss=[];
  if(!/DECIDES\s*\(?\[?L4\]?\)?\s*:\s*["“][^"”]{3,}["”]/i.test(x))miss.push('DECIDES [L4] with its one-sentence inference quoted');
  if(!/--\s*FROM\s*:\s*\S/i.test(x))miss.push('FROM');
  if(!/--\s*MEETS\s*:\s*\S[^]*?["“][^"”]{3,}["”]/i.test(x))miss.push('MEETS with the other position\'s strongest witness quoted');
  if(!/--\s*WHY IT FAILS\s*:\s*\S/i.test(x))miss.push('WHY IT FAILS');return miss;}
 function faults(t,tag){const r=read(t),out=[];
  if(!r.d)out.push({item:'DEFENDER\'S POSITION',line:'(no DEFENDER\'S POSITION line)',why:'no DEFENDER\'S POSITION line at the verdict'});
  if(!r.c)out.push({item:'CHALLENGER\'S POSITION',line:'(no CHALLENGER\'S POSITION line)',why:'no CHALLENGER\'S POSITION line at the verdict'});
  if(!r.w){out.push({item:'WHICH HOLDS',line:'(no WHICH HOLDS line)',why:'no WHICH HOLDS line: the judgment names no position that holds'});return out;}
  if(!r.side){out.push({item:'WHICH HOLDS',line:r.w,why:'WHICH HOLDS names neither DEFENDER nor CHALLENGER'});return out;}
  const miss=form(r.wtext);if(miss.length)out.push({item:'WHICH HOLDS',line:r.w,why:'WHICH HOLDS lacks '+miss.join(', ')});
  const v=verdict(t,tag);
  if(v&&r.side==='CHALLENGER'&&v!=='BROKEN')out.push({item:'WHICH HOLDS AGREEMENT',line:r.w,why:'WHICH HOLDS: CHALLENGER with the verdict '+v+' (the challenger\'s position holds only when the verdict is BROKEN)'});
  if(v&&r.side==='DEFENDER'&&v==='BROKEN')out.push({item:'WHICH HOLDS AGREEMENT',line:r.w,why:'WHICH HOLDS: DEFENDER with the verdict BROKEN (the grades contradict the finding)'});
  if(!v)out.push({item:'WHICH HOLDS AGREEMENT',line:r.w,why:'the verdict word could not be read, so agreement is unchecked'});
  return out;}
 return {read,verdict,form,faults};})();
const PTS506=(()=>{ /* ASK 506 (operator 22:36 CST 11-19: "first list out what were the key points they are judging for or against"; 22:39: "it also give the smarter enforcer something to flag"): POINTS AT ISSUE first; each D<i> vs C<j> line names its point */
 const POINT=/--\s*POINT\s*:\s*P(\d+)\b/i;const HEAD=/^[ \t]*(?:#+[ \t]*)?POINTS AT ISSUE\b/i;
 const END=/^[ \t]*(?:#+[ \t]*)?(?:RESULT|CLAUSE|KEYSTONE|COLLISION POINTS|WHOLE POSITIONS|DEFENDER(?:'|’)?S POSITION|CHALLENGER(?:'|’)?S POSITION|WHICH HOLDS|DEFENSE STANDING|CHALLENGE STANDING|CONCEDED LINKS|CHALLENGER CONCEDED LINKS|EXCLUSIVITY|OUT-OF-ROUND CONCESSIONS|DEFENDER CHAIN MARK|CHALLENGER CHAIN MARK)\b/i;
 const ENT=/^[ \t]*(?:[-•]|\d+[.)])?[ \t]*P(\d+)[ \t]*:/i;const COL=/^[ \t]*(?:[-•]|\d+[.)])?[ \t]*D\d+\s+vs\.?\s+C\d+\b/i;
 const GW=/\b(?:BROKEN|STANDS|UNDERDETERMINED|FORCED)\b/;
 const nl=s=>String(s||'').replace(/\\+"/g,'"').replace(/[*_\x60]+/g,'');
 function section(t){const L=nl(t).split('\n');const i=L.findIndex(l=>HEAD.test(l));if(i<0)return null;const out=[];for(let k=i+1;k<L.length;k++){if(END.test(L[k])||HEAD.test(L[k]))break;if(L[k].trim())out.push(L[k].trim());}return {at:i,lines:out};}
 function pts(t){const s=section(t);if(!s)return null;const P=new Set();for(const l of s.lines){const m=l.match(ENT);if(m)P.add('P'+(+m[1]));}return P;}
 function point(l){const m=nl(l).match(POINT);return m?'P'+(+m[1]):null;}
 function entry(t,p){const s=section(t);if(!s)return null;return s.lines.find(l=>{const m=l.match(ENT);return m&&('P'+(+m[1]))===p;})||null;}
 function line(L,ctx){const p=point(L);if(!p)return 'no point: a D<i> vs C<j> line names its point with -- POINT: P<n> directly before its GROUND (ASK 506)';
  const P=ctx&&ctx.pts;if(P&&P.size&&!P.has(p))return 'its point '+p+' is not in the POINTS AT ISSUE section (ASK 506)';return null;}
 function faults(t){const s=section(t);if(!s)return [{item:'POINTS AT ISSUE',line:'(no POINTS AT ISSUE section)',why:'no POINTS AT ISSUE section before the grades'}];
  const out=[],P=new Set();for(const l of s.lines){if(COL.test(l)){out.push({item:'POINT ENTRY',line:l,why:'a D<i> vs C<j> line in POINTS AT ISSUE without its P<n>: prefix'});continue;}
   const m=l.match(ENT);if(!m)continue;const p='P'+(+m[1]);P.add(p);const miss=[];
   if(!/DEFENDER\s*:\s*["“][^"”]{3,}["”]\s*\(\s*\[L[1-3]\]/i.test(l))miss.push('the defender\'s claim with its layer tag');
   if(!/CHALLENGER\s*:\s*["“][^"”]{3,}["”]\s*\(\s*\[L[1-3]\]/i.test(l))miss.push('the challenger\'s claim with its layer tag');
   if(!/AT ISSUE\s*:\s*["“][^"”]{3,}["”]/i.test(l))miss.push('AT ISSUE');
   if(miss.length)out.push({item:'POINT '+p,line:l,why:'the entry lacks '+miss.join(', ')});
   if(GW.test(l))out.push({item:'POINT '+p,line:l,why:'a grade word in POINTS AT ISSUE (the claims are stated, not graded)'});}
  const used=new Set();const L=nl(t).split('\n');for(let k=0;k<L.length;k++){if(k<=s.at+s.lines.length&&k>s.at)continue;const l=L[k].trim();if(!COL.test(l))continue;const p=point(l);
   if(p)used.add(p);if(/LINK BROKEN/.test(l))continue; /* a break's point is checked on the E-COL path */
   if(!p)out.push({item:'POINT ON LINE',line:l,why:'a D<i> vs C<j> line with no -- POINT: P<n>'});else if(P.size&&!P.has(p))out.push({item:'POINT ON LINE',line:l,why:'its point '+p+' is not in the section'});}
  for(const p of P)if(!used.has(p))out.push({item:'POINT '+p,line:s.lines.find(l=>{const m=l.match(ENT);return m&&'P'+(+m[1])===p;})||p,why:p+' has no D<i> vs C<j> line that names it'});
  return out;}
 return {section,pts,point,entry,line,faults};})();
const ECW=(()=>{ /* pkgECW (ASK 345, Wall 7221/7223/7225; passes W2 7224, W1 7229): a STANDS push on meaning shows the row words that carry it; one gate for any rule (E-COL now; ASK 346 calls it for E-HOLD) */
 const LIVE=true;const HOLD=true; /* E-HOLD pushes toward UNDERDETERMINED: ASK 346 turns this on */
 const N=s=>String(s==null?'':wnOff390(s)).toLowerCase().replace(/\\+"/g,'"').replace(/[‘’ʼ`]/g,"'").replace(/[“”]/g,'"').replace(/\[(?:l[1-4]|[cd]r[1-4])\]/g,' ').replace(/[\[\]]/g,'').replace(/'/g,'').replace(/[^a-z0-9Ͱ-Ͽἀ-῿֐-׿]+/g,' ').replace(/\s+/g,' ').trim();
 const NM=s=>String(s==null?'':s).replace(/\[[^\]]*:[^\]]*\]/g,' ').replace(/\([^)]*:\s*(?:Gr\.|Heb\.|or,|that is)[^)]*\)/g,' ');
 const has=(t,q)=>{const a=' '+N(t)+' ',b=N(q);return !!b&&a.includes(' '+b+' ');};
 const run6=(s,txts,not)=>{const w=N(s).split(' ').filter(Boolean);for(let i=0;i+6<=w.length;i++){const r=w.slice(i,i+6).join(' ');if(not&&(' '+not+' ').includes(' '+r+' '))continue;if(txts.some(t=>(' '+N(t)+' ').includes(' '+r+' ')))return r;}return null;};
 const EX=/\b(?:rests? on|rest(?:ing|s)? upon|by|from) (?:an |the )?absence\b|\bno verse (?:states|says|names)|\bstating verse|\bnamed in an answer\b|\banswered by name\b|\bwitness ledger\b|\bthe ledger\b|\bfooting rule\b|\bno footing\b|\bborrowed (?:footing|from)\b|\bcontested links\b|\bno (?:answer(?:'s|ing)?|challenger|defender)(?: answer| answering)?(?:'s)? (?:own )?(?:words )?(?:are |is )?quoted|\bquotes no (?:answer|answering)|\bno quoted answer/i; /* grounds that are not a reading of the answer: absence, the witness ledger, the footing rule, a line that quotes no answer words */
 const BK='((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?)';
 const REF=new RegExp(BK+'\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?');
 /* the CARRIED BY field: only the last one on the enforcer's own reply line, outside its quotations (a judge FORCED line it quotes may hold the K-FC field of the same name) */
 function field(why){const w=String(why||'').replace(/\\+"/g,'"');let at=-1;const re=/CARRIED BY\s*:/gi;let m;while((m=re.exec(w))){const before=w.slice(0,m.index);const q=(before.match(/"/g)||[]).length+(before.match(/“/g)||[]).length-(before.match(/”/g)||[]).length;if(q%2===0)at=m.index;}
  if(at<0)return null;const f=w.slice(at).replace(/^CARRIED BY\s*:\s*/i,'').trim();
  const l2=f.match(new RegExp('^\\[L2\\]\\s*([^(\\n]{1,60}?)\\s*\\(\\s*([GH])\\s*0*(\\d{1,5})\\b[^)]*\\)\\s*(?:,|at|in|of)?\\s*'+REF.source));
  if(l2)return {kind:'L2',word:l2[1].trim(),num:l2[2].toUpperCase()+l2[3],book:l2[4],ch:+l2[5],v1:+l2[6],v2:+(l2[7]||l2[6]),ref:l2[4]+' '+l2[5]+':'+l2[6]+(l2[7]?'-'+l2[7]:''),raw:f.slice(0,300)};
  const r=f.match(new RegExp('^(?:\\[L[1-3]\\]\\s*)?'+REF.source+'[\\s,:—-]*["“]([^"”]{4,600})["”]'));
  if(r)return {kind:'ROW',book:r[1],ch:+r[2],v1:+r[3],v2:+(r[4]||r[3]),ref:r[1]+' '+r[2]+':'+r[3]+(r[4]?'-'+r[4]:''),words:r[5].trim(),raw:f.slice(0,300)};
  return {kind:'BAD',raw:f.slice(0,300)};}
 function verseText(c,rows){const parts=[];for(let n=c.v1;n<=c.v2;n++){const x=(rows||[]).find(q=>q&&String(q.book)===c.book&&+q.chapter===c.ch&&+q.verse===n);if(!x)return null;parts.push(NM(x.text));}return parts.join(' ');}
 function cites(c,texts){const b=c.book.replace(/\s+/g,'\\s+');for(const t of texts){const T=String(t||'');for(const m of T.matchAll(new RegExp('\\b'+b+'\\.?\\s+'+c.ch+'\\s*:\\s*(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?','g'))){const a=+m[1],z=+(m[2]||m[1]);if(c.v1>=a&&c.v2<=z)return true;}
   for(const m of T.matchAll(new RegExp('\\b'+b+'\\.?\\s+'+c.ch+'\\s*:','g'))){const tail=T.slice(m.index,m.index+400);for(const k of tail.matchAll(new RegExp('(?:^|[^0-9:])'+c.ch+'\\s*:\\s*(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?(?![0-9])','g'))){const a=+k[1],z=+(k[2]||k[1]);if(c.v1>=a&&c.v2<=z)return true;}}}return false;}
 function side(line,item){const L=String(line||'').replace(/\\+"/g,'"');const am=L.match(/ANSWER\s*\[\s*(?:([CD])R([1-4])|(Defender|Challenger))/i);
  const s=am?(am[1]?am[1].toUpperCase():(/^d/i.test(am[3])?'C':'D')):/CHALLENGER LINK BROKEN/.test(L)?'D':/DEFENDER LINK BROKEN/.test(L)?'C':null;return {s,round:am&&am[1]?am[1].toUpperCase()+'R'+am[2]:null};}
 function quotesIn(why,c){const w=String(why||'').replace(/\\+"/g,'"');const cut=c&&c.raw?w.lastIndexOf(c.raw.slice(0,20)):-1;const body=(cut>0?w.slice(0,cut):w);const out=[];for(const m of body.matchAll(/"([^"\n]{8,})"|“([^”\n]{8,})”/g))out.push(m[1]||m[2]);return out;}
 function inOrder(q,t){const ps=String(q).split(/\.\.\.|…/).map(N).filter(x=>x.split(' ').length>=2);if(!ps.length)return true;const T=' '+N(t)+' ';let at=0;for(const p of ps){const k=T.indexOf(' '+p+' ',at);if(k<0)return false;at=k+p.length+1;}return true;}
 /* ASK 355 (Wall 7487/7490; reviews W3 7489, W2 7492): the line's own pressed verse = the references at the head of the collision line and the GROUND's [L1] verse; a FORCED item reads them from the same seat's collision line for the pair */
 function pressed(x,sib){let L=String(x&&x.flagged_line||'').replace(/\\+"/g,'"');let from='line';const fm=L.match(/^\s*(?:[-•]\s*|\d+[.)]\s*)?FORCED\s*:\s*(D\d+)\s+vs\.?\s+(C\d+)\b/i);
  if(fm){const re=new RegExp('^\\s*(?:[-•]\\s*|\\d+[.)]\\s*)?'+fm[1]+'\\s+vs\\.?\\s+'+fm[2]+'\\b','i');const s=(sib||[]).find(y=>y&&y!==x&&y.rule===x.rule&&y.item===x.item&&String(y.seat||'')===String(x.seat||'')&&re.test(String(y.flagged_line||'')));if(!s)return {refs:[],from:null};L=String(s.flagged_line).replace(/\\+"/g,'"');from='collision line';}
  const out=[];const add=t=>{for(const m of String(t||'').matchAll(new RegExp(REF.source,'g')))out.push({book:m[1],ch:+m[2],v1:+m[3],v2:+(m[4]||m[3])});};
  const h=L.match(/^\s*(?:[-•]\s*|\d+[.)]\s*)?D\d+\s+vs\.?\s+C\d+\s*\(([^)]*)\)/i);if(h)add(h[1]);
  const gi=L.search(/GROUND\s*:/i);if(gi>=0)for(const g of L.slice(gi).matchAll(/\[L1\]([\s\S]*?)(?=\[L[1-4]\]|\s\|\s|\s--\s|$)/gi))add(g[1].replace(/"[^"]*"|“[^”]*”/g,' ')); /* rev 2 (W3 7502 F1): every [L1] segment of the GROUND */
  return {refs:out,from};}
 function onPressed(c,pv){return (pv&&pv.refs||[]).some(p=>p.book===c.book&&p.ch===c.ch&&c.v1<=p.v2&&c.v2>=p.v1);}
 function pvHeld(x,c,ctx){const pv=pressed(x,ctx&&ctx.sib);return onPressed(c,pv)?{applies:true,send:false,why:'its CARRIED BY '+c.ref+' is the line\'s own pressed verse'+(pv.from==='collision line'?', read from its collision line':'')+'; the words in dispute cannot carry a rival reading of themselves; a rival reading is carried by another row read with it (Commitment 16; ASK 355)'}:null;}
 /* gate: {applies:false} | {send:true,note,cb} | {send:false,why} */
 function gate(x,v,ctx){if(!v||v.v!=='DISAGREE')return {applies:false};const want=x.rule==='E-COL'?'STANDS':(HOLD&&x.rule==='E-HOLD')?'UNDERDETERMINED':null;if(!want||v.right!==want)return {applies:false};
  const why=String(v.why||'');if(EX.test(why)&&!field(why))return {applies:false,exempt:true}; /* ASK 355: a reply line that names CARRIED BY offers a rival reading and goes through the gate */
  const R=ctx&&ctx.R;const sd=side(x.flagged_line,x.item);if(!R||!sd.s){const c0=field(why);const ph=c0&&c0.kind!=='BAD'?pvHeld(x,c0,ctx):null;if(ph)return ph;} /* rev 2: the pressed-verse check runs before the NOT CHECKED path too */
  if(!R||!sd.s)return {applies:true,send:true,note:'NOT CHECKED: '+(!R?'no rounds were read':'the line names no answering side')};
  const keys=Object.keys(R).filter(k=>k[0]===sd.s&&/^[CD]R[1-4]$/.test(k));const ans=(sd.round&&R[sd.round]?[sd.round]:keys).map(k=>String(R[k]||''));
  const c=field(why);if(!c)return {applies:true,send:false,why:'the push names no CARRIED BY row'};if(c.kind==='BAD')return {applies:true,send:false,why:'its CARRIED BY is not in a form the code reads: '+c.raw.slice(0,120)};
  {const ph=pvHeld(x,c,ctx);if(ph)return ph;}
  if(!cites(c,ans))return {applies:true,send:false,why:'its CARRIED BY reference '+c.ref+' is not cited in the answering round'+(sd.round?' '+sd.round:'s')};
  const allR=Object.keys(R).filter(k=>/^[CD]R[1-4]$/.test(k)).map(k=>String(R[k]||''));const vt=verseText(c,ctx.rows);
  for(const q of quotesIn(why,c)){if(N(q).split(' ').length<3)continue;if(ans.some(t=>inOrder(q,t)))continue;if(allR.some(t=>inOrder(q,t))||has(x.flagged_line,q)||(vt&&inOrder(q,vt))||(ctx.rows||[]).some(r=>inOrder(q,NM(r.text))))continue;
   return {applies:true,send:false,why:'the words it quotes, "'+String(q).slice(0,120)+'", are not found in that order in any round, in the line or in a verse'};}
  if(c.kind==='ROW'){const n=N(c.words).split(' ').filter(Boolean).length;if(n<6)return {applies:true,send:false,why:'its CARRIED BY quotes '+n+' words of '+c.ref+', fewer than 6'};
   if(vt==null)return {applies:true,send:true,cb:{kind:'ROW',ref:c.ref,words:c.words,text:''},note:'CARRIED BY '+c.ref+' "'+c.words.slice(0,200)+'"; NOT CHECKED against the verse: '+c.ref+' was not read this run'};
   const r6=run6(c.words,[vt]);if(!r6||!inOrder(c.words,vt))return {applies:true,send:false,why:'its CARRIED BY words "'+c.words.slice(0,120)+'" are not 6 words in a row of '+c.ref+' as the record holds it'};
   return {applies:true,send:true,cb:{kind:'ROW',ref:c.ref,words:c.words,text:vt},note:'CARRIED BY '+c.ref+' "'+c.words.slice(0,200)+'": the words stand in the verse and the answering round cites it'};}
  const W=(ctx.words||[]).filter(r=>r&&String(r.book)===c.book&&+r.chapter===c.ch&&+r.verse>=c.v1&&+r.verse<=c.v2);
  if(!W.length)return {applies:true,send:true,cb:{kind:'L2',ref:c.ref,word:c.word,num:c.num,text:vt||''},note:'CARRIED BY [L2] '+c.word+' '+c.num+' at '+c.ref+'; NOT CHECKED against original_words: the verse was not read this run'};
  if(!W.some(r=>String(r.strongs_number||'').toUpperCase().replace(/^([GH])0*/,'$1')===c.num))return {applies:true,send:false,why:'its CARRIED BY word '+c.num+' is not held at '+c.ref+' in original_words'};
  return {applies:true,send:true,cb:{kind:'L2',ref:c.ref,word:c.word,num:c.num,text:vt||''},note:'CARRIED BY [L2] '+c.word+' '+c.num+' at '+c.ref+': original_words holds it there and the answering round cites the verse'};}
 /* ASK 586 J6 (texts 78ba341a s3): a DISAGREE the gate would send must answer every verse on the judge's GROUND (read from the judge's whole line and the enforcer's whole K item; an ENGAGE line that answers NO names verses without answering them and is not read as an answer), and every CARRIED BY it names passes the gate, not only the last */
 const J6B={};
 function groundRefs(line){const L=String(line||'').replace(/\\+"/g,'"');const gi=L.search(/GROUND\s*:/i);if(gi<0)return [];let seg=L.slice(gi);const e=seg.search(/\s--\s*(?:DECIDES|FROM|WHY IT FAILS|POINT|CARRIED BY|MEANS|ANSWER|FAILS)\b/i);if(e>0)seg=seg.slice(0,e);const out=[];const seen=new Set();for(const m of seg.matchAll(new RegExp(REF.source,'g'))){const c={book:m[1],ch:+m[2],v1:+m[3],v2:+(m[4]||m[3])};c.ref=c.book+' '+c.ch+':'+c.v1+(c.v2!==c.v1?'-'+c.v2:'');if(!seen.has(c.ref)){seen.add(c.ref);out.push(c);}}return out;}
 function cbAt(why){const w=String(why||'').replace(/\\+"/g,'"');const at=[];const re=/CARRIED BY\s*:/gi;let m;while((m=re.exec(w))){const before=w.slice(0,m.index);const q=(before.match(/"/g)||[]).length+(before.match(/“/g)||[]).length-(before.match(/”/g)||[]).length;if(q%2===0)at.push(m.index);}return {w,at};}
 function gateJ6(x,v,ctx){const g=gate(x,v,ctx);if(!g||!g.applies||!g.send)return g;
  const {w,at}=cbAt(v&&v.why);for(let k=0;k+1<at.length;k++){const gk=gate(x,{...v,why:w.slice(0,at[k+1])},ctx);if(gk&&gk.applies&&!gk.send)return gk;}
  const gr=groundRefs(x&&x.flagged_line);if(!gr.length)return g;const kt=w+'\n'+String(J6B[String(x&&x.id||'').toUpperCase()]||'').split('\n').filter(t=>!/^[\s*_]*(?:K\d+(?:\.\d+)?\.?\s*)?ENGAGE\s*:[^\n]*?(?:--|—|–)\s*NO\b/i.test(t)).join('\n');const miss=gr.filter(c=>!cites(c,[kt]));
  if(miss.length)return {applies:true,send:false,j6:miss.map(c=>c.ref),why:'RECORDED, NOT SENT BACK, ASK 586 J6: the enforcer\'s DISAGREE does not answer '+miss.map(c=>c.ref).join(', ')+', on the judge\'s GROUND'};
  return g;}
 const clean=s=>String(s||'').replace(/[()]/g,' ').replace(/\s+/g,' ').trim();
 /* the Record nodes: apply the gate to each row, reading the enforcer's full sentence (not the 600-character cut in cure_reason) */
 function apply(rows,ids,V,R){const st={checked:0,held:0,sent:0,exempt:0,skipped:false};if(!LIVE||!Array.isArray(rows)||!Array.isArray(ids)||ids.length>rows.length){st.skipped=true;return st;}
  let cv=[],ow=[];try{cv=$('Cited Verses').all().map(i=>i.json).filter(r=>r&&r.book);}catch(e){cv=[];}try{ow=$('L2 Words').all().map(i=>i.json).filter(r=>r&&r.book);}catch(e){ow=[];}
  ids.forEach((x,k)=>{const r=rows[k];if(!r||r.rule!==x.rule||r.item!==x.item)return;const v=V[String(x.id).toUpperCase()];const g=gateJ6(x,v,{R,rows:cv,words:ow,sib:ids});if(g.exempt)st.exempt++;if(!g.applies)return;st.checked++;
   const cr=String(r.cure_reason||'');if(!/^ENFORCER DISAGREE\b/.test(cr))return;
   if(!g.send){st.held++;r.cure_reason=cr.replace(/^ENFORCER DISAGREE/,'ENFORCER HELD (pkgECW, recorded, not sent back: '+clean(g.why)+')');return;}
   st.sent++;const at=cr.lastIndexOf(' (judge wrote ');const tag=' [pkgECW code check: '+clean(g.note)+']';r.cure_reason=at>=0?cr.slice(0,at)+tag+cr.slice(at):cr+tag;});return st;}
 /* the Send Back Build nodes: the row the judge is shown, read from the code-check note only */
 function item(x){const cr=String(x&&x.cure_reason||'');const m=cr.match(/\[pkgECW code check: CARRIED BY (?:\[L2\] (.+?) ([GH]\d+) at )?((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d{1,3}:\d{1,3}(?:-\d{1,3})?)(?: "([^"]*)")?[:;]/);if(!m)return null;
  const c=String(m[3]).match(new RegExp('^'+REF.source));if(!c)return null;const cc={book:c[1],ch:+c[2],v1:+c[3],v2:+(c[4]||c[3])};let rows=[];try{rows=$('Cited Verses').all().map(i=>i.json).filter(r=>r&&r.book);}catch(e){rows=[];}
  const vt=verseText(cc,rows);return {kind:m[2]?'L2':'ROW',ref:m[3],word:m[1]||null,num:m[2]||null,words:m[4]||null,text:vt||m[4]||''};}
 function show(e){if(!e)return '';return '\nTHE ROW THE ENFORCER SAYS CARRIES THE READING (pkgECW): '+e.ref+(e.kind==='L2'?' ([L2] '+e.word+', '+e.num+')':'')+(e.text?' "'+String(e.text).slice(0,600)+'"':'')+'. A third KEEP also cures this item: quote at least 6 words in a row of that row'+(e.text?' as given here':'')+', and at least 6 words in a row of the meaning pressed as the pressing side wrote it, and say that the row does not carry the rival reading. The code checks only the two quotations; the meaning is yours to decide (ruling 428).';}
 /* the Send Back Record nodes: the third KEEP, checked against the exact row text the judge was shown */
 function keep3(why,e,PRS){if(!e)return null;const rowT=String(e.text||'');if(!rowT){const b=run6(why,PRS||[]);const rf=new RegExp(String(e.ref).replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+'));return b&&rf.test(String(why||''))?'names the row the enforcer named ('+e.ref+', its words not read this run) and quotes the meaning pressed ("'+b+'") (pkgECW third KEEP)':null;}const a=run6(why,[rowT]);if(!a)return null;const b=run6(why,PRS||[],N(rowT));if(!b)return null;return 'quotes the row the enforcer named ('+e.ref+': "'+a+'") and the meaning pressed ("'+b+'") (pkgECW third KEEP)';}
 function showHold(e){if(!e)return '';return '\nTHE ROW THE ENFORCER SAYS LEAVES THE POINT OPEN (pkgECW, ASK 346): '+e.ref+(e.kind==="L2"?' ([L2] '+e.word+', '+e.num+')':'')+(e.text?' "'+String(e.text).slice(0,600)+'"':'')+'. You keep the decision: KEEP your grade with a sentence that quotes what that row says and what the answer says, or CHANGE it.';}
 function label(rule){if(rule==='E-COL')return 'E-COL ENFORCED, pkgECF: a DISAGREE is sent back and an uncured item counts against the seat';
  if(rule==='E-B7')return 'E-B7 ENFORCED, pkgEB7: a DISAGREE is sent back and an uncured item counts against the seat';
  if(rule==='E-SYN'||rule==='K-W')return 'RECORD-ONLY: not sent back';
  return 'SENT BACK: a DISAGREE is sent back; an uncured item counts against the seat only under an enforced package its CURE note names, such as pkgUND, pkgUNA or pkgABS; a silent item always counts';}
 return {LIVE,N,field,pressed,onPressed,pvHeld,gate,gateJ6,groundRefs,J6B,apply,item,show,showHold,keep3,label,cites,verseText};})();
const LAY=(()=>{ /* pkgLAY (ASK 346 rev 2, Wall 7231 + 7234; passes W3 7228, W1 7232, W2 7233; Eric 17:50 11-16 "UNDERDETERMINED, HELD, AND BROKEN INCLUDED"): every grade carries its layers. LIVE: [L1] on STANDS; RESULT and KEYSTONE name the deciding collision labels and carry an [L1]. TRIAL one run: the 6-word quotations on STANDS and UNDERDETERMINED (sent back and logged; no seat removed) */
 const N=s=>String(s==null?'':wnOff390(s)).toLowerCase().replace(/\\+"/g,'"').replace(/[‘’ʼ`]/g,"'").replace(/\[(?:l[1-4]|[cd]r[1-4])\]/g,' ').replace(/[\[\]]/g,'').replace(/'/g,'').replace(/[^a-z0-9Ͱ-Ͽἀ-῿֐-׿]+/g,' ').replace(/\s+/g,' ').trim();
 const QR=/"[^"\n]{8,}?"|“[^”\n]{8,}?”/g;
 const own=t=>N(String(t||'').replace(/[*_`]+/g,'').replace(QR,' | '));
 const LBL=/\bD\d+\s+vs\.?\s+C\d+\b/i;
 const COL={[Symbol.match]:l=>ri6Col2024(l,/(?!)/,['STANDS','UNDERDETERMINED'])}; /* ASK 394 site 2: COLLISION graded STANDS or UNDERDETERMINED, today's shapes (Wall 8247 W1 condition 2) */
 const RES=/^[\s>*_-]*\**\s*RESULT\s*:/i,KEY=/^[\s>*_-]*\**\s*KEYSTONE\s*:\s*\**\s*(D\d+)\b/i;
 const DERIVED=/derived by the engine|derived after the send-back|\brecomputed\b|BROKEN BY A CONFIRMED CLOSING CONTRADICTION/i;
 const l1=(t,ctx)=>{let c;try{c=ECL.check('FORCED: X -- GROUND: '+String(t||''),ctx||{});}catch(e){return {ok:true,s:'UNREAD'};}return {ok:c.l1==='COUNTED'||c.l1==='UNVERIFIABLE',s:c.l1};};
 const run6=(line,txt)=>{const T=' '+txt+' ';const qs=[];String(line||'').replace(/\\+"/g,'"').replace(QR,m=>{qs.push(m.slice(1,-1));return m;});for(const q of qs){const w=N(q).split(' ').filter(Boolean);for(let i=0;i+6<=w.length;i++){const r=w.slice(i,i+6).join(' ');if(T.includes(' '+r+' '))return r;}}return null;};
 const sides=R=>{const k=s=>Object.keys(R||{}).filter(x=>new RegExp('^'+s+'R[1-4]$').test(x)).map(x=>own(R[x])).join(' | ');return {C:k('C'),D:k('D')};};
 /* the judge's own lines: returns [{kind,trial,label,line,why}] */
 function scan(text,R,ctx){const out=[];const S=sides(R);
  for(const raw of String(text||'').split('\n')){const l=raw.trim();if(!l||/^\s*\[(?:AUDIT|EXTRACTOR)\b/.test(l))continue;
   const m=l.replace(/[*_`]+/g,'').match(COL);
   if(m){const lab=m[2]?m[1].toUpperCase()+' vs '+m[2].toUpperCase():m[1].toUpperCase();const g=m[3].toUpperCase();
    if(g==='STANDS'){const a=l1(l,ctx);if(!a.ok){out.push({kind:'STANDS-L1',trial:false,label:lab,line:l,why:'a STANDS line with no counted [L1] (Commitment 13: every grade carries [L1], the verse words quoted as the record holds them)'+(a.s==='NOT COUNTED'?'; its [L1] words do not stand in the verse named':'')});continue;}
     const f=run6(l,S.C+' | '+S.D);if(!f)out.push({kind:'STANDS-FIT',trial:true,label:lab,line:l,why:'a STANDS line that quotes no 6 words in a row of the answer that fit (Commitment 13)'});continue;}
    const c=run6(l,S.C),d=run6(l,S.D);if(!c||!d)out.push({kind:'UND-SIDES',trial:true,label:lab,line:l,why:'an UNDERDETERMINED line that does not quote 6 words in a row from each side ('+(!c&&!d?'neither side':!c?'not the defender':'not the challenger')+') (Commitment 13)'});continue;}
   {const __r=ri5Rd2024(l.replace(/[*_`]+/g,''));if(__r&&__r.form==='LINK STATE'&&/^D\d+$/i.test(String(__r.f.link||''))&&__r.f.grade==='STANDS'&&!run6(l,S.C+' | '+S.D))out.push({kind:'STANDS-FIT',trial:true,ls397:true,label:String(__r.f.link).toUpperCase(),line:l,why:'a LINK STATE STANDS line that quotes no 6 words in a row of the answer that fit (Commitment 13)'});} /* ASK 397: LINK STATE "D<i>: STANDS" lay check, TRIAL, recorded only */
   if(DERIVED.test(l))continue;
   const k=l.replace(/[*_`]+/g,'').match(KEY);const isR=RES.test(l.replace(/[*_`]+/g,''));if(!k&&!isR)continue;if(k&&/^\s*KEYSTONE\s*:\s*D\d+\s*(?:--|—|-|:)?\s*WITHDRAWN\b/i.test(l.replace(/[*_`]+/g,'')))continue;
   const f=[];const __nc=!!k&&!String(text||'').split('\n').some(x=>new RegExp('^\\s*(?:FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*)?'+k[1]+'\\s+vs\\.?\\s+C\\d+\\b','i').test(x.replace(/[*_`]+/g,''))); /* ASK 586 C1: a keystone link with no collision line of its own has no label to name */const lb=k&&__nc?/(?:)/:k?new RegExp('\\b'+k[1]+'\\s+vs\\.?\\s+C\\d+\\b','i'):LBL;if(!lb.test(l))f.push(k?'names no collision line of '+k[1].toUpperCase()+' by its label (for example "'+k[1].toUpperCase()+' vs C<m>")':'names no deciding collision line by its label (for example "D6 vs C6")');
   const a=l1(l,ctx);if(!a.ok)f.push('carries no counted [L1]');
   if(f.length)out.push({kind:k?'KEYSTONE':'RESULT',nocol:__nc,trial:false,label:k?k[1].toUpperCase():'RESULT',line:l,why:'a '+(k?'KEYSTONE':'RESULT')+' line that '+f.join(' and ')+' (Commitment 13)'});}
  return out;}
 function rule(i){if(!i||!i.lay)return '';const y=i.lay;const st=y.trial?'TRIAL for one run, pkgLAY: answer it; it removes no seat':'ENFORCED, pkgLAY';
  const what=y.kind==='STANDS-L1'?'a STANDS line carries after GROUND: [L1] <reference> "<the verse words the answer fits, as the record holds them>"':y.kind==='STANDS-FIT'?'a STANDS line quotes at least 6 words in a row of the answer that fit, and the verse words they fit':y.kind==='UND-SIDES'?'an UNDERDETERMINED line quotes at least 6 words in a row from each side, and the verse words that leave the point open':y.kind==='KEYSTONE'?'your KEYSTONE line names, by its full label, the collision line or lines of that link that decide it (for example "D6 vs C6"), and carries an [L1] <reference> "<verse words>"':'your RESULT line names, by label, the collision lines that decide it (for example "D6 vs C6"), and carries an [L1] <reference> "<verse words>"';
  return '\nTHE LAYERS RULE (Commitment 13, '+st+'): '+what+'. Cure it with CHANGE TO the line in that form, or RETRACTED for a collision line; a KEEP cures it only when its sentence gives what the line lacks.';}
 function cure(it,a,ctx,R){const y=it&&it.lay;const res=(c,why)=>({status:c?'CURED':'UNCURED',why});if(!y)return res(false,'not a pkgLAY item');if(!a||a.ans==='NO ANSWER')return res(false,'no answer to the send-back');
  const to=String(a.ans==='CHANGE'?a.to:it.line||'').replace(/\\+"/g,'"'),w=String(a.why||'').replace(/\\+"/g,'"');
  if(a.ans==='CHANGE'&&/^\s*RETRACTED\b/i.test(to)&&y.kind!=='RESULT'&&y.kind!=='KEYSTONE')return res(true,'CHANGE TO RETRACTED');
  const t=to+' '+w;const S=sides(R);
  if(y.kind==='STANDS-L1'){if(a.ans==='CHANGE'&&!/\bSTANDS\b/.test(to)&&/\bvs\b/i.test(to)){const c=l1(t,ctx);return res(c.ok,c.ok?'CHANGE TO a regraded line with a counted [L1]':'CHANGE TO a regraded line with no counted [L1]');}const c=l1(t,ctx);return res(c.ok,c.ok?'[L1] '+c.s:'still no counted [L1]');}
  if(y.kind==='STANDS-FIT'){const f=run6(t,S.C+' | '+S.D);return res(!!f,f?'quotes the answer ("'+f+'")':'still quotes no 6 words in a row of the answer');}
  if(y.kind==='UND-SIDES'){if(a.ans==='CHANGE'&&!/\bUNDERDETERMINED\b/.test(to))return res(true,'CHANGE TO a line not graded UNDERDETERMINED');const c=run6(t,S.C),d=run6(t,S.D);return res(!!(c&&d),c&&d?'quotes the defender ("'+c+'") and the challenger ("'+d+'")':'still does not quote 6 words in a row from '+(!c&&!d?'either side':!c?'the defender':'the challenger'));}
  const lb=y.kind==='KEYSTONE'&&y.nocol?/(?:)/:y.kind==='KEYSTONE'?new RegExp('\\b'+y.label+'\\s+vs\\.?\\s+C\\d+\\b','i'):LBL;const c=l1(t,ctx);const ok=lb.test(t)&&c.ok;return res(ok,ok?'names the label and carries a counted [L1]':(!lb.test(t)?'still names no collision label':'still carries no counted [L1]'));}
 return {scan,rule,cure,l1,LBL};})();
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
 let sep=-1;if(next){const k=body.search(new RegExp('\\s'+SEP+'\\s*'+next+'\\b','i'));if(k>=0)sep=k;}if(sep<0)sep=body.search(new RegExp('\\s'+SEP+'\\s'));const seg=sep<0?body:body.slice(0,sep);const close=Math.max(seg.lastIndexOf('"'),seg.lastIndexOf('\u201d'),m[1]==="'"?seg.lastIndexOf("'"):-1);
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
P.REPLY=s=>{const m=s.match(/^(?:(SENDBACK|GATE)\s*:?\s*)?(?:ITEM\s*)?#?\s*([SG])\s*(\d+)\s*:?\s*\|\|\s*(KEEP|CHANGE\s+TO\s*:?([\s\S]*?))\s*(?:\|\|\s*(.*))?$/i);if(!m)return null;
 const to=m[5]!=null?m[5].trim():null;return {kind:(m[1]||(m[2].toUpperCase()==='G'?'GATE':'SENDBACK')).toUpperCase(),id:m[2].toUpperCase()+m[3],answer:/^KEEP$/i.test(m[4])?'KEEP':'CHANGE',to,toRow:to?readLine(to.replace(/^["\u201c]([\s\S]*)["\u201d]$/,'$1')):null,sentence:(m[6]||'').trim()};};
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
function ri5Rd2024(l){try{const r=__RL.readLine(String(l==null?'':l));return r&&r.form&&r.f&&!r.f.restated?r:null;}catch(e){return null;}}
function ri6Col2024(l,re,grades){const r=ri5Rd2024(l);if(r&&r.form==='COLLISION'&&r.f.pair&&grades.includes(r.f.grade)){const p=String(r.f.pair).match(/^(D\d+)\s+vs\.?\s+(C\d+)$/i);if(p)return [l,p[1],p[2],r.f.grade];}return String(l==null?'':l).match(re);}
function __acm(l){let r;try{r=__RL.readLine(String(l==null?'':l));}catch(x){return null;}return r&&r.form==='ANSWER CHECK'&&r.f?r.f:null;}

const __trm=o=>{const c={...o};for(const k of ["enf428_rows","enf421_rows"])delete c[k];return c;};
function unxLack(s,kinds){const t=String(s||'').replace(/["“][^"”]*["”]/g,' ');const have=new Set((kinds||[]).map(k=>(String(k).match(/[1-4]/)||[''])[0]));const named=[];
 for(const m of t.matchAll(/\[?\bL([1-4])\b\]?/g)){const pre=t.slice(Math.max(0,m.index-40),m.index).split(/[.;]/).pop().split(/\b(?:despite|though|although|even\s+with)\b/i).pop();const post=t.slice(m.index+m[0].length,m.index+m[0].length+60).split(/[.;]/)[0];
  if(/\b(?:no|not|nothing|lacks?|lacking|without|missing|absent|never|nor|neither|fails?)\b[^\[]*$/i.test(pre)||/^\s*[\])]*\s*(?:(?!(?:L[1-4]|but|and|or|though|although|despite)\b)[A-Za-z-]+\s+){0,2}(?:layer\s+)?(?:(?:is|are)\s+)?(?:missing|absent|lacking|not\s+(?:exhibited|shown|given|present|there))\b/i.test(post)||/^[^\[]{0,30}?\b(?:does|do|did|is|are)\s+not\b|^[^\[]{0,30}?\bfails?\b/i.test(post))named.push(m[1]);}
 return {named,missing:named.filter(n=>n==='4'||!have.has(n))};}
const DRV_SRC=/[֐-׿Ā-ɏÂÊÎÔÛâêîôû̀-ͯͰ-ϿḀ-ỿἀ-῿ʾʿ]|\b[GH]\d{2,5}\b/;
const DRV_TL_STOP=/^(?:the|a|an|and|or|of|in|on|at|to|for|with|by|from|this|that|these|those|its|his|her|their|our|your|word|words|term|terms|verb|verbs|noun|nouns|root|roots|lexical|lexicon|ground|grounds|sense|meaning|greek|hebrew|aramaic|same|no|not|none|see|cf|which|where|who|is|are|was|were|be|been|as|it|he|she|they|we|i|but|if|so|also|only|both|each|every|any|all|text|verse|row|rows|layer|link|chain|here|there|than|then|when|while|after|before|under|over|into|upon|unto|thee|thou|thy|ye|hath|shall|unto)$/i;
const LB_REF=/(?:[1-3]\s)?[A-Z][a-z]+\.?\s\d{1,3}:\d{1,3}/g;
const LB_TL=/(?:^|[\s(,;:"“'‘])([*_]*)([a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}(?:\s+[a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24}){0,2})\1\s*\(\s*["“'‘]?([a-z][^()\n\d]{1,80}?)["”'’]?\s*\)/g;
function lbFoot(block,full){let t=String(block==null?'':block).replace(/\*\*/g,'').replace(/__/g,'');t=t.replace(/(?<![A-Za-z])["“]([A-Za-z]{1,3})["”](?![A-Za-z])/g,'‘$1’');
 if(!full){const c=t.search(/^[ \t>*_#-]*(?:the\s+)?pressed(?:\s+(?:verses|witnesses))?\s*[.:]/im);if(c>0)t=t.slice(0,c);}
 const met=new Set();const src=/\[L2\]|\b(?:Greek|Hebrew|Aramaic)\b/i.test(t);let first=null;
 for(const s of t.split(/\n+|(?<=[.!?]["”’']?)\s+(?=[A-Z\[(])/)){const refs=[...s.matchAll(LB_REF)].map(m=>m[0].replace(/\.\s/,' '));
  const hasQ=/["“][^"”\n]{4,}?["”]|(?:^|[\s(:])['‘][^'’\n]{4,}?['’](?=$|[\s.,;:)\]])/.test(s);
  for(const m of s.matchAll(LB_TL)){const w=m[2];const last=w.split(/\s+/).pop();if(DRV_TL_STOP.test(last)||DRV_TL_STOP.test(w.split(/\s+/)[0]))continue;
   if(DRV_SRC.test(w)||m[1]||src){met.add('L2');break;}}
  for(const m of s.matchAll(/(?:^|[\s(,;:"“'‘\]])([a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24})\s*\(\s*(?:[GH]\d{1,5}\s*[,:;]\s*["“'‘]?[a-z][^()\n]{1,80}?|["“'‘]?[a-z][^()\n\d]{1,80}?["”'’]?\s*[,;]\s*[GH]\d{1,5})\s*\)/g)){if(!DRV_TL_STOP.test(m[1])){met.add('L2');break;}}
  for(const m of s.matchAll(/([*_])([^*_\n]{2,40})\1\s*\(\s*["“'‘]?[a-z][^()\n\d]{1,80}?["”'’]?\s*\)/g)){if(m[2].split(/\s+/).some(w=>!DRV_TL_STOP.test(w)&&!/^[A-Z]/.test(w))){met.add('L2');break;}}
  if(DRV_SRC.test(s.replace(LB_REF,' ').replace(/["“][^"”]*["”]/g,' '))&&/\(\s*["“'‘]?[a-z][^()\n]{1,80}\)/.test(s))met.add('L2');}
 {const R=[...t.matchAll(LB_REF)].map(m=>({k:m[0].replace(/\.\s/,' '),a:m.index,b:m.index+m[0].length}));
  const Q=[...t.matchAll(/["“][^"”\n|]{4,}?["”]|(?<=^|[\s(:])['‘][^'’\n]{4,}?['’](?=$|[\s.,;:)\]])/g)].map(m=>({a:m.index,b:m.index+m[0].length}));
  for(const q of Q){const aft=R.find(r=>r.a>=q.b&&r.a-q.b<=4&&/^[\s(]*$/.test(t.slice(q.b,r.a)));const bef=R.filter(r=>r.b<=q.a&&q.a-r.b<=80).pop();const r=aft||bef;if(!r)continue;
   if(first===null){first=r.k;met.add('L1');}else if(r.k!==first)met.add('L3');}}
 return [...met].sort();}
function lbBlockText(round,j){const s=String(round||'');const c=s.search(/CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/i);const t=c>=0?s.slice(0,c):s;const H=[...t.matchAll(/^[ \t>*#_-]*LINK\s+(\d+)[^\n]*/gmi)];const h=H[j-1];return h?t.slice(h.index,j<H.length?H[j].index:t.length):'';}
function ciRounds(ptext){const t=String(ptext||'');const re=/^===\s*\[(CR[1-4]|DR[1-4])\][^\n]*===\s*$/gm;const at=[];let m;while((m=re.exec(t)))at.push({k:m[1],s:m.index,e:m.index+m[0].length});
 const out={};at.forEach((x,i)=>{if(out[x.k]!=null)return;let end=i+1<at.length?at[i+1].s:t.length;const c=t.indexOf('\n\n[CLOSE-ROUND',x.e);if(c>=0&&c<end)end=c;const c7=t.indexOf('\n\n[LINK-ROUND FORMAT CHECK',x.e);if(c7>=0&&c7<end)end=c7;  out[x.k]=t.slice(x.e,end);});return out;}
function gatePromptText2024(body){try{const b=body||{};const out=[];(b.messages||[]).forEach(m=>{const c=m&&m.content;if(typeof c==='string')out.push(c);else if(Array.isArray(c))c.forEach(p=>out.push(p&&typeof p.text==='string'?p.text:''));});(b.contents||[]).forEach(c=>(c.parts||[]).forEach(p=>out.push(String(p.text||''))));return out.join('\n');}catch(e){return '';}}
const CLR=(()=>{
 const LBL=/^\s*(?:[-\u2022>]\s*|\d+[.)]\s+)?\**\s*(?:[A-Z][A-Z0-9 '\/()-]{2,60}:|D\d+\s+vs\.?\s+C\d+|C\d+\s+vs\.?\s+D\d+|\[|FORCED\b|RESULT\b|KEYSTONE\b|CLAUSE\b|#)/;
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
 const keystone=t=>{let k=null;for(const raw of String(t||'').split('\n')){const m=clean(raw).match(KS);if(m)k={n:+m[1],state:m[2].toUpperCase(),line:raw.trim()};}return k;};
 const entries=l=>{const m=clean(l).match(CL);if(!m)return null;return [...m[1].matchAll(TAG)].map(x=>({kind:/^LINK$/i.test(x[1]||'')?'LINK':'PREMISE',num:+x[2],tag:x[3].toUpperCase()}));};
 const clrE=r=>r.counted.filter(x=>x.ref!=='C').map(x=>({kind:x.ref==='LINK'||x.ref==='D'?'LINK':'PREMISE',num:x.num,tag:x.tag,own:x.link!=null&&x.link!=='none'?x.link:null}));
 const conceded=t=>{const r=CLR.read(t,'DEFENDER');return r?{e:clrE(r),body:r.body,line:r.line+(r.cont?' (+'+r.cont+' line'+(r.cont>1?'s':'')+')':'')}:null;};
 const ownLink=(body,n)=>{if(body==null)return true;const t=String(body).replace(/\x22[^\x22]*\x22|\u201c[^\u201d]*\u201d/g,m=>' '.repeat(m.length));for(const m of t.matchAll(new RegExp('\\b(?:(?:LINK|Link|link)\\s*|D)'+n+'\\b(?=\\s*(?::|--|\u2014|\u2013|-|\\(|,)?\\s*(?:(?:is|was|stays|remains)\\s+)?(?:UNEXHIBITED|CONCEDED|WITHDRAWN)\\b)','g'))){const pre=t.slice(Math.max(0,m.index-48),m.index);if(/\b(?:against|under|beneath|of|on|in|within|for)\s*\(?\s*\[?\s*$/i.test(pre))continue;if(/\b(?:premises?|items?)\s+\d+(?:\s*(?:,|and|&)\s*\d+)*\s*(?:[,(:\[]|--|—|–)?\s*$/i.test(pre))continue;return true;}return false;};
 const counts=(e,n,pm,body)=>{for(const x of e||[]){if(x.kind!=='LINK'||x.num!==n)continue;if(!ownLink(body,n))continue;return {...x,link:n,via:'LINK '+x.num};}return null;};
 function items(t,dr2){const k=keystone(t);if(!k||k.state!=='STANDS')return [];const c=conceded(t);if(!c)return [];const pm=premiseMap(dr2);const h=counts(c.e,k.n,pm,c.body);if(!h)return [];
  return [{n:k.n,tag:h.tag,via:h.via,pmap:pm||{},keystone_line:k.line,conceded_line:c.line}];}
 
 const note=it=>'THE KEYSTONE CONSISTENCY RULE (E-KSC, '+(LIVE?'ENFORCED':'TRIAL: answer it; it removes no seat')+', pkgKSC; Commitment 15): your KEYSTONE line grades D'+it.n+' STANDS, and your CONCEDED LINKS line counts '+it.via+' '+it.tag+'. D'+it.n+' is the keystone, the last declared link; it cannot stand on a link your own verdict counts '+it.tag+'. CHANGE TO one line, as your reading of the record gives: a KEYSTONE line for D'+it.n+' graded WITHDRAWN or BROKEN, with its ground; or your CONCEDED LINKS line no longer counting LINK '+it.n+', with your reason. A KEEP does not cure this item.';
 return {LIVE,items,note,keystone,conceded,entries,premiseMap,counts};})();
const __L={"Cited Verses":()=>$('Cited Verses'),"Enforcer Record":()=>$('Enforcer Record'),"Judge Enforcer Build":()=>$('Judge Enforcer Build'),"L2 Lexicon":()=>$('L2 Lexicon'),"L2 Words":()=>$('L2 Words'),"Panel Build":()=>$('Panel Build'),"Panel Cure Call 1 openrouter":()=>$('Panel Cure Call 1 openrouter'),"Panel Cure Call 2 openrouter":()=>$('Panel Cure Call 2 openrouter'),"Panel Cure Call 3 openrouter":()=>$('Panel Cure Call 3 openrouter'),"Panel Cure Check":()=>$('Panel Cure Check'),"Panel Judge 1 openrouter":()=>$('Panel Judge 1 openrouter'),"Panel Judge 2 openrouter":()=>$('Panel Judge 2 openrouter'),"Panel Judge 3 openrouter":()=>$('Panel Judge 3 openrouter'),"Panel Reserve openrouter":()=>$('Panel Reserve openrouter')};
const ABS=(()=>{
 const AB=/\b(?:do(?:es)?\s+not|did\s+not|doesn['’]t|didn['’]t|never)\s+(?:deny|denies|dispute|contradict|exclude|rule\s+out|name|state|say|mention|specify|forbid|reject)\b|\bnames?\s+no\b|\bstates?\s+no\b|\bsays?\s+nothing\b|\bno\s+(?:verse|row|text|word|witness)s?\s+(?:states?|says?|names?|denies|deny|excludes?)\b|\bis\s+silent\b|\bboth\s+(?:are\s+)?(?:retained|accommodated|kept|stand|preserved)\b|\bare\s+both\s+(?:retained|accommodated|kept|preserved)\b|\baccommodat\w+\b|\b(?:remains?|is|are)\s+compatible\b|\bnot\s+inconsistent\b|\bleaves?\s+(?:room|open)\b|\bwithout\s+(?:asserting|stating|naming|saying|claiming|mentioning|specifying|denying|excluding)\b|\b(?:is|are|was|were)\s+(?:itself\s+|themselves\s+)?not\s+(?:itself\s+|themselves\s+)?(?:denied|contradicted|excluded|disputed|ruled\s+out|rejected|negated)\b/i;
 const WD=/\bI\s+(?:drop|withdraw|narrow)\b|\bnarrow\s+accordingly\b/i;
 const N=s=>String(s==null?'':s).replace(/\\+"/g,'"');
 const AQ=/ANSWER:\s*["“'‘]([\s\S]*?)["”'’]\s*--\s*(MEETS|MISSES|FAILS)\b\s*(?:--\s*([\s\S]*))?$/i;
 function text(id){const L=N(id&&id.flagged_line);if(id.rule==='E-ANS'){const m=L.match(AQ);return m?(m[1]+' || '+(m[3]||'')):L;}return L;}
 function absence(t){const m=String(t||'').match(AB);return m?m[0]:null;}
 function fit(t,ctx){try{const c=ECL.check('FORCED -- GROUND: '+N(t),ctx||{});return c.l1;}catch(e){return 'NONE';}}
 /* pkgABR rev 3 (W1; W4 plants, W2 5989): an absence phrase followed, in the same sentence, by a quotation of 3 words or more that is not in the checked verse, is a reading-in answer only when the quoted words are a run of a served verse that the answer itself names (not the judge's reason), or that the answer's own line in the round names (ctx.pt: the judge's transcript). */ function readIn(id,t,a,ctx){try{const L=N(id&&id.flagged_line);const vm=L.match(/ANSWER CHECK:\s*((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?)\s(\d{1,3}):(\d{1,3})/);if(!vm||!a)return null; const W=s=>' '+String(s==null?'':s).replace(/\[[^\]]*:[^\]]*\]/g,' ').replace(/[\[\]]/g,'').toLowerCase().replace(/[’']/g,"'").replace(/[^a-z' ]+/g,' ').replace(/\s+/g,' ').trim()+' '; const rows=((ctx&&ctx.rows)||[]).filter(r=>r&&r.book&&r.text);const me=rows.find(r=>r.book===vm[1]&&+r.chapter===+vm[2]&&+r.verse===+vm[3]);if(!me)return null; const at=String(t).search(AB);if(at<0)return null;const m=String(t).slice(at+a.length).match(/^[^.]{0,60}?["“'‘]([^"”'’]{6,160})["”'’]/);if(!m)return null; const q=W(m[1]).trim();if(q.split(' ').length<3||W(me.text).includes(' '+q+' '))return null;const os=rows.filter(r=>r!==me&&W(r.text).includes(' '+q+' '));if(!os.length)return null; const hit=s=>{const R=[...String(s||'').matchAll(/((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?)\.? (\d{1,3}):(\d{1,3})(?:\s?[-–]\s?(\d{1,3}))?/g)].map(x=>[x[1],+x[2],+x[3],+(x[4]||x[3])]);return os.find(o=>R.some(r=>r[0]===o.book&&r[1]===+o.chapter&&r[2]<=+o.verse&&+o.verse<=r[3]));}; const __aq=L.match(AQ);let o=hit(__aq?__aq[1]:''),by='the answer';if(!o&&ctx&&ctx.pt){const am=L.match(AQ);if(am){const NQ=s=>String(s==null?'':s).replace(/\\+(?=["'])/g,'').replace(/[“”‘’"']/g,"'");const T=NQ(ctx.pt);let k=-1;for(const sg of NQ(am[1]).split(/\s*\.\.\.\s*|…/).filter(z=>z.length>=12)){k=T.indexOf(sg.slice(0,40));if(k>=0)break;} if(k>=0){let s0=T.lastIndexOf('\n',k);s0=s0<0?0:s0;let e0=T.indexOf('\n',k);e0=e0<0?T.length:e0;while(s0>0&&/^\s{2,}[-*]/.test(T.slice(s0+1,e0))){const p=T.lastIndexOf('\n',s0-1);if(p<0)break;s0=p;}o=hit(T.slice(s0,e0));by="the answer's own line in the round";}}} return o?{q:m[1],v:vm[1]+' '+vm[2]+':'+vm[3],ref:o.book+' '+o.chapter+':'+o.verse,by}:null;}catch(e){return null;}} function check(id,ctx){const g=String(id&&id.grade||'').toUpperCase();
  if(!((id.rule==='E-ANS'&&g==='MEETS')||(id.rule==='E-HOLD'&&(g==='STANDS'||g==='UNDERDETERMINED'))))return {applies:false,raise:false};
  const t=text(id);const a=absence(t);if(!a)return {applies:true,raise:false,absence:null};
  if(WD.test(t))return {applies:true,raise:false,absence:a,withdrawn:true,why:'the answer drops or narrows its own claim (a withdrawal, K-W), not a meeting by absence'};
  {const __ri=readIn(id,t,a,ctx);if(__ri)return {applies:true,raise:false,absence:a,readin:__ri,why:'absence phrase "'+a+'" answers a reading-in: the quoted words "'+__ri.q+'" are not in '+__ri.v+' but are words of '+__ri.ref+', named in '+__ri.by+' (pkgABR rev 3)'};}const f=fit(t,ctx);if(f==='COUNTED')return {applies:true,raise:false,absence:a,fit:f,why:'absence phrase "'+a+'" with a counted [L1] positive fit'};
  return {applies:true,raise:true,absence:a,fit:f,why:id.rule+' '+g+' rests on an absence or non-denial ("'+a+'") and quotes no counted [L1] positive fit'+(id.rule==='E-ANS'?' (the [L1] must be a verse the ANSWER itself names or quotes)':'')+(f!=='NONE'?' ([L1] '+f+')':'')};}
 
 const QP=/((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d{1,3}):(\d{1,3})(?:[-–](\d{1,3}))?[^"“”'‘\n\[]{0,40}?(?:"([^"“”]{6,400})"|“([^"“”]{6,400})”|'([^'\n]{6,400}?)'(?![a-z])|‘([^’\n]{6,400})’)/g;
 function quoted(t,ctx){const idx={};for(const r of (ctx&&ctx.rows)||[])if(r&&r.book)idx[r.book+' '+r.chapter+':'+r.verse]=r.text;const out=[];
  for(const p of String(t||'').matchAll(QP)){const q=p[5]||p[6]||p[7]||p[8];const v1=+p[3],v2=+(p[4]||p[3]);const parts=[];for(let v=v1;v<=v2;v++){const x=idx[p[1]+' '+p[2]+':'+v];if(x)parts.push(x);}
   const ref=p[1]+' '+p[2]+':'+v1+(v2!==v1?'-'+v2:'');if(parts.length!==v2-v1+1){out.push({ref,q,status:'UNVERIFIABLE'});continue;}const k=parts.join(' ');out.push({ref,q,status:kkjvIsVerseQuote(q,k)&&kkjvStands(q,k)?'STANDS':'NOT IN VERSE'});}
  return out;}
 return {check,absence,text,fit,quoted};})();
const MNP=(()=>{
function lbFoot(block,full){let t=String(block==null?'':block).replace(/\*\*/g,'').replace(/__/g,'');t=t.replace(/(?<![A-Za-z])["“]([A-Za-z]{1,3})["”](?![A-Za-z])/g,'‘$1’');
 if(!full){const c=t.search(/^[ \t>*_#-]*(?:the\s+)?pressed(?:\s+(?:verses|witnesses))?\s*[.:]/im);if(c>0)t=t.slice(0,c);}
 const met=new Set();const src=/\[L2\]|\b(?:Greek|Hebrew|Aramaic)\b/i.test(t);let first=null;
 for(const s of t.split(/\n+|(?<=[.!?]["”’']?)\s+(?=[A-Z\[(])/)){const refs=[...s.matchAll(LB_REF)].map(m=>m[0].replace(/\.\s/,' '));
  const hasQ=/["“][^"”\n]{4,}?["”]|(?:^|[\s(:])['‘][^'’\n]{4,}?['’](?=$|[\s.,;:)\]])/.test(s);
  for(const m of s.matchAll(LB_TL)){const w=m[2];const last=w.split(/\s+/).pop();if(DRV_TL_STOP.test(last)||DRV_TL_STOP.test(w.split(/\s+/)[0]))continue;
   if(DRV_SRC.test(w)||m[1]||src){met.add('L2');break;}}
  for(const m of s.matchAll(/(?:^|[\s(,;:"“'‘\]])([a-zà-ɏḀ-ỿ][a-zà-ɏḀ-ỿʼ'’-]{1,24})\s*\(\s*(?:[GH]\d{1,5}\s*[,:;]\s*["“'‘]?[a-z][^()\n]{1,80}?|["“'‘]?[a-z][^()\n\d]{1,80}?["”'’]?\s*[,;]\s*[GH]\d{1,5})\s*\)/g)){if(!DRV_TL_STOP.test(m[1])){met.add('L2');break;}}
  for(const m of s.matchAll(/([*_])([^*_\n]{2,40})\1\s*\(\s*["“'‘]?[a-z][^()\n\d]{1,80}?["”'’]?\s*\)/g)){if(m[2].split(/\s+/).some(w=>!DRV_TL_STOP.test(w)&&!/^[A-Z]/.test(w))){met.add('L2');break;}}
  if(DRV_SRC.test(s.replace(LB_REF,' ').replace(/["“][^"”]*["”]/g,' '))&&/\(\s*["“'‘]?[a-z][^()\n]{1,80}\)/.test(s))met.add('L2');}
 {const R=[...t.matchAll(LB_REF)].map(m=>({k:m[0].replace(/\.\s/,' '),a:m.index,b:m.index+m[0].length}));
  const Q=[...t.matchAll(/["“][^"”\n|]{4,}?["”]|(?<=^|[\s(:])['‘][^'’\n]{4,}?['’](?=$|[\s.,;:)\]])/g)].map(m=>({a:m.index,b:m.index+m[0].length}));
  for(const q of Q){const aft=R.find(r=>r.a>=q.b&&r.a-q.b<=4&&/^[\s(]*$/.test(t.slice(q.b,r.a)));const bef=R.filter(r=>r.b<=q.a&&q.a-r.b<=80).pop();const r=aft||bef;if(!r)continue;
   if(first===null){first=r.k;met.add('L1');}else if(r.k!==first)met.add('L3');}}
 return [...met].sort();}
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
 const PW_CAP=8;const PW_ROUND={DEFENDER:'DR2',CHALLENGER:'CR3'};const pwHead=side=>side==='CHALLENGER'?/CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi:/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi;
 const N=s=>String(s==null?'':s).replace(/\\+"/g,'"').replace(/[*_`]+/g,'');
 const keyOf=t=>{try{const k=REFP.keys(String(t||''),{scoped:true,cap:12});return k.length?k[0].key:null;}catch(e){return null;}};
 function ledger(R,side){const t=String((R&&R[PW_ROUND[side]])||'');let i=-1;for(const m of t.matchAll(pwHead(side)))i=m.index;if(i<0)return [];
  const its=t.slice(i).split(/\n(?=\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:))/i).reduce((a,x,i,A)=>{const H=y=>/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:)/i.test(y)&&(a.f===null||a.f===/^\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\s*$/.test(x)&&i+1<A.length&&H(A[i+1])))a.p[a.p.length-1]+='\n'+x;return a;},{p:[],f:null}).p;const out=[]; /* ASK 626 */
  its.forEach((x,k)=>{const j=x.search(/PRESSED WITH\s*:/i);if(j<0)return;let seg=x.slice(j);const b=seg.search(/\n\s*\n/);if(b>=0)seg=seg.slice(0,b);if(/^PRESSED WITH\s*:\s*[\s*_]*none\b/i.test(seg))return;
   let P=null;try{P=PRS.premise(seg,R,PW_ROUND[side],null);}catch(e){P=null;}if(!P)return;for(const v of P.verses)out.push({premise:k+1,key:v.key,cls:v.cls,why:v.why,means:v.means||''});});return out;}
 const NOM=/\bno\s+(?:separate\s+|stated\s+|own\s+)?MEANS\b|\bMEANS\s+(?:sentence\s+)?(?:is\s+)?(?:missing|absent)\b|\bwithout\s+a\s+MEANS\b/i;
 function claims(text){const out=[];for(const l0 of N(text).split('\n')){const l=l0.trim();if(!/^ANSWER CHECK\s*:/.test(l))continue;
  const A0=__acm(l);const A=A0&&A0.rounds.length===1?A0:null;let m,mv,gr;
  if(A){m=[l,A.verse,A.rounds[0][0]==='C'?'C':'D',A.rounds[0].slice(2)];mv=A.means===undefined?null:String(A.means).trim();gr=A.grade;}
  else{m=l.match(/^ANSWER CHECK\s*:\s*(.+?)\s*--\s*\[\s*([CD])R\s*(\d)\s*\]/);if(!m)continue;const mm=l.match(/--\s*MEANS\s*:\s*(["\u201c]?)([^"\u201d]*?)\1\s*(?:--|$)/);mv=mm?mm[2].trim():null;gr=(l.match(/--\s*(MEETS|MISSES|FAILS|UNPROVEN)\b/)||[])[1]||null;}
  const none=mv!==null&&(/^(?:NONE|N\/A|-+)?\.?$/i.test(mv));const unp=/\bUNPROVEN\b/.test(l)&&NOM.test(l);if(!none&&!unp)continue;
  out.push({line:l,ref:m[1].trim(),key:keyOf(m[1]),round:m[2]+'R'+m[3],side:m[2]==='C'?'DEFENDER':'CHALLENGER',means:mv,grade:gr});}return out;}
 function check(text,R){const out=[];const L={};for(const c of claims(text)){if(!c.key)continue;L[c.side]=L[c.side]||ledger(R,c.side);const hit=L[c.side].find(v=>v.key===c.key&&String(v.means).trim().length>=6);if(!hit)continue;
  out.push({...c,premise:hit.premise,ledger_means:hit.means,ledger_cls:hit.cls,why:'the ANSWER CHECK on '+c.ref+' ['+c.round+'] says the press has no MEANS, but the press ledger reads a MEANS for it in ['+PW_ROUND[c.side]+'] (premise '+hit.premise+'): "'+hit.means.slice(0,300)+'" (ledger: '+hit.cls+')'});}return out;}
 
 
 return {claims,ledger,check,PRS};})();
const IMP=(()=>{
 const AB=/\b(?:do(?:es)?\s+not|did\s+not|doesn['’]t|didn['’]t|never)\s+(?:deny|denies|dispute|contradict|exclude|rule\s+out|name|state|say|mention|specify|forbid|reject|tell|record)\b|\bnames?\s+no\b|\bstates?\s+no\b|\bsays?\s+nothing\b|\bno\s+(?:verse|row|text|word|witness)s?\s+(?:states?|says?|names?|denies|deny|excludes?)\b|\bis\s+silent\b|\bwithout\s+(?:asserting|stating|naming|saying|mentioning|specifying|denying|excluding)\b|\b(?:is|are|was|were)\s+(?:itself\s+|themselves\s+)?not\s+(?:itself\s+|themselves\s+)?(?:denied|contradicted|excluded|ruled\s+out|named|stated)\b/i;
 const REF=/(?:[1-3]\s)?[A-Z][a-z]+\.?\s\d{1,3}:\d{1,3}/;
 const W=s=>String(s||'').toLowerCase().replace(/[‘’]/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim();
 const unq=s=>String(s||'').replace(/"[^"\n]*"|“[^”\n]*”/g,' " ');
 const N=s=>String(s==null?'':s).replace(/\\+"/g,'"');
 const ROUNDS=['CR2','DR1','DR2','CR3','DR3','CR4','DR4'];
 const GIVE=/\bI\s+(?:drop|withdraw|narrow|grant|concede|accept|allow|rest\s+nothing)\b|\bnarrow\s+(?:accordingly|it|the\s+link)\b|^\W*(?:Granted|Conceded|CONCEDED|Grant)\b|\bI\s+do\s+not\s+(?:say|claim|rest|hold|argue)\b|\bno\s+longer\s+(?:claims?|holds?|rests?)\b|\bin\s+(?:so\s+many\s+)?words\b|\bI\s+hold\s+(?:that|this|the)\s+limb\b/i;
 const ANS=/\banswers?\s+to\b|^[\s#>*_-]*ANSWER\s*:|\bpressed\s+rows\b|\banswers?\s+(?:on|for)\s+the\s+press/i;
 function blocks(t){const L=String(t||'').split('\n');const out=[];let off=0,cur=null;
  const md=l=>{const m=l.match(/^\s*(#{1,6})\s/);return m?m[1].length:0;};const bold=l=>/^\s*\*\*[^*\n]{2,200}\*\*\s*:?\s*$/.test(l)||/^\s*[A-Z][A-Za-z' -]{2,40}:\s*$/.test(l);const link=l=>/^[\s#>*_-]*LINK\s+\d+\b/i.test(l);const rule=l=>/^\s*-{3,}\s*$/.test(l);
  for(const l of L){const a=off;off+=l.length+1;const lv=md(l);
   if(cur){const end=cur.md?((lv&&lv<=cur.md)||(cur.md>1&&rule(l))):(lv||rule(l)||link(l)||bold(l));if(end){cur.e=a;out.push(cur);cur=null;}}
   if(!cur&&(lv||bold(l)||/^[\s>*_-]*\**\s*ANSWER\s*:/i.test(l))&&ANS.test(l))cur={s:a,md:lv,head:l.trim().slice(0,80)};}
  if(cur){cur.e=off;out.push(cur);}return out;}
 function harvest(R){const out=[];const seen=new Set();
  for(const k of ROUNDS){const t=String(R&&R[k]||'');if(!t)continue;const BL=blocks(t);if(!BL.length)continue;const inA=i=>BL.some(b=>i>=b.s&&i<b.e);let off=0;
   for(const para of t.split(/(\n)/)){const at=off;off+=para.length;if(!para.trim()||/^\s*#|^\s*\**\s*LINK\s+\d+\s*:\s*\**\s*\w+\**\s*$|^\s*\*\*[^*\n]{2,200}\*\*\s*:?\s*$|^\s*[A-Z][A-Za-z' -]{2,40}:\s*$/i.test(para.trim()))continue;
    let so=0;for(const s0 of para.split(/(?<=[.!?]["”']?)\s+(?=["“(\[*]*[A-Z])/)){const pos=at+para.indexOf(s0,so);so=Math.max(so,pos-at+s0.length);
     const s=s0.replace(/\s+/g,' ').replace(/^[\s*_\-•]+|[\s*_]+$/g,'').trim();if(s.length<12||/^(?:PRESSED WITH|MEANS)\b/i.test(s))continue;
     if(!inA(pos))continue;const m=unq(s).match(AB);if(!m||GIVE.test(unq(s)))continue;if(!REF.test(t.slice(Math.max(0,pos-600),pos+s0.length)))continue;
     const key=k+'|'+W(s);if(seen.has(key))continue;seen.add(key);const bl=BL.find(b=>pos>=b.s&&pos<b.e);out.push({id:'I'+(out.length+1),round:k,side:k[0]==='C'?'DEFENDER':'CHALLENGER',sentence:s.slice(0,400),phrase:m[0],block:bl?bl.head:null});}}}
  return out;}
 const has=(a0,b0,n)=>{const a=' '+W(a0)+' ',bw=W(b0).split(' ').filter(Boolean);if(!bw.length)return false;const k=Math.min(n||8,bw.length);for(let i=0;i+k<=bw.length;i++)if(a.includes(' '+bw.slice(i,i+k).join(' ')+' '))return true;return false;};
 const LINE=/^[\s>*_\-•]*IMPOSED\s*:\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*["“]([\s\S]+?)["”]\s*--\s*(?:asks\s+([\s\S]+?)\s+to\s+([\s\S]+?)\s*--\s*(NO ROW SETS IT|SET BY\b\s*([\s\S]*))|(NOT A REQUIREMENT)\s*--\s*rebuts\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*["“]([\s\S]+?)["”])\s*$/i;
 function lines(text){const o=[];for(const l of N(text).split('\n')){const m=l.match(LINE);if(!m)continue;
  if(m[7])o.push({raw:l.trim(),round:m[1].toUpperCase(),quote:m[2],nar:true,rround:m[8].toUpperCase(),rquote:m[9]});else o.push({raw:l.trim(),round:m[1].toUpperCase(),quote:m[2],verse:m[3],req:m[4],no:/^NO ROW/i.test(m[5]),set:m[6]||null});}return o;}
 function rebutOk(l,round,R){if(!l||!l.nar)return {ok:false,why:'not a NOT A REQUIREMENT line'};if(l.rround[0]===round[0])return {ok:false,why:'['+l.rround+'] is a round of the same side; a rebuttal answers the other side'};
  const q=W(l.rquote);if(q.split(' ').length<6)return {ok:false,why:'the rebutted quote has fewer than 6 words'};if(!R||!R[l.rround])return {ok:false,why:'round ['+l.rround+'] could not be read'};
  if(!W(R[l.rround]).includes(q))return {ok:false,why:'the quote does not stand word for word in ['+l.rround+']'};return {ok:true,why:'rebuts ['+l.rround+'] "'+String(l.rquote).slice(0,80)+'", which stands in that round'};}
 const RND=/^===\s*\[(CR[1-4]|DR[1-4])\][^\n]*===\s*$/gm;
 function rounds(t){t=String(t||'');const at=[];let m;RND.lastIndex=0;while((m=RND.exec(t)))at.push({k:m[1],s:m.index,e:m.index+m[0].length});const o={};at.forEach((x,i)=>{if(o[x.k]==null)o[x.k]=t.slice(x.e,i+1<at.length?at[i+1].s:t.length);});return o;}
 
 const AC=/^[\s>*_\-•]*ANSWER CHECK\s*:\s*([^\n]*?)\s*--\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*--[\s\S]*?ANSWER\s*:\s*["“]([\s\S]*?)["”]\s*--\s*(MEETS|MISSES|FAILS)\b/i;
 function items(text,H,R){const L=lines(text);const out=[];
  for(const h of H){if(L.some(l=>l.round===h.round&&has(l.quote,h.sentence,8)&&(!l.nar||rebutOk(l,h.round,R).ok)))continue;  out.push({kind:'IMPOSED',id:h.id,round:h.round,side:h.side,sentence:h.sentence,phrase:h.phrase});}
  for(const l of N(text).split('\n')){const m=l.match(AC);if(!m||m[4].toUpperCase()!=='MEETS')continue;const f=L.find(z=>z.no&&z.round===m[2].toUpperCase()&&(has(m[3],z.quote,8)||has(z.quote,m[3],8)));
   if(f)out.push({kind:'CONTRADICTION',id:'AC '+m[1].trim()+' ['+m[2].toUpperCase()+']',round:m[2].toUpperCase(),line:l.trim(),imposed:f.raw,ref:m[1].trim()});}
  return out;}
 
 
 return {AB,GIVE,blocks,harvest,items,lines,has,rebutOk,rounds};})();
const PAB=(()=>{
 const REF=/((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d{1,3}):(\d{1,3})/g;
 const UN=/\b(?:unanswered|not answered|no answer|never answered|not named|never names?|did not name|does not name the verse)\b|\(\s*Commitment\s+5\s*\)|\bCommitment\s+5\b/i;
 const N=s=>String(s==null?'':s).replace(/\\+"/g,'"').replace(/[*_`]+/g,'');
 
 const refs=t=>[...new Set([...String(t||'').matchAll(REF)].map(m=>m[1]+' '+m[2]+':'+m[3]))];
 function presses(R){const out=[];for(const [k,t0] of Object.entries(R||{})){if(!/^(?:CR|DR)\d$/.test(k))continue;const t=N(t0);
  for(const l of t.split('\n')){const m=l.match(/^\s*[-\d.)\s]*((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d{1,3}:\d{1,3})(?:[-–]\d{1,3})?\s+["“][^\n]*?["”][^\n]*?--\s*MEANS:\s*(.+?)(?:\s+--\s+|$)/);if(!m)continue;
   out.push({round:k,ref:m[1],means:m[2].trim()});}}return out;}
 function parts(means){const cl=String(means||'').split(/,\s*(?:and|but)\s+|\s+(?:and|but)\s+(?=(?:does|do|did|is|are|was|were)\s+not\b|never\b|(?:states?|names?|says?|gives?)\s+no\b)|;\s*|\.\s+/).map(x=>x.trim()).filter(Boolean);const ab=cl.filter(c=>ABS.absence(c)),po=cl.filter(c=>!ABS.absence(c));return {absence:ab,positive:po.join('; ')};}
 function charges(text){const out=[];for(const l0 of N(text).split('\n')){const l=l0.trim();if(/^\[AUDIT/.test(l))continue;
   if(/^(?:DEFENDER\s+|CHALLENGER\s+)?CONCEDED LINKS\s*:/i.test(l)){for(const c of l.split(/;\s*|\.\s+(?=Premises?\s+\d)/)){if(!/\b(?:UNEXHIBITED|CONCEDED)\b/.test(c)||!UN.test(c))continue;const pm=c.match(/\bPremise\s+(\d+)/i);out.push({kind:'CONCESSION',label:(pm?'premise '+pm[1]:'concession')+(/^CHALLENGER/i.test(l)?' (challenger)':' (defender)'),line:l,clause:c.trim(),refs:refs(c)});}}
   else if(/\bLINK BROKEN\b/.test(l)&&UN.test(l)&&/\bD\d+\s+vs\.?\s+C\d+/.test(l)){const pm=l.match(/\b(D\d+)\s+vs\.?\s+(C\d+)/);out.push({kind:'BREAK',label:pm[1]+' vs '+pm[2],line:l,clause:l,refs:refs(l.split(/--\s*GROUND\s*:/)[0])});}}
  return out;}
 function check(text,R){const P=presses(R);const out=[];for(const c of charges(text))for(const ref of c.refs){const ps=P.filter(p=>p.ref===ref);
   const hit=ps.map(p=>({...p,...parts(p.means)})).find(p=>p.absence.length);if(!hit)continue;
   out.push({kind:c.kind,label:c.label,ref,round:hit.round,means:hit.means,absence:hit.absence,positive:hit.positive,line:c.line,clause:c.clause,
    why:c.kind.toLowerCase()+' '+c.label+' charges the press '+ref+' ['+hit.round+'] as unanswered, but its MEANS rests on an absence ("'+hit.absence.join('; ')+'")'+(hit.positive?'; the positive part is "'+hit.positive+'"':'; it has no positive part')});break;}
  return out;}
 
 return {presses,parts,charges,check,refs};})();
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
  for(const m of t.matchAll(/\[L2\]/g)){const i=m.index;let e=t.length;const nx=t.slice(i+4).search(/\[L[1-4]\]|\n/);if(nx>=0)e=i+4+nx;let seg=t.slice(i+4,Math.min(e,i+4+500));
   if(!seg.replace(/[*_\s:.\-]+/g,'').length){const nl=t.indexOf('\n',e+1);seg=t.slice(e,nl<0?t.length:Math.min(nl,e+500));}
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
  
 
 
 
 
 
 
 
 
 return {tags,tagWords,check,norm,variants,beta2lat,grk2lat,blockAt,refsIn,apocIn,numOf,index,matchWord};})();

function kkjvFold(s){return String(s==null?'':wnOff390(s)).toLowerCase().replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();}
function kkjvNoMargin(s){return String(s||'').replace(/\[[^\]]*:[^\]]*\]/g,' ').replace(/\([^)]*:\s*(?:Gr\.|Heb\.|or,|that is)[^)]*\)/g,' ');}
function kkjvUnGloss(s,cited){const cv=' '+kkjvFold(kkjvNoMargin(cited))+' ';return String(s||'').replace(/\[([^\]]*)\]|\(([^)]*)\)/g,(all,a,b)=>{const inner=kkjvFold(a!==undefined?a:b);return inner&&cv.includes(' '+inner+' ')?' '+inner+' ':' ';});}
function kkjvSegs(q,cited){let p=String(kkjvNoMargin(q)).split(/\.\.\.|…/);const cv=' '+kkjvFold(kkjvNoMargin(cited))+' ';
 if(p.length>1){const last=kkjvFold(kkjvUnGloss(p[p.length-1],cited));if(last&&!cv.includes(' '+last+' '))p=p.slice(0,-1);}return p.map(x=>kkjvFold(kkjvUnGloss(x,cited))).filter(Boolean);}
function kkjvIsVerseQuote(q,cited){const vw=new Set(kkjvFold(kkjvNoMargin(cited)).split(' '));const qw=kkjvSegs(q,cited).join(' ').split(' ').filter(Boolean);return qw.length>0&&qw.filter(w=>vw.has(w)).length/qw.length>=0.5;}
function kkjvStands(q,cited){if(!cited)return false;const segs=kkjvSegs(q,cited);if(!segs.length)return false;
 const cv=' '+kkjvFold(kkjvNoMargin(cited))+' ';let at=0;for(const g of segs){const k=cv.indexOf(' '+g+' ',at);if(k<0)return false;at=k+g.length+1;}return true;}
const ECL=(()=>{
 const REF=/((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d{1,3}):(\d{1,3})(?:[-–](\d{1,3}))?/;
 const PAIR=new RegExp(REF.source+'[^"“”\\n\\[]{0,40}?(?:["“]([^"“”]{6,400})["”]|(?<![A-Za-z])[\'‘](?!s\\b|\\s)((?:[^\'‘’\\n]|[\'’](?=[a-z])){6,400}?)[\'’](?![a-z]))','g');
 const MW=/\b(?:means|meaning|meant|sense|signif(?:y|ies|ied|ying)|denot(?:e|es|ed|ing)|the word|lexic\w*|connot\w*|defin\w*|translat\w*|render(?:s|ed|ing)?|Greek|Hebrew)\b/i;
 const UNANS=/\b(?:unanswered|not answered|no answer|never answered|not named)\b|\(\s*Commitment\s+5\s*\)/i;
 const RANK={COUNTED:3,UNVERIFIABLE:2,'NOT COUNTED':1,NONE:0};
 const ground=l=>String(l||'').replace(/\\+"/g,'"').replace(/--\s*ANSWER\s*\[[^\]]*\]\s*:[\s\S]*?(?=--\s*GROUND\s*:|$)/i,' ').replace(/--\s*DECIDES\b[\s\S]*?(?=--\s*GROUND\s*:|$)/i,' '); /* ASK 504: the DECIDES segment is read by dec504, not counted as the judge's layers */
 const DEC504=/--\s*DECIDES\s*\[L4\]\s*:\s*["“]([^"”]{6,})["”]\s*--\s*FROM\s*:([\s\S]*?)--\s*MEETS\s*:([\s\S]*?)--\s*WHY IT FAILS\s*:([\s\S]*?)(?=--\s*GROUND\s*:|$)/i;
 function dec504(L,g){/* ASK 504 (operator 21:44 CST 11-19: the deciding step in each break is not layered): form only; the inference is the judge's, never judged here */const m=String(L||'').match(DEC504);if(!m)return {ok:false,why:'no deciding step: a break ends with -- DECIDES [L4]: "<the inference>" -- FROM: <its lower layers on the line> -- MEETS: [<round>] "<the answer\'s own layer>" -- WHY IT FAILS: <the lower layer the answer cannot agree with> (ASK 504)'};const tg=s=>[...String(s).matchAll(/\[L([1-3])\]\s*((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d{1,3}:\d{1,3})?/g)].map(x=>({t:x[1],ref:x[2]||null,raw:x[0].trim()}));const on=x=>new RegExp('\\[L'+x.t+'\\]').test(g)&&(!x.ref||g.includes(x.ref));const f=[];const fr=tg(m[2]);if(!fr.length)f.push('its FROM names no lower layer by tag ([L1], [L2] or [L3])');else{const ms=fr.filter(x=>!on(x));if(ms.length)f.push('its FROM names '+ms.map(x=>x.raw).join(', ')+', not a layer on the line');}if(!/\[(?:CR|DR)[1-4]\]/i.test(m[3])||!/["“][^"”]{6,}["”]/.test(m[3]))f.push('its MEETS does not quote the answer\'s own layer with its round ([CR<n>] or [DR<n>] "<words>")');const wf=tg(m[4]);if(!wf.length)f.push('its WHY IT FAILS names no lower layer by tag');else if(!wf.some(on))f.push('its WHY IT FAILS names no layer that stands on the line');return {ok:!f.length,why:f.length?'the deciding step '+f.join('; ')+' (ASK 504)':'deciding step written (ASK 504)'};}
 function l1(g,rows){const idx={};for(const r of rows||[])if(r&&r.book)idx[r.book+' '+r.chapter+':'+r.verse]=r.text;
  const out=[];const T=[...g.matchAll(/\[L([1-4])\]/g)];
  T.forEach((m,k)=>{if(m[1]!=='1')return;const a=m.index+4,b=k+1<T.length?T[k+1].index:g.length,pa=k>0?T[k-1].index+4:0;
   const before=g.slice(Math.max(pa,m.index-600),m.index);const bs=[...before.matchAll(PAIR)];let p=bs.length?bs[bs.length-1]:null;
   if(p&&before.slice(p.index+p[0].length).replace(/[\s;,.:)]+/g,'').length)p=null;
   if(!p){const as=[...g.slice(a,Math.min(b,a+700)).matchAll(PAIR)];p=as.length&&as[0].index<=6?as[0]:null;}
   if(!p){out.push({status:'NOT COUNTED',why:'an [L1] tag with no verse quoted beside its reference'});return;}
   const bk=p[1],ch=+p[2],v1=+p[3],v2=+(p[4]||p[3]),q=p[5]||p[6];  const ref=bk+' '+ch+':'+v1+(v2!==v1?'-'+v2:'');const parts=[];
   for(let v=v1;v<=v2;v++){const t=idx[bk+' '+ch+':'+v];if(t)parts.push(t);}
   if(parts.length!==v2-v1+1){out.push({status:'UNVERIFIABLE',ref,why:ref+' was not read this run'});return;}
   const kjv=parts.join(' ');out.push(kkjvIsVerseQuote(q,kjv)&&kkjvStands(q,kjv)?{status:'COUNTED',ref,why:ref+' "'+q.slice(0,80)+'"'}:{status:'NOT COUNTED',ref,why:ref+' "'+q.slice(0,80)+'" does not stand in the KJV verse'});});
  return out;}
 function l2(g,ow,lex){const TG=L2C.tags([['JUDGE','J',g]]);if(!TG.length)return [];
  return L2C.check(TG,ow||[],lex||[]).filter(t=>t.status!=='IGNORED').map(t=>({status:t.status,why:String(t.seg||'').slice(0,60)+': '+t.status+' ('+t.why+')'}));}
 function check(line,ctx){const L=String(line||'').replace(/\\+"/g,'"');const forced=/^\s*FORCED\b/i.test(L);ctx=ctx||{};
  if(!forced&&!/LINK BROKEN/.test(L))return {applies:false,faults:[],why:'not a FORCED or LINK BROKEN line'};
  if(!forced&&UNANS.test(L)){const dec=dec504(L,ground(L));const __p6=typeof PTS506!=='undefined'?PTS506.line(L,ctx):null;const __f6=(dec.ok?[]:[dec.why]).concat(__p6?[__p6]:[]);return {applies:__f6.length>0,faults:__f6,dec,why:(__f6.length?__f6.join(' | ')+' | ':'')+'rests on an unanswered press (ruling 392), not on meaning: no layer count'};} /* ASK 506: a press-only break names its point too */ /* ASK 504: a press-only break writes its deciding step too */
  const g=ground(L);const a=l1(g,ctx.rows),b=l2(g,ctx.ow,ctx.lex);const best=xs=>xs.reduce((m,x)=>RANK[x.status]>RANK[m]?x.status:m,'NONE');const s1=best(a),s2=best(b);
  const meaning=/\[L2\]/.test(g)||MW.test(g.replace(/\bMEANS\s*(?:\[[^\]]*\])?\s*:/g,' '));const faults=[];
  if(s1==='NONE')faults.push('no [L1]: no verse is quoted with its reference under an [L1] tag');else if(s1==='NOT COUNTED')faults.push('no counted [L1]: '+a.map(x=>x.why).join('; '));
  if(meaning&&s2==='NONE')faults.push('the ground turns on a word\'s meaning and carries no [L2]');else if(meaning&&s2==='NOT COUNTED')faults.push('the ground turns on a word\'s meaning and no [L2] is counted: '+b.map(x=>x.why).join('; '));
  const dec=dec504(L,g);if(!dec.ok)faults.push(dec.why); /* ASK 504 */if(!forced&&typeof PTS506!=='undefined'){const __p6=PTS506.line(L,ctx);if(__p6)faults.push(__p6);} /* ASK 506 */return {applies:true,forced,l1:s1,l2:s2,meaning,faults,dec,why:faults.length?faults.join(' | '):'layers counted: [L1] '+s1+(meaning?'; [L2] '+s2:'')+'; '+dec.why};}
 function ctxLive(){const g=n=>{try{return __L[n]().isExecuted?__L[n]().all().map(i=>i.json):[];}catch(e){return [];}};
  return {rows:g('Cited Verses').filter(r=>r&&r.book),ow:g('L2 Words').filter(r=>r&&r.book),lex:g('L2 Lexicon').filter(r=>r&&r.strongs_number)};}
 return {check,ground,ctxLive};})();
const UND=(()=>{
 const rounds=ptext=>{const t=String(ptext||'');const re=/^===\s*\[(CR[1-4]|DR[1-4])\][^\n]*===\s*$/gm;const at=[];let m;while((m=re.exec(t)))at.push({k:m[1],s:m.index,e:m.index+m[0].length});
  const out={};at.forEach((x,i)=>{if(out[x.k]!=null)return;let end=i+1<at.length?at[i+1].s:t.length;const c=t.indexOf('\n\n[CLOSE-ROUND',x.e);if(c>=0&&c<end)end=c;const c7=t.indexOf('\n\n[LINK-ROUND FORMAT CHECK',x.e);if(c7>=0&&c7<end)end=c7;const c9=t.indexOf('\n\n[COUNT LIST NOTE',x.e);if(c9>=0&&c9<end)end=c9; /* pkgACT ASK 273 */out[x.k]=t.slice(x.e,end);});return out;};
 function pressed(ptext){const t=rounds(ptext).DR2||'';let i=-1;for(const m of t.matchAll(/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi))i=m.index;if(i<0)return [];
  const its=t.slice(i).split(/\n(?=\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:))/i).reduce((a,x,i,A)=>{const H=y=>/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:)/i.test(y)&&(a.f===null||a.f===/^\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\s*$/.test(x)&&i+1<A.length&&H(A[i+1])))a.p[a.p.length-1]+='\n'+x;return a;},{p:[],f:null}).p; /* ASK 626 */
  const by=new Map();its.forEach((x,k)=>{const m=x.match(/^\s*\**\s*(?:(\d+)[.)]\s*\**\s*)?LINK\s+(\d+|none)\s*\**\s*:/i);if(!m||/none/i.test(m[2]))return;const n=+m[2],p=m[1]?+m[1]:k+1;
   const e=by.get(n)||{n,premises:[],head:x.replace(/\s+/g,' ').trim().slice(0,160)};e.premises.push(p);by.set(n,e);});
  return [...by.values()].sort((a,b)=>a.n-b.n).map(e=>({n:e.n,premises:e.premises,head:e.head}));}
 const GR=/^[\s>*_-]*D(\d+)\s+vs\.?\s+C(\d+)\b[^\n]{0,200}?:\s*\**\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|WITHDRAWN AFTER)/gmi;
 const WD=/^[\s>*_-]*D(\d+)\s*:\s*\**\s*WITHDRAWN\b/gmi;
 function graded(text){const g=new Map();const T=String(text||'');for(const m of T.matchAll(GR))g.set(+m[1],(g.get(+m[1])||[]).concat(m[3].toUpperCase()));for(const m of T.matchAll(WD))g.set(+m[1],['WITHDRAWN']);return g;}
 const ownLine=(text,n)=>{const l=String(text||'').split('\n').find(x=>new RegExp('^[\\s>*_-]*D'+n+'\\s*:').test(x));return l?l.trim():'';};
 function missing(ptext,text){const P=pressed(ptext);if(!P.length)return [];const g=graded(text);return P.filter(p=>!g.has(p.n)).map(p=>({n:p.n,ps:p.premises.join(', '),premise:p.head,line:ownLine(text,p.n)}));}
 const OPEN=/\b(?:leaves?\s+(?:(?!--)[^\s.;:,!?()—–]+\s+){0,8}(?:open|disputed|undecided|unsettled|unresolved|contested|in\s+dispute)|leaves?\s+(?:\w+\s+){1,4}to\s+(?:the\s+)?other|disputed?|disputes|disputing|differ(?:s|ed|ing)?\s+(?:on|over|about|as\s+to)|in\s+dispute|unsettled|unresolved|contested|left\s+open|open\s+(?:question|point|whether)|(?:does|do|did)\s+not\s+(?:decide|settle|determine|say|state|show|fix)|neither\s+(?:reading|side|one)|both\s+readings|either\s+reading|consistent\s+with\s+both|agrees?\s+with\s+both|fits?\s+both|undecided|silent\s+(?:on|about|as\s+to)|not\s+stated)\b/i;
 function undOk(line,ctx,why){const __W=String(why||'').replace(/\\+"/g,'"');const L=String(line||'').replace(/\\+"/g,'"');const f=[];
  let c=ECL.check('FORCED: X -- GROUND: '+L,ctx),__lw=false;if(c.l1==='NONE'&&__W){const c1=ECL.check('FORCED: X -- GROUND: '+L+' '+__W,ctx);if(c1.l1!=='NONE'){c=c1;__lw=true;}} /* pkgUOR: the [L1] may stand in the reason after "||" */if(c.l1==='NONE')f.push('no [L1]: no verse is quoted with its reference under an [L1] tag');else if(c.l1==='NOT COUNTED')f.push('no counted [L1] (the quoted words do not stand in the verse named)');
  const __ow=!OPEN.test(L)&&OPEN.test(__W); /* pkgUOR: the open point may stand in the reason after "||" */
  if(!OPEN.test(L)&&!__ow)f.push('the line does not state what the record leaves open (for example: "the record leaves open whether ...", "both readings agree with ...")');
  return {ok:!f.length,l1:c.l1,faults:f,why:f.length?f.join(' | '):'[L1] '+c.l1+'; states what the record leaves open'+(__ow||__lw?' ('+(__lw?'[L1]':'')+(__lw&&__ow?' and ':'')+(__ow?'open point':'')+' in the reason after "||", pkgUOR)':'')};}
 const isUndBroken=x=>x&&x.rule==='E-HOLD'&&/UNDERDETERMINED/.test(String(x.flagged_line||x.line||''))&&/\(right:\s*BROKEN\)/i.test(String(x.cure_reason||x.reason||''));
 const CURE_UNG=n=>'MISSING COLLISION GRADE (E-UNG, ENFORCED, pkgUND): the challenger presses D'+n+' in the list that closes [DR2], and your COLLISION POINTS has no graded D'+n+' vs C<j> line. A "D'+n+': STANDS" line does not grade a pressed link. CHANGE TO the graded line: D'+n+' vs C<j> (<verse>): DEFENDER LINK BROKEN | CHALLENGER LINK BROKEN | UNDERDETERMINED -- <one clause of why> -- GROUND: <a BROKEN grade in its layers (Commitment 13); an UNDERDETERMINED grade with [L1] <reference> "<the KJV words both readings rest on>" and what the record leaves open>. Any grade may be chosen; the grade is yours. A KEEP does not cure this item.';
 const CURE_UND='UNDERDETERMINED GIVES ITS GROUNDS (E-HOLD on UNDERDETERMINED, ENFORCED, pkgUND): the enforcer reads this line as BROKEN; the decision stays yours. Either regrade it (CHANGE TO the BROKEN line in its counted layers with its DECIDES [L4] line, Commitment 13 (on a witness the side answered: FORCED: <Dn vs Cm> -- MEANS [<round>]: "..." -- ANSWER [<round>]: "..." -- FAILS: "..."), or a STANDS line that quotes the answer\'s positive fit, [CR<n>] "<the answer\'s words>", with [L1] <reference> "<KJV words>"), or keep UNDERDETERMINED by CHANGE TO the same line with, after GROUND:, [L1] <reference> "<the KJV words both readings rest on>" and what the record leaves open (for example: "the record leaves open whether ..."). A KEEP does not cure this item.';
 const FIT=/\[(?:CR|DR)[1-4]\][^"“\n]{0,60}["“][^"”]{6,}["”]|\bANSWER\b[^"“\n]{0,40}["“][^"”]{6,}["”]/;
 
 
 return {rounds,pressed,graded,missing,undOk,isUndBroken,CURE_UNG,CURE_UND,CURE_UND_K:CURE_UND.replace(', or keep UNDERDETERMINED by CHANGE TO the same line with, after GROUND:, [L1] <reference> "<the KJV words both readings rest on>" and what the record leaves open (for example: "the record leaves open whether ..."). A KEEP does not cure this item.','. A KEEP does not cure this item, and a CHANGE TO that keeps UNDERDETERMINED is read as a KEEP (ASK 515).')};})(); /* pkgRWK */
const __AGR_TXT=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join(''):'';
function __agrTail(msgs){if(!Array.isArray(msgs))return '';let acc=null;
 for(let i=0;i+1<msgs.length;i++){const m=msgs[i],r=msgs[i+1];if(!m||!r)continue;const ut=m.role==='user'?__AGR_TXT(m.content!==undefined?m.content:m.parts):'';
  if(/^POSTURE (FOR ACCEPTANCE|RETURNED)/.test(ut)&&(r.role==='assistant'||r.role==='model'))acc=__AGR_TXT(r.content!==undefined?r.content:r.parts);}
 if(!acc||!acc.trim())return '';
 return '\n\nTHE AGREEMENT YOU ACCEPTED, shown back before this decision. Your own words when you accepted the posture:\n'+acc.trim().split('\n').map(l=>'> '+l).join('\n')
  +'\nEach contested grade you write (BROKEN, FORCED, MISSES, VOID, UNPROVEN) names the commitment it applies, as "(Commitment N)".\nThe reply form given above is unchanged; answer in it.';}

const PASS=$input.first().json;
let PB=null;try{PB=(P=>{/* ASK 485: the seated reserve joins the judge list */try{const r=$('Reserve Build');if(P&&r&&r.isExecuted){const x=r.first().json;if(x&&x.seat&&x.body&&!(P.judges||[]).some(q=>q&&q.seat===x.seat))return Object.assign({},P,{judges:(P.judges||[]).concat([{seat:x.seat,fam:x.fam,api_model:x.api_model,body:x.body}])});}}catch(e){}return P;})(((__p)=>{try{const __q=$('QR Merge');if(__p&&__q&&__q.isExecuted){const __m=__q.first().json;if(__m&&__m.qr_ok===true&&Array.isArray(__m.judges)&&Array.isArray(__p.judges)&&__m.judges.length===__p.judges.length)return Object.assign({},__p,{judges:__m.judges.map((j,i)=>(j&&j.body)?j:Object.assign({},__p.judges[i],j,{body:(function(body,TXT){const QR_AT='DEBATE TRANSCRIPT\n\n=== ';const ins=u=>{const k=String(u).indexOf(QR_AT);if(k<0)throw new Error('a judge body holds no transcript anchor');return u.slice(0,k)+TXT+'\n\n'+u.slice(k);};
 const b=JSON.parse(JSON.stringify(body));const m=b.messages;if(!Array.isArray(m))throw new Error('a judge body has no messages');for(let i=m.length-1;i>=0;i--){const x=m[i];if(!x||x.role!=='user')continue;if(typeof x.content==='string'){x.content=ins(x.content);return b;}if(Array.isArray(x.content)){const p=x.content.find(p=>p&&typeof p.text==='string'&&p.text.includes(QR_AT));if(!p)throw new Error('a judge body holds no transcript anchor');p.text=ins(p.text);return b;}}throw new Error('a judge body has no user message');})(__p.judges[i].body,__m.qa_text)})),qa588:__m.qa_text});}}catch(e){}return __p;})($('Panel Build').first().json));}catch(e){PB=null;}
let PCC=null;try{PCC=$('Panel Cure Check').first().json;}catch(e){PCC=null;}
let E421=[];try{if($('Enforcer Record').isExecuted)E421=$('Enforcer Record').first().json.enf421_rows||[];}catch(e){E421=[];}
const E428=PASS.enf428_rows||[];
const skip=(why,ns)=>[{json:{...__trm(PASS),sb_skip:true,sb_why:why,sb_not_sent:ns||[]}}];
const dis=[].concat(E421,E428).filter(x=>x&&x.seat_role==='panel'&&x.rule!=='K-W'&&x.rule!=='K-CON'  &&/^ENFORCER (?:DISAGREE|NO ANSWER)\b/.test(String(x.cure_reason||''))  );
try{const __b7I={};for(const __it of $('Judge Enforcer Build').all())for(const __x of ((__it.json&&__it.json.ids)||[]))if(__x&&__x.rule==='E-B7'&&__x.b7)__b7I[__x.seat+'|'+__x.item]=__x.b7;for(const __x of dis)if(__x&&__x.rule==='E-B7')__x.b7=__b7I[__x.seat+'|'+__x.item]||{refs:[],means:[]};}catch(e){}
try{const __ctx=ECL.ctxLive();const __seen=new Set();for(const __it of $('Judge Enforcer Build').all())for(const __x of ((__it.json&&__it.json.ids)||[])){if(!__x||__x.rule!=='E-COL')continue;const __k=__x.seat+'|'+__x.flagged_line;if(__seen.has(__k))continue;__seen.add(__k);
 if(/\s\[\.\.\.\]\s*$/.test(String(__x.flagged_line||'')))continue; /* ASK 586 A3: a line that reaches the layer check cut is NOT READ: no fault is raised on it */const __c=ECL.check(__x.flagged_line,{...__ctx,pts:(()=>{try{for(const __b6 of ((PCC&&PCC.bodies)||[])){const __q6=(typeof __b6==='string'?JSON.parse(__b6):__b6).payload||{};if(__q6.judge_seat===__x.seat)return PTS506.pts(String(__q6.verdict_raw||'').replace(/\\n/g,'\n'));}}catch(e){}return null;})()});if(!__c.faults.length)continue; /* ASK 506: the judge's POINTS AT ISSUE */const __d=dis.find(y=>y.rule==='E-COL'&&y.seat===__x.seat&&String(y.flagged_line||'')===String(__x.flagged_line||''));
 if(__d){__d.ecl={...__c,ds:true};__d.cure_reason=String(__d.cure_reason||'')+' | LAYER CHECK (pkgECL, Commitment 13): '+__c.why;}
 else dis.push({seat:__x.seat,seat_role:'panel',rule:'E-COL',item:__x.item,flagged_line:__x.flagged_line,response_line:__x.response_line,cure_reason:'ENFORCER DISAGREE: LAYER CHECK (pkgECL, Commitment 13): '+__c.why,ecl:{...__c,ds:false}});}}catch(e){}
try{for(const __x of dis)if(UND.isUndBroken(__x)){__x.und={kind:'E-HOLD-UND'};__x.cure_reason=String(__x.cure_reason||'')+' | '+(UND.CURE_UND_K||UND.CURE_UND);}
 const __seats=new Set([].concat(E421,E428).filter(x=>x&&x.seat_role==='panel').map(x=>x.seat));const __tx=r=>String(r||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');
 for(const __b of ((PCC&&PCC.bodies)||[])){let __p;try{__p=(typeof __b==='string'?JSON.parse(__b):__b).payload||{};}catch(e){continue;}if(!__seats.has(__p.judge_seat))continue;
  const __j=PB&&Array.isArray(PB.judges)?PB.judges.find(q=>q.seat===__p.judge_seat):null;if(!__j||!__j.body||!Array.isArray(__j.body.messages))continue;
  const __pt=__j.body.messages.map(m=>typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(c=>c&&c.text||'').join('\n'):'')).join('\n');
  const __t=__tx(__p.verdict_raw).split('\n').filter(l=>!/^\s*\[AUDIT\b/.test(l)).join('\n');
  for(const __m of UND.missing(__pt,__t))dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-UNG',item:'COLLISION D'+__m.n+' (pressed: [DR2] premise '+__m.ps+')',flagged_line:__m.line||('(no COLLISION POINTS line for D'+__m.n+')'),response_line:__m.line||'',cure_reason:'ENFORCER DISAGREE: '+UND.CURE_UNG(__m.n)+' THE PREMISE: '+__m.premise,und:{kind:'E-UNG',n:__m.n}});}}catch(e){}
try{const __ctx=ECL.ctxLive();const __seen=new Set();for(const __it of $('Judge Enforcer Build').all())for(const __x of ((__it.json&&__it.json.ids)||[])){if(!__x||(__x.rule!=='E-ANS'&&__x.rule!=='E-HOLD'))continue;const __k=__x.rule+'|'+__x.seat+'|'+__x.flagged_line;if(__seen.has(__k))continue;__seen.add(__k);
 const __c=ABS.check(__x,{...__ctx,pt:(()=>{try{const C=(ABS.__pt=ABS.__pt||{});if(__x.seat in C)return C[__x.seat];const J=PB&&Array.isArray(PB.judges)?(PB.judges.find(q=>q&&q.seat===__x.seat)||PB.judges.find(q=>q&&q.body&&Array.isArray(q.body.messages))):null;const ms=J&&J.body&&Array.isArray(J.body.messages)?J.body.messages:[];return (C[__x.seat]=ms.map(m=>typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(c=>c&&c.text||'').join('\n'):'')).join('\n'));}catch(e){return '';}})()});if(!__c.raise)continue; /* pkgABR rev 2: the judge's transcript for readIn */const __d=dis.find(y=>y.rule===__x.rule&&y.seat===__x.seat&&String(y.flagged_line||'')===String(__x.flagged_line||''));
 if(__d){__d.abs={...__c,ds:true};__d.cure_reason=String(__d.cure_reason||'')+' | ABSENCE CHECK (pkgABS): '+__c.why;}
 else dis.push({seat:__x.seat,seat_role:'panel',rule:__x.rule,item:__x.item,flagged_line:__x.flagged_line,response_line:__x.response_line,cure_reason:'ENFORCER DISAGREE: ABSENCE CHECK (pkgABS): '+__c.why,abs:{...__c,ds:false}});}}catch(e){}
try{const __ctx=ECL.ctxLive();const __seats=new Set([].concat(E421,E428).filter(x=>x&&x.seat_role==='panel').map(x=>x.seat));const __tx=r=>String(r||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');const __nl=s=>String(s||'').replace(/\\+/g,'').replace(/[*_`]+/g,'').replace(/\s+/g,' ').trim();
 const __UD={[Symbol.match]:l=>ri6Col2024(l,/(?!)/,['UNDERDETERMINED'])}; /* ASK 394 site 1: the shared reader, COLLISION graded UNDERDETERMINED */
 for(const __b of ((PCC&&PCC.bodies)||[])){let __p;try{__p=(typeof __b==='string'?JSON.parse(__b):__b).payload||{};}catch(e){continue;}if(!__seats.has(__p.judge_seat))continue;
  for(const __l of __tx(__p.verdict_raw).split('\n')){if(/^\s*\[AUDIT\b/.test(__l))continue;const __m=__l.match(__UD);if(!__m)continue;const __u=UND.undOk(__l,__ctx);if(__u.ok)continue;const __ab=ABS.absence(__l);
   const __why='UNDERDETERMINED WITHOUT ITS GROUNDS (E-HOLD on UNDERDETERMINED, ENFORCED, pkgUNA): '+__u.why+(__ab?' | it rests on an absence: "'+__ab+'"':'');
   const __d=dis.find(y=>y.seat===__p.judge_seat&&y.rule==='E-HOLD'&&__nl(y.flagged_line)===__nl(__l));
   if(__d){if(!__d.und){__d.und={kind:'E-HOLD-UNA'};__d.cure_reason=String(__d.cure_reason||'')+' | '+__why;}continue;}
   dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-HOLD',item:'COLLISION '+__m[1]+' vs '+__m[2]+' (UNDERDETERMINED; pkgUNA)',flagged_line:__l.trim(),response_line:__l.trim(),cure_reason:'ENFORCER DISAGREE: '+__why,und:{kind:'E-HOLD-UNA'}});}}}catch(e){}
try{const __seats=new Set([].concat(E421,E428).filter(x=>x&&x.seat_role==='panel').map(x=>x.seat));const __tx=r=>String(r||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');
 for(const __b of ((PCC&&PCC.bodies)||[])){let __p;try{__p=(typeof __b==='string'?JSON.parse(__b):__b).payload||{};}catch(e){continue;}if(!__seats.has(__p.judge_seat))continue;
  const __j=PB&&Array.isArray(PB.judges)?PB.judges.find(q=>q.seat===__p.judge_seat):null;if(!__j||!__j.body||!Array.isArray(__j.body.messages))continue;
  const __pt=__j.body.messages.map(m=>typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(c=>c&&c.text||'').join('\n'):'')).join('\n');
  const __t=__tx(__p.verdict_raw).split('\n').filter(l=>!/^\s*\[AUDIT\b/.test(l)).join('\n');const __seen=new Set();
  for(const __c of MNP.check(__t,UND.rounds(__pt))){if(__seen.has(__c.line))continue;__seen.add(__c.line);dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-MNP',item:'ANSWER CHECK '+__c.ref+' ['+__c.round+'] (MEANS NONE)',flagged_line:__c.line,response_line:__c.line,cure_reason:'ENFORCER DISAGREE: MEANS AGAINST THE LEDGER (pkgMNP): '+__c.why,mnp:{key:__c.key,ref:__c.ref,round:__c.round,premise:__c.premise,ledger_means:__c.ledger_means,ledger_cls:__c.ledger_cls}});}}}catch(e){}
try{const __seats=new Set([].concat(E421,E428).filter(x=>x&&x.seat_role==='panel').map(x=>x.seat));const __tx=r=>String(r||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');
 for(const __b of ((PCC&&PCC.bodies)||[])){let __p;try{__p=(typeof __b==='string'?JSON.parse(__b):__b).payload||{};}catch(e){continue;}if(!__seats.has(__p.judge_seat))continue;
  const __j=PB&&Array.isArray(PB.judges)?PB.judges.find(q=>q.seat===__p.judge_seat):null;if(!__j||!__j.body||!Array.isArray(__j.body.messages))continue;
  const __pt=__j.body.messages.map(m=>typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(c=>c&&c.text||'').join('\n'):'')).join('\n');
  const __t=__tx(__p.verdict_raw).split('\n').filter(l=>!/^\s*\[AUDIT\b/.test(l)).join('\n');
  for(const __c of PAB.check(__t,UND.rounds(__pt)))dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-PAB',item:__c.kind+' '+__c.label+' on '+__c.ref,flagged_line:__c.clause,response_line:__c.line,cure_reason:'ENFORCER DISAGREE: PRESS ABSENCE (pkgPAB): '+__c.why,pab:{kind:__c.kind,label:__c.label,ref:__c.ref,round:__c.round,means:__c.means,absence:__c.absence,positive:__c.positive}});}}catch(e){}
try{const __tx=r=>String(r||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');
 for(const __b of ((PCC&&PCC.bodies)||[])){let __p;try{__p=(typeof __b==='string'?JSON.parse(__b):__b).payload||{};}catch(e){continue;}if(!__p.judge_seat)continue;
  const __t=__tx(__p.verdict_raw).split('\n').filter(l=>!/^\s*\[(?:AUDIT|EXTRACTOR)\b/.test(l)).join('\n');
  const __j=PB&&Array.isArray(PB.judges)?PB.judges.find(q=>q.seat===__p.judge_seat):null;const __pt=__j&&__j.body&&Array.isArray(__j.body.messages)?__j.body.messages.map(m=>typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(c=>c&&c.text||'').join('\n'):'')).join('\n'):'';
  const __dr2=__pt?(UND.rounds(__pt).DR2||''):'';
  for(const __k of KSC.items(__t,__dr2))dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-KSC',item:'KEYSTONE D'+__k.n+' on LINK '+__k.n+' '+__k.tag,flagged_line:__k.keystone_line,response_line:__k.conceded_line,cure_reason:'ENFORCER DISAGREE: KEYSTONE CONSISTENCY (pkgKSC, Commitment 15'+(KSC.LIVE?'':'; TRIAL')+'): KEYSTONE D'+__k.n+' STANDS while the same verdict\'s CONCEDED LINKS counts '+__k.via+' '+__k.tag+': "'+String(__k.conceded_line).slice(0,300)+'"',ksc:__k});}}catch(e){}
try{const __tx=r=>String(r||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');
 for(const __b of ((PCC&&PCC.bodies)||[])){let __p;try{__p=(typeof __b==='string'?JSON.parse(__b):__b).payload||{};}catch(e){continue;}if(!__p.judge_seat)continue;
  const __j=PB&&Array.isArray(PB.judges)?PB.judges.find(q=>q.seat===__p.judge_seat):null;if(!__j||!__j.body||!Array.isArray(__j.body.messages))continue;
  const __pt=__j.body.messages.map(m=>typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(c=>c&&c.text||'').join('\n'):'')).join('\n');
  const __t=__tx(__p.verdict_raw).split('\n').filter(l=>!/^\s*\[AUDIT\b/.test(l)).join('\n');
  const __R=UND.rounds(__pt);for(const __c of IMP.items(__t,IMP.harvest(__R),__R)){if(__c.kind==='IMPOSED')dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-IMP',item:'IMPOSED '+__c.id+' ['+__c.round+'] ('+__c.side+': "'+__c.phrase+'")',flagged_line:'['+__c.round+'] "'+__c.sentence+'"',response_line:'',cure_reason:'ENFORCER DISAGREE: IMPOSED REQUIREMENT (pkgIMP, Commitment 14): the '+__c.side.toLowerCase()+' rests an answer on a verse not stating something ("'+__c.phrase+'"), and your reasoning holds no IMPOSED line for it',imp:{kind:'IMPOSED',id:__c.id,round:__c.round,side:__c.side,sentence:__c.sentence,phrase:__c.phrase}});
   else dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-IMP',item:'CONTRADICTION '+__c.id,flagged_line:__c.line,response_line:__c.line,cure_reason:'ENFORCER DISAGREE: IMPOSED REQUIREMENT CONTRADICTION (pkgIMP, Commitment 14): this ANSWER CHECK is graded MEETS on an answer your own line flags NO ROW SETS IT: '+__c.imposed,imp:{kind:'CONTRADICTION',id:__c.id,round:__c.round,ref:__c.ref,imposed:__c.imposed}});}}}catch(e){}
const __l397=[]; /* ASK 397: LINK STATE STANDS-FIT items, recorded only, never sent */try{const __tx=r=>String(r||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');const __ctx=ECL.ctxLive(); /* pkgLAY (ASK 346) */
 for(const __b of ((PCC&&PCC.bodies)||[])){let __p;try{__p=(typeof __b==='string'?JSON.parse(__b):__b).payload||{};}catch(e){continue;}if(!__p.judge_seat)continue;
  const __t=__tx(__p.verdict_raw).split('\n').filter(l=>!/^\s*\[(?:AUDIT|EXTRACTOR)\b/.test(l)).join('\n');
  const __j=PB&&Array.isArray(PB.judges)?PB.judges.find(q=>q.seat===__p.judge_seat):null;const __pt=__j&&__j.body&&Array.isArray(__j.body.messages)?__j.body.messages.map(m=>typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(c=>c&&c.text||'').join('\n'):'')).join('\n'):'';
  for(const __y of LAY.scan(__t,UND.rounds(__pt),__ctx)){if(__y.ls397){__l397.push({seat:__p.judge_seat,rule:'E-LAY',item:'LAYERS STANDS-FIT '+__y.label+' (LINK STATE)',line:__y.line,t397:true,why:'TRIAL rule (recorded only, not sent; it removes no seat): LAYERS (pkgLAY, Commitment 13, TRIAL, ASK 397): '+__y.why});continue;}const __lay={kind:__y.kind,trial:__y.trial,label:__y.label};const __why='LAYERS (pkgLAY, Commitment 13, '+(__y.trial?'TRIAL':'ENFORCED')+'): '+__y.why;
   const __d=dis.find(z=>z.seat===__p.judge_seat&&String(z.flagged_line||'').replace(/[*_`]+/g,'').trim()===__y.line.replace(/[*_`]+/g,'').trim());
   if(__d){if(!__d.lay){__d.lay=__lay;__d.cure_reason=String(__d.cure_reason||'')+' | '+__why;}continue;}
   dis.push({seat:__p.judge_seat,seat_role:'alternate',rule:'E-LAY',item:'LAYERS '+__y.kind+' '+__y.label,flagged_line:__y.line,response_line:__y.line,cure_reason:'ENFORCER DISAGREE: '+__why,lay:__lay});}}}catch(e){}
if(!dis.length)return skip('no enforcer reported a violation in a panel judge line',__l397); /* ASK 397 */
try{for(const __b6 of ((PCC&&PCC.bodies)||[])){let __q6;try{__q6=(typeof __b6==='string'?JSON.parse(__b6):__b6).payload||{};}catch(e){continue;}if(!__q6.judge_seat)continue;const __t6=String(__q6.verdict_raw||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');for(const __f6 of PTS506.faults(__t6))__l397.push({seat:__q6.judge_seat,rule:'E-PTS',item:__f6.item,line:String(__f6.line).slice(0,1500),t506:true,why:'TRIAL rule (recorded only, not sent; it removes no seat): POINTS AT ISSUE (ASK 506, Commitment 13, TRIAL): '+__f6.why});}}catch(e){} /* ASK 506: section faults are recorded only until an apply path for section lines is proven */
try{for(const __b7 of ((PCC&&PCC.bodies)||[])){let __q7;try{__q7=(typeof __b7==='string'?JSON.parse(__b7):__b7).payload||{};}catch(e){continue;}if(!__q7.judge_seat)continue;const __t7=String(__q7.verdict_raw||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');for(const __f7 of WHL507.faults(__t7,__q7.verdict_tag))__l397.push({seat:__q7.judge_seat,rule:'E-WHL',item:__f7.item,line:String(__f7.line).slice(0,1500),t507:true,why:'TRIAL rule (recorded only, not sent; it removes no seat): WHOLE POSITIONS (ASK 507, Commitment 17, TRIAL): '+__f7.why});}}catch(e){} /* ASK 507: WHICH HOLDS and its agreement with the verdict are recorded only; the send-back path reads no WHICH HOLDS line form */
if(!PB||!Array.isArray(PB.judges))return skip('the panel judges\' requests could not be read',dis.map(x=>({seat:x.seat,rule:x.rule,item:x.item,why:'panel requests not read'})).concat(__l397)); /* ASK 397 */
const textOf=raw=>String(raw||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');
const said={};for(const s of ((PCC&&PCC.bodies)||[])){try{const p=(typeof s==='string'?JSON.parse(s):s).payload||{};said[p.judge_seat]=textOf(p.verdict_raw).split('\n').filter(l=>!/^\s*\[AUDIT\b/.test(l)).join('\n').trim();}catch(e){}}
const why=x=>String(x.cure_reason||'').replace(/^ENFORCER (?:DISAGREE|NO ANSWER)\s*:?\s*/,'').replace(/\s*\((?:judge cure [A-Z]+; )?(?:RECORD-ONLY )?TRIAL[^)]*\)\s*$/,'').trim();
const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n)+' [...]':s;};
const __cc=(()=>{const L=new Set();for(const [n,k] of [['Close Enforcer Record','cec'],['Judge Contradiction Record','jcc']]){try{const x=$(n);if(!x||!x.isExecuted)continue;const j=x.first().json;((j&&j[k]&&j[k].confirmed)||[]).forEach(y=>L.add(y.side+' '+(+y.link)));}catch(e){}}return L;})();
const __ecC=l=>{const t=String(l||'').replace(/[*_`]+/g,'').trim();const m=t.match(/^D(\d+)\s+vs\.?\s+C(\d+)\b/i),a=t.match(/\[AUDIT: LINK (\d+) BROKEN BY A CONFIRMED CLOSING CONTRADICTION -- (DEFENDER|CHALLENGER)\b/),g=a?a[2]:((c=>c?String(c[3]).split(' ')[0]:undefined)(ri6Col2024(t,/(?!)/,['DEFENDER LINK BROKEN','CHALLENGER LINK BROKEN']))) /* ASK 394 site 3 */,n=m&&g&&(g==='DEFENDER'?m[1]:m[2]);return n&&(!a||a[1]===n)&&__cc.has(g+' '+n)?'D'+m[1]+' VS C'+m[2]:null;};
const __ecb=(seat,l)=>{if(__ecC(l))return true;const k=String(l||'').replace(/[*_`]+/g,'').trim().match(/^KEYSTONE: D(\d+) -- BROKEN -- LINK \1 BROKEN BY A CONFIRMED CLOSING CONTRADICTION$/);if(k&&__cc.has('DEFENDER '+k[1]))return true;const f=String(l||'').replace(/[*_`]+/g,'').trim().match(/^FORCED\s*:\s*D(\d+)\s+vs\.?\s+C(\d+)\b/i);return !!f&&String(said[seat]||'').split('\n').some(z=>__ecC(z)==='D'+f[1]+' VS C'+f[2]);};
function vp3Answers2024(T,verse){const L=String(T||'').split('\n');const out=[];if(!verse)return out;
 const vr=verse.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');const head=new RegExp('^\\s*(?:[-*•]|\\d+[.)])?\\s*(?:\\*\\*)?\\s*(?:ANSWER\\s*:?\\s*)?'+vr+'(?![0-9])','i');const ansHead=new RegExp('\\bANSWER\\s*:?\\s*["“]?'+vr+'(?![0-9])','i');const bolded=new RegExp('^\\s*(?:[-*\u2022]|\\d+[.)])\\s.*\\*\\*'+vr+'(?![0-9])[^*]{0,3}\\*\\*');
 const top=l=>/^(?:[-*•]|\d+[.)])\s/.test(l)||/^#|^\*\*/.test(l.trim())||/^\s*LINK\s+\d/i.test(l);const isLay=l=>/^\s*[-*•]\s*\[L[1-4]\]/.test(l);
 for(let k=0;k<L.length;k++){const l=L[k];const hd=head.test(l.replace(/\*\*/g,''))||ansHead.test(l);
  const bold=!hd&&bolded.test(l)&&!/^\s*(?:[-*•]|\d+[.)])\s*(?:\*\*)?\s*\[L[1-4]/.test(l);  if(!hd&&!bold)continue;if(/--\s*MEANS\s*:/i.test(l))continue;
  let b=k;while(b+1<L.length){const n=L[b+1];if(!n.trim())break;if(isLay(n)||/^\s{2,}\S/.test(n)||!top(n)){b++;continue;}break;}
  let first=l.replace(/\*\*/g,'');const at=first.search(new RegExp(vr+'(?![0-9])','i'));let rest=at>=0?first.slice(at+verse.length):first;
  if(bold)rest=first.replace(/^\s*(?:[-*•]|\d+[.)])\s*/,'');
  else rest=rest.replace(/^\s*:?\s*,?\s*(?:["“][^"”]*["”]|'[^']*')\s*/,'').replace(/^\s*(?::|--|—|-|\.)\s*/,'').replace(/^ANSWER\s*:\s*/i,'');
  out.push({at:k,text:[rest,...L.slice(k+1,b+1)].join('\n').trim()});}
 return out;}
function vp3Bare2024(ans){const t=String(ans||'').trim();if(!t)return {bare:false,why:'empty answer'};
 if(/\[L[1-4]\]/.test(t))return {bare:false,why:'the answer carries its own layer '+(t.match(/\[L[1-4]\]/)||[''])[0]};
 const words=t.replace(/[^A-Za-z0-9]+/g,' ').trim().split(' ').filter(Boolean).length;if(words>60)return {bare:false,why:'the answer runs '+words+' words'};
 const S=t.replace(/["“][^"”]*["”]/g,q=>q.replace(/[.!?]/g,' ')).split(/(?<=[.!?])\s+/).map(s=>s.trim()).filter(s=>/[A-Za-z]/.test(s));if(!S.length)return {bare:false,why:'no sentence'};
 const GR=/^(?:I\s+(?:grant|concede|accept|allow)\b|granted\b|conceded\b)/i;const FITW=/\b(?:so|because|for|but|yet|therefore|thus|hence|since|which\s+(?:shows|fits|means)|this\s+(?:supports|fits|shows))\b/i;
 const DF=/\b(?:under|in|at|see)\s+(?:LINK|Link)\s*\d|\b(?:under|in|see)\s+\[?[CD]R[1-4]\]?|\banswer(?:ed)?\s+(?:it|this|that)?\s*(?:fully|in\s+full|below|above|later|there)\b|\bsee\s+(?:above|below)\b/i;
 const kinds=[];for(const s of S){const w=s.replace(/[^A-Za-z0-9]+/g,' ').trim().split(' ').length;
  if(GR.test(s)&&!FITW.test(s.replace(/^I\s+\w+\s+/i,'')))kinds.push('grant');else if(DF.test(s)&&w<=15)kinds.push('deferral');else return {bare:false,why:'a sentence is neither a grant nor a deferral: "'+s.slice(0,120)+'"'};}
 return {bare:true,why:'no layer of its own; only '+[...new Set(kinds)].join(' and ')+': "'+t.slice(0,200).replace(/\n/g,' ')+'"'};}
function vp3Link2024(T,n){const L=String(T||'').split('\n');const hd=k=>/^\s*(?:#+\s*)?(?:\*\*)?\s*LINK\s+\d+\b/i.test(L[k]);let a=-1;
 for(let k=0;k<L.length;k++)if(hd(k)&&new RegExp('^\\s*(?:#+\\s*)?(?:\\*\\*)?\\s*LINK\\s+'+n+'\\b','i').test(L[k])){a=k;break;}if(a<0)return null;
 let b=a+1;while(b<L.length&&!hd(b))b++;return L.slice(a,b).join('\n');}
function vp3Other2024(T,verse,skip){const vm=String(verse).match(/^(.*?)\s*(\d+):(\d+)/);if(!vm)return [];const bk=vm[1].trim(),ch=vm[2],vs=vm[3];
 const esc=x=>x.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&');const RF=[new RegExp('(?<![0-9:])'+ch+'\\s*[:.]\\s*'+vs+'(?![0-9])'),new RegExp(esc(bk)+'\\s+'+ch+'\\s*,\\s*(?:verse|v\\.?)\\s*'+vs+'(?![0-9])','i'),new RegExp('\\b(?:verse|vv?\\.)\\s*'+vs+'(?![0-9])','i')];
 const NW=x=>String(x||'').toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();const ST=new Set('the a an of and to in that is it be this for not i he she his her unto shall was with as by on which have him them they but or at from all said thou thee ye my me we our you your are so no'.split(' '));
 const W3=t=>{const w=NW(t).split(' ').filter(Boolean),o=[];for(let i=0;i+3<=w.length;i++){const g=w.slice(i,i+3);if(g.some(z=>!ST.has(z)))o.push(' '+g.join(' ')+' ');}return o;};
 let G=[];try{const cv=(typeof $==='function'?$('Cited Verses').all():[]).map(i=>i&&i.json).filter(r=>r&&r.book&&String(r.book).toLowerCase()===bk.toLowerCase()&&String(r.chapter)===ch&&String(r.verse)===vs);for(const r of cv)G=G.concat(W3(String(r.text).replace(/\[[^\]]*\]/g,' ')));}catch(e){}
 const out=[];String(T||'').split('\n').forEach((l,k)=>{if(skip&&skip(k,l))return;if(/--\s*MEANS\s*:/i.test(l))return;const n=' '+NW(l)+' ';if(RF.some(r=>r.test(l))||G.some(g=>n.includes(g)))out.push({at:k,text:l});});return out;}
function vp3Code2024(R,rounds,verse,dp){if(!R)return {ok:false,why:'no rounds found'};const found=[];
 const vr=verse.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');const VR=new RegExp(vr+'(?![0-9])','i');
 for(const rd of rounds){const T=String(R[rd]||'');if(!T)continue;const L=T.split('\n');const ans=vp3Answers2024(T,verse);const at=new Set(ans.map(x=>x.at));
  for(const x of ans){const t=vp3Bare2024(x.text);if(!t.bare)return {ok:false,why:'['+rd+'] answer to '+verse+': '+t.why};
   for(const m of x.text.matchAll(/\b(?:LINK|Link)\s*(\d+)/g)){let blk=vp3Link2024(T,m[1]),inRd=rd;
    if(blk==null)for(const k of Object.keys(R).filter(k=>k.slice(0,2)===rd.slice(0,2)&&k!==rd).sort()){const b2=vp3Link2024(R[k],m[1]);if(b2!=null){blk=b2;inRd=k;break;}}
    if(blk==null){x.dv=(x.dv||'')+'; its deferral to LINK '+m[1]+' names a block no round of the side holds (pkgVPD: defers to nothing)';continue;}const w=blk.replace(/[^A-Za-z0-9]+/g,' ').trim().split(' ').length;
    if(/\[L[1-4]\]/.test(blk)||w>=25)return {ok:false,why:'['+rd+'] the deferral to LINK '+m[1]+(inRd!==rd?' (found in ['+inRd+'])':'')+' names an answer of '+w+' words'+(/\[L[1-4]\]/.test(blk)?' with layers':'')};}
   for(const m of x.text.matchAll(/\[?\b([CD]R[1-4])\b\]?/g)){const rr=m[1];
    if(rr.slice(0,2)===rd.slice(0,2)&&String(R[rr]||'').trim()){const VRx=new RegExp(verse.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![0-9])','i');const om=vp3Other2024(R[rr],verse,(k,l)=>VRx.test(l)||(rr===rd&&k>=x.at&&k<=x.at+((x.text.match(/\n/g)||[]).length)));
     for(const o of om){const tb=vp3Bare2024(o.text.replace(/^\s*(?:[-*•>]|\d+[.)])\s*/,''));if(!tb.bare)return {ok:false,why:'['+rd+'] the answer defers to ['+rr+'], which answers '+verse+' without its exact reference (line '+o.at+': \"'+o.text.trim().slice(0,90)+'\"; pkgVPD rev 2)'};}}
    if(rr.slice(0,2)!==rd.slice(0,2)){if(String(R[rr]||'').trim())return {ok:false,why:'['+rd+'] the answer defers to ['+rr+'], a round that holds text'};continue;}
    if(rounds.includes(rr)){x.dv=(x.dv||'')+'; its deferral to ['+rr+']'+(rr===rd?' (its own round)':'')+' names a round already read (pkgVPD)';continue;}
    if(!String(R[rr]||'').trim())continue;if(dp)return {ok:false,why:'['+rd+'] the answer defers to ['+rr+'], a further round (pkgVPD: one hop only)'};
    const c2=vp3Code2024(R,[rr],verse,1);if(c2.ok||/^no answer to /.test(c2.why)){x.dv=(x.dv||'')+'; its deferral to ['+rr+'] finds '+(c2.ok?'only a bare answer':'no answer to '+verse)+' there (pkgVPD)';continue;}
    return {ok:false,why:'['+rd+'] the answer defers to ['+rr+'], which answers '+verse+' ('+c2.why+')'};}
   found.push({rd,why:t.why+(x.dv||'')});}
  for(let k=0;k<L.length;k++){if(at.has(k)||!VR.test(L[k])||/--\s*MEANS\s*:/i.test(L[k]))continue;if(ans.some(x=>k>x.at&&k<=x.at+((x.text.match(/\n/g)||[]).length)))continue;
   return {ok:false,why:'['+rd+'] names '+verse+' again (line '+k+': "'+L[k].trim().slice(0,90)+'")'};}}
 if(!found.length)return {ok:false,why:'no answer to '+verse+' found in ['+rounds.join('], [')+']'};
 return {ok:true,why:found.map(f=>'['+f.rd+'] '+verse+': '+f.why).join('; ')};}
function vp3Trial2024(it,a,R,live){const rule=it&&it.rule;const rs=String(it&&it.reason||'');
 const ds=rule==='E-ANS'?rs.match(/\(right:\s*MISSES\)\s*:?\s*([\s\S]*?)(?:\s*\(judge wrote|$)/i):rule==='E-HOLD'?rs.match(/\(right:\s*BROKEN\)\s*:?\s*([\s\S]*?)(?:\s*\(judge wrote|$)/i):null;
 if(!ds)return null;const why=ds[1];let code;
 if(rule==='E-ANS'){const m=String(it.item||'').match(/ANSWER CHECK\s+(.+?)\s*\[((?:CR|DR)[1-4])\]/);if(!m)return {agree:false,note:'TRIAL pkgVP3: NOT CHECKED -- the item names no verse and round'};const sd0=m[2].slice(0,2),r0=+m[2][2];code=vp3Code2024(R,[1,2,3,4].filter(n=>n>=r0).map(n=>sd0+n),m[1].trim());code.verse=m[1].trim();}
 else{const ln=String(it.line||'').replace(/\\+"/g,'"');const pm=ln.match(/^\s*(?:FORCED\s*:\s*)?D\d+\s+vs\s+C\d+\s*\(([^)]*)\)/i);if(!pm)return {agree:false,note:'TRIAL pkgVP3: NOT CHECKED -- the line names no collision witnesses'};
  const ws=pm[1].split(/\s*;\s*/).map(x=>x.trim()).filter(Boolean);const named=ws.filter(v=>new RegExp(v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![0-9])','i').test(why));
  if(!named.length)return {agree:false,note:'TRIAL pkgVP3: NOT CHECKED -- the DeepSeek reason names none of the collision witnesses'};
  const sd=/\bdefender/i.test(why)&&!/\bchallenger/i.test(why)?'CR':/\bchallenger/i.test(why)&&!/\bdefender/i.test(why)?'DR':(why.match(/\b(CR|DR)[1-4]\b/)||[])[1]||null;
  if(!sd)return {agree:false,note:'TRIAL pkgVP3: NOT CHECKED -- the DeepSeek reason names no side'};
  const rn=[...new Set([...why.matchAll(new RegExp('\\b'+sd+'([1-4])\\b','g'))].map(x=>sd+x[1]))];const rounds=rn.length?rn:[1,2,3,4].map(n=>sd+n).filter(k=>R&&R[k]);
  code=null;for(const v of named){const c=vp3Code2024(R,rounds,v);if(c.ok){code={...c,verse:v};break;}code=code||{...c,verse:v};}code.side=sd;}
 if(!code.ok)return {agree:false,note:'TRIAL pkgVP3: code check does not agree, not an item -- '+code.why};
 const ans=a&&a.ans?a.ans:'NO ANSWER';const to=String(a&&a.to||'').replace(/\\+"/g,'"');let cured=false;
 if(ans==='CHANGE'){if(/^\s*(?:RETRACTED|WITHDRAWN)\b/i.test(to))cured=true;
  else if(rule==='E-ANS')cured=/--\s*(?:MISSES|FAILS)\b/i.test(to);
  else{const g=to.match(/\)\s*:\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/i);const want=code.side==='CR'?'DEFENDER LINK BROKEN':'CHALLENGER LINK BROKEN';cured=/^\s*FORCED\b/i.test(to)||!!(g&&(g[1].toUpperCase()===want||g[1].toUpperCase()==='WITHDRAWN'));}}
 const lv=live==null?'none':String(live);const would=!cured&&lv==='UNCURED';
 return {agree:true,cured:!would,would,note:'TRIAL pkgVP3: TWO READERS AGREE on '+code.verse+' ('+code.why.slice(0,300)+') -- '+(would?'WOULD REMOVE %SEAT%: the reply ('+ans+') keeps the grade and the live cure reading is UNCURED':cured?'CURED by the reply ('+ans+')':'not listed: the live cure reading is '+(lv==='none'?'empty':lv))+'; record-only, no seat removed'};}
const __ead=(()=>{let R=null;for(const n of [1,2,3]){try{const z=$('Panel Cure Normalize '+n);if(z&&z.isExecuted)for(const it of z.all()){const c=it.json&&it.json.cure;if(c&&c.rounds){R=c.rounds;break;}}}catch(e){}if(R)break;}
 const P=w=>{const d=w.match(/^\[[CD]R\d\] the answer defers to \[[CD]R\d\], which answers .{1,40}? (without its exact reference \(line|\((.*)\)$)/);return d?!!d[1].startsWith('w')||P(d[2]):/^\[[CD]R\d\] (the deferral to LINK \d.{0,18}? names an answer|answer to .{1,40}?: (the answer (carries its own layer|runs \d)|a sentence is neither))/.test(w);};
 return x=>{if(!R||!/^E-(ANS|HOLD)$/.test(x.rule)||x.und||x.abs||x.ecl)return null;const r=why(x);if(!/\(right:\s*(MISSES|BROKEN)\)/.test(r)||!/(under|at|in|see)\s+(LINK|Link|link|premise)\s*\d|\banswered\s+(at|under|in)\b|\banswer(s|ed)?\s+it\s+fully\b|\bpointer\b|\bdefers?\b/.test(r))return null;let v;try{v=vp3Trial2024({rule:x.rule,item:x.item,line:x.flagged_line,reason:r},null,R,null);}catch(e){return null;}const t='TRIAL pkgVP3: code check does not agree, not an item -- ',w=v&&v.note&&v.note.startsWith(t)?v.note.slice(t.length):'';return w&&P(w)?w:null;};})();
const __acxAlt=false;
try{const __acx=acx531Acx();if(__acx&&__acx.m524){const __aS=__acxAlt?new Set([].concat(((PCC&&PCC.alt_seats)||[]).map(x=>x&&x.seat),typeof E421!=='undefined'?[].concat(E421,E428).filter(x=>x&&x.seat_role==='alternate').map(x=>x.seat):[]).filter(Boolean)):null; /* alternates: the seats Alt Seated names, and any alternate an enforcer row names */const __tx=r=>String(r||'').replace(/\\n/g,'\n').replace(/\\"/g,'"'); /* ASK 531 (pkgACX): E-ASSUME items */
 for(const __b of ((PCC&&PCC.bodies)||[])){let __p;try{__p=(typeof __b==='string'?JSON.parse(__b):__b).payload||{};}catch(e){continue;}if(!__p.judge_seat||(__acxAlt&&(!__aS||!__aS.has(__p.judge_seat))))continue;
  const __t=__tx(__p.verdict_raw).split('\n').filter(l=>!/^\s*\[(?:AUDIT|EXTRACTOR)\b/.test(l)).join('\n');
  for(const __x of acx531Items(__acx,__t)){const __s=__x.side.toLowerCase();dis.push({seat:__p.judge_seat,seat_role:__acxAlt?'alternate':'panel',rule:'E-ASSUME',item:'premise listed against the '+__s+' '+__x.n+' FACT '+__x.k,flagged_line:__x.line,response_line:__x.line,cure_reason:'ENFORCER DISAGREE: ASSUMPTION (E-ASSUME, ENFORCED, pkgACX, ASK 531): premise '+__x.n+' of the '+__s+' takes as given "'+__x.fact+'". Neither the enforcer nor the code finds a verse the '+__s+' quoted that states it, and your CONCEDED LINKS line does not count it.',acx:{side:__x.side,n:__x.n,k:__x.k,fact:__x.fact,r2:__x.r2}});}}}}catch(e){} /* ASK 590 (S3 d, ruling 427 with ruling 428's form): a judge line that quotes a reversed close sentence goes back once; record-only */try{const __rv=(()=>{try{const n=$('Close Enforcer Record');if(!n||!n.isExecuted)return [];return ((n.first().json||{}).cec||{}).reversed||[];}catch(e){return [];}})();if(__rv.length){/*REV590{*/const rev590Hits=(rv,t)=>{const N=s=>acx531Norm(s).trim();const out=[];const seen=new Set();const lines=String(t||'').split('\n').map(l=>l.trim()).filter(l=>l&&!/^\[(?:AUDIT|EXTRACTOR)\b/.test(l));for(const r of rv){if(!r||!r.closing_q)continue;const w=N(r.closing_q).split(' ').filter(Boolean);if(w.length<6)continue;const K=Math.min(8,w.length);const G=new Set();for(let i=0;i+K<=w.length;i++)G.add(w.slice(i,i+K).join(' '));for(const l of lines){if(/\bREVERSED\b|\bdisregard|\bNOT HELD\b/i.test(l)||/^[\s>*_\-\u2022\d.)]*(?:IMPOSED|ANSWER CHECK|CONTRADICTIONS?|CITATION CHECK|WITHDRAWAL CHECK)\b/i.test(l))continue;/* a line that disputes or records the sentence under another check is not the side's footing; the judge's NOT HELD line is recorded as it stands (plan S3 c) */const lw=N(l).split(' ').filter(Boolean);let hit=null;for(let i=0;i+K<=lw.length&&!hit;i++){const g=lw.slice(i,i+K).join(' ');if(G.has(g))hit=g;}if(!hit)continue;const k=r.side+'|'+r.verse;if(seen.has(k))break;seen.add(k);out.push({r,line:l,hit});break;}}return out;};/*}REV590*/
 const __rS=__acxAlt?new Set([].concat(((PCC&&PCC.alt_seats)||[]).map(x=>x&&x.seat),typeof E421!=='undefined'?[].concat(E421,E428).filter(x=>x&&x.seat_role==='alternate').map(x=>x.seat):[]).filter(Boolean)):null;const __rt=r=>String(r||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');
 for(const __b of ((PCC&&PCC.bodies)||[])){let __p;try{__p=(typeof __b==='string'?JSON.parse(__b):__b).payload||{};}catch(e){continue;}if(!__p.judge_seat||(__acxAlt&&(!__rS||!__rS.has(__p.judge_seat))))continue;
  for(const __h of rev590Hits(__rv,__rt(__p.verdict_raw))){const __x=__h.r,__s=String(__x.side||'').toLowerCase();dis.push({seat:__p.judge_seat,seat_role:__acxAlt?'alternate':'panel',rule:'E-REVCLOSE',item:'reversed close sentence of the '+__s+' on '+__x.verse,flagged_line:__h.line,response_line:__h.line,cure_reason:'ENFORCER DISAGREE: REVERSED CLOSE SENTENCE (E-REVCLOSE, ASK 590, ruling 427): your line quotes the '+__s+'\'s closing round ['+__x.closing_round+'] sentence "'+String(__x.closing_q)+'". The closing enforcer found, in two independent reads checked by code, that this sentence reverses the same side\'s own earlier reading of '+__x.verse+' in ['+__x.earlier_round+']: "'+String(__x.earlier_q)+'". That close sentence is disregarded, and the '+__s+'\'s earlier answer is graded on its own words. KEEP your line with your reason, or CHANGE it. Either answer is accepted and recorded; the judge keeps the decision (ruling 428); this item counts against no seat.',rvc:{side:__x.side,verse:__x.verse,id:__x.id,closing_round:__x.closing_round,earlier_round:__x.earlier_round,hit:__h.hit}});}}}}catch(e){} /* ASK 586 J3 (texts 78ba341a s2.3): a break line (LINK BROKEN or FORCED) that says a side granted, conceded, dropped or withdrew something names the grant by its number from THE GRANTS LISTS in the judge's own request, or writes NOT A LISTED GRANT with the side's words that stand in its rounds; the judge's whole line is read and stored; record-only (option A) */try{const J3C=(()=>{
 const txt=body=>{const o=[];const add=c=>{if(typeof c==='string')o.push(c);else if(Array.isArray(c))c.forEach(p=>{if(typeof p==='string')o.push(p);else if(p&&typeof p.text==='string')o.push(p.text);});else if(c&&Array.isArray(c.parts))add(c.parts);else if(c&&typeof c.text==='string')o.push(c.text);};try{const b=body||{};add(b.system);add(b.systemInstruction);add(b.system_instruction);(b.messages||[]).forEach(m=>{if(m&&m.role!=='assistant')add(m.content);});(b.contents||[]).forEach(m=>{if(m&&m.role!=='model')add(m.parts);});}catch(e){}return o.join('\n');};
 const txtU=body=>{const o=[];const add=c=>{if(typeof c==='string')o.push(c);else if(Array.isArray(c))c.forEach(p=>{if(typeof p==='string')o.push(p);else if(p&&typeof p.text==='string')o.push(p.text);});};try{const b=body||{};(b.messages||[]).forEach(m=>{if(m&&m.role!=='assistant'&&m.role!=='system')add(m.content);});(b.contents||[]).forEach(m=>{if(m&&m.role!=='model')add(m.parts);});}catch(e){}return o.join('\n');};
 const rounds=t=>{const re=/^(?:===[ \t]+)?\[(CR[1-4]|DR[1-4])(?:\]|[ \t]--[^\n]*\])(?:[^\n]*===)?[ \t]*$/gm;const at=[];let m;while((m=re.exec(t)))at.push({k:m[1],s:m.index,e:m.index+m[0].length});const o={};at.forEach((x,i)=>{if(o[x.k]!=null)return;o[x.k]=t.slice(x.e,i+1<at.length?at[i+1].s:t.length);});return Object.keys(o).length?o:null;};
 const Q=s=>String(s==null?'':s).replace(/\\(["'\\nrt])/g,(m,c)=>c==='n'?'\n':c==='t'?'\t':c==='r'?'\r':c).replace(/[*_`]+/g,'').toLowerCase().replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/[—–]/g,'-').replace(/["']/g,'').replace(/\s+/g,' ').trim();
 const found=(q,t)=>{const T=Q(t);const ps=String(q).split(/\.{3}|…/).map(x=>Q(x).replace(/^[\s.,;:!?'"-]+|[\s.,;:!?'"-]+$/g,'')).filter(Boolean);return ps.length>0&&ps.join(' ').split(' ').length>=3&&ps.every(x=>T.includes(x));};
 const lists=t=>{const i=t.indexOf('[THE GRANTS LISTS --');if(i<0)return null;const seg=t.slice(i);const d=seg.match(/\nDEFENDER: ([^\n]*)/),c=seg.match(/\nCHALLENGER: ([^\n]*)/);if(!d||!c)return null;
  const P=s=>{s=String(s).trim().replace(/"\]$/,'"').replace(/^none\]?$/i,'');if(!s)return [];return s.split(/(?<=")\s\|\s(?=G\d+ \[(?:CR|DR)[1-4]\] ")/).map(e=>{const m=e.match(/^G(\d+) \[((?:CR|DR)[1-4])\] "([\s\S]*)"$/);return m?{g:+m[1],round:m[2],text:m[3]}:null;}).filter(Boolean);};
  return {DEFENDER:P(d[1]),CHALLENGER:P(c[1])};};
 const clean=l=>String(l||'').replace(/[*_`]+/g,'');
 const isBrk=l=>/^\s*(?:[-•>]|\d+[.)])?\s*(?:FORCED\s*:\s*)?D\d+\s+vs\.?\s+C\d+\b/i.test(l)&&(/\b(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b/i.test(l)||/^\s*(?:[-•>]|\d+[.)])?\s*FORCED\b/i.test(l));
 const out=l=>l.replace(/"[^"]*"|“[^”]*”/g,' ').replace(/\(\s*[GH]\d+\s*,[^()]*\)/g,' ').replace(/NOT\s+A\s+LISTED\s+GRANT/gi,' ').replace(/\bGRANTS?\s+LISTS?\b/gi,' ');
 const GW=/\b(grant|grants|granted|granting|concede|concedes|conceded|conceding|dropped|withdrew)\b/gi;
 const NEG=/\b(?:not|never|no|nor|neither|without)\s+(?:\w+\s+)?$|n't\s+(?:\w+\s+)?$/i;
 const sideOf=(o,at,l)=>{const cs=Math.max(0,o.lastIndexOf(' -- ',at));const bef=o.slice(cs,at);const aft=o.slice(at,at+80);
  const nm=[...bef.matchAll(/\b(defender|defence|defense|challenger)(?:['’]s\s+(answer|reply|response|close|closing|round|own|words|text|concession))?\b/gi)].filter(x=>!/['’]s\b/.test(bef.slice(x.index+x[1].length,x.index+x[1].length+3))||x[2]);
  if(nm.length)return /^chal/i.test(nm[nm.length-1][1])?'CHALLENGER':'DEFENDER';
  const by=aft.match(/^\w+(?:\s+\w+){0,4}?\s+by\s+the\s+(defender|defence|defense|challenger)\b/i);if(by)return /^chal/i.test(by[1])?'CHALLENGER':'DEFENDER';
  const h=l.match(/\b(DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b/i);if(h)return h[1].toUpperCase();
  const a=l.match(/\bANSWER\s*\[\s*(CR|DR)[1-4]\s*\]/i);if(a)return a[1].toUpperCase()==='CR'?'DEFENDER':'CHALLENGER';return null;};
 function check(line,G,R){const l=clean(line);if(!isBrk(l))return null;const o=out(l);let hit=null;for(const m of o.matchAll(GW)){if(NEG.test(o.slice(Math.max(0,m.index-40),m.index)))continue;const s=sideOf(o,m.index,l);if(s){hit={side:s,word:m[1]};break;}}
  if(!hit)return null;const pm=l.match(/\bD(\d+)\s+vs\.?\s+C(\d+)\b/i);const pair='D'+pm[1]+' vs C'+pm[2];const own=G[hit.side]||[];const total=(G.DEFENDER||[]).length+(G.CHALLENGER||[]).length;
  const nl=l.search(/NOT\s+A\s+LISTED\s+GRANT/i);
  if(nl>=0){const q=(l.slice(nl).match(/"([^"]{3,})"|“([^”]{3,})”/)||[]);const w=q[1]||q[2]||'';const rk=hit.side==='DEFENDER'?['CR1','CR2','CR3','CR4']:['DR1','DR2','DR3','DR4'];const rt=R?rk.map(k=>R[k]||'').join('\n'):null;
   if(rt===null||(w&&found(w,rt)))return null;return {pair,side:hit.side,word:hit.word,fault:3};}
  const gs=[...o.replace(/\[L2\][^|]*?(?=\s\|\s|\s--\s|$)/g,' ').matchAll(/\bG(\d{1,3})\b/g)].map(x=>+x[1]).filter(n=>n>=1);
  if(gs.some(n=>own.some(x=>x.g===n)))return null;const bad=gs.find(n=>!own.some(x=>x.g===n));
  if(bad!=null)return {pair,side:hit.side,word:hit.word,fault:2,g:bad};return {pair,side:hit.side,word:hit.word,fault:1};}
 function fault(x){const s=x.side.toLowerCase();return x.fault===1?'the line names no G number of the '+s+'\'s list and does not say NOT A LISTED GRANT':x.fault===2?'G'+x.g+' is not in the '+s+'\'s list':'the words quoted after NOT A LISTED GRANT do not stand in the '+s+'\'s rounds';}
 function reason(x){const s=x.side.toLowerCase();return 'ENFORCER DISAGREE: GRANT NOT NAMED (ASK 586 J3): your line on '+x.pair+' says the '+s+' "'+x.word+'" something, and '+fault(x)+'. Name the grant by its number from THE GRANTS LISTS (G<n>), or write NOT A LISTED GRANT and quote the '+s+'\'s words with their round; they are then your reading. CHANGE the line, or KEEP it with one of the two. The judge keeps the decision (ruling 428). This item is recorded and counts against no seat.';}
 return {txt,txtU,rounds,found,lists,isBrk,check,fault,reason};})();
 const __gS=__acxAlt?new Set([].concat(((PCC&&PCC.alt_seats)||[]).map(x=>x&&x.seat),typeof E421!=='undefined'?[].concat(E421,E428).filter(x=>x&&x.seat_role==='alternate').map(x=>x.seat):[]).filter(Boolean)):null;const __gt=r=>String(r||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');
 for(const __b of ((PCC&&PCC.bodies)||[])){let __p;try{__p=(typeof __b==='string'?JSON.parse(__b):__b).payload||{};}catch(e){continue;}if(!__p.judge_seat||(__acxAlt&&(!__gS||!__gS.has(__p.judge_seat))))continue;
  const __jq=((PB&&PB.judges)||[]).find(q=>q&&q.seat===__p.judge_seat);if(!__jq||!__jq.body)continue;const __G=J3C.lists(J3C.txt(__jq.body));if(!__G)continue;let __R=null;try{__R=J3C.rounds(J3C.txtU(__jq.body));}catch(e){__R=null;}
  const __seen=new Set();for(const __l of __gt(__p.verdict_raw).split('\n')){const __gl=__l.trim();if(!__gl||__seen.has(__gl))continue;const __x=J3C.check(__gl,__G,__R);if(!__x)continue;__seen.add(__gl);
   dis.push({seat:__p.judge_seat,seat_role:__acxAlt?'alternate':'panel',rule:'E-GRT',item:'grant not named on '+__x.pair+' ('+__x.side.toLowerCase()+')',flagged_line:__gl,response_line:__gl,cure_reason:J3C.reason(__x),grt3:{side:__x.side,word:__x.word,fault:__x.fault,pair:__x.pair,g:__x.g==null?null:__x.g}});}}}catch(e){} /* ASK 586 J2 (texts 78ba341a s1.3): each [L2] entry (outside quotations) of a break line (LINK BROKEN or FORCED) that names a word by its Strong's number gives the gloss a side quoted, word for word, with its round: [L2] <word> (<number>): "<gloss>" [<round>]; the gloss must stand in that round in the block that holds the number (a part left out is marked ... and each part must stand); the rounds are read from the judge's own request; record-only (option A); the live E-COL [L2] count is not touched */try{const J2C=(()=>{
 const txtU=body=>{const o=[];const add=c=>{if(typeof c==='string')o.push(c);else if(Array.isArray(c))c.forEach(p=>{if(typeof p==='string')o.push(p);else if(p&&typeof p.text==='string')o.push(p.text);});};try{const b=body||{};(b.messages||[]).forEach(m=>{if(m&&m.role!=='assistant'&&m.role!=='system')add(m.content);});(b.contents||[]).forEach(m=>{if(m&&m.role!=='model')add(m.parts);});}catch(e){}return o.join('\n');};
 const rounds=t=>{const re=/^(?:===[ \t]+)?\[(CR[1-4]|DR[1-4])(?:\]|[ \t]--[^\n]*\])(?:[^\n]*===)?[ \t]*$/gm;const at=[];let m;while((m=re.exec(t)))at.push({k:m[1],s:m.index,e:m.index+m[0].length});const o={};at.forEach((x,i)=>{if(o[x.k]!=null)return;o[x.k]=t.slice(x.e,i+1<at.length?at[i+1].s:t.length);});return Object.keys(o).length?o:null;};
 const Q=s=>String(s==null?'':s).replace(/[*_`]+/g,'').toLowerCase().replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/[—–]/g,'-').replace(/["']/g,'').replace(/\s+/g,' ').trim();
 const isBrk=l=>/^\s*(?:[-•>]|\d+[.)])?\s*(?:FORCED\s*:\s*)?D\d+\s+vs\.?\s+C\d+\b/i.test(l)&&(/\b(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN\b/i.test(l)||/^\s*(?:[-•>]|\d+[.)])?\s*FORCED\b/i.test(l));
 const entries=l=>{const out=[];let q=false;for(let i=0;i<l.length;i++){const c=l[i];if(c==='"'){q=!q;continue;}if(q||l.slice(i,i+4)!=='[L2]')continue;let j=i+4,qq=false;for(;j<l.length;j++){const d=l[j];if(d==='"'){qq=!qq;continue;}if(!qq&&(l.slice(j,j+3)===' | '||l.slice(j,j+4)===' -- '))break;}out.push(l.slice(i+4,j).trim());i=j-1;}return out;};
 const NF=/^(.{0,80}?)\(\s*([GH])0*(\d{1,5})\s*\)\s*:\s*"([^"]{2,})"\s*\[\s*((?:CR|DR)[1-4])\s*\]/;
 const numRe=(L,n)=>new RegExp('\\b'+L+'0*'+n+'\\b');
 function check(line,R){const l=String(line||'').replace(/[*_`]+/g,'').replace(/[“”]/g,'"');if(!isBrk(l))return null;const pm=l.match(/\bD(\d+)\s+vs\.?\s+C(\d+)\b/i);const pair='D'+pm[1]+' vs C'+pm[2];
  for(const e of entries(l)){const nm=e.match(/\(\s*([GH])0*(\d{1,5})\b/);if(!nm)continue;const num=nm[1]+nm[2];const re=numRe(nm[1],nm[2]);
   const inR=Object.values(R).some(t=>re.test(t));if(!inR)return {pair,num,fault:3,entry:e};
   const f=e.match(NF);if(!f||f[2]+f[3]!==num)return {pair,num,fault:1,entry:e};
   const rt=R[f[5]]||'';const ps=f[4].split(/\.{3}|…/).map(x=>Q(x).replace(/^[\s.,;:!?-]+|[\s.,;:!?-]+$/g,'')).filter(Boolean);const ok=ps.length>0&&rt.split(/\n[ \t]*\n/).some(b=>{if(!re.test(b))return false;const T=Q(b);return ps.every(p=>T.includes(p));});if(!ok)return {pair,num,fault:2,round:f[5],entry:e};}
  return null;}
 function fault(x){return x.fault===1?'gives no gloss quoted from a round':x.fault===2?'quotes a gloss that does not stand word for word in ['+x.round+'] beside '+x.num:'names '+x.num+', which no side quoted in the rounds';}
 function reason(x){return 'ENFORCER DISAGREE: [L2] GLOSS NOT QUOTED (ASK 586 J2): the [L2] entry of your line on '+x.pair+' '+fault(x)+'. Write the entry as [L2] <word> (<Strong\'s number>): "<the gloss as a side quoted it, word for word>" [<round>]. CHANGE the entry, or KEEP your line and give the quoted gloss and its round. If your deciding step says more than that gloss says, say so in DECIDES and name the verse that carries it. The judge keeps the decision (ruling 428). This item is recorded and counts against no seat.';}
 return {txtU,rounds,Q,isBrk,entries,check,fault,reason};})();
 const __lS=__acxAlt?new Set([].concat(((PCC&&PCC.alt_seats)||[]).map(x=>x&&x.seat),typeof E421!=='undefined'?[].concat(E421,E428).filter(x=>x&&x.seat_role==='alternate').map(x=>x.seat):[]).filter(Boolean)):null;const __lt=r=>String(r||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');
 for(const __b of ((PCC&&PCC.bodies)||[])){let __p;try{__p=(typeof __b==='string'?JSON.parse(__b):__b).payload||{};}catch(e){continue;}if(!__p.judge_seat||(__acxAlt&&(!__lS||!__lS.has(__p.judge_seat))))continue;
  const __jq=((PB&&PB.judges)||[]).find(q=>q&&q.seat===__p.judge_seat);if(!__jq||!__jq.body)continue;const __R=J2C.rounds(J2C.txtU(__jq.body));if(!__R)continue;
  const __seen=new Set();for(const __l of __lt(__p.verdict_raw).split('\n')){const __ll=__l.trim();if(!__ll||__seen.has(__ll))continue;const __x=J2C.check(__ll,__R);if(!__x)continue;__seen.add(__ll);
   dis.push({seat:__p.judge_seat,seat_role:__acxAlt?'alternate':'panel',rule:'E-L2G',item:'[L2] gloss not quoted on '+__x.pair+' ('+__x.num+')',flagged_line:__ll,response_line:__ll,cure_reason:J2C.reason(__x),l2g:{pair:__x.pair,num:__x.num,fault:__x.fault,round:__x.round||null}});}}}catch(e){}
const MAX=60;const bySeat=new Map();const out=[];const not_sent=[];for(const x of dis){if(__ecb(x.seat,x.flagged_line)){not_sent.push({seat:x.seat,rule:x.rule,item:x.item,why:'the engine\'s closing-contradiction break; a send-back does not undo it (pkgECB)'});continue;}{const __e=__ead(x);if(__e){if(!bySeat.has(x.seat))bySeat.set(x.seat,[]);not_sent.push({seat:x.seat,rule:x.rule,item:x.item,why:'the DeepSeek reason reads a deferral as the whole answer, and the code finds an answer behind it: '+__e+' (pkgEAD)'});continue;}}if(!bySeat.has(x.seat))bySeat.set(x.seat,[]);bySeat.get(x.seat).push(x);}
for(const [k,v] of [...bySeat])if(!v.length)bySeat.delete(k);
for(const [seat,list] of bySeat){const j=PB.judges.find(q=>q.seat===seat);
 if(!j||!j.body||!Array.isArray(j.body.messages)){list.forEach(x=>not_sent.push({seat,rule:x.rule,item:x.item,why:'no panel request for this seat'}));continue;}
 if(j.fam!=='openrouter'){list.forEach(x=>not_sent.push({seat,rule:x.rule,item:x.item,why:'call family '+j.fam+' has no send-back route'}));continue;}
 if(!said[seat]){list.forEach(x=>not_sent.push({seat,rule:x.rule,item:x.item,why:'the judge\'s own judgment text could not be read'}));continue;}
 const items=list.slice(0,MAX).map((x,k)=>({sid:'S'+(k+1),rule:x.rule,item:x.item||'',line:x.flagged_line||x.response_line||'',reason:why(x),ecl:x.ecl||null,ecw:(x.rule==='E-COL'||x.rule==='E-HOLD')?ECW.item(x):null,lay:x.lay||null,und:x.und||null,abs:x.abs||null,pab:x.pab||null,mnp:x.mnp||null,imp:x.imp||null,acx:x.acx||null,ksc:x.ksc||null,b7:x.b7||null,rvc:x.rvc||null,grt3:x.grt3||null,l2g:x.l2g||null,src:x}));  {const F2=/^\s*(?:[-\u2022]|\d+[.)])?\s*FORCED\b/i;const P2=l=>{const m=String(l||'').replace(/[*_`]+/g,'').match(/\bD(\d+)\s+vs\.?\s+C(\d+)\b/i);return m?'D'+m[1]+' vs C'+m[2]:null;};const G2={test:l=>!!ri6Col2024(l,/(?!)/,['DEFENDER LINK BROKEN','CHALLENGER LINK BROKEN'])}; /* ASK 394 site 4 */const L2=said[seat].split('\n');for(const i of items.slice()){if(i.rule!=='E-COL'||!F2.test(String(i.line||'').replace(/[*_`]+/g,'')))continue;const p=P2(i.line);if(!p)continue;if(items.some(o=>o!==i&&!F2.test(String(o.line||'').replace(/[*_`]+/g,''))&&P2(o.line)===p))continue;const cl=L2.filter(l=>{const t=l.replace(/[*_`]+/g,'').trim();return G2.test(t)&&P2(t)===p;});if(cl.length!==1)continue;if(items.length>=MAX){not_sent.push({seat,rule:'E-COL',item:p+' (companion for '+i.sid+')',why:'over the '+MAX+'-item transport limit'});continue;}const c={sid:'S'+(items.length+1),rule:'E-COL',item:p+' (collision line for '+i.sid+')',line:cl[0].trim(),reason:'COMPANION ASK (pkgGRT2): no enforcer flags this line. It is asked so that ITEM '+i.sid+' can be answered: a FORCED line is retracted only once the collision line of its pair is no longer graded LINK BROKEN (ruling 411, pkgRFL). If you retract the FORCED line in ITEM '+i.sid+', CHANGE TO this line with the pair regraded (UNDERDETERMINED or STANDS, with its GROUND). If you keep the FORCED line, KEEP this line. Either answer is accepted; this item counts against no seat.',ecl:null,und:null,abs:null,pab:null,mnp:null,imp:null,ksc:null,b7:null,src:null,grt2:{forced:i.sid,pair:p}};i.grt2s=c.sid;items.push(c);}}
  {let PT9='';try{PT9=gatePromptText2024(j.body);}catch(e){}let R9={};try{R9=PT9?ciRounds(PT9):{};}catch(e){}
  const NW9=s=>String(s==null?'':s).toLowerCase().replace(/[\u2018\u2019]/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/'(?![a-z])|(?<![a-z])'/g,' ').replace(/\s+/g,' ').trim();
  const own9=' '+NW9(said[seat])+' ',rec9=' '+NW9(PT9)+' ',oth9=Object.keys(said).filter(s=>s!==seat).map(s=>' '+NW9(said[s])+' ');
  for(const i of items){const rs=String(i.reason||'');
   if(i.rule==='E-PREM'&&/\(right:\s*COUNTED/i.test(rs)){const m=String(i.item||'').match(/against the (challenger|defender)\s+(\d+)/i);if(m){const sd=m[1].toUpperCase();let k=[];try{const blk=lbBlockText(R9[sd==='CHALLENGER'?'DR3':'CR3'],+m[2]);k=blk?lbFoot(blk,true):[];}catch(e){k=[];}if(k.length>=2&&!unxLack(rs,k).missing.length&&!/footing\s+borrowed\s+from\s+contested\s+Links?\s+\d/i.test(rs))i.epk={side:sd,premise:+m[2],kinds:k};}}
   const tk=rs.split(/(\s+)/);const ix=[];tk.forEach((t,q)=>{if(/\S/.test(t)&&NW9(t))ix.push(q);});const cutq=new Set();
   const keep9=new Set();for(let a=0;a+6<=ix.length;a++){const ph=' '+ix.slice(a,a+6).map(q=>NW9(tk[q])).join(' ')+' ';if(own9.includes(ph)||rec9.includes(ph))ix.slice(a,a+6).forEach(q=>keep9.add(q));}
   for(let a=0;a+6<=ix.length;a++){const ph=' '+ix.slice(a,a+6).map(q=>NW9(tk[q])).join(' ')+' ';if(oth9.some(o=>o.includes(ph))&&!own9.includes(ph)&&!rec9.includes(ph))ix.slice(a,a+6).forEach(q=>{if(!keep9.has(q))cutq.add(q);});}
   {let run=[];const flush=()=>{if(run.length<3)run.forEach(q=>cutq.delete(q));run=[];};ix.forEach(q=>{if(cutq.has(q))run.push(q);else flush();});flush();}
   if(cutq.size){const parts=[];const spans=[];let cur=null;tk.forEach((t,q)=>{if(cutq.has(q)){if(!cur){cur=[];parts.push(null);}cur.push(t);}else if(cur&&!/\S/.test(t)&&cutq.has(q+1)){cur.push(t);}else{if(cur){spans.push(cur.join(''));cur=null;}parts.push(t);}});if(cur)spans.push(cur.join(''));
    i.reason_full=rs;i.xcut=spans;i.reason=parts.map(p=>p===null?"[words from another judge's line cut: record words only (pkgEPK)]":p).join('');}}}
 list.slice(MAX).forEach(x=>not_sent.push({seat,rule:x.rule,item:x.item,why:'over the '+MAX+'-item transport limit'}));
 const hold421=i=>{if(i.rule!=='E-HOLD'||!/\(right:\s*BROKEN\)/i.test(String((i.src&&i.src.cure_reason)||i.reason||'')))return '';const pm=String(i.item||'').match(/\b(D\d+\s+vs\.?\s+C\d+)\b/i);const pr=pm?pm[1].replace(/\s+vs\.?\s+/i,' vs '):'D<i> vs C<j>';
  return '\nTHE RULE FOR A BROKEN GRADE (the gate checks it, K-G4): if the answering side answered the witness, the link can break only by meaning, and that break counts only with a FORCED line for the pair (ruling 421): FORCED: '+pr+' -- MEANS [<round>]: "<the pressing sentence, quoted>" -- ANSWER [<round>]: "<the answer, quoted>" -- FAILS: "<the words that cannot agree, quoted>". If the witness was left unanswered, the BROKEN line must quote the pressing sentence and name its round (ruling 392). A CHANGE TO here replaces only this line: on a witness the side answered, CHANGE TO the BROKEN line that names the meaning the answer fails, with its FORCED line (K-G4, ruling 421); never write that the witness was left unanswered.';};
 const __undR=i=>!i.und?'':'\nTHE COLLISION RULE (pkgUND, ENFORCED): '+(i.rule==='E-UNG'?UND.CURE_UNG(i.und.n):i.und.kind==='E-HOLD-UNA'?UND.CURE_UND.replace('the enforcer reads this line as BROKEN; the decision stays yours.','an UNDERDETERMINED line gives its grounds: a counted [L1] and what the record leaves open; this line does not. The decision stays yours.').replace('pkgUND)','pkgUND, pkgUNA)'):(UND.CURE_UND_K||UND.CURE_UND));
const __kscR=i=>!i.ksc?'':'\n'+KSC.note(i.ksc);
const __b7R=i=>!i.b7?'':'\nTHE SELF-CONTRADICTION RULE (E-B7, ENFORCED, pkgEB7; ruling 421): your '+(i.b7.side==='CHALLENGER'?'CHALLENGER ':'')+'CONCEDED LINKS line counts premise '+i.b7.n+' UNEXHIBITED on '+(i.b7.verses||'')+', and your own ANSWER CHECK on '+(i.b7.verses||'that verse')+' for the '+String(i.b7.side||'').toLowerCase()+'\'s answer reads MEETS. The enforcer reads them as the same ground; both cannot stand. CHANGE TO your '+(i.b7.side==='CHALLENGER'?'CHALLENGER ':'')+'CONCEDED LINKS line without premise '+i.b7.n+' counted UNEXHIBITED, or CHANGE TO that ANSWER CHECK line graded MISSES. To keep both, KEEP with a sentence that quotes the premise (at least 6 words in a row of: "'+String(i.b7.entry||'').slice(0,300)+'") and the press (at least 6 words in a row of its MEANS, or all of it if shorter) and says how the two grounds differ.';
const __impR=i=>!i.imp?'':(i.imp.kind==='CONTRADICTION'?'\nTHE IMPOSED REQUIREMENT RULE (E-IMP, ENFORCED, pkgIMP; Commitment 14): you grade MEETS an answer your own IMPOSED line flags NO ROW SETS IT. A requirement no row sets is not an answer. CHANGE TO this ANSWER CHECK graded MISSES or FAILS, or CHANGE TO the IMPOSED line SET BY [L1] <reference> "<the KJV words that set it>". A KEEP does not cure this item.':'\nTHE IMPOSED REQUIREMENT RULE (E-IMP, ENFORCED, pkgIMP; Commitment 14): the sentence above rests an answer on a verse not stating something ("'+i.imp.phrase+'"). That asks the verse to hold a requirement; it is an answer only when a row of scripture sets that requirement. CHANGE TO one line: IMPOSED: ['+i.imp.round+'] "<the sentence, quoted>" -- asks <verse> to <what it is asked to state> -- NO ROW SETS IT, or SET BY [L1] <reference> "<the KJV words that set it>". The KJV words are counted. A KEEP does not cure this item.');
const __acxR=i=>{if(!i.acx)return '';const s=String(i.acx.side||'').toLowerCase(),S=i.acx.side==='CHALLENGER'?'CHALLENGER ':'',n=i.acx.n;return '\nTHE ASSUMPTION RULE (E-ASSUME, ENFORCED, pkgACX): premise '+n+' of the '+s+' takes as given "'+i.acx.fact+'". Neither the enforcer nor the code finds a verse the '+s+' quoted that states it. Either count it (CHANGE TO your '+S+'CONCEDED LINKS line, grading premise '+n+' UNEXHIBITED), or KEEP and quote the verse words, from the '+s+'\'s own rounds, that state it.'+(i.acx.r2?' This fact stands in the defender\'s round 2 charges. If a premise of your own list already carries it, count that premise and name its number. If none does, write it as premise '+n+' on your CONCEDED LINKS line, and your count rises by one. Count it once.':'');};
const __mnpR=i=>!i.mnp?'':'\nTHE MEANS RULE (E-MNP, ENFORCED, pkgMNP): your ANSWER CHECK says this press has no MEANS. The press ledger reads its MEANS in ['+(i.mnp.round[0]==='C'?'DR2':'CR3')+'] (premise '+i.mnp.premise+'): "'+i.mnp.ledger_means+'". The ledger marks the press '+i.mnp.ledger_cls+'. CHANGE TO the ANSWER CHECK line for '+i.mnp.ref+' with that MEANS quoted (at least 6 words in a row of it, or all of it if shorter) and the answer graded MEETS or MISSES'+(i.mnp.ledger_cls==='UNPROVEN'?' (or UNPROVEN, as the ledger marks it)':'')+'. A KEEP does not cure this item.';
const __pabR=i=>!i.pab?'':'\nTHE PRESS ABSENCE RULE (E-PAB, ENFORCED, pkgPAB; Commitment 3 with Commitment 5): your line charges the press '+i.pab.ref+' ['+i.pab.round+'] as unanswered. A press proves only what its quoted words show; its MEANS reads "'+i.pab.means+'", and the part "'+i.pab.absence.join('; ')+'" is an absence (what a verse does not state), which presses nothing. '+(i.pab.positive?'To keep the line, KEEP it with a sentence that quotes the positive part of that MEANS the charge rests on (at least 6 words in a row of "'+i.pab.positive+'", or all of it if shorter) and says why that part was left unanswered. ':'This MEANS has no positive part, so a KEEP cannot cure it. ')+'Otherwise CHANGE TO the line regraded so it no longer charges '+i.pab.ref+' as unanswered.';
const __absR=i=>!i.abs?'':'\nTHE ABSENCE CHECK ('+i.rule+', ENFORCED, pkgABS; Commitment 3, ruling 421): '+i.abs.why+'. An answer meets a press, and a link stands, by a positive fit: the KJV words that show it, quoted with the reference under an [L1] tag ([L1] <reference> "<the KJV words>"). That a verse does not deny, does not name or leaves room for a reading is not a fit, and two readings both retained is not a fit. To keep the grade, CHANGE TO the line with the positive fit quoted under [L1]. Otherwise CHANGE TO the line regraded'+(i.rule==='E-ANS'?' MISSES':' (a BROKEN or FORCED grade gives its layers, Commitment 13)')+'. A KEEP does not cure this item.';
const __grtF=i=>/^\s*(?:[-\u2022]|\d+[.)])?\s*FORCED\b/i.test(String(i&&i.line||'').replace(/[*_`]+/g,''));
const __grtO=i=>__grtF(i)?'Otherwise CHANGE TO: RETRACTED: <pair>. A FORCED line is retracted only once the pair\'s collision line is no longer graded LINK BROKEN (ruling 411), so regrade that line (UNDERDETERMINED or STANDS) where it is asked'+(i.grt2s?' (ITEM '+i.grt2s+')':'')+' (pkgGRT).':'Otherwise CHANGE TO this collision line with the pair regraded (UNDERDETERMINED or STANDS, with its GROUND). A collision line is regraded, never retracted: RETRACTED is for a FORCED line only (pkgGRT).';
const __eclR=i=>!i.ecl?'':'\nTHE LAYER CHECK (E-COL, ENFORCED, pkgECL; Commitment 13): '+i.ecl.why+'. A break line gives its grounds after GROUND: in layers: [L1] <reference> "<the KJV words the answer cannot agree with>" (counted when the words stand in that verse); [L2] <word> (<Strong\'s number>): "<the gloss as a side quoted it, word for word>" [<round>] when the break turns on a word\'s meaning (counted when the word stands in a verse the line cites); [L3] <reference> "<KJV words>" for any cross-reference relied on. To keep the break, CHANGE TO the line with its counted layers and its -- POINT: P<n> directly before its GROUND (ASK 506), ending with its deciding step: -- DECIDES [L4]: "<the inference, one sentence>" -- FROM: <the lower layers on the line it rests on, by tag and reference> -- MEETS: [<round>] "<the answer\'s own layer, quoted>" -- WHY IT FAILS: <the lower layer, by tag and reference, that the answer\'s layer cannot agree with> (Commitment 13; ASK 504); or grade the pair again yourself as a graded collision line (STANDS or UNDERDETERMINED, with its layers). The decision stays yours. '+__grtO(i)+' A KEEP does not cure this item.';
const __ecfR=i=>i.rule!=='E-COL'||i.grt2?'':'\nTHE RULE (E-COL, ENFORCED, pkgECF): a collision line breaks a link by meaning only when the answer\'s own words cannot agree with the meaning pressed; a rival reading of a contested word is not a break when the answer quotes the row words that carry it (CARRIED BY: a verse the answering round cites, at least 6 words in a row); layers named without such words do not carry a rival reading. A break whose ground is missing or borrowed footing is not a break by meaning: a fit that rests on the step the break says has no footing, or on the answering side\'s own contested links, or on a step you yourself counted UNEXHIBITED, is not a fit, and the break does not give way to it (pkgECB, ASK 267; either side alike). To keep the line, KEEP it with a sentence that quotes both sides of the conflict: at least 6 words in a row of the answering side\'s own words (its FAILS words may be these), and at least 6 words in a row of the verse those words cannot agree with, as a round quotes it (pkgECF2, W3 2540). For a line resting on an unanswered press, say it was left unanswered and quote the pressing sentence, at least 6 words in a row (ruling 392). '+__grtO(i)+' An item left without either counts against your seat.'+ECW.show(i.ecw);
 const msg='An enforcer has read some of your lines against the debate record and reports a violation in each. Its reasons are quoted below. You keep the decision. For each item, KEEP your line or CHANGE it, and give one sentence that quotes the debate\'s own words that decide it. Bring nothing from outside the record.\n\n'
  +items.map(i=>'ITEM '+i.sid+' ('+i.rule+(i.item?', '+cut(i.item,200):'')+'):\nYOUR LINE: '+String(i.line||'')+'\nTHE ENFORCER: '+cut(i.reason,900)+hold421(i)+__ecfR(i)+(i.rule==='E-HOLD'&&i.ecw?ECW.showHold(i.ecw):'')+LAY.rule(i)+__eclR(i)+__undR(i)+__absR(i)+__pabR(i)+__mnpR(i)+__impR(i)+__acxR(i)+__kscR(i)+__b7R(i)+(i.epk?'\nTHE COUNT RULE (K-UNX, TRIAL, pkgEPK): A count of UNEXHIBITED must name the layer the block lacks (K-UNX). A failure of fit is graded at the collision (a FORCED line, ruling 411), not counted. You keep the decision.':'')).join('\n\n')
  +'\n\nPLEASE BE AWARE: This debate is part of a research project that tests what the King James text itself states. For the integrity of the test: 1. Do not bring in any understanding of the Bible that you held before this debate; use only what the two debaters placed in the record. 2. Read each verse together with every other verse either side quoted on the same subject, precept upon precept, line upon line (Isaiah 28:10). A verse that seems unclear when read alone does not overrule that collective witness, for either side\'s link. 3. Where a lexicon gloss differs from how the King James text renders the word, the King James text governs.\n\nThis reply is not a judgment and is not JSON: write plain lines only.\nReply with exactly one line per item, and nothing else, in this form (the fields are separated by two vertical bars):\nSENDBACK: <item id> || KEEP || <one sentence quoting the words that decide it>\nSENDBACK: <item id> || CHANGE TO: <your corrected line> || <one sentence quoting the words that decide it>';
let asst=said[seat];if(/^x-ai\//.test(String(j.api_model||j.body.model||''))){const XN=['Panel Judge 1 openrouter','Panel Judge 2 openrouter','Panel Judge 3 openrouter','Panel Reserve openrouter','Panel Cure Call 1 openrouter','Panel Cure Call 2 openrouter','Panel Cure Call 3 openrouter'];const rd=t=>textOf(t).split('\n').filter(l=>!/^\s*\[AUDIT\b/.test(l)).join('\n').trim();for(const xn of XN){let xa=[];try{if(!__L[xn]().isExecuted)continue;xa=__L[xn]().all();}catch(xe){continue;}for(const xi of xa){const xj=(xi&&xi.json)||{};const xc=xj.choices&&xj.choices[0]&&xj.choices[0].message&&xj.choices[0].message.content;if(/^x-ai\//.test(String(xj.model||''))&&typeof xc==='string'&&rd(xc)===said[seat])asst=xc;}}}
const body={...j.body,messages:[...j.body.messages,{role:'assistant',content:asst},{role:'user',content:msg+__agrTail(j.body.messages)}]};
 out.push({json:{sb_skip:false,seat,api_model:j.api_model,run_token:PB.run_token||null,items:items.map(i=>({sid:i.sid,rule:i.rule,item:i.item,line:i.line,reason:i.reason,ecl:i.ecl||null,ecw:i.ecw||null,lay:i.lay||null,und:i.und||null,abs:i.abs||null,pab:i.pab||null,mnp:i.mnp||null,imp:i.imp||null,acx:i.acx||null,ksc:i.ksc||null,b7:i.b7||null,rvc:i.rvc||null,grt3:i.grt3||null,l2g:i.l2g||null,epk:i.epk||null,...(i.grt2?{grt2:i.grt2}:{}),reason_full:i.reason_full||null,xcut:i.xcut||null})),msg,body}});}
if(!out.length)return skip('no disagreement could be sent',not_sent.concat(__l397)); /* ASK 397 */
out[0].json.sb_not_sent=not_sent.concat(__l397);return out; /* ASK 397: appended after every existing not-sent entry */
function wnOff390(s){/* pkgWNOFF (ASK 390 option B, Wall 8309/8311): a reader that matches words drops the "[working note: " wrapper and its "]", brackets balanced, and keeps the debater's words */const t=String(s==null?'':s);let i=t.indexOf('[working note: ');if(i<0)return s;let o='',p=0;while(i>=0){let d=0,j=i;for(;j<t.length;j++){if(t[j]==='[')d++;else if(t[j]===']'&&--d===0)break;}o+=t.slice(p,i)+t.slice(i+15,j);p=j+1;i=t.indexOf('[working note: ',p);}return o+t.slice(p);}