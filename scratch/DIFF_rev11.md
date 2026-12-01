# REV11-43390 Diff

Base: `live_snapshots\wf_main_rev10_readback.json` (Shared Library sha `2a5b1bbb640695cd`, engine MAP sha `2551074c8c3d8c03`). Candidate: `scratch\rev11_standalone_main.json` (Shared Library sha `4231a77b722d67f8`, engine MAP sha `b595be02d5b2711d`).

## Nodes changed

**main moMxiV4Irg1uRBZN (TRUTH - ORACLE_DEBATE_V1 (BB-4607))**: Shared Library (1427625 -> 1437193 chars, sha256 9fc9f0e1ae699a39 -> 0b667ef28f9360bc); C1B Build (7284 -> 7400 chars, sha256 4f92bd8cd52f7c84 -> 186e349e0d9cb3cd); D2B Build (7358 -> 7474 chars, sha256 af66a7cb0a30fad8 -> 8e05e7b5b0ec7d3a); C2B Build (9698 -> 9814 chars, sha256 a9477f02a8325506 -> a5bb3098218c7f42); D3B Build (9406 -> 9522 chars, sha256 280121d8648e5180 -> 125214bc96bfd5cd); C3B Build (7794 -> 7910 chars, sha256 3dccd958cd0992b0 -> 9674f227c5bbf432); D4B Build (11887 -> 12003 chars, sha256 c71b493a4011f9cb -> fe6f3764b2ea84ff); C4B Build (8037 -> 8153 chars, sha256 7b2d9d23a0f95b54 -> 45d6999ea2892892); C3G Build (1896 -> 2010 chars, sha256 158d6454d79de972 -> 81cb58667fa84146); C4G Build (1699 -> 1813 chars, sha256 d44b2febb7f8a3cf -> 4a3fe64e9fd1f0cc)

**child MqQHRl7mQQ0z8QdT (ODV1 Alternate Pass)**: none

## Shared Library

LIB lines changed: LIB[1477] (users: Alt Gate Build, Alt Gate Record, Alternate Merge 1, Alternate Merge Seat, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge, R2 Alternate Merge Seat, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build); LIB[1831] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build); LIB[1921] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record); LIB[1926] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record); LIB[1927] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record); LIB[1932] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record); LIB[2385] (users: Alt Gate Build, Gate Build, R2 Alt Gate Build); LIB[2388] (users: Alt Gate Build, Gate Build, R2 Alt Gate Build); LIB[2389] (users: Alt Gate Build, Gate Build, R2 Alt Gate Build); LIB[2394] (users: Alt Gate Build, Gate Build, R2 Alt Gate Build); LIB[2395] (users: Alt Gate Build, Gate Build, R2 Alt Gate Build); LIB[2397] (users: Alt Gate Build, Gate Build, R2 Alt Gate Build); LIB[2401] (users: Alt Gate Build, Gate Build, R2 Alt Gate Build); LIB[2402] (users: Alt Gate Build, Gate Build, R2 Alt Gate Build); LIB[2613] (users: Alt Send Back Build, Alt Send Back Record, R2 Alt Send Back Build, R2 Alt Send Back Record, Send Back Build, Send Back Record); LIB[2621] (users: Alt Send Back Record, R2 Alt Send Back Record, Send Back Record); LIB[2785] (users: Alt Send Back Record, R2 Alt Send Back Record, Send Back Record); LIB[2796] (users: Alt Send Back Record, R2 Alt Send Back Record, Send Back Record); LIB[3462] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build); LIB[3467] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record); LIB[3471] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record); LIB[3472] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record); LIB[3474] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record); LIB[3475] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record); LIB[3476] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record); LIB[3478] (users: Alt Gate Record, Gate Record, R2 Alt Gate Record); LIB[3481] (users: Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build); LIB[3482] (users: Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build). MAP n changed: {"Alt Gate Build":{"old":288669,"new":298121},"Alt Gate Record":{"old":381375,"new":405244},"Alt Send Back Build":{"old":217589,"new":218014},"Alt Send Back Record":{"old":218503,"new":220138},"Alternate Merge 1":{"old":217900,"new":217862},"Alternate Merge Seat":{"old":440170,"new":440132},"Gate Build":{"old":290155,"new":299607},"Gate Record":{"old":382839,"new":406708},"R2 Alt Gate Build":{"old":288690,"new":298142},"R2 Alt Gate Record":{"old":381411,"new":405280},"R2 Alt Send Back Build":{"old":217561,"new":217986},"R2 Alt Send Back Record":{"old":218557,"new":220192},"R2 Alternate Merge":{"old":217960,"new":217922},"R2 Alternate Merge Seat":{"old":440194,"new":440156},"Send Back Build":{"old":218840,"new":219265},"Send Back Record":{"old":218543,"new":220178},"Late Gate Build":{"old":357337,"new":382488},"Alt Late Gate Build":{"old":355843,"new":380994},"R2 Alt Late Gate Build":{"old":355858,"new":381009}}.

## Every edit (exact find -> replace; each matched exactly the stated number of times)

### REV11-HELPERS-APPEND

