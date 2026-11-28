const REFP=(T=>{const L=JSON.parse(T.slice(T.indexOf('\n/*LIB*/')+8,T.lastIndexOf('\n/*MAP*/')));const M=JSON.parse(T.slice(T.lastIndexOf('\n/*MAP*/')+8,T.lastIndexOf('\n/*END*/'))).REFP;if(!M)throw new Error('pkgREFP: the Shared Library holds no REFP entry');const S=M.p.map(e=>typeof e==='number'?L[e]:typeof e[0]==='string'?e[0]:L.slice(e[0],e[1]+1).join('\n')).join('\n');if(S.length!==M.n)throw new Error('pkgREFP: rebuilt REFP is '+S.length+', expected '+M.n);return new Function(S+'\nreturn REFP;')();})($('Shared Library').params.jsCode);  
if(false){$('L2 Count Plan');}
const L2C=(T=>{const L=JSON.parse(T.slice(T.indexOf('\n/*LIB*/')+8,T.lastIndexOf('\n/*MAP*/')));const M=JSON.parse(T.slice(T.lastIndexOf('\n/*MAP*/')+8,T.lastIndexOf('\n/*END*/')))["L2C Count Plan"];if(!M)throw new Error('pkgL2C: the Shared Library holds no L2C Count Plan entry');const S=M.p.map(e=>typeof e==='number'?L[e]:typeof e[0]==='string'?e[0]:L.slice(e[0],e[1]+1).join('\n')).join('\n');if(S.length!==M.n)throw new Error('pkgL2C: rebuilt L2C Count Plan is '+S.length+', expected '+M.n);return new Function('$','__RF',"const REFP=new Proxy({},{get:(o,k)=>{const r=__RF();const x=r[k];return typeof x==='function'?x.bind(r):x;}});\n"+S+'\nreturn L2C;')($,()=>REFP);})($('Shared Library').params.jsCode);
const S=$('Citation Scan').first().json;let ow=[],lex=[];try{ow=$('L2 Words').all().map(i=>i.json).filter(r=>r&&r.book);}catch(e){ow=[];}try{lex=$('L2 Lexicon').all().map(i=>i.json).filter(r=>r&&r.strongs_number);}catch(e){lex=[];}
const read=new Set(ow.map(r=>r.book+' '+r.chapter+':'+r.verse));
function l2EnglishPass2024(tags,read){let kv=[];try{kv=$('Cited Verses').all().map(i=>i.json).filter(r=>r&&r.book&&typeof r.text==='string');}catch(e){kv=[];}
 const K={};for(const r of kv)K[r.book+' '+r.chapter+':'+r.verse]=String(r.text).replace(/\[[^\]]*:[^\]]*\]/g,' ').replace(/[\[\]]/g,'');
 return (tags||[]).map(t=>{if(!t||t.status!=='NOT COUNTED')return t;const seg=String(t.seg||'');const vs=(t.verses||[]).filter(k=>read.has(k)&&K[k]);if(!vs.length)return t;let ch=false;
  const ws=(t.words||[]).map(w=>{if(w.ok||w.kind!=='latin')return w;const lw=String(w.w).toLowerCase();if(!/^[a-z]{2,24}$/.test(lw))return w;
   if(!new RegExp('["“]'+lw+'["”]','i').test(seg))return w;const at=vs.filter(k=>new RegExp('\\b'+lw+'\\b','i').test(K[k]));if(!at.length)return w;
   ch=true;return {...w,ok:true,num:null,route:'KJV English word',in:at.join(', ')};});
  if(!ch)return t;const core=ws.some(w=>!w.root)?ws.filter(w=>!w.root):ws;
  if(core.every(w=>w.ok))return {...t,words:ws,status:'COUNTED',why:ws.map(w=>w.w+' = '+(w.route==='KJV English word'?'the KJV English word of '+w.in:(w.ok?w.num:'root, not in the cited verse'))).join(', ')};
  return {...t,words:ws,why:'not in the cited verse: '+core.filter(w=>!w.ok).map(w=>w.w).join(', ')+' (cited: '+(t.verses||[]).join(', ')+')'};});}
