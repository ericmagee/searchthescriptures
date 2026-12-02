# Revision 18 (REV18-44109) — Verbatim Diffs (`s1_verbatim_diffs`)

- **Base Main:** `live_snapshots/wf_main_rev17_readback.json` (`versionId=5ad08982-98b2-4da4-a6bd-550d18dff381`, `lib_sha16=81025431c60b1568`)
- **Base Child:** `live_snapshots/wf_child_rev14_readback.json` (`versionId=d5608c72-db3c-4487-affa-ec6ee9481b86`)
- **Candidate Main:** `candidate/rev18/wf_main_rev18_candidate.json` (`lib_sha16=d2973b9b6a8a4a6c`, `map_sha16_engine=c06b9707dba2119d`)
- **Candidate Child:** `candidate/rev18/wf_child_rev18_candidate.json` (`child_changed=false`)

## Patch Operations (63)

### `G2-624` (`lib LIB[624]`)
```diff
- function krulText(text){let T=String(text||'');let J=null;const s=T.trim();if(s[0]==='{'){const i=s.lastIndexOf('}');try{J=JSON.parse(s.slice(0,i+1));if(J&&typeof J.reasoning==='string')T=J.reasoning;}catch(e){J=null;}}return {T:T.replace(/\n\n\[AUDIT v[\s\S]*$/,''),J};}
+ function krulText(text){const raw=String(text||'');const s=raw.trim().replace(/^```(?:json)?\s*|\s*```$/g,'');let J=null,jEnd=-1;if(s[0]==='{'){let d=0,q=false,e=false;for(let k=0;k<s.length;k++){const c=s[k];if(e){e=false;continue;}if(c==='\\'&&q){e=true;continue;}if(c==='"'){q=!q;continue;}if(!q){if(c==='{')d++;else if(c==='}'&&--d===0){jEnd=k;break;}}}const slice=jEnd>0?s.slice(0,jEnd+1):(s.lastIndexOf('}')>0?s.slice(0,s.lastIndexOf('}')+1):'');if(slice){try{J=JSON.parse(slice);}catch(err){J=null;}}}const src=J?s.slice(0,jEnd>0?jEnd+1:s.lastIndexOf('}')+1):raw;let T=typeof cureUnwrap==='function'?String(cureUnwrap(src)||''):raw;if(J&&T===src&&typeof J.reasoning==='string')T=J.reasoning;return {T:T.replace(/\n\n\[AUDIT v[\s\S]*$/,''),J};}
```

### `G2-2967` (`lib LIB[2967]`)
```diff
- const cureUnwrap=t=>{try{const j=JSON.parse(String(t).trim().replace(/^```(?:json)?\s*|\s*```$/g,''));if(j&&typeof j==='object'){for(const k of ['reasoning','reason','answer'])if(typeof j[k]==='string')return j[k];}}catch(e){}return t;};
+ const cureUnwrap=t=>{const z=String(t==null?'':t).trim().replace(/^```(?:json)?\s*|\s*```$/g,'');try{const j=JSON.parse(z);if(j&&typeof j==='object'){for(const k of ['reasoning','reason','answer'])if(typeof j[k]==='string')return j[k];}}catch(e){}if(z[0]==='{'&&/\\n/.test(z)){const m=z.match(/"(?:reasoning|reason|answer)"\s*:\s*"/);if(m)return z.slice(m.index+m[0].length).replace(/"\s*\}\s*$/,'').replace(/\\n/g,'\n').replace(/\\"/g,'"');}return t;};
```

### `G2-MAP-Panel_Payloads` (`map_insert MAP[Panel Payloads]`)
- `before_entry`: `[622,624]`, `entries`: `[[903,905]]`

### `G2-MAP-Extract_Independent_Verdict` (`map_insert MAP[Extract Independent Verdict]`)
- `before_entry`: `[622,624]`, `entries`: `[[903,905]]`

### `G2-MAP-Alternate_Payloads` (`map_insert MAP[Alternate Payloads]`)
- `before_entry`: `[622,624]`, `entries`: `[[903,905]]`

### `G2-MAP-R2_Alternate_Payloads` (`map_insert MAP[R2 Alternate Payloads]`)
- `before_entry`: `[622,624]`, `entries`: `[[903,905]]`