Target: Shared Library LIB[3946..] — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-Gate_Build-SCK

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-Gate_Build-GBEMIT

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-Alt_Gate_Build-SCK

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-Alt_Gate_Build-GBEMIT

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-R2_Alt_Gate_Build-SCK

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-R2_Alt_Gate_Build-GBEMIT

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-Late_Gate_Build-LAY-HELPERS

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-Alt_Late_Gate_Build-LAY-HELPERS

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-R2_Alt_Late_Gate_Build-LAY-HELPERS

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-Gate_Record-LAY-HELPERS

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-Alt_Gate_Record-LAY-HELPERS

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.2-MAP-R2_Alt_Gate_Record-LAY-HELPERS

Target: main node "undefined" — occurrences: 1

OLD:
```js
(append)
```
NEW:
```js

```

### REV11-11.1-LIB2613-PAB-CHARGES-SPARED

Target: Shared Library LIB[2613] — occurrences: 1

OLD:
```js
   if(/^(?:DEFENDER\s+|CHALLENGER\s+)?CONCEDED LINKS\s*:/i.test(l)){for(const c of l.split(/;\s*|\.\s+(?=Premises?\s+\d)/)){if(!/\b(?:UNEXHIBITED|CONCEDED)\b/.test(c)||!UN.test(c))continue;const pm=c.match(/\bPremise\s+(\d+)/i);out.push({kind:'CONCESSION',label:(pm?'premise '+pm[1]:'concession')+(/^CHALLENGER/i.test(l)?' (challenger)':' (defender)'),line:l,clause:c.trim(),refs:refs(c)});}}
```
NEW:
```js
   if(/^(?:DEFENDER\s+|CHALLENGER\s+)?CONCEDED LINKS\s*:/i.test(l)){for(const c of l.split(/;\s*|\.\s+(?=(?:Premises?\s+\d|Spared\s*:|No\s+(?:other\s+)?(?:premise|link)\b|All\s+(?:\d+\s+|other\s+)?(?:premises?|links?)\b|VOID\s*:))|,\s*(?=Spared\s*:)|\s+(?=--\s*Spared\s*:)/i)){if(/^\s*(?:--\s*)?Spared\s*:/i.test(c)||/^(?:Premises?\s+\d+(?:\s*[-\u2013,]\s*\d+)*\s*(?:\([^)]*\))?\s+(?:is|are|were)\s+spared|All\s+(?:\d+\s+|other\s+)?(?:premises?|links?)\s+(?:are|were\s+)?spared|No\s+link\s+is\s+(?:CONCEDED|UNEXHIBITED))\b/i.test(c.trim()))continue;if(!/\b(?:UNEXHIBITED|CONCEDED)\b/.test(c)||!UN.test(c))continue;const pm=c.match(/\bPremise\s+(\d+)/i);out.push({kind:'CONCESSION',label:(pm?'premise '+pm[1]:'concession')+(/^CHALLENGER/i.test(l)?' (challenger)':' (defender)'),line:l,clause:c.trim(),refs:refs(c)});}}
```

### REV11-11.1-LIB2621-PAB-CURE-UNNEG

Target: Shared Library LIB[2621] — occurrences: 1

OLD:
```js
  if(a.ans==='CHANGE'&&to&&!(refs(to).includes(p.ref)&&UN.test(to)))return R(true,'CHANGE TO a line that no longer charges '+p.ref+' as unanswered (pkgPAB)');
```
NEW:
```js
  if(a.ans==='CHANGE'&&to){const __unneg=s=>String(s||'').replace(/(?:\b(?:is|are|was|were|remains?|stands?)\s+)?\b(?:not|no\s+longer|never)\s+(?:charged|counted|held|graded|treated|ruled|conceded|taken)(?:\s+as)?\s+(?:unanswered|not answered|no answer|never answered|not named|unexhibited|Commitment\s+5)\b/gi,' ').replace(/(?:\b(?:is|are|was|were|remains?)\s+)?\b(?:not|no\s+longer|never|neither)\s+(?:left\s+)?unanswered\b/gi,' ').replace(/\b(?:does|do|did)\s+not\s+(?:charge|count|hold|leave|grade|treat)\b[^.;\n]{0,60}?\b(?:unanswered|not answered|no answer|never answered|not named|Commitment\s+5)\b/gi,' ');const __still=to.split(/;\s*|\.\s+(?=(?:Premises?\s+\d|Spared\s*:|No\s+(?:other\s+)?(?:premise|link)\b|All\s+(?:\d+\s+|other\s+)?(?:premises?|links?)\b|VOID\s*:))|,\s*(?=Spared\s*:)|\s+(?=--\s*Spared\s*:)/i).some(cl=>!/^\s*(?:--\s*)?Spared\s*:/i.test(cl)&&refs(cl).includes(p.ref)&&UN.test(__unneg(cl))&&!(/\b(?:spared|not\s+charged)\b/i.test(cl)&&!/\b(?:UNEXHIBITED|CONCEDED|LINK BROKEN)\b/.test(cl)));if(!__still)return R(true,'CHANGE TO a line that no longer charges '+p.ref+' as unanswered (pkgPAB)');}
```