const __SPC=(tags,ow,lex)=>{try{const IX=L2C.index(ow,lex);const VO={active:/^[AQ]$/,passive:/^[POEN]$/,middle:/^[MDEN]$/};
 for(const t of tags||[]){if(!t||t.status==='IGNORED')continue;const seg=String(t.seg||'');const R=L2C.refsIn(seg).filter(k=>(IX.V[k]||[]).length);if(!R.length)continue;const out=[];
  const SN=seg.split(/(?<=[^.][.!?;]|[!?;])["”'’)\]]*\s+(?=["“'‘(*_\[]*[A-Za-z0-9\u00C0-\u024F])/);for(const sn of SN){const NM=[...sn.matchAll(/\b([GH])0*(\d{1,5})\b/g)];NM.forEach((m,j)=>{const n=m[1]+m[2];let tail=sn.slice(m.index+m[0].length,j+1<NM.length?NM[j+1].index:sn.length);const nx=tail.search(/[*_][^\s*_]|\b(?:and|while|whereas|but)\s+[*_]/);if(nx>=0)tail=tail.slice(0,nx);const OT=k=>(IX.V[k]||[]).some(r=>/^H/.test(r.strongs_number||''));const __cue=(tl,k)=>{const mm=k.match(/^(.+) (\d+):(\d+)$/);if(!mm)return false;const re=new RegExp(mm[1].replace(/\s+/g,'\\s+')+'\\.?\\s+'+mm[2]+':'+mm[3]+'(?!\\d)','g');for(const z of tl.matchAll(re)){const pre=tl.slice(Math.max(0,z.index-60),z.index);const post=tl.slice(z.index+z[0].length,z.index+z[0].length+3);if(/^\s*[-–]\s*\d/.test(post))continue;if(/\b(?:after|before|through|than|not|question\s+of|gives?|defines?|joins?|sign\s+of)\b[^.;]*$/i.test(pre))continue;if(/\b(?:in|at|stands\s+in|word\s+(?:of|in|at)|verb\s+(?:of|in|at)|same\s+\w+\s+as|shared\s+with|as\s+in)\s*$/i.test(pre)||/\b(?:in|at)\s+[^.;()]*\d:\d+\s*(?:,|\band)\s*$/i.test(pre)&&!/,\s*and\s*$/.test(pre))return true;}return false;};const CR=L2C.refsIn(tail).filter(k=>__cue(tail,k)&&(IX.V[k]||[]).length&&(OT(k)===(m[1]==='H')));if(!CR.length)return;const hit=CR.filter(k=>IX.V[k].some(r=>L2C.numOf(r.strongs_number)===n));
   for(const k of CR){if(hit.includes(k))continue;if(NM.some((o,jj)=>jj!==j&&(IX.V[k]||[]).some(r=>L2C.numOf(r.strongs_number)===o[1]+o[2])))continue;let there='';const __bf=sn.slice(0,m.index).toLowerCase();for(const w of (t.words||[]).slice().sort((a,b)=>__bf.lastIndexOf(String(b.w).toLowerCase())-__bf.lastIndexOf(String(a.w).toLowerCase()))){if(__bf.lastIndexOf(String(w.w).toLowerCase())<0)continue;if(w.kind==='strongs')continue;const mw=L2C.matchWord({w:w.w,kind:w.kind},IX.V[k],IX);if(mw.ok&&mw.num&&mw.num!==n){there=mw.num;break;}}
    out.push(n+' is named as standing in '+k+', which does not hold it'+(there?' ('+there+' stands there for that word)':'')+(hit.length?'; it stands in '+hit.join(', '):''));}});}
  const vo=[...new Set((seg.match(/\b(active|passive|middle)\b/gi)||[]).map(x=>x.toLowerCase()))];
  if(vo.length===1&&R.length===1){const ok=(t.words||[]).filter(w=>w.ok&&w.num&&/^G/.test(w.num));if(ok.length&&new Set(ok.map(w=>w.num)).size===1){const rows=(IX.V[R[0]]||[]).filter(r=>L2C.numOf(r.strongs_number)===ok[0].num);const vs=rows.map(r=>(String(r.morph||'').match(/^V-2?[PIFARL]([AMPDONEQX])/)||[])[1]).filter(Boolean);
   if(vs.length&&!vs.some(v=>VO[vo[0]].test(v)))out.push(ok.filter(w=>w.kind!=='strongs').concat(ok)[0].w+' ('+ok[0].num+') is called '+vo[0]+'; in '+R[0]+' its form is '+rows.map(r=>String(r.morph||'').split(' ')[0]).join(', '));}}
  if(out.length)t.place=out.slice(0,4);}}catch(e){}return tags;};  
