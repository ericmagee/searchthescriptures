if(false){$('L2 Count Plan');}
const L2C=(T=>{const L=JSON.parse(T.slice(T.indexOf('\n/*LIB*/')+8,T.lastIndexOf('\n/*MAP*/')));const M=JSON.parse(T.slice(T.lastIndexOf('\n/*MAP*/')+8,T.lastIndexOf('\n/*END*/')))["L2C Count Plan"];if(!M)throw new Error('pkgL2C: the Shared Library holds no L2C Count Plan entry');const S=M.p.map(e=>typeof e==='number'?L[e]:typeof e[0]==='string'?e[0]:L.slice(e[0],e[1]+1).join('\n')).join('\n');if(S.length!==M.n)throw new Error('pkgL2C: rebuilt L2C Count Plan is '+S.length+', expected '+M.n);return new Function('$','__RF',"const REFP=new Proxy({},{get:(o,k)=>{const r=__RF();const x=r[k];return typeof x==='function'?x.bind(r):x;}});\n"+S+'\nreturn L2C;')($,()=>REFP);})($('Shared Library').params.jsCode);
 
const S=$('Citation Scan').first().json;let ow=[],lex=[];try{ow=$('L2 Words').all().map(i=>i.json).filter(r=>r&&r.book);}catch(e){ow=[];}try{lex=$('L2 Lexicon').all().map(i=>i.json).filter(r=>r&&r.strongs_number);}catch(e){lex=[];}
const read=new Set(ow.map(r=>r.book+' '+r.chapter+':'+r.verse));const SB='https://bhffmkginddovmdcpnty.supabase.co/rest/v1/';
const GLOSS_CAP=250,NUM_CAP=100;const __G340=(()=>{try{const T0=L2C.check(S.l2_tags||[],ow,lex,[...read],null);const IX=L2C.index(ow,lex);
 const cand=new Set();for(const t of T0){if(!t||(t.status!=='NOT COUNTED'&&t.status!=='UNVERIFIABLE'))continue;const ws=t.words||[];const c=ws.filter(w=>!w.ok&&w.kind==='latin'&&/^[A-Za-z]+$/.test(w.w));if(c.length&&c.length<ws.length)c.forEach(w=>cand.add(w.w.toLowerCase()));}
 const GR=/\b(?:active|passive|middle|aorist|perfect|imperfect|present|future|participle|infinitive|genitive|dative|accusative|nominative|vocative|singular|plural|feminine|masculine|neuter|verb|noun|adjective|adverb|preposition|conjunction|article|particle|pronoun|literally|lit|cf|see|from|root|strongs?|hebrew|greek|aramaic|word|form|tense|stem|qal|niphal|piel|pual|hiphil|hophal|hithpael|lxx|tr|margin|literal|figurative|sense|marking|source|kai)\b/i;
 const gl=[],seen=new Set();const gl406=[],seen406=new Set();  
 const Q406=/^\s*[,:=]?\s*(?:(?:meaning|means|i\.e\.)\s*[,:]?\s*)?["“]([^"”]{2,200})["”]/i;
 for(const t of T0){if(!t||t.status==='IGNORED')continue;const seg=String(t.seg||'');const cands=[].concat(...(t.verses||[]).filter(k=>read.has(k)).map(k=>IX.V[k]||[]));
  for(const m of seg.matchAll(/(\b[GH]0*\d{1,5}\b|[A-Za-zÀ-ɏḀ-ỿʻʼ][A-Za-zÀ-ɏḀ-ỿʻʼ'’-]{1,39})[*_]*\s*\(([^()]{2,160})\)/g)){
   const left=m[1];let body=m[2];let nums=[];const sn=left.match(/^([GH])0*(\d{1,5})$/);const b0=body.match(/^\s*([GH])0*(\d{1,5})\b\s*[,;:]?\s*/);
   let f406=false;if(b0){nums=[b0[1]+b0[2]];body=body.slice(b0[0].length);if(!body.trim()){const q=seg.slice(m.index+m[0].length).match(Q406);if(q){body=q[1].replace(/[()]/g,' ');f406=true;}}}
   else if(sn)nums=[sn[1]+sn[2]];
   else{const lw=left.toLowerCase();const w=(t.words||[]).find(x=>x.ok&&x.num&&x.kind!=='strongs'&&String(x.w).toLowerCase()===lw);if(!w)continue;
    const byN={};for(const r of cands){const n=L2C.numOf(r.strongs_number);if(n)(byN[n]=byN[n]||[]).push(r);}const all=new Set();for(const n of Object.keys(byN)){const mm=L2C.matchWord({w:w.w,kind:w.kind},byN[n],IX);if(mm.ok&&mm.num)all.add(mm.num);}nums=all.size?[...all]:[w.num];}
   const parts=[...new Set(body.split(/[,;\/]|\s+or\s+/).map(p=>p.replace(/["“”‘’*_]/g,'').replace(/\s+/g,' ').trim().toLowerCase().replace(/^(?:a|an|the|to)\s+(?=\S)/,'')).filter(p=>p&&/^[a-z][a-z' -]*[a-z]$|^[a-z]$/.test(p)&&p.split(' ').length<=4&&!GR.test(p)))];
   const FW=/^(?:a|an|the|of|to|in|on|at|by|for|from|with|into|upon|unto|out|up|down|over|under|was|were|is|are|be|been|being|he|she|it|they|him|her|his|its|their|one|oneself|self|also|therefore|and|or|as|that|which|who|whom|whose|this|these|those|own|not|no)$/;const P2=parts.filter(p=>p.split(' ').some(w=>!FW.test(w)));parts.length=0;parts.push(...P2);
   if(!parts.length||!nums.length)continue;const k=t.side+'|'+t.round+'|'+nums.join(',')+'|'+parts.join(',');const SN=f406?seen406:seen;if(SN.has(k))continue;SN.add(k);
   (f406?gl406:gl).push({side:t.side,round:t.round,word:left,nums,parts,seg:seg.slice(Math.max(0,m.index-20),m.index+m[0].length+10).slice(0,200),...(f406?{k}:{})});}
  for(const m of seg.matchAll(/([A-Za-zÀ-ɏḀ-ỿʻʼ][A-Za-zÀ-ɏḀ-ỿʻʼ'’-]{1,39})[*_]*\s+([GH])0*(\d{1,5})\b[*_]*(?=\s*[,:=]?\s*(?:(?:meaning|means|i\.e\.)\s*[,:]?\s*)?["“])/g)){  
   const q=seg.slice(m.index+m[0].length).match(Q406);if(!q)continue;const left=m[1];const nums=[m[2]+m[3]];
   const parts=[...new Set(q[1].replace(/[()]/g,' ').split(/[,;\/]|\s+or\s+/).map(p=>p.replace(/["“”‘’*_]/g,'').replace(/\s+/g,' ').trim().toLowerCase().replace(/^(?:a|an|the|to)\s+(?=\S)/,'')).filter(p=>p&&/^[a-z][a-z' -]*[a-z]$|^[a-z]$/.test(p)&&p.split(' ').length<=4&&!GR.test(p)))];
   const FW=/^(?:a|an|the|of|to|in|on|at|by|for|from|with|into|upon|unto|out|up|down|over|under|was|were|is|are|be|been|being|he|she|it|they|him|her|his|its|their|one|oneself|self|also|therefore|and|or|as|that|which|who|whom|whose|this|these|those|own|not|no)$/;const P2=parts.filter(p=>p.split(' ').some(w=>!FW.test(w)));
   if(!P2.length)continue;const k=t.side+'|'+t.round+'|'+nums.join(',')+'|'+P2.join(',');if(seen406.has(k))continue;seen406.add(k);
   gl406.push({side:t.side,round:t.round,word:left,nums,parts:P2,seg:seg.slice(Math.max(0,m.index-20),m.index+m[0].length+q[0].length+10).slice(0,200),k});}}
 const G=gl.slice(0,GLOSS_CAP);let a406=0,d406=0;for(const g of gl406){if(seen.has(g.k))continue;const {k,...g2}=g;const N=[...new Set(G.concat([g2]).flatMap(x=>x.nums))].slice(0,NUM_CAP);if(G.length<GLOSS_CAP&&g2.nums.every(n=>N.includes(n))){G.push(g2);a406++;}else d406++;}  
 return {cand:[...cand].slice(0,40),gloss:G,n406:a406,d406};}catch(e){return {cand:[],gloss:[],error:String(e&&e.message||e).slice(0,200)};}})();
const __U340=[];
if(__G340.cand.length){for(let o=0;o<15000;o+=1000)__U340.push({k:'col',url:SB+'lexicon_words?select=id,transliteration&order=id&offset='+o+'&limit=1000',prefer:'count=exact'});
 for(const w of __G340.cand)__U340.push({k:'kjv',word:w,url:SB+'kjv_word_map?select=kjv_word&kjv_word=in.('+w+','+w[0].toUpperCase()+w.slice(1)+')&limit=1',prefer:''});}
for(const n of [...new Set(__G340.gloss.flatMap(g=>g.nums))].slice(0,NUM_CAP))__U340.push({k:'ren',num:n,url:SB+'kjv_word_map?select=kjv_word,book,chapter,verse,word_position&strongs_number=eq.'+n+'&order=id&limit=1000',prefer:'count=exact'}  );
if(!__U340.length)return [{json:{none:true,...(__G340.error?{error:__G340.error}:{})}}];
__U340[0].meta=__G340;return __U340.map(j=>({json:j}));