### REV11-11.3-LIB1477-64E1B

Target: Shared Library LIB[1477] — occurrences: 1

OLD:
```js
      if(__allL.some(lk=>/LINK BROKEN$/.test(String(__g1.get(lk)||''))))continue;
      if(__allL.length&&!__allL.some(lk=>/LINK BROKEN$/.test(String(__g0.get(lk)||''))&&!/LINK BROKEN$/.test(String(__g1.get(lk)||''))))continue;
```
NEW:
```js
      const __kdm=__sbj.match(/\bkeystone\s+(D\d+)\b/i);if(__kdm&&__kdm[1].toUpperCase()!==__km1[1])continue;
      if(__allL.some(lk=>/LINK BROKEN$/.test(String(__g1.get(lk)||''))))continue;
```

### REV11-11.4-LIB1477-64E4

Target: Shared Library LIB[1477] — occurrences: 1

OLD:
```js
const __vs=__vAll(__bd.split(/\s+--\s+/)[0]);if(!__vs.length)continue;
```
NEW:
```js
const __vs=[...new Set(__vAll(__bd))];if(!__vs.length)continue;
```

### REV11-11.4-LIB1477-64E4-NOBADPAREN

Target: Shared Library LIB[1477] — occurrences: 1

OLD:
```js
map.set(__sb.l,{sid:__mvList,to:__sb.l.replace(/UNEXHIBITED\s*\([^)]*\)/i,'SPARED (Commitment 5; '+__vs.join(', ')+' ANSWER CHECK moved to MEETS after '+__mvList+')'),over:[],derived:true});
```
NEW:
```js
map.set(__sb.l,{sid:__mvList,to:__sb.l.replace(/UNEXHIBITED(?:\s*\([^)]*\))?/i,'SPARED (Commitment 5; '+__vs.join(', ')+' ANSWER CHECK moved to MEETS after '+__mvList+')'),over:[],derived:true});
```

### REV11-11.5-C1B_Build

Target: main node "C1B Build" — occurrences: 1

OLD:
```js
if(!B||!B.body)return pass('no call to continue',c);
```
NEW:
```js
if(/\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);
if(!B||!B.body)return pass('no call to continue',c);
```

### REV11-11.5-D2B_Build

Target: main node "D2B Build" — occurrences: 1

OLD:
```js
if(!B||!B.body)return pass('no call to continue',c);
```
NEW:
```js
if(/\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);
if(!B||!B.body)return pass('no call to continue',c);
```

### REV11-11.5-C2B_Build

Target: main node "C2B Build" — occurrences: 1

OLD:
```js
if(!B||!B.body)return pass('no call to continue',c);
```
NEW:
```js
if(/\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);
if(!B||!B.body)return pass('no call to continue',c);
```

### REV11-11.5-D3B_Build

Target: main node "D3B Build" — occurrences: 1

OLD:
```js
if(!B||!B.body)return pass('no call to continue',c);
```
NEW:
```js
if(/\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);
if(!B||!B.body)return pass('no call to continue',c);
```

### REV11-11.5-C3B_Build

Target: main node "C3B Build" — occurrences: 1

OLD:
```js
if(!B||!B.body)return pass('no call to continue',c);
```
NEW:
```js
if(/\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);
if(!B||!B.body)return pass('no call to continue',c);
```

### REV11-11.5-D4B_Build

Target: main node "D4B Build" — occurrences: 1

OLD:
```js
if(!B||!B.body)return pass('no call to continue',c);
```
NEW:
```js
if(/\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);
if(!B||!B.body)return pass('no call to continue',c);
```

### REV11-11.5-C4B_Build

Target: main node "C4B Build" — occurrences: 1

OLD:
```js
if(!B||!B.body)return pass('no call to continue',c);
```
NEW:
```js
if(/\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);
if(!B||!B.body)return pass('no call to continue',c);
```

### REV11-11.5-C3G_Build

Target: main node "C3G Build" — occurrences: 1

OLD:
```js
if(!pc||pc.error||!pc.applies||pc.pass)return pass(!pc?'no check':pc.error?'check error: '+pc.error:!pc.applies?'no press harvested':'every press is answered');
```
NEW:
```js
if(!pc||pc.error||!pc.applies||pc.pass)return pass(!pc?'no check':pc.error?'check error: '+pc.error:!pc.applies?'no press harvested':'every press is answered');
if(/\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call');
```

### REV11-11.5-C4G_Build

Target: main node "C4G Build" — occurrences: 1

OLD:
```js
if(!gc||gc.error||!gc.applies||gc.pass)return pass(!gc?'no check':gc.error?'check error: '+gc.error:!gc.applies?'no grant harvested':'the section passed');
```
NEW:
```js
if(!gc||gc.error||!gc.applies||gc.pass)return pass(!gc?'no check':gc.error?'check error: '+gc.error:!gc.applies?'no grant harvested':'the section passed');
if(/\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call');
```

### REV11-11.6-LIB2785-SHOWN-REF

Target: Shared Library LIB[2785] — occurrences: 1