const __E340=(()=>{let P;try{const n=$('L2 Gloss Plan');if(!n.isExecuted)return null;P=n.all().map(i=>i.json);}catch(e){return null;}if(!P.length||P[0].none)return null;  
 const meta=P[0].meta||{};let R=[];try{const n=$('L2 Gloss Read');if(n.isExecuted)R=n.all().map(i=>i.json);}catch(e){R=[];}
 const out={version:'340',ok:false,eng:[],cand:meta.cand||[],f406:{read:meta.n406||0,dropped:meta.d406||0}  ,blocked:[],not_kjv:[],no_answer:[],why:'',gloss:[]};
 try{const F=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z]/g,'');
  const tot=r=>{const h=(r&&r.headers)||{};const m=String(h['content-range']||h['Content-Range']||'').match(/\/(\d+)\s*$/);return m?+m[1]:null;};
  const good=r=>!!r&&!r.error&&(r.statusCode===200||r.statusCode===206)&&Array.isArray(r.body);
  const pr=P.map((p,i)=>({p,r:R.length===P.length?R[i]:null}));if(R.length!==P.length)out.why='the gloss read returned '+R.length+' of '+P.length+' items';
  const col=pr.filter(x=>x.p.k==='col');let TF=null,TN=null;
  if(col.length){const ts=col.map(x=>good(x.r)?tot(x.r):null);const rows=[].concat(...col.map(x=>good(x.r)?x.r.body:[]));const ids=new Set(rows.map(r=>r&&r.id));
   if(col.every(x=>good(x.r))&&ts[0]!=null&&ts.every(v=>v===ts[0])&&rows.length===ts[0]&&ids.size===rows.length){TF=new Set();TN=new Set();for(const r of rows){TF.add(F(r.transliteration));try{TN.add(L2C.norm(r.transliteration));}catch(e){}}}
   else out.why=(out.why?out.why+'; ':'')+'the transliteration column read is not complete ('+rows.length+' rows'+(ts[0]!=null?', count '+ts[0]:', no count')+')';}
  for(const w of out.cand){const x=pr.find(y=>y.p.k==='kjv'&&y.p.word===w);const kj=x&&good(x.r)?x.r.body.length>0:null;
   if(kj===null){out.no_answer.push(w);continue;}if(!kj){out.not_kjv.push(w);continue;}if(!TF){out.no_answer.push(w);continue;}
   let tn=false;try{tn=TN.has(L2C.norm(w));}catch(e){tn=true;}if(TF.has(F(w))||tn){out.blocked.push(w);continue;}out.eng.push(w);}
  out.ok=!!TF;
  const __PG382=(()=>{const o={};let P2=[],R2=[];try{const n=$('L2 Gloss Pages Plan');if(n.isExecuted)P2=n.all().map(i=>i.json);}catch(e){P2=[];}try{const n=$('L2 Gloss Pages Read');if(n.isExecuted)R2=n.all().map(i=>i.json);}catch(e){R2=[];}if(!P2.length||P2[0].none||R2.length!==P2.length)return o;const pg={};P2.forEach((p,i)=>{(pg[p.num]=pg[p.num]||[]).push({off:+p.offset,r:R2[i]});});for(const n of Object.keys(pg)){const L=pg[n].sort((a,b)=>a.off-b.off);if(L.every(x=>good(x.r)))o[n]=L.map(x=>x.r.body);}return o;})();  
  const REN={};for(const x of pr.filter(y=>y.p.k==='ren')){const n=x.p.num;if(!good(x.r)){REN[n]={why:'the read failed'};continue;}const tt=tot(x.r);const __b=x.r.body.concat(...(__PG382[n]||[]));  if(tt==null||__b.length!==tt){REN[n]={why:'the read holds '+__b.length+' of '+(tt==null?'an unknown number of':tt)+' rows ('+(__PG382[n]?(1+__PG382[n].length)+' pages of 1000':'limit 1000')+')'};continue;}
   const rows=__b.slice().sort((a,b)=>(a.book<b.book?-1:a.book>b.book?1:0)||(a.chapter-b.chapter)||(a.verse-b.verse)||(a.word_position-b.word_position));const W=new Set(),PH=new Set(),CT={};let run=[],prev=null;
   const flush=()=>{if(run.length>1)PH.add(run.join(' '));run=[];};for(const r of rows){const wd=String(r.kjv_word||'').toLowerCase().replace(/[^a-z' -]/g,'');if(!wd)continue;W.add(wd);CT[wd]=(CT[wd]||0)+1;const key=r.book+'|'+r.chapter+'|'+r.verse;if(prev&&prev.key===key&&r.word_position===prev.pos+1)run.push(wd);else{flush();run=[wd];}prev={key,pos:r.word_position};}flush();REN[n]={W,PH,CT};}
  const LG={};for(const r of lex||[]){const k=L2C.numOf(r&&r.strongs_number);if(k&&r.anchor_gloss)LG[k]=String(r.anchor_gloss).replace(/\s*\[source:[^\]]*\]\s*$/i,'').slice(0,160);}
  const forms=p=>{const o=new Set([p]);const ws=p.split(' ');const l=ws.pop();const pre=ws.length?ws.join(' ')+' ':'';for(const v of [l+'s',l+'es',l.replace(/y$/,'ies'),l.replace(/ies$/,'y'),l.replace(/es$/,''),l.replace(/s$/,''),/^.{2,}[^e]e$/.test(l)?l+'d':'',l+'ed',/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(l)?l+l.slice(-1)+'ed':'',l.replace(/y$/,'ied'),l.replace(/ied$/,'y'),/^.{3,}ed$/.test(l)?l.replace(/ed$/,''):'',/^.{2,}[^e]ed$/.test(l)?l.replace(/d$/,''):'',l.replace(/([^aeiou])\1ed$/,'$1')])if(v)o.add(pre+v);return [...o];};
  const FW=new Set('a an the of to in on at by for from with into upon unto out up down over under was were is are be been being he she it they him her his its their one oneself self also therefore and or as that which who whom whose this these those own not no'.split(' '));const SEEN=new Set();
  const LT={};for(const r of lex||[]){const k=L2C.numOf(r&&r.strongs_number);if(k&&r.transliteration)LT[k]=F(r.transliteration);}
  const lexHas=(n,cw)=>{const g=String(LG[n]||'').toLowerCase();return !!g&&cw.every(w=>new RegExp('\\b'+w.replace(/[^a-z']/g,'')+'\\b').test(g));};
  for(const g of meta.gloss||[]){const own=F(g.word);if((g.nums||[]).length>1){for(const part of g.parts){const k='R|'+g.nums.join(',')+'|'+part;if(SEEN.has(k))continue;SEEN.add(k);out.gloss.push({side:g.side,round:g.round,word:g.word,num:g.nums.join(' or '),part,status:'REVIEW',why:'the word maps to '+g.nums.join(' and ')+' in its verses'});}continue;}
   const n=g.nums[0];const R0=REN[n];for(const part of g.parts){const fp=F(part),fq=fp.replace(/^h[ae]/,'');if(fp===own||fq===own||(LT[n]&&(fp===LT[n]||fq===LT[n]))||(TF&&(TF.has(fp)||TF.has(fq))))continue;const cw=part.split(' ').filter(w=>w&&!FW.has(w));if(!cw.length)continue;const k=n+'|'+part;if(SEEN.has(k))continue;SEEN.add(k);
    if(!R0||!R0.W){out.gloss.push({side:g.side,round:g.round,word:g.word,num:n,part,status:'NO ANSWER',why:R0?R0.why:'not read'});continue;}
    const hit=forms(part).some(f=>f.includes(' ')?R0.PH.has(f):R0.W.has(f))||cw.some(w=>forms(w).some(f=>R0.W.has(f)));
    const st=hit?'FOUND':lexHas(n,cw)?'LEXICON WORDING':'NOT IN THE KJV RENDERINGS';out.gloss.push({side:g.side,round:g.round,word:g.word,num:n,part,status:st,kjv:[...R0.W].sort((a,b)=>((R0.CT||{})[b]||0)-((R0.CT||{})[a]||0)||(a<b?-1:a>b?1:0)).slice(0,24).concat(R0.W.size>24?['and '+(R0.W.size-24)+' more']:[]),...(!hit&&LG[n]?{lexicon:LG[n]}:{})});}}

  out.ren={};for(const n of Object.keys(REN)){const R0=REN[n];out.ren[n]=R0&&R0.W?{w:[...R0.W].sort((a,b)=>((R0.CT||{})[b]||0)-((R0.CT||{})[a]||0)||(a<b?-1:a>b?1:0)),ph:[...R0.PH],...(LT[n]?{lt:LT[n]}:{}),...(LG[n]?{lg:LG[n]}:{})}:{why:String(R0&&R0.why||'not read')};} /* ASK 533: the renderings read, for K-GLS (Library kl2gLines) */
 }catch(e){out.ok=false;out.eng=[];out.why=(out.why?out.why+'; ':'')+'error: '+String(e&&e.message||e).slice(0,160);}
 return out;})();
const tags=l2EnglishPass2024(L2C.check(S.l2_tags||[],ow,lex,[...read],__E340?{ok:__E340.ok,eng:__E340.eng}:null),read);__SPC(tags,ow,lex);
const claims=S.l2_claims||[];const wn={};for(const t of tags)for(const w of t.words||[])if(w.ok&&w.num)wn[L2C.norm(w.w)]=w.num;
const nums=claims.map(c=>c.subj||(c.word?wn[L2C.norm(c.word.w)]:null)).filter(Boolean);
const __GLOSS=(tags,lex)=>{try{const G={};for(const r of lex||[]){const k=L2C.numOf(r&&r.strongs_number);if(k&&r.anchor_gloss)G[k]=String(r.anchor_gloss);}
 const nz=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
 const STOP=new Set(['the','and','for','from','that','which','into','upon','unto','with','but','also','its','his','her','one','any','not','are','was','who','whom']);
 const QUAL=new Set(['specially','properly','figuratively','literally','implication','extension','generally','especially','usually','often','chiefly','apparently','perhaps','sometimes','primarily','originally']);
 const LEAD=/^\s*(?:(?:a|an|the)\s+)?(?:from|prolong|primary|conjunction|particle|prepos|adverb|middle|reduplicat|contract|compar|superl|feminine|masculine|neuter|derivative|variation|apparently|probably|perhaps|of\s+(?:uncertain|unknown|foreign|hebrew|chaldee|latin)|immediately|denominative|plural|diminutive)[^;]*;\s*/i;
 const defOf=g=>{let d=String(g).split(':--')[0];for(let i=0;i<4&&LEAD.test(d);i++)d=d.replace(LEAD,'');return d;};
 const cw=s=>nz(s).split(' ').filter(w=>w.length>2&&!STOP.has(w));const out=[],seen=new Set();
 for(const t of tags||[]){if(!t||t.status==='IGNORED')continue;const seg=String(t.seg||'');const ws=(t.words||[]).filter(w=>w&&w.ok&&w.num);if(!ws.length)continue;
  const pos=ws.map(w=>({num:L2C.numOf(w.num),w:w.w,at:Math.max(seg.indexOf(String(w.w)),0)}));
  const QQ=[...seg.matchAll(/["“]([^"”]{3,250})["”]/g)].map(m=>({q:m[1],at:m.index,end:m.index+m[0].length,numd:/\b[GH]\d+\b\)?\s*(?:[,:=]\s*)?(?:means|is|meaning)?\s*$/i.test(seg.slice(Math.max(0,m.index-30),m.index))&&!/\d+:\d+/.test(m[1]),n0:(seg.slice(Math.max(0,m.index-30),m.index).match(/\b([GH]\d+)\b\)?\s*(?:[,:=]\s*)?(?:means|is|meaning)?\s*$/i)||[])[1]||null}));
  const QP=[...seg.matchAll(/\(([^()]{6,200})\)/g)].filter(m=>!QQ.some(x=>m.index>=x.at&&m.index<x.end)&&!/["“”]/.test(m[1])&&!/\d+:\d+/.test(m[1])&&!/^\s*[GH]\d+\s*$/.test(m[1])&&!/^\s*[^\s,()]+\s*,\s*[GH]\d+\s*$/.test(m[1])  ).map(m=>({q:m[1].replace(/^[^,]*?\b[GH]\d+\b\s*,?\s*/,''),at:m.index,numd:/\b[GH]\d+\b/.test(m[1]),n0:(m[1].match(/\b([GH]\d+)\b/)||[])[1]||null}));
  for(const x of QQ.concat(QP)){const before=pos.filter(p=>p.at<=x.at);const p=before.length?before[before.length-1]:pos[0];const g=G[p.num];if(!g)continue;
   const qw=cw(x.q);if(!qw.length)continue;const gw=new Set(cw(g));
   const g2=x.numd&&x.n0?G[L2C.numOf(x.n0)]:null;
   if(x.numd&&g2&&!/^\s*(?:from\b|(?:active|passive|middle|aorist|perfect|imperfect|present|future|participle|infinitive|genitive|dative|accusative|nominative|plural|singular|feminine|masculine|neuter)\b\s*(?:voice|tense|form|case)?\s*$)/i.test(x.q)){const st=w=>w.length>4&&/(?:ches|shes|xes|sses)$/.test(w)?w.slice(0,-2):w.length>3&&/s$/.test(w)&&!/ss$/.test(w)?w.slice(0,-1):w;const FW=new Set(['has','have','had','been','being','those','these','this','who','whom','what','such','thing','things','one','ones','them','they','him','she','was','were','will','shall','would','should','may','might','can','could','own','very','more','most','some','here','there','is','be','as']);const IRR={found:'find',begat:'beget',begotten:'beget',known:'know',knew:'know',born:'bear',bare:'bear',given:'give',gave:'give',made:'make',said:'say',taken:'take',took:'take',came:'come',went:'go',sought:'seek',brought:'bring'};
    const gs=new Set(cw(defOf(g2)+' '+(String(g2).split(':--')[1]||'').replace(/\[source:[^\]]*\]/i,'')).map(st));  const has1=w=>{if(gs.has(w))return true;for(const e of gs){if(e.length>=4&&w.length>=4&&(w.startsWith(e)||e.startsWith(w)))return true;if(w.length>=5&&e.includes(w))return true;}return false;};const has=w0=>has1(st(w0))||(!!IRR[w0]&&has1(IRR[w0]));
    const add=[...new Set(qw.filter(w=>!FW.has(w)&&!QUAL.has(w)&&!has(w)))];
    if(add.length){const k=t.side+'|'+t.round+'|'+p.num+'|'+nz(x.q)+'|A';if(!seen.has(k)){seen.add(k);out.push({side:t.side,round:t.round,num:p.num,word:String(p.w||'').slice(0,40),quote:String(x.q).slice(0,200),status:'GLOSS ADDED',added:add.join(', ').slice(0,200),entry:String(g2).slice(0,200),num:L2C.numOf(x.n0)});}continue;}}
   if(qw.filter(w=>gw.has(w)).length/qw.length<0.6)continue;
   const qs=new Set(qw);const miss=[];for(const s of defOf(g).split(/[;,]/)){const c=cw(s).filter(w=>!QUAL.has(w));if(c.length&&!c.every(w=>qs.has(w)))miss.push(s.replace(/[()]/g,' ').replace(/\s+/g,' ').trim());}
   const list=/…|\.\.\./.test(x.q)||String(x.q).split(/[;,]/).filter(s=>cw(s).length).length>=2;
   const k=t.side+'|'+t.round+'|'+p.num+'|'+nz(x.q);if(seen.has(k))continue;seen.add(k);
   out.push({side:t.side,round:t.round,num:p.num,word:String(p.w||'').slice(0,40),quote:String(x.q).slice(0,200),status:!miss.length?'WHOLE':list?'GLOSS TRIMMED':'PART',missing:miss.join('; ').slice(0,300)});}}
 return out;}catch(e){return [];}};
const gloss=__GLOSS(tags,lex);
function __l2trial329(TAGS,RA,OW,LEX,KV){ 
 const out={version:'329 TRIAL',items:[],n:{checked:0,same:0,not_counted:0,pair:0,review:0}};
 try{const IX=L2C.index(OW||[],LEX||[]);const KJ={};for(const r of KV||[])if(r&&r.book)KJ[r.book+' '+r.chapter+':'+r.verse]=String(r.text||'').replace(/\[[^\]]*:[^\]]*\]/g,' ').replace(/[\[\]]/g,'');
  const TX={};for(const [s,rd,t] of RA||[])TX[rd]=String(t||'');
  const BK=/((?:[123] )?(?:Song of Solomon|[A-Z][a-z]+))\.?\s+(\d{1,3}):(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?/g;
  const keysOf=s=>{const o=[];try{for(const k of REFP.keys(String(s||''),{scoped:true,cap:40}))o.push(k.key);}catch(e){}return [...new Set(o)];};  
  const bare=(s,ctx)=>{const o=[];let unk=false;const S=String(s||'');for(const m of S.matchAll(/(?<![\w:.])(\d{1,3}):(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?(?![\d:])/g)){const pre=S.slice(Math.max(0,m.index-40),m.index);if(/((?:[123] )?(?:Song of Solomon|[A-Z][a-z]+))\.?\s+$/.test(pre))continue;
    const before=(ctx.par.slice(0,ctx.parAt)+S.slice(0,m.index));let bk=null;for(const x of before.matchAll(BK))bk=x[1];if(!bk)for(const x of ctx.sec.slice(0,ctx.secAt).matchAll(BK))bk=x[1];
    if(!bk){unk=true;continue;}const v1=+m[2],v2=+(m[3]||m[2]);for(let v=v1;v<=Math.min(v2,v1+40);v++){const k=L2C.refsIn(bk+' '+m[1]+':'+v)[0];if(k)o.push(k);else unk=true;}}return {keys:o,unk};};
  const PAIR={H2029:'H2030',H2030:'H2029'};const nt=k=>(IX.V[k]||[]).some(r=>/^G/.test(r.strongs_number||''));const holds=(k,n)=>(IX.V[k]||[]).some(r=>L2C.numOf(r.strongs_number)===n);
  const nz=s=>String(s||'').toLowerCase().replace(/[^a-z ]+/g,' ').replace(/\s+/g,' ').trim();
  for(const t of TAGS||[]){if(!t||t.status!=='COUNTED')continue;const T=TX[t.round];if(typeof T!=='string'||typeof t.at!=='number')continue;if(L2C.refsIn(t.seg).length)continue;  
   out.n.checked++;const i=t.at;const ls=T.lastIndexOf('\n',i-1)+1,le=(x=>x<0?T.length:x)(T.indexOf('\n',i));const line=T.slice(ls,le),before=T.slice(ls,i),after=T.slice(i+4,le);
   const pa=T.lastIndexOf('\n\n',i);const ps=pa<0?0:pa;const par=T.slice(ps,i);const blk=L2C.blockAt(T,i);const bi=T.indexOf(blk);const sec=bi>=0&&bi<=i?T.slice(bi,i):par;
   let mode='backward in its paragraph',unk=false;const fwd=[];const B={back:keysOf(par),pipe:[],foot:[],press:[],bare:[]};  
   const pm=after.match(/^[^|\n]*\|\s*\[L3\]\s*([^|\n]*)/);if(pm){  B.pipe=keysOf(pm[1].split(/\s--\s|\s—\s/)[0]);if(B.pipe.length)mode='pipe form';}  
   let L1K=[];{const j=before.lastIndexOf('[L1]');if(j>=0){const r1=before.slice(j+4).split(/\[L[1-4]\]/)[0];if(keysOf(r1).length>=2){L1K=keysOf(r1);B.foot=keysOf(line);mode='footing line';}}}  
   let PK=[];if(/--\s*MEANS\s*:/.test(before)){B.press=keysOf(before);PK=keysOf(before.split(/--\s*MEANS\s*:/)[0]);}  
   {const b1=bare(par,{par:'',parAt:0,sec,secAt:Math.max(0,sec.length-par.length)}),b2=bare(t.seg,{par,parAt:par.length,sec,secAt:sec.length});B.bare=b1.keys.concat(b2.keys);unk=b1.unk||b2.unk;}  
   let bound=[...new Set([].concat(B.back,B.pipe,B.foot,B.press,B.bare))];
   for(const m of after.matchAll(/\[L3\]([^\[\n]*)/g))fwd.push(...keysOf(m[1]));
   if(!bound.length){out.n.same++;continue;}  
   const rd=bound.filter(k=>(IX.V[k]||[]).length);const unread=bound.filter(k=>!rd.includes(k));  
   const cands=[].concat(...rd.map(k=>IX.V[k]));const ws=t.words||[];
   const okIn=w=>w.route==='KJV English word'?String(w.in||'').split(', ').some(k=>rd.includes(k)):L2C.matchWord({w:w.w,kind:w.kind},cands,IX).ok;
   const core=(ws.some(w=>!w.root)?ws.filter(w=>!w.root):ws).filter(w=>w.kind==='strongs');const bad=core.filter(w=>!okIn(w));  let pre=null;for(const w of core){const n=w.num||w.w;if(!/^[GH]\d/.test(String(n)))continue;const g=/^G/.test(n);const rk=k=>(IX.V[k]||[]).length>0;  
    if(PK.length){if(!PK.every(rk)){pre={w,n,cls:'NOT COUNTED',why:'the pressed verse '+PK.filter(k=>!rk(k)).join(', ')+' was not read this run, so its language cannot be told (R3)'};break;}
     if(PK.every(k=>nt(k)!==g)){pre={w,n,cls:'NOT COUNTED',why:'cross-language (operator ruling, 15 Nov 09:17 and 09:39 CST): '+n+' is '+(g?'Greek':'Hebrew')+' and the line presses '+PK.join(', ')+', '+(g?'Old':'New')+' Testament (R2)'};break;}}
    if(L1K.length>=2){if(!L1K.every(rk)){pre={w,n,cls:'NOT COUNTED',why:'the [L1] verse '+L1K.filter(k=>!rk(k)).join(', ')+' was not read this run, so its language cannot be told (R3)'};break;}
     if(L1K.some(k=>nt(k))&&L1K.some(k=>!nt(k))&&!L1K.filter(k=>nt(k)===g).some(k=>holds(k,n))){pre={w,n,cls:'NOT COUNTED',why:'mixed-testament footing line ([L1] '+L1K.join(', ')+'): '+n+' stands in no [L1] verse of its own language (R2b)'};break;}}}
   if(pre){out.n.not_counted++;out.items.push({side:t.side,round:t.round,at:t.at,seg:String(t.seg||'').slice(0,160),word:pre.w.w,num:pre.n,today:'COUNTED',trial:pre.cls,binding:mode,bound:rd,why:pre.why});continue;}
   if(!bad.length){out.n.same++;continue;}
   const holdSecX=n=>(t.verses||[]).filter(k=>n&&holds(k,n));const w0=bad[0];const n=w0.num||(w0.kind==='strongs'?w0.w:null);let cls,why;
   const uq=x=>String(x||'').replace(/["“][^"”]*["”]/g,' ');const holdSec=(t.verses||[]).filter(k=>n&&holds(k,n));const clause=before.split(/(?<=[.!?;])\s+/).pop()||'';
   if(n&&PAIR[n]&&rd.some(k=>holds(k,PAIR[n]))){cls='NUMBERING PAIR';why=n+' is tagged; '+rd.filter(k=>holds(k,PAIR[n])).join(', ')+' holds '+PAIR[n]+' (the fixed pair list holds only H2029/H2030)';}
   else if(unread.length){cls='NOT COUNTED';why=n+' is not in '+(rd.join(', ')||'any read verse')+'; the bound verse '+unread.join(', ')+' was not read this run, so its language and words cannot be told';}
   else if(n&&rd.length&&rd.every(k=>nt(k)!==/^G/.test(n))){cls='NOT COUNTED';why='cross-language (operator ruling, 15 Nov 09:17 and 09:39 CST): '+n+' is '+(/^G/.test(n)?'Greek':'Hebrew')+' and is tagged on '+rd.join(', ')+', '+(/^G/.test(n)?'Old':'New')+' Testament'+(holdSecX(n).length?'; it stands in '+holdSecX(n).join(', '):'');}
   else if(unk){cls='REVIEW';why='a bare chapter:verse whose book cannot be told';}
   else if(/\b(?:not|wrongly)\b/i.test(uq(t.seg))||(!/\bMEANS\b/.test(clause)&&/\b(?:not|wrongly)\b/i.test(uq(clause)))){cls='REVIEW';why='the tag or the clause before it says "not" or "wrongly" in its own words (quoted verse words, and a MEANS argument, are not read for this)';}
   else if([...(t.seg+' '+clause).matchAll(/["“]([^"”]{6,})["”]/g)].some(q=>holdSec.some(k=>KJ[k]&&nz(KJ[k]).includes(nz(q[1]))))){cls='REVIEW';why='the tag or the clause before it quotes words of a verse that holds '+n;}
   else{cls='NOT COUNTED';const cr=holdSec.filter(k=>fwd.includes(k)&&!rd.includes(k));why='not in '+rd.join(', ')+'; '+(holdSec.length?(cr.length?'stands only in the cross-reference '+cr.join(', ')+' after the tag':'stands only in '+holdSec.join(', ')):'stands in no verse of its section');}
   out.n[{'NOT COUNTED':'not_counted','NUMBERING PAIR':'pair','REVIEW':'review'}[cls]]++;
   out.items.push({side:t.side,round:t.round,at:t.at,seg:String(t.seg||'').slice(0,160),word:w0.w,num:n,today:'COUNTED',trial:cls,binding:mode,bound:rd,why});}
 }catch(e){out.error=String(e&&e.message||e).slice(0,200);}
 return out;}
const __L2T329=(()=>{try{let F=null;try{if($('Regrade Load').isExecuted)F=$('Regrade Load').first().json.f;}catch(e){F=null;}if(!F)F=$('Final Output').first().json;const RA=[['DEFENDER','CR1',F.cr1],['CHALLENGER','DR1',F.gr1],['DEFENDER','CR2',F.cr2],['CHALLENGER','DR2',F.gr2],['DEFENDER','CR3',F.cr3],['CHALLENGER','DR3',F.dr3],['DEFENDER','CR4',F.cr4],['CHALLENGER','DR4',F.dr4]].filter(x=>x[2]);let kv=[];try{kv=$('Cited Verses').all().map(i=>i.json).filter(r=>r&&r.book&&typeof r.text==='string');}catch(e){kv=[];}return __l2trial329(JSON.parse(JSON.stringify(tags)),RA,ow,lex,kv);}catch(e){return {version:'329 TRIAL',items:[],n:{checked:0,same:0,not_counted:0,pair:0,review:0},error:String(e&&e.message||e).slice(0,200)};}})();  
function __l2t405(RA,ST,ow,lex,dec){ 
 const out={version:'405 TRIAL',lines:[],changes:[],pairs:[],n:{lines:0,marks:0,changed:0,reworded:0,pair_fail:0,pair_pass:0}};
 try{const TW=s=>L2C.tagWords(String(s||''));const nz=s=>String(s||'').replace(/\s+/g,' ').trim();
  const NT=new Set('Matthew|Mark|Luke|John|Acts|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 Thessalonians|2 Thessalonians|1 Timothy|2 Timothy|Titus|Philemon|Hebrews|James|1 Peter|2 Peter|1 John|2 John|3 John|Jude|Revelation'.split('|'));
  const read=new Set(ow.map(r=>r.book+' '+r.chapter+':'+r.verse));const RW=[],SP=[];
  for(const [side,round,text] of RA){const t=String(text||'');const nl=[];const sp=[];
   for(const ln of t.split('\n')){const ms=[...ln.matchAll(/\[L([1-4])\]/g)];const l2=ms.filter(m=>m[1]==='2');
    if(!l2.length){nl.push(ln);continue;}const first=l2[0],last=l2[l2.length-1];const nx=ms.find(m=>m.index>last.index);
    const after=ln.slice(last.index+4,nx?nx.index:ln.length);const pv=ms.filter(m=>m.index<first.index&&m[1]!=='2').pop();const before=ln.slice(pv?pv.index+4:0,first.index);
    if(TW(after).length||!TW(before).length){for(const m of l2)sp.push(null);nl.push(ln);continue;}
    let s='',pos=0;for(const m of ms){if(m[1]!=='2'){s+=ln.slice(pos,m.index+4);pos=m.index+4;continue;}const span=ln.slice(pos,m.index);sp.push(span);s+='[L2] '+span+'\n';pos=m.index+4;}s+=ln.slice(pos);nl.push(s);
    out.n.lines++;out.n.marks+=l2.length;if(out.lines.length<20)out.lines.push({side,round,line:nz(ln).slice(0,200)});}
   RW.push([side,round,nl.join('\n')]);SP.push(...sp);}
  const T0=JSON.parse(JSON.stringify(ST||[])),T1=L2C.tags(RW);if(T0.length!==T1.length||T0.length!==SP.length)throw new Error('mark count differs ('+T0.length+', '+T1.length+', '+SP.length+')');
  const T2=T0.map((t,j)=>{if(SP[j]===null)return t;const r=T1[j];const widened=nz(r.seg)!==nz(SP[j]).slice(0,300);return {...r,verses:t.verses,apoc:t.apoc,words:widened?[]:r.words,t405:true};});
  const C0=L2C.check(JSON.parse(JSON.stringify(T0)),ow,lex,[...read],dec),C1=L2C.check(JSON.parse(JSON.stringify(T2)),ow,lex,[...read],dec);
  C1.forEach((t,j)=>{if(!T2[j].t405)return;const a=C0[j];if(a.status!==t.status||JSON.stringify((a.words||[]).map(w=>w.w))!==JSON.stringify((t.words||[]).map(w=>w.w))){if(a.status!==t.status)out.n.changed++;else out.n.reworded++;if(out.changes.length<40)out.changes.push({side:t.side,round:t.round,from:a.status,to:t.status,was:(a.words||[]).map(w=>w.w).join(', ').slice(0,120),now:(t.words||[]).map(w=>w.w).join(', ').slice(0,120)});}});
  const IX=L2C.index(ow,lex);const seen=new Set();
  for(const t of C1){if(!t||t.status==='IGNORED')continue;const seg=String(t.seg||'');
   for(const m of seg.matchAll(/(?:[*_]([^*_\s()\[\]]{1,40})[*_]|([A-Za-zÀ-ɏḀ-ỿʻʼ'’Ͱ-Ͽἀ-῿֐-׿-]{1,40}))\s*[\(\[]\s*([GH])0*(\d{1,5})\s*[\)\]]/g)){
    const word=m[1]||m[2];const num=m[3]+m[4];const k=t.side+'|'+t.round+'|'+word.toLowerCase()+'|'+num;if(seen.has(k))continue;seen.add(k);
    const own=(t.verses||[]).filter(v=>read.has(v)).filter(v=>NT.has(String(v).replace(/ \d+:\d+$/,''))===(m[3]==='G'));
    const rows=ow.filter(r=>own.includes(r.book+' '+r.chapter+':'+r.verse));if(!rows.length)continue;
    const kind=/[Ͱ-Ͽἀ-῿]/.test(word)?'greek':/[֐-׿]/.test(word)?'hebrew':'latin';
    const nr=rows.filter(r=>L2C.numOf(r.strongs_number)===num);const one=nr.length?L2C.matchWord({w:word,kind},nr,IX):{ok:false};
    if(one.ok||nr.length){out.n.pair_pass++;continue;}const ws=L2C.matchWord({w:word,kind},rows,IX);
    if(!ws.ok||!ws.num||ws.num===num){out.n.pair_pass++;continue;}out.n.pair_fail++;if(out.pairs.length<40)out.pairs.push({side:t.side,round:t.round,word,num,as:ws.num,verses:own.slice(0,6).join('; '),why:'the word stands as '+ws.num+'; '+num+' stands in none of these verses'});}}  
 }catch(e){out.error=String(e&&e.message||e).slice(0,200);}
 return out;}
const __L2T405=(()=>{try{let F=null;try{if($('Regrade Load').isExecuted)F=$('Regrade Load').first().json.f;}catch(e){F=null;}if(!F)F=$('Final Output').first().json;const RA=[['DEFENDER','CR1',F.cr1],['CHALLENGER','DR1',F.gr1],['DEFENDER','CR2',F.cr2],['CHALLENGER','DR2',F.gr2],['DEFENDER','CR3',F.cr3],['CHALLENGER','DR3',F.dr3],['DEFENDER','CR4',F.cr4],['CHALLENGER','DR4',F.dr4]].filter(x=>x[2]);return __l2t405(RA,S.l2_tags||[],ow,lex,__E340?{ok:__E340.ok,eng:__E340.eng}:null);}catch(e){return {version:'405 TRIAL',lines:[],changes:[],pairs:[],n:{lines:0,marks:0,changed:0,reworded:0,pair_fail:0,pair_pass:0},error:String(e&&e.message||e).slice(0,200)};}})();  
return [{json:{tags,claims,gloss,counts_url:L2C.countsUrl(nums),read:[...read],ow:ow.map(r=>({book:r.book,chapter:r.chapter,verse:r.verse,strongs_number:r.strongs_number,transliteration:r.transliteration,original_script:r.original_script,morph:r.morph})),lex:lex.map(r=>({strongs_number:r.strongs_number,original_script:r.original_script,transliteration:r.transliteration})),l2_trial:__L2T329,l2_t405:__L2T405,...(__E340?{e340:__E340}:{})}}];