### `18A-1687` (`lib LIB[1687]`)
```diff
- function gateForcedM2024(x,a,ctx){if(!x||x.src!=='E-GATE M'||!a||a.ans!=='CHANGE'||!a.to)return null;const id=String(x.key||'').split('|')[3]||'';const sd=id.charAt(0)==='D'?'DEFENDER':id.charAt(0)==='C'?'CHALLENGER':null;if(!sd)return null;
+ function gateForcedSegs2024(arr){const re=/^FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i;const out=[];for(const raw of (arr||[])){const s=String(raw||'').replace(/\\+"/g,'"').replace(/[*_`]+/g,'').trim();if(!s)continue;if(ri4IsF2024(s,re)){out.push(s);continue;}let q=false,qc=0;for(let i=0;i<s.length;i++){const ch=s[i];if(ch==='\n'){q=false;qc=0;continue;}if(ch==='"')q=!q;else if(ch==='\u201c')qc++;else if(ch==='\u201d'){if(qc>0)qc--;}else if(!q&&qc===0&&(ch==='f'||ch==='F')&&i>0&&/(?:\n[ \t]*|[.?!]["'\u201d\u2019)\]]*[ \t]+)$/.test(s.slice(Math.max(0,i-16),i))){const nl=s.indexOf('\n',i);const c=(nl>=0?s.slice(i,nl):s.slice(i)).trim();if(re.test(c)&&ri4IsF2024(c,re)){out.push(c);if(nl<0)break;}}}}return out;}
+ function gateForcedM2024(x,a,ctx){if(!x||x.src!=='E-GATE M'||!a||a.ans!=='CHANGE'||!a.to)return null;const id=String(x.key||'').split('|')[3]||'';const sd=id.charAt(0)==='D'?'DEFENDER':id.charAt(0)==='C'?'CHALLENGER':null;if(!sd)return null;
```

### `18A-1690` (`lib LIB[1690]`)
```diff
- const segs=[a.why,a.fz].concat(String(a.line||'').split('||')).map(s=>String(s||'').replace(/\\+"/g,'"').replace(/[*_`]+/g,'').trim()).filter(s=>ri4IsF2024(s,/^FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i));
+ const segs=gateForcedSegs2024([a.why,a.fz].concat(String(a.line||'').split('||')));
```

### `18A-1777` (`lib LIB[1777]`)
```diff
- const segs=[a.to,a.why,a.fz].concat(String(a.line||'').split('||')).map(s=>String(s||'').replace(/\\+"/g,'"').replace(/[*_`]+/g,'').trim()).filter(s=>ri4IsF2024(s,/^FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:/i));
+ const segs=gateForcedSegs2024([a.to,a.why,a.fz].concat(String(a.line||'').split('||')));
```

### `18B-1854` (`lib LIB[1854]`)
```diff
- const ground=l=>String(l||'').replace(/\\+"/g,'"').replace(/--\s*ANSWER\s*\[[^\]]*\]\s*:[\s\S]*?(?=--\s*(?:MEETS(?!\s*:)|MISSES(?!\s*:)|FAILS(?!\s*:)|GROUND)\b|$)/gi,' ').replace(/--\s*ANSWER\s*:[\s\S]*?(?=--\s*(?:MEETS(?!\s*:)|MISSES(?!\s*:)|FAILS(?!\s*:)|GROUND)\b|$)/gi,' ').replace(/--\s*DECIDES\b[\s\S]*?(?=--\s*GROUND\s*:|$)/i,' ');
+ const ground=l=>String(l||'').replace(/\\+"/g,'"').replace(/--\s*MEANS\s*\[[^\]]*\]\s*:[\s\S]*?(?=--\s*(?:ANSWER(?:\s*\[[^\]]*\])?\s*:|(?:MEETS|MISSES|FAILS)(?!\s*:)|FAILS\s*:|(?:GROUND|CARRIED\s+BY|DECIDES|FROM|WHY\s+IT\s+FAILS|POINT|MEANS)\b|["'\u201c\u2018]?\[L[1-4]\])|$)/gi,' ').replace(/--\s*MEANS\s*:[\s\S]*?(?=--\s*(?:ANSWER(?:\s*\[[^\]]*\])?\s*:|(?:MEETS|MISSES|FAILS)(?!\s*:)|FAILS\s*:|(?:GROUND|CARRIED\s+BY|DECIDES|FROM|WHY\s+IT\s+FAILS|POINT|MEANS)\b|["'\u201c\u2018]?\[L[1-4]\])|$)/gi,' ').replace(/--\s*ANSWER\s*\[[^\]]*\]\s*:[\s\S]*?(?=--\s*(?:MEETS(?!\s*:)|MISSES(?!\s*:)|FAILS(?!\s*:)|GROUND)\b|$)/gi,' ').replace(/--\s*ANSWER\s*:[\s\S]*?(?=--\s*(?:MEETS(?!\s*:)|MISSES(?!\s*:)|FAILS(?!\s*:)|GROUND)\b|$)/gi,' ').replace(/--\s*DECIDES\b[\s\S]*?(?=--\s*GROUND\s*:|$)/i,' ');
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

### `18C-CureBuild-MAP` (`map_edit MAP[Cure Build]`)
```diff
- return [{json:{cure:{who:'single',seat:B.judge_model,fam,jidx:__cjidx,model:B.judge_model,items,broken:cureBroken(answer),rounds:cureRounds(B.verdictBody),body:cureBody(fam,B.verdictBody,answer,cureAsk(items,cureBroken(answer))+__sjQuote(items))}}}];
+ const __srt=(()=>{try{return (B&&B.run_token)||$('Init Seats').first().json.run_token||null;}catch(e){return null;}})();return [{json:{...(__srt?{run_token:__srt}:{}),cure:{...(__srt?{run_token:__srt}:{}),who:'single',seat:B.judge_model,fam,jidx:__cjidx,model:B.judge_model,items,broken:cureBroken(answer),rounds:cureRounds(B.verdictBody),body:cureBody(fam,B.verdictBody,answer,cureAsk(items,cureBroken(answer))+__sjQuote(items))}}}];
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
+ const __b7All=(b.items||[]).filter(y=>y&&A[y.sid]&&A[y.sid].ans==='CHANGE'&&A[y.sid].to).map(y=>({sid:y.sid,rule:y.rule,to:A[y.sid].to,why:A[y.sid].why}));(b.items||[]).forEach((it,k)=>{const a=A[it.sid];const ans=a?a.ans:'NO ANSWER';tally[ans]++;
```

### `G1-2779` (`lib LIB[2779]`)
```diff
- if(it.b7){try{__ec=B7.cure(it,a||{ans:'NO ANSWER'});}catch(e){__ec={status:'UNREAD',why:'self-contradiction cure reading error: '+String(e&&e.message||e).slice(0,160)};}}
+ if(it.b7){try{const __b7O=__b7All.filter(o=>o.sid!==it.sid);__ec=B7.cure(it,a||{ans:'NO ANSWER'},__b7O);}catch(e){__ec={status:'UNREAD',why:'self-contradiction cure reading error: '+String(e&&e.message||e).slice(0,160)};}}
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

### `18D-2396` (`lib LIB[2396]`)
```diff
- +(G.items.some(x=>x.kind==='RESULT DIFFERS')?' A KEEP also answers a RESULT DIFFERS item: your written RESULT stays in your text and this item does not count against you; the panel counts the result derived from the corrected lines.':'')
+ +(G.items.some(x=>x.kind==='RESULT DIFFERS')?' A KEEP also answers a RESULT DIFFERS item: your written RESULT stays in your text and this item does not count against you; the panel counts the result derived from the corrected lines.':'')+(G.items.some(x=>x.b7)?' A KEEP also answers a SELF-CONTRADICTION (E-GATE B7) item ONLY when your reason quotes >=6 words in a row of the premise entry AND >=6 words in a row of the press MEANS and says how the two grounds differ; otherwise CHANGE TO one of its lines.':'')
```

### `18D-3486` (`lib LIB[3486]`)
```diff
- +(items.some(x=>x.kind==='RESULT DIFFERS')?'A KEEP also answers a RESULT DIFFERS item: your written RESULT stays in your text and this item does not count against you; the panel counts the result derived from the corrected lines. ':'')
+ +(items.some(x=>x.kind==='RESULT DIFFERS')?'A KEEP also answers a RESULT DIFFERS item: your written RESULT stays in your text and this item does not count against you; the panel counts the result derived from the corrected lines. ':'')+(items.some(x=>x.b7)?'A KEEP also answers a SELF-CONTRADICTION (E-GATE B7) item ONLY when your reason quotes >=6 words in a row of the premise entry AND >=6 words in a row of the press MEANS and says how the two grounds differ; otherwise CHANGE TO one of its lines. ':'')
```

## Changed Nodes (`1`)

- `moMxiV4Irg1uRBZN:Shared Library` (`sha256` `f65acb37a54184b1` -> `83d0cc6000552fdc`, len `1485799` -> `1494862`)