OLD:
```js
  shown.push({seat:b.seat,sid:it.sid,rule:it.rule,item:it.item,line:it.line,reason:it.reason,ans,to:a?a.to:'',why:a?a.why:(err?'no reply: '+err:'no SENDBACK line for this item'),...(it.acx?{acx:it.acx}:{})});
```
NEW:
```js
  const __sh={seat:b.seat,sid:it.sid,rule:it.rule,item:it.item,line:it.line,reason:it.reason,ans,to:a?a.to:'',why:a?a.why:(err?'no reply: '+err:'no SENDBACK line for this item'),...(it.acx?{acx:it.acx}:{})};shown.push(__sh);
```

### REV11-11.6-LIB2796-ELAY-GATE-RETRY

Target: Shared Library LIB[2796] — occurrences: 1

OLD:
```js
   if(!it.lay.trial&&__y.status==='UNCURED'&&!silent&&!err){if(__r.cure_status!=='UNCURED'&&!__oaSkip(it,a,__r,b.seat))(LAYF[b.seat]=LAYF[b.seat]||[]).push(it.sid+' ('+it.rule+' '+String(it.item||'').slice(0,60)+': '+String(__y.why).slice(0,160)+')');__r.cure_status='UNCURED';}
```
NEW:
```js
   if(!it.lay.trial&&__y.status==='UNCURED'&&!silent&&!err){if(__r.cure_status!=='UNCURED'){if(__oaSkip(it,a,__r,b.seat)){__sh.lay_gate={line:(a&&a.to)||it.line,lay:it.lay,why:String(__y.why||'missing layer(s)')};__r.cure_reason+=' | GATE RETRY (POLICY-43390-1a): Option A waives grade/count disagreement only; layer defect sent once to Gate';}else{(LAYF[b.seat]=LAYF[b.seat]||[]).push(it.sid+' ('+it.rule+' '+String(it.item||'').slice(0,60)+': '+String(__y.why).slice(0,160)+')');}}__r.cure_status='UNCURED';}
```

### REV11-11.6-LIB1831-GATE-CURE-ELAY

Target: Shared Library LIB[1831] — occurrences: 1

OLD:
```js
  else if(x.kind==='RULE K-G4'&&gateForced2024(x,a,ctx)){const g=gateForced2024(x,a,ctx);cured=g.cured;why=g.why;}
```
NEW:
```js
  else if(x.kind==='RULE K-G4'&&gateForced2024(x,a,ctx)){const g=gateForced2024(x,a,ctx);cured=g.cured;why=g.why;}
  else if(x.src==='E-LAY'){const __sw=a.ans==='CHANGE'&&!applied.has(x.gid)&&supBy.has(x.gid)&&applied.has(supBy.get(x.gid));const __st=!applied.has(x.gid)&&a.ans==='CHANGE'&&!((R2.R1&&R2.R1.items)||[]).some(z=>z&&z.sid===x.gid&&/drops the collision/.test(String(z.why||'')))&&gateStands2024(a.to,R2.T1);const __aEff=__sw?{ans:'CHANGE',to:__gsuTo(supBy.get(x.gid)),why:a.why}:a;const __ge=eLayGateCure2024(x,a,__aEff,applied.has(x.gid)||__st||__sw,R2,ctx);cured=__ge.cured;why=__ge.why;}
```

### REV11-11.6-LIB3462-OPA-SKIP-ELAY

Target: Shared Library LIB[3462] — occurrences: 1

OLD:
```js
if(r.cured||!r.live||r.ans!=='CHANGE'||!applied.has(r.gid)||r.src==='K re-read')continue;
```
NEW:
```js
if(r.cured||!r.live||r.ans!=='CHANGE'||!applied.has(r.gid)||r.src==='K re-read'||r.src==='E-LAY')continue;
```

### REV11-11.2-LIB2385-NO-EARLY-SB-SKIP

Target: Shared Library LIB[2385] — occurrences: 1

OLD:
```js
if(!Array.isArray(PASS.sb_items)||!PASS.sb_items.length)return skip('no send-back answer was recorded');
```
NEW:
```js
const __sbIts=Array.isArray(PASS.sb_items)?PASS.sb_items:[];
```

### REV11-11.2-LIB2388-NO-SEAT-SB-SKIP

Target: Shared Library LIB[2388] — occurrences: 1

OLD:
```js
BODIES.forEach((s,i)=>{let b;try{b=JSON.parse(s);}catch(e){return;}const p=b.payload||{};const seat=p.judge_seat;const its=PASS.sb_items.filter(x=>x.seat===seat);if(!its.length)return;
```
NEW:
```js
BODIES.forEach((s,i)=>{let b;try{b=JSON.parse(s);}catch(e){return;}const p=b.payload||{};const seat=p.judge_seat;const its=__sbIts.filter(x=>x.seat===seat);
```

### REV11-11.2-11.6-LIB2389-GBEMIT

Target: Shared Library LIB[2389] — occurrences: 1

