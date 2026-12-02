# Revision 18 (REV18-44109) — Verbatim Diffs (`s1_verbatim_diffs`)

- **Base Main:** `live_snapshots/wf_main_rev17_readback.json` (`versionId=5ad08982-98b2-4da4-a6bd-550d18dff381`, `lib_sha16=81025431c60b1568`)
- **Base Child:** `live_snapshots/wf_child_rev14_readback.json` (`versionId=d5608c72-db3c-4487-affa-ec6ee9481b86`)
- **Candidate Main:** `candidate/rev18/wf_main_rev18_candidate.json` (`lib_sha16=e8d7ac54731b8f60`, `map_sha16_engine=5fdbc54143d9519b`)
- **Candidate Child:** `candidate/rev18/wf_child_rev18_candidate.json` (`child_changed=false`)

## Patch Operations (62)

### `G2-624` (`lib LIB[624]`)
```diff
- function krulText(text){let T=String(text||'');let J=null;const s=T.trim();if(s[0]==='{'){const i=s.lastIndexOf('}');try{J=JSON.parse(s.slice(0,i+1));if(J&&typeof J.reasoning==='string')T=J.reasoning;}catch(e){J=null;}}return {T:T.replace(/\n\n\[AUDIT v[\s\S]*$/,''),J};}
+ function krulText(text){const raw=String(text||'');const s=raw.trim().replace(/^```(?:json)?\s*|\s*```$/g,'');let J=null,jEnd=-1;if(s[0]==='{'){let d=0,q=false,e=false;for(let k=0;k<s.length;k++){const c=s[k];if(e){e=false;continue;}if(c==='\\'&&q){e=true;continue;}if(c==='"'){q=!q;continue;}if(!q){if(c==='{')d++;else if(c==='}'&&--d===0){jEnd=k;break;}}}const slice=jEnd>0?s.slice(0,jEnd+1):(s.lastIndexOf('}')>0?s.slice(0,s.lastIndexOf('}')+1):'');if(slice){try{J=JSON.parse(slice);}catch(err){J=null;}}}const src=J?s.slice(0,jEnd>0?jEnd+1:s.lastIndexOf('}')+1):raw;let T=typeof cureUnwrap==='function'?String(cureUnwrap(src)||''):raw;if(J&&T===src&&typeof J.reasoning==='string')T=J.reasoning;return {T:T.replace(/\n\n\[AUDIT v[\s\S]*$/,''),J};}
```

### `G2-MAP-Panel_Payloads` (`map_insert MAP[Panel Payloads]`)
- `before_entry`: `[622,624]`, `entries`: `[[903,905]]`

### `G2-MAP-Extract_Independent_Verdict` (`map_insert MAP[Extract Independent Verdict]`)
- `before_entry`: `[622,624]`, `entries`: `[[903,905]]`

### `G2-MAP-Alternate_Payloads` (`map_insert MAP[Alternate Payloads]`)
- `before_entry`: `[622,624]`, `entries`: `[[903,905]]`

### `G2-MAP-R2_Alternate_Payloads` (`map_insert MAP[R2 Alternate Payloads]`)
- `before_entry`: `[622,624]`, `entries`: `[[903,905]]`