OLD:
```js
 let G;try{G=gateItems2024(seat,p.verdict_raw,F,its,ctx);}catch(e){report.push({seat,error:String(e&&e.message||e).slice(0,300)});return;}
```
NEW:
```js
 let G;try{G=gbEmit2024(gateItems2024(seat,p.verdict_raw,F,its,ctx),seat,p.verdict_raw,F,its);}catch(e){report.push({seat,error:String(e&&e.message||e).slice(0,300)});return;}
```

### REV11-11.2-LIB2394-GB-BODY-FALLBACK

Target: Shared Library LIB[2394] — occurrences: 1

OLD:
```js
 if(!sb||!sb.body||!Array.isArray(sb.body.messages)||sbTxt==null){rp.not_sent='the send-back conversation could not be read; the items are recorded only';return;}
```
NEW:
```js
 const __sbOk=!!(sb&&sb.body&&Array.isArray(sb.body.messages)&&sbTxt!=null);const __fbOk=!__sbOk&&(!its.length||G.items.every(x=>x.src==='E-SCK'||x.src==='E-GATE RUD'))&&!!(j&&j.body&&Array.isArray(j.body.messages));if(!__sbOk&&!__fbOk){rp.not_sent='the send-back conversation could not be read; the items are recorded only';return;}
```

### REV11-11.2-LIB2395-GB-MSG-INTRO

Target: Shared Library LIB[2395] — occurrences: 1

OLD:
```js
 const msg='The engine applied your send-back answers to your judgment and read the corrected judgment again. It cannot accept the items below as they stand. You keep the decision, under the same rules. For each item, CHANGE one of its lines or KEEP, and give one sentence that quotes the debate\'s own words that decide it. Bring nothing from outside the record.\n'
```
NEW:
```js
 const msg=(its.length?'The engine applied your send-back answers to your judgment and read the corrected judgment again.':'The engine read your judgment again.')+' It cannot accept the items below as they stand. You keep the decision, under the same rules. For each item, CHANGE one of its lines or KEEP, and give one sentence that quotes the debate\'s own words that decide it. Bring nothing from outside the record.\n'
```

### REV11-11.2-LIB2397-GB-RENDER-ESCK

Target: Shared Library LIB[2397] — occurrences: 1

OLD:
```js
  +G.items.map(x=>'ITEM '+x.gid+' ('+x.kind+'; '+x.src+'):\nTHE ENGINE: '+cut(x.why,900)+(x.lines&&x.lines.length?x.lines.map(l=>'\nLINE: '+String(l||'')).join(''):'')+(x.to?'\nYOUR SEND-BACK ANSWER: CHANGE TO: '+cut(x.to,1500):'')).join('\n\n')
```
NEW:
```js
  +G.items.map(x=>x.src==='E-SCK'?'ITEM '+x.gid+' (SELF-CHECK; '+x.kind+'):\n'+x.text:'ITEM '+x.gid+' ('+x.kind+'; '+x.src+'):\nTHE ENGINE: '+cut(x.why,900)+(x.lines&&x.lines.length?x.lines.map(l=>'\nLINE: '+String(l||'')).join(''):'')+(x.to?'\nYOUR SEND-BACK ANSWER: CHANGE TO: '+cut(x.to,1500):'')).join('\n\n')
```

### REV11-11.2-LIB2401-GB-FALLBACK-MSGS

Target: Shared Library LIB[2401] — occurrences: 1

OLD:
```js
 const body={...sb.body,messages:[...sb.body.messages,{role:'assistant',content:sbTxt},{role:'user',content:msg+__agrTail(sb.body.messages)}]};
```
NEW:
```js
 const __b0=__sbOk?sb.body:j.body;const __a0=__sbOk?sbTxt:cureJText(p.verdict_raw,true);const body={...__b0,messages:[...__b0.messages,{role:'assistant',content:__a0},{role:'user',content:msg+__agrTail(__b0.messages)}]};
```

### REV11-11.2-LIB2402-GB-FALLBACK-META

Target: Shared Library LIB[2402] — occurrences: 1

OLD:
```js
 out.push({json:{gate_skip:false,seat,idx:i,api_model:sb.api_model||null,run_token:sb.run_token||null,F,items:G.items,msg,body}});});
```
NEW:
```js
 out.push({json:{gate_skip:false,seat,idx:i,api_model:(sb&&sb.api_model)||(j&&j.api_model)||(j&&j.body&&j.body.model)||null,run_token:(sb&&sb.run_token)||(PB0&&PB0.run_token)||PASS.run_token||null,F,items:G.items,msg,body}});});
```

### REV11-11.2-LIB3481-LGB-ESCK

Target: Shared Library LIB[3481] — occurrences: 1

OLD:
```js
 let C;try{C=gateCure2024(g.seat,p.verdict_raw,g.F,its,g.items,txt,ctx);}catch(e){return;}
```
NEW:
```js
 const __sck1=g.items.filter(x=>x.src==='E-SCK');const __sck1Add=__sck1.length?sckAddRead2024(__sck1,txt,g.seat).add:[];let C;try{C=gateCure2024(g.seat,p.verdict_raw,g.F,its.concat(__sck1Add),g.items.filter(x=>x.src!=='E-SCK'),txt,ctx);}catch(e){return;}
```

### REV11-11.2-LIB3482-LGB-NODUP

Target: Shared Library LIB[3482] — occurrences: 1

OLD:
```js
return w?SCK624.items(R1.text,w).filter(x=>x.send):[];
```
NEW:
```js
const __sentK=new Set(__sck1.map(x=>x.key));return w?SCK624.items(R1.text,w).filter(x=>x.send&&!__sentK.has(x.key)):[];
```

### REV11-11.2-LIB1921-GATESKIP-SCK

Target: Shared Library LIB[1921] — occurrences: 1

OLD:
```js
if(first.gate_skip){const __g0=gcp2024(PASS.bodies,PASS.sb_items,PB0);let __g=__g0;try{__g=lyr2024(__g0||PASS.bodies,PASS.sb_items,PB0)||__g0;}catch(e){__g=__g0;}
```
NEW:
```js
if(first.gate_skip){const __safe0=s=>String(s==null?'':s).replace(/\\+/g,'').replace(/\s+/g,' ').trim();const __g0=gcp2024(PASS.bodies,PASS.sb_items,PB0);let __g=__g0;try{__g=sckRecBody2024(__g0||PASS.bodies,PASS.sb_items,PB0,null,__safe0)||__g0;}catch(e){__g=__g0;}try{__g=lyr2024(__g||PASS.bodies,PASS.sb_items,PB0)||__g;}catch(e){__g=__g||__g0;}
```

### REV11-11.2-LIB1926-GR-FIRST-ESCK

Target: Shared Library LIB[1926] — occurrences: 1

OLD:
```js
 let C=null,cerr=null;if(!err){try{C=gateCure2024(g.seat,p.verdict_raw,g.F,its,g.items,txt,ctx);}catch(e){cerr=String(e&&e.message||e).slice(0,300);}}
```
NEW:
```js
 const __reg=g.items.filter(x=>x.src!=='E-SCK'),__sck1Items=g.items.filter(x=>x.src==='E-SCK');const __sck1Add=__sck1Items.length&&!err?sckAddRead2024(__sck1Items,txt,g.seat).add:[];
 let C=null,cerr=null;if(!err){try{C=gateCure2024(g.seat,p.verdict_raw,g.F,its.concat(__sck1Add),__reg,txt,ctx);}catch(e){cerr=String(e&&e.message||e).slice(0,300);}}
```

### REV11-11.2-LIB1927-GR-REG-FALLBACK

Target: Shared Library LIB[1927] — occurrences: 1

OLD:
```js
 const res=C?C.res:g.items.map(x=>({gid:x.gid,kind:x.kind,src:x.src,live:x.live,ans:err?'NO REPLY':'NOT READ',to:'',reason:'',line:null,cured:false,why:err?'the gate call failed: '+err:'the gate answers could not be read: '+cerr}));
```
NEW:
```js
 const res=C?C.res:__reg.map(x=>({gid:x.gid,kind:x.kind,src:x.src,live:x.live,ans:err?'NO REPLY':'NOT READ',to:'',reason:'',line:null,cured:false,why:err?'the gate call failed: '+err:'the gate answers could not be read: '+cerr}));
 const __F1={...g.F,verdict_tag:(g.F&&g.F.verdict_tag)||p.verdict_tag};const __sck1=__sck1Items.length?sckEval2024(g.seat,p.verdict_raw,__F1,its.concat(C?C.add:[]),__sck1Items,txt,ctx,err):null;
```

### REV11-11.2-LIB3467-LGS-KEEP-SCK1

Target: Shared Library LIB[3467] — occurrences: 1

OLD:
```js
C2=gateCure2024(g.seat,p.verdict_raw,g.F,its.concat(C.add),L.items.filter(x=>x.src!=='E-SCK')/* ASK 624.5: E-SCK items are cured by the re-check below */,lt,ctx);
```
NEW:
```js
C2=gateCure2024(g.seat,p.verdict_raw,g.F,its.concat(__sck1Add,C.add),L.items.filter(x=>x.src!=='E-SCK')/* ASK 624.5: E-SCK items are cured by the re-check below */,lt,ctx);
```

### REV11-11.2-LIB3471-USE-SCKEVAL

Target: Shared Library LIB[3471] — occurrences: 1