### `18A-1776` (`lib LIB[1776]`)
```diff
- function gateForced2024(x,a,ctx){if(!a||x.kind!=='RULE K-G4')return null;const lk=String(x.key||'').split('|')[3]||'';if(!lk)return null;
+ function gateForcedSegs2024(arr){const re=/^FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i;const out=[];for(const raw of (arr||[])){const s=String(raw||'').replace(/\\+"/g,'"').replace(/[*_`]+/g,'').trim();if(!s)continue;if(ri4IsF2024(s,re)){out.push(s);continue;}let q=false,qc=0,sq=false,sc=0;for(let i=0;i<s.length;i++){const ch=s[i];if(ch==='\n'){q=false;qc=0;sq=false;sc=0;continue;}if(ch==='"')q=!q;else if(ch==='\u201c')qc++;else if(ch==='\u201d'){if(qc>0)qc--;}else if(ch==="'"&&(!sq?(!i||!/[A-Za-z0-9]/.test(s[i-1])):!(i>0&&i+1<s.length&&/[A-Za-z0-9]/.test(s[i-1])&&/[A-Za-z0-9]/.test(s[i+1]))))sq=!sq;else if(ch==='\u2018')sc++;else if(ch==='\u2019'&&!(i>0&&i+1<s.length&&/[A-Za-z0-9]/.test(s[i-1])&&/[A-Za-z0-9]/.test(s[i+1]))){if(sc>0)sc--;}else if(!q&&qc===0&&!sq&&sc===0&&(ch==='f'||ch==='F')&&i>0&&/(?:\n[ \t]*|\.[ \t]+)$/.test(s.slice(Math.max(0,i-16),i))){const nl=s.indexOf('\n',i);const c=(nl>=0?s.slice(i,nl):s.slice(i)).trim();if(re.test(c)&&ri4IsF2024(c,re)){out.push(c);if(nl<0)break;}}}}return out;}
+ function gateForced2024(x,a,ctx){if(!a||x.kind!=='RULE K-G4')return null;const lk=String(x.key||'').split('|')[3]||'';if(!lk)return null;
```

### `18A-1777` (`lib LIB[1777]`)
```diff
- const segs=[a.to,a.why,a.fz].concat(String(a.line||'').split('||')).map(s=>String(s||'').replace(/\\+"/g,'"').replace(/[*_`]+/g,'').trim()).filter(s=>ri4IsF2024(s,/^FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i));
+ const segs=gateForcedSegs2024([a.to,a.why,a.fz].concat(String(a.line||'').split('||')));
```

### `18B-1854` (`lib LIB[1854]`)
```diff
- const ground=l=>String(l||'').replace(/\\+"/g,'"').replace(/--\s*ANSWER\s*\[[^\]]*\]\s*:[\s\S]*?(?=--\s*(?:MEETS(?!\s*:)|MISSES(?!\s*:)|FAILS(?!\s*:)|GROUND)\b|$)/gi,' ').replace(/--\s*ANSWER\s*:[\s\S]*?(?=--\s*(?:MEETS(?!\s*:)|MISSES(?!\s*:)|FAILS(?!\s*:)|GROUND)\b|$)/gi,' ').replace(/--\s*DECIDES\b[\s\S]*?(?=--\s*GROUND\s*:|$)/i,' ');
+ const ground=l=>String(l||'').replace(/\\+"/g,'"').replace(/--\s*MEANS\s*\[[^\]]*\]\s*:[\s\S]*?(?=\s*--|$)/gi,' ').replace(/--\s*MEANS\s*:[\s\S]*?(?=\s*--|$)/gi,' ').replace(/--\s*ANSWER\s*\[[^\]]*\]\s*:[\s\S]*?(?=--\s*(?:MEETS(?!\s*:)|MISSES(?!\s*:)|FAILS(?!\s*:)|GROUND)\b|$)/gi,' ').replace(/--\s*ANSWER\s*:[\s\S]*?(?=--\s*(?:MEETS(?!\s*:)|MISSES(?!\s*:)|FAILS(?!\s*:)|GROUND)\b|$)/gi,' ').replace(/--\s*DECIDES\b[\s\S]*?(?=--\s*GROUND\s*:|$)/i,' ');
```

### `18C-2407` (`lib LIB[2407]`)
```diff
- const res={alt:a,ok:false,why:null,body:null,summary:null,drv:[]};
+ const res={alt:a,run_token:TOK,ok:false,why:null,body:null,summary:null,drv:[]};
```

### `18C-3332` (`lib LIB[3332]`)
```diff
- const PP=$('Panel Payloads').first().json;
+ const PP=$('Panel Payloads').first().json;const __rt=(PP&&PP.run_token)||(()=>{try{return $('Init Seats').first().json.run_token||null;}catch(e){return null;}})();
```

### `18C-3339` (`lib LIB[3339]`)
```diff
- return [{json:{cure:{who:'panel',idx:i,seat:s.seat,fam:jd.fam,jidx,model:jd.api_model,items,broken:cureBroken(wt),rounds:cureRounds(jd.body),body:cureBody(jd.fam,jd.body,answer,cureAsk(items,cureBroken(wt))+POSTURE.quote(items,jd.posture))}}}];
+ const __rt0=__rt||(P&&P.run_token)||null;return [{json:{...(__rt0?{run_token:__rt0}:{}),cure:{...(__rt0?{run_token:__rt0}:{}),who:'panel',idx:i,seat:s.seat,fam:jd.fam,jidx,model:jd.api_model,items,broken:cureBroken(wt),rounds:cureRounds(jd.body),body:cureBody(jd.fam,jd.body,answer,cureAsk(items,cureBroken(wt))+POSTURE.quote(items,jd.posture))}}}];
```

### `18C-3344` (`lib LIB[3344]`)
```diff
- const __afam=a.fam||'openrouter';const __ajidx=CURE_FAMS.indexOf(__afam)>=0?CURE_FAMS.indexOf(__afam):5;out.push({json:{cure:{who:'alternate',k,idx:a.idx,seat:a.seat,fam:__afam,jidx:__ajidx,model:a.api_model,items:r.drv,broken:cureBroken(wt),rounds:cureRounds(a.body),body:cureBody(__afam,a.body,answer,cureAsk(r.drv,cureBroken(wt))+POSTURE.quote(r.drv,a.posture))}}});
+ const __afam=a.fam||'openrouter';const __ajidx=CURE_FAMS.indexOf(__afam)>=0?CURE_FAMS.indexOf(__afam):5;const __art=r.run_token||a.run_token||(String((a&&a.body&&a.body.prompt_cache_key)||'').split(':')[0]||null);out.push({json:{...(__art?{run_token:__art}:{}),cure:{...(__art?{run_token:__art}:{}),who:'alternate',k,idx:a.idx,seat:a.seat,fam:__afam,jidx:__ajidx,model:a.api_model,items:r.drv,broken:cureBroken(wt),rounds:cureRounds(a.body),body:cureBody(__afam,a.body,answer,cureAsk(r.drv,cureBroken(wt))+POSTURE.quote(r.drv,a.posture))}}});
```

### `G1-2495` (`lib LIB[2495]`)
```diff
-  function cure(it,a){const p=it.b7||{};if(!a||a.ans==='NO ANSWER')return R(false,'no answer to the send-back');
+  function chkTo(p,rawTo){const to=String(rawTo||'').replace(/\\+"/g,'"').replace(/[*_`]+/g,'').trim().replace(/^(?:[-\u2022>]\s*|\d+[.)]\s+)/,'');const h=to.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:(.*)$/i);if(h){const sd=/^CHALLENGER/i.test(h[1])?'CHALLENGER':'DEFENDER';if(sd!==p.side)return {ok:false,kind:'CL',why:'the CHANGE TO is the other side\'s CONCEDED LINKS line'};const still=h[2].split(/(?=\bpremises?\s+\d+)/i).some(s=>{const m=s.match(/^premises?\s+(\d+)/i);return m&&+m[1]===+p.n&&/\bUNEXHIBITED\b/i.test(s);});return {ok:!still,kind:'CL',why:still?'the CHANGE TO still counts premise '+p.n+' UNEXHIBITED':'the CHANGE TO no longer counts premise '+p.n+' UNEXHIBITED'};}const m=to.match(/^ANSWER CHECK:\s*(.+?)\s*--\s*\[\s*([CD])R(?:\d(?:\s*[;,]\s*(?:CR|DR)\d)*)?/);if(m){const on=[...refs(m[1])].some(r=>(p.refs||[]).includes(r));const g=[...to.matchAll(/--\s*(MEETS|MISSES|FAILS)\b/g)].map(x=>x[1].toUpperCase()).pop();if(!on)return {ok:false,kind:'AC',why:'the CHANGE TO is an ANSWER CHECK on another verse than '+(p.verses||'the one sent')};if(String(p.round||'')[0]!==m[2].toUpperCase())return {ok:false,kind:'AC',why:'the CHANGE TO grades the other side\'s answer'};return {ok:g==='MISSES'||g==='FAILS',kind:'AC',why:'the CHANGE TO grades the answer '+(g||'with no grade')};}return {ok:false,kind:null,why:'the CHANGE TO is neither the CONCEDED LINKS line nor an ANSWER CHECK line on '+(p.verses||'the verse')};}
+  const chKey=rawTo=>{const to=String(rawTo||'').replace(/\\+"/g,'"').replace(/[*_`]+/g,'').trim().replace(/^(?:[-\u2022>]\s*|\d+[.)]\s+)/,'');const h=to.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:/i);if(h)return 'CL|'+(/^CHALLENGER/i.test(h[1])?'C':'D');const m=to.match(/^ANSWER CHECK:\s*(.+?)\s*--\s*\[\s*((?:CR|DR)[1-4])/i);if(m){const rs=[...refs(m[1])].sort().join(',');return rs?'AC|'+rs+'|'+m[2].toUpperCase():null;}return null;};
+  function cure(it,a,others){const p=it.b7||{};if(!a||a.ans==='NO ANSWER')return R(false,'no answer to the send-back');
```

### `G1-2496` (`lib LIB[2496]`)
```diff
-   if(a.ans==='KEEP'){const q1=six(a.why,p.entry||''),q2=(p.means||[]).map(m=>six(a.why,m)).find(Boolean);
+   let __failWhy=null;if(a.ans==='KEEP'){const q1=six(a.why,p.entry||''),q2=(p.means||[]).map(m=>six(a.why,m)).find(Boolean);
```

### `G1-2497` (`lib LIB[2497]`)
```diff
-    return R(!!(q1&&q2),q1&&q2?'KEEP quoting the premise ("'+q1+'") and the press MEANS ("'+q2+'")':'KEEP whose sentence does not quote both 6 words in a row of the premise entry and 6 words in a row of a MEANS'+(q1?' (premise quoted, no MEANS)':q2?' (MEANS quoted, no premise)':''));}
+    if(q1&&q2)return R(true,'KEEP quoting the premise ("'+q1+'") and the press MEANS ("'+q2+'")');__failWhy='KEEP whose sentence does not quote both 6 words in a row of the premise entry and 6 words in a row of a MEANS'+(q1?' (premise quoted, no MEANS)':q2?' (MEANS quoted, no premise)':'');}
```

### `G1-2498` (`lib LIB[2498]`)
```diff
-   const to=String(a.to||'').replace(/\\+"/g,'"').replace(/[*_`]+/g,'').trim().replace(/^(?:[-•>]\s*|\d+[.)]\s+)/,'');
+   if(a.ans==='CHANGE'){const c=chkTo(p,a.to);if(c.ok)return R(true,c.why);__failWhy=c.why;}
```

### `G1-2499` (`lib LIB[2499]`)
```diff
-   const h=to.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:(.*)$/i);
+   if(Array.isArray(others)&&others.length){const __me=it.sid||it.gid||'self';const __ord=x=>{const m=String((x&&x.sid)||'').match(/(\d+)/);return m?+m[1]:1e9;};const eff=new Map();const seq=(a.ans==='CHANGE'&&a.to?[{sid:__me,to:a.to}]:[]).concat(others).slice().sort((x,y)=>__ord(x)-__ord(y));for(const o of seq){if(!o||!o.to)continue;const k=chKey(o.to);if(k)eff.set(k,o);}for(const o of eff.values()){if(o.sid===__me)continue;const c=chkTo(p,o.to);if(c.ok)return R(true,'cured by same-reply change '+(o.sid||'')+': '+c.why);}}
```

### `G1-del-2500` (`lib LIB[2500]`)
```diff
-   if(h){const sd=/^CHALLENGER/i.test(h[1])?'CHALLENGER':'DEFENDER';if(sd!==p.side)return R(false,'the CHANGE TO is the other side\'s CONCEDED LINKS line');
+ 
```

### `G1-del-2501` (`lib LIB[2501]`)
```diff
-    const still=h[2].split(/(?=\bpremises?\s+\d+)/i).some(s=>{const m=s.match(/^premises?\s+(\d+)/i);return m&&+m[1]===+p.n&&/\bUNEXHIBITED\b/i.test(s);});
+ 
```

### `G1-del-2502` (`lib LIB[2502]`)
```diff
-    return R(!still,still?'the CHANGE TO still counts premise '+p.n+' UNEXHIBITED':'the CHANGE TO no longer counts premise '+p.n+' UNEXHIBITED');}
+ 
```

### `G1-del-2503` (`lib LIB[2503]`)
```diff
-   const m=to.match(/^ANSWER CHECK:\s*(.+?)\s*--\s*\[\s*([CD])R/);
+ 
```

### `G1-del-2504` (`lib LIB[2504]`)
```diff
-   if(m){const on=[...refs(m[1])].some(r=>(p.refs||[]).includes(r));const g=[...to.matchAll(/--\s*(MEETS|MISSES|FAILS)\b/g)].map(x=>x[1]).pop();
+ 
```

### `G1-del-2505` (`lib LIB[2505]`)
```diff
-    if(!on)return R(false,'the CHANGE TO is an ANSWER CHECK on another verse than '+(p.verses||'the one sent'));if(String(p.round||'')[0]!==m[2])return R(false,'the CHANGE TO grades the other side\'s answer');
+ 
```

### `G1-del-2506` (`lib LIB[2506]`)
```diff
-    return R(g==='MISSES'||g==='FAILS','the CHANGE TO grades the answer '+(g||'with no grade'));}
+ 
```

### `G1-2507` (`lib LIB[2507]`)
```diff
-   return R(false,'the CHANGE TO is neither the CONCEDED LINKS line nor an ANSWER CHECK line on '+(p.verses||'the verse'));}
+   return R(false,__failWhy||('the CHANGE TO is neither the CONCEDED LINKS line nor an ANSWER CHECK line on '+(p.verses||'the verse')));} /* pkgG1 */
```

### `18D-2508` (`lib LIB[2508]`)
```diff
-  return {LIVE,cure};})();
+   const __AC=/^ANSWER CHECK:\s*(.+?)\s*--\s*\[((?:CR|DR)[1-4](?:\s*[;,]\s*(?:CR|DR)[1-4])*)(?:\s*[;,][^\]\n]*)?\]\s*--\s*MEANS:\s*["'\u201c\u2018]([\s\S]*?)["'\u201d\u2019]\s*--\s*ANSWER:\s*["'\u201c\u2018]([\s\S]*)["'\u201d\u2019]\s*--\s*(MEETS|MISSES|FAILS)\b/i;
+   const entryFor=(R,sd,n)=>{const lastAfter=(t,re)=>{t=String(t||'');let i=-1;for(const m of t.matchAll(re))i=m.index;return i<0?'':t.slice(i);};const txt=sd==='D'?lastAfter(R&&R.DR2,/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi):lastAfter(R&&R.CR3,/CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi);if(!txt)return null;const parts=txt.split(/\n(?=\s*(?:\*\*)?\s*\d{1,2}[.)]\s)/);for(const p of parts){const m=p.match(/^\s*(?:\*\*)?\s*(\d{1,2})[.)]\s/);if(m&&+m[1]===n)return p.trim();}return null;};
+   const parseAc=(a,ri11)=>{if(typeof ri11==='function'){const r=ri11(a);if(r&&r.f&&r.f.rounds&&r.f.rounds.length){const am=String(a).match(__AC);return {v:r.f.verse,rl:r.f.rounds[0][0].toUpperCase(),g:/^(MEETS|MISSES|FAILS)$/.test(r.f.grade)?r.f.grade:null,m:am?am[3]:((String(a).match(/MEANS\s*:\s*["'\u201c\u2018]([^"'\u201d\u2019]*)/i)||[])[1]||'')};}}if(typeof __acRead==='function'){const r=__acRead(a);if(r&&Array.isArray(r.rounds)&&r.rounds.length&&r.verse){const gg=[...String(a).matchAll(/--\s*(MEETS|MISSES|FAILS)\b/g)];return {v:r.verse,rl:String(r.rounds[0])[0].toUpperCase(),g:gg.length?gg[gg.length-1][1].toUpperCase():(r.grade||null),m:r.means||''};}}const m=String(a).match(/^ANSWER CHECK:\s*(.+?)\s*--\s*\[\s*([CD])R/);if(!m)return null;const am=String(a).match(__AC);const gg=[...String(a).matchAll(/--\s*(MEETS|MISSES|FAILS)\b/g)];return {v:m[1],rl:m[2].toUpperCase(),g:am?am[5].toUpperCase():(gg.length?gg[gg.length-1][1].toUpperCase():null),m:am?am[3]:((String(a).match(/MEANS\s*:\s*["'\u201c\u2018]([^"'\u201d\u2019]*)/i)||[])[1]||'')};};
+   function scan(T,R,opts){const ri11=opts&&opts.ri11;const ls=String(T||'').split('\n').map(l0=>l0.replace(/^[\s*\u2022\-]+/,'').replace(/[*_`]+/g,'')).filter(l=>l&&!/^\[(?:AUDIT|EXTRACTOR)\b/.test(l));const acs=ls.filter(l=>/^ANSWER CHECK:/.test(l)).map(a=>({a,p:parseAc(a,ri11)})).filter(x=>x.p);const out=[];const seen=new Set();
+    for(const l of ls){const h=l.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:(.*)$/i);if(!h)continue;const sd=/^CHALLENGER/i.test(h[1])?'C':'D';const rl=sd==='D'?'C':'D';
+     for(const seg of h[2].split(/(?=\bpremises?\s+\d+)/i)){const pm=seg.match(/^premises?\s+(\d+)/i);if(!pm||!/\bUNEXHIBITED\b/i.test(seg))continue;const n=+pm[1];const hit=[],own=[],byRef={};
+      for(const r of refs(seg)){const o=acs.filter(x=>x.p.rl===rl&&refs(x.p.v).has(r));if(o.length&&o.every(x=>x.p.g==='MEETS')){hit.push(r);byRef[r]=o.map(x=>({l:x.a,m:x.p.m}));for(const x of o)if(!own.includes(x.a))own.push(x.a);}}
+      if(!hit.length)continue;const key=sd+'|'+n;if(seen.has(key))continue;seen.add(key);const V=hit.map(r=>r.replace(/\b[a-z]/g,c=>c.toUpperCase())).join(', ');const e=entryFor(R,sd,n)||'';const means=own.map(a=>(acs.find(x=>x.a===a)||{}).p).map(z=>z?z.m:'').filter(Boolean);
+      out.push({sd,n,key:'E-B7|'+sd+'|'+n,refs:hit,byRef,verses:V,side:sd==='D'?'DEFENDER':'CHALLENGER',sideW:sd==='D'?'defender':'challenger',round:rl+'R',line:l,seg:seg.trim(),entry:e,means,ac:own});}}return out;}
+   function diff(T0,T1,R){const s0=scan(T0,R),s1=scan(T1,R);const m0=new Map(s0.map(x=>[x.key,new Set(x.refs)]));const out=[];const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n)+' [...]':s;};
+    for(const c of s1){const p0=m0.get(c.key);const nr=p0?c.refs.filter(r=>!p0.has(r)):c.refs;if(!nr.length)continue;const own=[],means=[];for(const r of nr)for(const z of (c.byRef[r]||[])){if(!own.includes(z.l))own.push(z.l);if(z.m&&!means.includes(z.m))means.push(z.m);}const V=nr.map(r=>r.replace(/\b[a-z]/g,x=>x.toUpperCase())).join(', ');const S=c.side==='CHALLENGER'?'CHALLENGER ':'';
+     out.push({kind:'SELF-CONTRADICTION',src:'E-GATE B7',key:c.key,lines:[c.line].concat(own),live:LIVE,why:'THE SELF-CONTRADICTION RULE (E-B7, pkgEB7; ruling 421): your '+S+'CONCEDED LINKS line counts premise '+c.n+' UNEXHIBITED on '+V+', while every ANSWER CHECK line on '+V+' for the '+c.sideW+'\'s answer now reads MEETS. The rule treats them as the same ground; both cannot stand. PREMISE '+c.n+': '+(c.entry?cut(c.entry,600):'(list entry not read)')+'. CHANGE TO your '+S+'CONCEDED LINKS line without premise '+c.n+' counted UNEXHIBITED, or CHANGE TO the ANSWER CHECK line graded MISSES or FAILS; or KEEP quoting >=6 words of the premise entry and >=6 words of the MEANS ('+(means[0]?cut(means[0],220):'given above')+') and saying how the two grounds differ.',b7:{side:c.side,n:c.n,refs:nr,verses:V,round:c.round,entry:String(c.entry||'').slice(0,1500),seg:c.seg.slice(0,600),means:means.map(x=>x.slice(0,600)),ac:own.map(a=>a.slice(0,900))}});}return out;}
+   return {LIVE,cure,scan,diff};})();
```

### `G1-2775` (`lib LIB[2775]`)
```diff
- (b.items||[]).forEach((it,k)=>{const a=A[it.sid];const ans=a?a.ans:'NO ANSWER';tally[ans]++;
+ const __raw0=__oaRaw(b.seat);const __rawU=(()=>{if(__raw0==null)return null;let s=String(__raw0),t=s.trim();if(t[0]==='{'){let d=0,q=false,e=false,je=-1;for(let k=0;k<t.length;k++){const c=t[k];if(e){e=false;continue;}if(c==='\\'&&q){e=true;continue;}if(c==='"'){q=!q;continue;}if(!q){if(c==='{')d++;else if(c==='}'&&--d===0){je=k;break;}}}const sl=je>0?t.slice(0,je+1):t;try{const j=JSON.parse(sl);if(j&&typeof j.reasoning==='string')s=j.reasoning;}catch(err){const m=sl.match(/"reasoning"\s*:\s*"/);if(m)s=sl.slice(m.index+m[0].length);}}return s.replace(/\\+"/g,'"').replace(/\\n/g,'\n').replace(/[*_`]+/g,'');})();const __rawLs=__rawU!=null?__rawU.split('\n'):null;const __nrm=s=>String(s==null?'':s).replace(/\\+/g,'').replace(/[*_`]+/g,'').replace(/\s+/g,' ').trim();const __rawN=__rawU!=null?__nrm(__rawU):null;const __bns=(()=>{try{const x=$('Assume Check Record');return (x&&x.isExecuted&&Array.isArray(((x.first().json||{}).acx||{}).facts))?x.first().json.acx.facts.filter(f=>f&&f.both_not_stated):[];}catch(e){return [];}})();const __sbrAppOk=(y,ay,ecSt,uSt,nmSet)=>{if(!ay||ay.ans!=='CHANGE'||!ay.to)return false;const __to=String(ay.to||'').replace(/\\+"/g,'"').replace(/^["\u201c]+([\s\S]*?)["\u201d]+$/,(m,c)=>c).replace(/[*_`]+/g,'').trim();if(!/\S/.test(__to)||/^\s*(?:NOT HELD|OUT-OF-ROUND)\b/i.test(__to))return false;const __isCL=/^(?:[-\u2022]\s*|\d+[.)]\s*)?(?:DEFENDER\s+|CHALLENGER\s+)?CONCEDED\s+LINKS\s*:/i.test(__to);const __isAC=/^(?:[-\u2022]\s*|\d+[.)]\s*)?ANSWER\s+CHECK\s*:/i.test(__to);if(!__isCL&&!__isAC)return false;if(ecSt==='UNCURED'||uSt==='UNCURED')return false;const __yl=String((y&&y.line)||'').replace(/[*_`]+/g,'').trim();if(__isAC&&!(y&&y.b7)&&!/^ANSWER\s+CHECK\s*:/i.test(__yl.replace(/^(?:[-\u2022]|\d+[.)])\s*/,'')))return false;if(__isCL){if(/^(?:FORCED\b|D\d+\s+vs\.?\s+C\d+|KEYSTONE\b|(?:DEFENDER|CHALLENGER)\s+CHAIN\s+MARK\b|ANSWER\s+CHECK\s*:)/i.test(__yl.replace(/^(?:[-\u2022]|\d+[.)])\s*/,'')))return false;const __P=typeof psGrades==='function'?psGrades(__to):null;if(!__P)return false;const __Q=typeof psGrades==='function'?psGrades(y.line):null;if((y.rule==='E-PREM'||y.acx)&&__Q){const __itemN=z=>{if(z&&z.acx&&z.acx.n!=null)return +z.acx.n;const m=String((z&&z.item)||'').match(/against the (?:defender|challenger)\s+(\d+)/i);return m?+m[1]:null;};const __nm=nmSet&&nmSet.size?nmSet:new Set([__itemN(y)].filter(Boolean));const __kn=v=>(v in __Q.g)?__Q.g[v]:(__Q.n===0?'SPARED':null);const __out=Object.keys(__P.g).map(Number).filter(v=>__kn(v)!=null&&__kn(v)!==__P.g[v]&&!__nm.has(v));if(__out.length||__P.side!==__Q.side||(__P.n!=null&&__Q.n!=null&&Math.abs(__P.n-__Q.n)>__nm.size))return false;}if(__bns.length&&__Q){const __sq=/CHALLENGER/i.test(String(__Q.side||''))?'CHALLENGER':'DEFENDER';const __sp=/CHALLENGER/i.test(String(__P.side||''))?'CHALLENGER':'DEFENDER';if(__sq===__sp){const __inC=g=>g==='COUNTED'||g==='VOID';for(const __k of Object.keys(__Q.g)){if(!__inC(__Q.g[__k]))continue;if(!__bns.some(f=>f.side===__sq&&+f.n===+__k))continue;const __g=(__k in __P.g)?__P.g[__k]:'not counted';if(!__inC(__g))return false;}}}}if(__rawLs){let __inRaw=false;if(y&&y.b7&&__isAC){const __acs=Array.isArray(y.b7.ac)&&y.b7.ac.length?y.b7.ac:[];if(__acs.length){__inRaw=__acs.some(a0=>{const an=__nrm(a0);return (an&&__rawLs.some(l=>__nrm(l)===an))||(an.length>=30&&__rawN.split(an).length===2);});}else{const __am=__to.match(/^ANSWER\s+CHECK\s*:\s*(.+?)\s*--\s*\[\s*([CD]R[1-4])/i);const __av=__am?__nrm(__am[1]).toUpperCase():'';const __ar=__am?__am[2].toUpperCase():'';__inRaw=!!(__av&&__rawLs.some(l=>{const u=__nrm(l).toUpperCase();return /^ANSWER\s+CHECK\s*:/.test(u)&&u.includes(__av)&&new RegExp('\\[\\s*'+__ar+'\\b').test(u);}));}}else{const __yn=__nrm(y&&y.line);__inRaw=(__yn&&__rawLs.some(l=>__nrm(l)===__yn))||(__isCL&&(()=>{const __sc=/CHALLENGER/i.test(__to.split(':')[0])?'C':'D';const __rx=__sc==='C'?/^CHALLENGER CONCEDED LINKS\s*:/:/^(?:DEFENDER\s+)?CONCEDED LINKS\s*:/;return __rawLs.filter(l=>__rx.test(__nrm(l).toUpperCase())).length===1;})())||(__yn.length>=30&&__rawN.split(__yn).length===2);}if(!__inRaw)return false;}return true;};const __b7App=[],__b7Q=[];(b.items||[]).forEach((it,k)=>{let __uSt=null;const a=A[it.sid];const ans=a?a.ans:'NO ANSWER';tally[ans]++;
```

### `G1-2779` (`lib LIB[2779]`)
```diff
- if(it.b7){try{__ec=B7.cure(it,a||{ans:'NO ANSWER'});}catch(e){__ec={status:'UNREAD',why:'self-contradiction cure reading error: '+String(e&&e.message||e).slice(0,160)};}}
+ if(it.b7){__ec={status:'PENDING',why:''};}
```

### `G1-2795` (`lib LIB[2795]`)
```diff
- else if(__u.status==='CURED')rows[rows.length-1].cure_status='CURED';}
+ else if(__u.status==='CURED')rows[rows.length-1].cure_status='CURED';__uSt=__u.status;}
```

### `G1-2806` (`lib LIB[2806]`)
```diff
- if(it.b7&&__ec&&__ec.status!=='CURED'&&!silent&&!err){if(rows[rows.length-1].cure_status!=='UNCURED'&&!__oaSkip(it,a,rows[rows.length-1],b.seat))(B7M[b.seat]=B7M[b.seat]||[]).push(it.sid+' (E-B7 '+String(it.item||'').slice(0,60)+': '+String(__ec.why).slice(0,160)+')');rows[rows.length-1].cure_status='UNCURED';}
+ if(it.b7){__b7Q.push({it,a,silent,err,rowIdx:rows.length-1});}else if(a&&a.ans==='CHANGE'&&a.to&&__sbrAppOk(it,a,__ec&&__ec.status,__uSt,__sbrNm)){__b7App.push({sid:it.sid,rule:it.rule,to:a.to,why:a.why});}
```

### `G1-2807` (`lib LIB[2807]`)
```diff
- else if(it.b7&&__ec&&__ec.status==='CURED'&&rows[rows.length-1].cure_status!=='UNCURED')rows[rows.length-1].cure_status='CURED';
+ 
```

### `G1-2814` (`lib LIB[2814]`)
```diff
- });});
+ });for(const __q of __b7Q){if(__q.a&&__q.a.ans==='CHANGE'&&__q.a.to&&__sbrAppOk(__q.it,__q.a,null,null,null))__b7App.push({sid:__q.it.sid,rule:__q.it.rule,to:__q.a.to,why:__q.a.why});}for(const __q of __b7Q){let __bec;try{const __bo=__b7App.filter(o=>o.sid!==__q.it.sid);if(__q.a&&__q.a.ans==='CHANGE'&&!__sbrAppOk(__q.it,__q.a,null,null,null)){__bec={status:'UNCURED',why:'the send-back change was not applied'};}else{__bec=B7.cure(__q.it,__q.a||{ans:'NO ANSWER'},__bo);}}catch(e){__bec={status:'UNREAD',why:'self-contradiction cure reading error: '+String(e&&e.message||e).slice(0,160)};}const __br=rows[__q.rowIdx];if(__br&&__br.cure_reason)__br.cure_reason=__br.cure_reason.replace(/PENDING -- $/,'')+__bec.status+' -- '+String(__bec.why).slice(0,400);if(__bec&&__bec.status!=='CURED'&&!__q.silent&&!__q.err){if(!__oaSkip(__q.it,__q.a,__br,b.seat))(B7M[b.seat]=B7M[b.seat]||[]).push(__q.it.sid+' (E-B7 '+String(__q.it.item||'').slice(0,60)+': '+String(__bec.why).slice(0,160)+')');if(__br)__br.cure_status='UNCURED';}else if(__bec&&__bec.status==='CURED'&&__br&&__br.cure_status!=='UNCURED')__br.cure_status='CURED';}});
```

### `18D-3175` (`lib LIB[3175]`)
```diff
- {const __acG=a=>{const r=__ri11(a);if(r)return /^(MEETS|MISSES|FAILS)$/.test(r.f.grade)?r.f.grade:null;return __acG0(a);};
+ {const __seen=new Set();let __si=0;for(const j of judges){for(const c of B7.scan(j.t,R,{ri11:typeof __ri11==='function'?__ri11:null})){const key=j.seat+'|'+c.sd+'|'+c.n;if(__seen.has(key))continue;__seen.add(key);__si++;const id='S'+__si+'.1';items.push({ids:[{id,rule:'E-B7',seat:j.seat,grade:'DIFFERENT GROUND',item:'SELF-CONTRADICTION '+c.sideW+' premise '+c.n+' on '+c.verses,flagged_line:c.line,response_line:c.ac.join('\n').slice(0,700),b7:{side:c.side,n:c.n,refs:c.refs,verses:c.verses,round:c.round,entry:c.entry.slice(0,1500),seg:c.seg.slice(0,600),means:c.means.map(x=>x.slice(0,600)),ac:c.ac.map(a=>a.slice(0,900))}}],text:'ITEM S'+__si+' (E-B7, a premise this judge counts UNEXHIBITED on '+c.verses+', where its own ANSWER CHECK lines on the '+c.sideW+'\'s answers read MEETS):\nTHE PREMISE (number '+c.n+', listed against the '+c.sideW+'): '+(c.entry?cut(c.entry,1200):'(the list entry was not found)')+'\nTHIS JUDGE\'S COUNT ('+id+', '+__jl(j.seat)+'): '+cut(c.seg,600)+'\nTHIS JUDGE\'S ANSWER CHECK LINES ON '+c.verses+' (each MEETS):\n'+c.ac.map(a=>'- '+cut(a,900)).join('\n')});}}}
```

### `18D-del-3176` (`lib LIB[3176]`)
```diff
-  const __acG0=a=>{const m=String(a).match(AC);if(m)return m[5];const g=[...String(a).matchAll(/--\s*(MEETS|MISSES|FAILS)\b/g)];return g.length?g[g.length-1][1]:null;};
+ 
```

### `18D-del-3177` (`lib LIB[3177]`)
```diff
-  const __seen=new Set();let __si=0;
+ 
```

### `18D-del-3178` (`lib LIB[3178]`)
```diff
-  for(const j of judges){const ls=linesOf(j.t);const acs=ls.filter(l=>/^ANSWER CHECK:/.test(l));
+ 
```

### `18D-del-3179` (`lib LIB[3179]`)
```diff
-   for(const l of ls){const h=l.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\s*:(.*)$/i);if(!h)continue;const sd=/^CHALLENGER/i.test(h[1])?'C':'D';const rl=sd==='D'?'C':'D';
+ 
```

### `18D-del-3180` (`lib LIB[3180]`)
```diff
-    for(const seg of h[2].split(/(?=\bpremises?\s+\d+)/i)){const pm=seg.match(/^premises?\s+(\d+)/i);if(!pm||!/\bUNEXHIBITED\b/i.test(seg))continue;const n=+pm[1];
+ 
```

### `18D-del-3181` (`lib LIB[3181]`)
```diff
-     const hit=[],own=[];for(const r of refsOf(seg)){const o=acs.filter(a=>{const __r=__ri11(a);const m=__r?(__r.f.rounds.length?[a,__r.f.verse,__r.f.rounds[0][0]]:null):a.match(/^ANSWER CHECK:\s*(.+?)\s*--\s*\[\s*([CD])R/);  return m&&m[2]===rl&&refsOf(m[1]).has(r);});
+ 
```

### `18D-del-3182` (`lib LIB[3182]`)
```diff
-      if(o.length&&o.every(a=>__acG(a)==='MEETS')){hit.push(r);for(const a of o)if(!own.includes(a))own.push(a);}}
+ 
```

### `18D-del-3183` (`lib LIB[3183]`)
```diff
-     if(!hit.length)continue;const key=j.seat+'|'+sd+'|'+n;if(__seen.has(key))continue;__seen.add(key);__si++;const id='S'+__si+'.1';
+ 
```

### `18D-del-3184` (`lib LIB[3184]`)
```diff
-     const V=hit.map(r=>r.replace(/\b[a-z]/g,c=>c.toUpperCase())).join(', ');const e=entry(sd,n)||'';const sideW=sd==='D'?'defender':'challenger';
+ 
```

### `18D-del-3185` (`lib LIB[3185]`)
```diff
-     const means=own.map(a=>{const m=String(a).match(AC);return m?m[3]:'';}).filter(Boolean);
+ 
```

### `18D-del-3186` (`lib LIB[3186]`)
```diff
-     items.push({ids:[{id,rule:'E-B7',seat:j.seat,grade:'DIFFERENT GROUND',item:'SELF-CONTRADICTION '+sideW+' premise '+n+' on '+V,flagged_line:l,response_line:own.join('\n').slice(0,700),
+ 
```

### `18D-del-3187` (`lib LIB[3187]`)
```diff
-       b7:{side:sd==='D'?'DEFENDER':'CHALLENGER',n,refs:hit,verses:V,round:rl+'R',entry:e.slice(0,1500),seg:seg.trim().slice(0,600),means:means.map(x=>x.slice(0,600)),ac:own.map(a=>a.slice(0,900))}}],
+ 
```

### `18D-del-3188` (`lib LIB[3188]`)
```diff
-      text:'ITEM S'+__si+' (E-B7, a premise this judge counts UNEXHIBITED on '+V+', where its own ANSWER CHECK lines on the '+sideW+'\'s answers read MEETS):\nTHE PREMISE (number '+n+', listed against the '+sideW+'): '+(e?cut(e,1200):'(the list entry was not found)')
+ 
```

### `18D-del-3189` (`lib LIB[3189]`)
```diff
-       +'\nTHIS JUDGE\'S COUNT ('+id+', '+__jl(j.seat)+'): '+cut(seg.trim(),600)+'\nTHIS JUDGE\'S ANSWER CHECK LINES ON '+V+' (each MEETS):\n'+own.map(a=>'- '+cut(a,900)).join('\n')});}}}}
+ 
```

### `18D-MAP-Judge_Enforcer_Build` (`map_insert MAP[Judge Enforcer Build]`)
- `before_entry`: `[2973,3028]`, `entries`: `[[2491,2508]]`

### `18D-MAP-Alt_Judge_Enforcer_Build` (`map_insert MAP[Alt Judge Enforcer Build]`)
- `before_entry`: `[2973,3028]`, `entries`: `[[2491,2508]]`

### `18D-MAP-R2_Alt_Judge_Enforcer_Build` (`map_insert MAP[R2 Alt Judge Enforcer Build]`)
- `before_entry`: `[2973,3028]`, `entries`: `[[2491,2508]]`

### `18D-MAP-Gate_Build` (`map_insert MAP[Gate Build]`)
- `before_entry`: `[1747,1753]`, `entries`: `[[2491,2508]]`

### `18D-MAP-Alt_Gate_Build` (`map_insert MAP[Alt Gate Build]`)
- `before_entry`: `[1747,1753]`, `entries`: `[[2491,2508]]`

### `18D-MAP-R2_Alt_Gate_Build` (`map_insert MAP[R2 Alt Gate Build]`)
- `before_entry`: `[1747,1753]`, `entries`: `[[2491,2508]]`

### `18D-MAP-Gate_Record` (`map_insert MAP[Gate Record]`)
- `before_entry`: `[1747,1753]`, `entries`: `[[2491,2508]]`

### `18D-MAP-Alt_Gate_Record` (`map_insert MAP[Alt Gate Record]`)
- `before_entry`: `[1747,1753]`, `entries`: `[[2491,2508]]`

### `18D-MAP-R2_Alt_Gate_Record` (`map_insert MAP[R2 Alt Gate Record]`)
- `before_entry`: `[1747,1753]`, `entries`: `[[2491,2508]]`

### `18D-MAP-Late_Gate_Build` (`map_insert MAP[Late Gate Build]`)
- `before_entry`: `[1747,1753]`, `entries`: `[[2491,2508]]`

### `18D-MAP-Alt_Late_Gate_Build` (`map_insert MAP[Alt Late Gate Build]`)
- `before_entry`: `[1747,1753]`, `entries`: `[[2491,2508]]`

### `18D-MAP-R2_Alt_Late_Gate_Build` (`map_insert MAP[R2 Alt Late Gate Build]`)
- `before_entry`: `[1747,1753]`, `entries`: `[[2491,2508]]`

### `18D-1752` (`lib LIB[1752]`)
```diff
- for(const x of rudPair2024(T1))items.push({kind:'RULE K-RUD',src:'E-GATE RUD',key:x.key,why:x.why,lines:x.lines,live:false}); /* ASK 356: after pkgVNV, so earlier gate ids keep their numbers; TRIAL, record only */
+ for(const x of rudPair2024(T1))items.push({kind:'RULE K-RUD',src:'E-GATE RUD',key:x.key,why:x.why,lines:x.lines,live:false}); /* ASK 356: after pkgVNV, so earlier gate ids keep their numbers; TRIAL, record only */ for(const x of (typeof B7==='object'&&B7.diff?B7.diff(T0,T1,ctx&&ctx.R):[]))items.push(x);
```

### `18D-1824` (`lib LIB[1824]`)
```diff
- const NK=(R2.items||[]).filter(z=>!keysG.has(z.key)&&(z.src==='K re-read'||z.src==='E-GATE B'||z.src==='E-GATE M'||z.kind==='RESULT DIFFERS')&&z.live);
+ const NK=(R2.items||[]).filter(z=>!keysG.has(z.key)&&(z.src==='K re-read'||z.src==='E-GATE B'||z.src==='E-GATE M'||z.src==='E-GATE B7'||z.kind==='RESULT DIFFERS')&&z.live);
```

### `18D-1831` (`lib LIB[1831]`)
```diff
- else if(x.src==='E-LAY'){
+ else if(x.b7){const __bo=Object.keys(A).filter(k=>k!==x.gid&&A[k]&&A[k].ans==='CHANGE'&&A[k].to&&(applied.has(k)||supBy.has(k))).map(k=>({sid:k,to:A[k].to,why:A[k].why}));const __bc=B7.cure(x,a,__bo);const __chgOk=a.ans!=='CHANGE'||applied.has(x.gid)||supBy.has(x.gid)||gateStands2024(a.to,R2.T1);if(a.ans==='CHANGE'&&!__chgOk){cured=false;why='the gate change was not applied ('+__bc.why+')';}else if(a.ans==='CHANGE'&&__bc.status==='CURED'&&now.has(x.key)){cured=false;why='the gate change did not clear the self-contradiction on the corrected text ('+__bc.why+')';}else{cured=__bc.status==='CURED';why=__bc.why;}}
+   else if(x.src==='E-LAY'){
```

## Changed Nodes (`1`)

- `moMxiV4Irg1uRBZN:Shared Library` (`sha256` `f65acb37a54184b1` -> `a194df96a5978348`, len `1485799` -> `1498780`)