OLD:
```js
  {const __S=L.items.filter(x=>x.src==='E-SCK');LG.sck=[];LG.sckAdd=[];if(__S.length){const A=le?{}:gateRead2024(lt||'');for(const x of __S){const a=A[x.gid];if(a&&a.ans==='CHANGE'&&a.to){const lb=sbLabel0(a.to);const old=x.lines.find(l=>lb&&sbLabel0(l)===lb)||x.lines[x.lines.length-1];LG.sckAdd.push({seat:g.seat,sid:x.gid,rule:'E-GATE',item:x.kind,line:old,ans:'CHANGE',to:a.to,why:a.why});}}
   let R=null,rw='';try{R=sbApply2024(g.seat,p.verdict_raw,g.F,its.concat(C.add,(C2&&C2.add)||[],LG.sckAdd),ctx.R);rw=String((R&&R.fields&&R.fields.verdict_tag)||(R&&R.tag)||p.verdict_tag||'').toUpperCase().replace(/[^A-Z].*$/,'');}catch(e){R=null;LG.sckErr=String(e&&e.message||e).slice(0,300);}
   for(const x of __S){const a=A[x.gid];const ans=le?'NO REPLY':a?a.ans:'NOT READ';const still=!R||!rw?true:SCK624.open(R.text,rw,x.key);const cured=ans==='CHANGE'&&!still;LG.sck.push({gid:x.gid,kind:x.kind,key:x.key,lines:x.lines,ans,to:a&&a.to||'',reason:a&&a.why||'',cured,why:cured?'the change was applied and the re-check no longer finds the disagreement':ans==='KEEP'?'KEEP: the disagreement stays (a KEEP does not cure this item)':ans==='CHANGE'?(R?'the change was applied and the re-check still finds the disagreement':'the change could not be applied for the re-check: '+(LG.sckErr||'no verdict word after the re-check')):'no answer to this item'});}
   const u2=LG.sck.filter(z=>!z.cured).length;if(u2>0){p.drv_uncured=(p.drv_uncured||0)+u2;any=true;}}} /* ASK 624.5 (operator 19:08 CST 11-24: a KEEP is uncured) */}}
```
NEW:
```js
  {const __S=L.items.filter(x=>x.src==='E-SCK');const __ev=sckEval2024(g.seat,p.verdict_raw,{...g.F,verdict_tag:(g.F&&g.F.verdict_tag)||p.verdict_tag},its.concat(__sck1Add,C.add,(C2&&C2.add)||[]),__S,lt,ctx,le);LG.sck=__ev.sck;LG.sckAdd=__ev.sckAdd;if(__ev.err)LG.sckErr=__ev.err;if(__ev.uncured>0){p.drv_uncured=(p.drv_uncured||0)+__ev.uncured;any=true;}} /* ASK 624.5 (operator 19:08 CST 11-24: a KEEP is uncured) */}}
```

### REV11-11.2-LIB3472-COUNT-SCK1

Target: Shared Library LIB[3472] — occurrences: 1

OLD:
```js
 const u=C?Math.max(0,C.uncured-(LG?LG.off:0)):0;if(u>0){p.drv_uncured=(p.drv_uncured||0)+u;any=true;}
```
NEW:
```js
 const __u1=__sck1?__sck1.uncured:0;const u=C?Math.max(0,C.uncured-(LG?LG.off:0)):0;if(u+__u1>0){p.drv_uncured=(p.drv_uncured||0)+u+__u1;any=true;}
```

### REV11-11.2-LIB3474-AUDIT-SCK1-SHARED

Target: Shared Library LIB[3474] — occurrences: 1

OLD:
```js
 {let __r=[],__e=null;try{const R1=C&&C.R2&&C.R2.R1;if(R1&&typeof R1.text==='string'){const w=String((R1.fields&&R1.fields.verdict_tag)||R1.tag||p.verdict_tag||'').toUpperCase().replace(/[^A-Z].*$/,'');if(w)__r=SCK624.items(R1.text,w).filter(x=>!x.send);}}catch(e){__e=String(e&&e.message||e).slice(0,300);}if(__e)p.verdict_raw+='\n[AUDIT v60: SELF-CHECK FAULT (ASK 624.5) -- SEAT: '+g.seat+'; the self-check threw and was not run: '+safe(__e)+'. REVIEW THIS ROW.]';for(const x of __r)p.verdict_raw+='\n[AUDIT v60: SELF-CHECK RECORD ONLY (ASK 624.5) -- SEAT: '+g.seat+'; '+x.kind+': '+safe(x.text).slice(0,900)+(x.kind==='SELF-CHECK FAULT'?' The WHICH HOLDS check was not run.]':' NOT SENT: no apply path for this line.]');} /* ASK 624.5: faults and record-only items are written on every path */if(LG&&LG.sck&&LG.sck.length)p.verdict_raw+='\n'+LG.sck.map(r=>'[AUDIT v60: SELF-CHECK (ASK 624.5) -- SEAT: '+g.seat+'; '+r.gid+' '+r.kind+'; ANSWER: '+r.ans+'; '+(r.cured?'CURED':'UNCURED, counted in drv_uncured')+': '+safe(r.why)+'. REVIEW THIS ROW.]').join('\n'); /* ASK 624.5 */
```
NEW:
```js
 {const R1=(C&&C.R2&&C.R2.R1)||(()=>{try{return sbApply2024(g.seat,p.verdict_raw,g.F,its.concat(__sck1Add),ctx.R);}catch(e){return null;}})();const __ra=sckRecAppend2024(p.verdict_raw,g.seat,R1,p.verdict_tag,safe);if(__ra)p.verdict_raw+=__ra;} const __sr1=__sck1?sckRowsAudit2024(__sck1.sck,__sck1Items,g.seat,__LRL,g.run_token,g.api_model,g.msg,txt,err||cerr,T,!res.length,safe):null;if(__sr1&&__sr1.audits.length)p.verdict_raw+='\n'+__sr1.audits.join('\n');const __srL=(LG&&LG.sck&&LG.sck.length)?sckRowsAudit2024(LG.sck,LG.L.items,g.seat,__LRL,g.run_token,g.api_model,null,null,LG.le,T,false,safe):null;if(__srL&&__srL.audits.length)p.verdict_raw+='\n'+__srL.audits.join('\n');
```

### REV11-11.2-LIB3475-ADD-SCK1

Target: Shared Library LIB[3475] — occurrences: 1

OLD:
```js
 bodies[g.idx]=JSON.stringify(b);if(C)C.add.forEach(x=>add.push(x));if(LG&&LG.C2)LG.C2.add.forEach(x=>add.push(x));if(LG&&LG.sckAdd)LG.sckAdd.forEach(x=>add.push(x)); /* ASK 624.5 */
```
NEW:
```js
 bodies[g.idx]=JSON.stringify(b);if(C)C.add.forEach(x=>add.push(x));if(__sck1&&__sck1.sckAdd)__sck1.sckAdd.forEach(x=>add.push(x));if(LG&&LG.C2)LG.C2.add.forEach(x=>add.push(x));if(LG&&LG.sckAdd)LG.sckAdd.forEach(x=>add.push(x)); /* ASK 624.5 */
```

### REV11-11.2-LIB3476-SEATS-SCK1

Target: Shared Library LIB[3476] — occurrences: 1

OLD:
```js
 seats.push({seat:g.seat,items:res.length,cured:res.filter(r=>r.cured).length,uncured_counted:u,fresh:C?C.fresh.length:0,error:err||cerr||null,...(LG?{late:{items:LG.L.items.length,cured_changes:LG.off,error:LG.le||null}}:{})});
```
NEW:
```js
 seats.push({seat:g.seat,items:res.length+(__sck1?__sck1.sck.length:0),cured:res.filter(r=>r.cured).length+(__sck1?__sck1.sck.filter(r=>r.cured).length:0),uncured_counted:u+__u1,fresh:C?C.fresh.length:0,error:err||cerr||null,...(LG?{late:{items:LG.L.items.length,cured_changes:LG.off,error:LG.le||null}}:{})});
```

### REV11-11.2-LIB3478-ROWS-SCK1-SHARED

Target: Shared Library LIB[3478] — occurrences: 1

OLD:
```js
 if(LG&&LG.sck)LG.sck.forEach(r=>rows.push({run_token:g.run_token,seat:g.seat,seat_role:__LRL,judge_model:g.api_model,kind:'send_back',rule:'E-SCK',item:'SELF-CHECK '+r.gid+' '+r.kind,flagged_line:String(((LG.L.items.find(x=>x.gid===r.gid)||{}).lines||[]).join('\n'))||null,prompt_sent:null,full_reply:null,reply_error:LG.le,response_line:null,cure_status:r.cured?'CURED':'UNCURED',cure_reason:'SELF-CHECK '+r.ans+(r.to?' TO: '+String(r.to).slice(0,600):'')+(r.reason?' -- '+String(r.reason).slice(0,400):'')+' | '+r.why+(r.cured?'':' (counted in drv_uncured)')+' (ASK 624.5)',at:T}));});
```
NEW:
```js
 if(__sr1&&__sr1.rows.length)rows.push(...__sr1.rows);if(__srL&&__srL.rows.length)rows.push(...__srL.rows);});
```

### REV11-11.2-LIB1932-NON-GB-SCK-REC

Target: Shared Library LIB[1932] — occurrences: 1

OLD:
```js
{const __g=gcp2024(bodies,(PASS.sb_items||[]).concat(add),PB0);if(__g)__g.forEach((x,i)=>bodies[i]=x);}
```
NEW:
```js
{const __g=gcp2024(bodies,(PASS.sb_items||[]).concat(add),PB0);if(__g)__g.forEach((x,i)=>bodies[i]=x);}{const __sr=sckRecBody2024(bodies,(PASS.sb_items||[]).concat(add),PB0,new Set(GB.map(x=>x.seat)),safe);if(__sr)__sr.forEach((x,i)=>bodies[i]=x);}
```

## Repack verification

```js
{
 "verify_main": {
  "checks": {
   "V1_roundtrip_bytes_identical": true,
   "V1b_idx_matches_exact_offsets": true,
   "V2_header_sha_matches": true,
   "V2b_header_linecount_matches": true,
   "V3_all_map_entries_rebuild_to_n": true,
   "V4a_all_map_sources_compile": true,
   "V4b_all_code_nodes_compile": true,
   "V5_all_stubs_rebuild": true
  },
  "failures": [],
  "lib_sha16": "4231a77b722d67f8",
  "header_sha": "4231a77b722d67f8",
  "map_sha16_engine": "b595be02d5b2711d"
 },
 "verify_child": {
  "checks": {
   "V4b_all_code_nodes_compile": true,
   "V5_all_stubs_rebuild": true
  },
  "failures": [],
  "stub_nodes": 16
 },
 "verify_rest_of_json_identical": true,
 "verify_no_new_computed_dollar": true,
 "child_changed": false,
 "ok": true
}
```

## File hashes (SHA-256)

| file | sha256 |
|---|---|

