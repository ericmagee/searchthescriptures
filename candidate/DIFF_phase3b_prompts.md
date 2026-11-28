# PHASE3B-PROMPTS (Package B: 1A + 1B + 1C on Package A) exact diff

Base: `candidate\wf_main_phase4_eff_candidate.json` (Shared Library sha `29d1bcf0f80f102c`, engine MAP sha `218b849e8b3eb4eb`). Candidate: `candidate\wf_main_phase4_3b_candidate.json` (Shared Library sha `79bfc276fca02551`, engine MAP sha `5e2da81c9097eebd`).

## Nodes changed

**main moMxiV4Irg1uRBZN (TRUTH - ORACLE_DEBATE_V1 (BB-4607))**: Shared Library (1370009 -> 1377294 chars, sha256 74d53bafd2a9ad22 -> 88563a56cfd4ed37); Judge Enforcer Resend Build (541 -> 6140 chars, sha256 abd0dd9eed64cbc6 -> 59170e7ba4dcf75a); Alt Judge Enforcer Resend Build (545 -> 6180 chars, sha256 c0eb6f49f28bee9a -> d5e3c626328d3787) | connections: Judge Enforcer Retry Needed?, Alt Judge Enforcer Retry Needed?

**child MqQHRl7mQQ0z8QdT (ODV1 Alternate Pass)**: R2 Alt Judge Enforcer Resend Build (548 -> 6210 chars, sha256 84044d00908a43ef -> a9a6501256a70217) | connections: R2 Alt Judge Enforcer Retry Needed?

## Shared Library

LIB lines changed: LIB[3192] (users: Alt Judge Enforcer Build, Judge Enforcer Build, R2 Alt Judge Enforcer Build); LIB[3206] (users: Alt Judge Enforcer Build, Judge Enforcer Build, R2 Alt Judge Enforcer Build); LIB[3456] (users: Alt Judge Enforcer Record, Judge Enforcer Record, R2 Alt Judge Enforcer Record); LIB[3458] (users: Alt Judge Enforcer Record, Judge Enforcer Record, R2 Alt Judge Enforcer Record); LIB[3916] (users: Reread Build, Alt Reread Build, R2 Alt Reread Build); LIB[3917] (users: Reread Build, Alt Reread Build, R2 Alt Reread Build); LIB[3918] (users: Reread Build, Alt Reread Build, R2 Alt Reread Build); LIB[3923] (users: Reread Build, Alt Reread Build, R2 Alt Reread Build); LIB[3928] (users: Reread Build, Alt Reread Build, R2 Alt Reread Build); LIB[3929] (users: Reread Build, Alt Reread Build, R2 Alt Reread Build). MAP n changed: {"Alt Judge Enforcer Build":{"old":144174,"new":144632},"Alt Judge Enforcer Record":{"old":64445,"new":68891},"Judge Enforcer Build":{"old":131089,"new":131547},"Judge Enforcer Record":{"old":64239,"new":68673},"R2 Alt Judge Enforcer Build":{"old":144219,"new":144677},"R2 Alt Judge Enforcer Record":{"old":64475,"new":68930},"Reread Build":{"old":4029,"new":5445},"Alt Reread Build":{"old":4037,"new":5453},"R2 Alt Reread Build":{"old":4043,"new":5459}}.

## Every edit (exact find -> replace; each matched exactly the stated number of times)

### P3B-1A-RULE-EANS

Target: Shared Library LIB[3192] — occurrences: 1

OLD:
```js
Decide FIRST what the right grade is: MEETS only when the answer shows, in its own words, how the verse fits the answering side\'s case, or why the stated meaning does not follow from what the verse says. 
```
NEW:
```js
Decide FIRST what the right grade is: MEETS only when the answer shows, in its own words, how the verse fits the answering side\'s case, or why the stated meaning does not follow from what the verse says. By Commitment 8 (Isaiah 28:10), an answer whose fit rests on a fact that the quoted rows, read together, do not give does not meet the press (one verse read alone does not give a contested fact): when a judge grades an answer MISSES and names a fact the quoted rows do not give, DISAGREE with RIGHT: MEETS only if you quote in your reason the rows in the item that state or give that fact; if the quoted rows do not give that fact, AGREE with RIGHT: MISSES. 
```

### P3B-1A-ESR-BASE

Target: Shared Library LIB[3206] — occurrences: 1

OLD:
```js
ESR_BASE=8834,
```
NEW:
```js
ESR_BASE=9292,
```

### P3B-1B-strip-jb0-points

Target: Shared Library LIB[3916] — occurrences: 1

OLD:
```js
const RULES=U0.slice(0,at);
```
NEW:
```js
const RULES0=U0.slice(0,at);const piAt=RULES0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');const RULES=piAt>=0?RULES0.slice(0,piAt):RULES0;
```

### P3B-1B-harvest-points

Target: Shared Library LIB[3917] — occurrences: 1

OLD:
```js
const blocks={};const ids=[];for(const j of JB){for(const p of String(j.body.messages[1].content||'').split(/\n\n(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m&&!(m[1] in blocks))blocks[m[1]]=p;}for(const x of j.ids)ids.push(x);}
```
NEW:
```js
const blocks={};const ids=[];const piById={};for(const j of JB){const u=String(j.body.messages[1].content||'');const ia=u.search(/\n\nITEM [A-Z]+\d+ \(/);const hd=ia>=0?u.slice(0,ia):u;const pm=hd.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');if(pm>=0){const bp=hd.slice(pm+2).replace(/^[^\n]*\n?/,'');for(const ln of bp.split(/\n(?=- for )/)){const m=ln.match(/^- for ([^()]+?) \((.+? vs .+?, the judge's own P\d+)\): ([\s\S]*)$/);if(!m)continue;for(const id of m[1].split(/\s*,\s*/)){const k=id.trim();if(k)(piById[k]=piById[k]||[]).push({meta:m[2],e:m[3]});}}}for(const p of u.split(/\n\n(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m&&!(m[1] in blocks))blocks[m[1]]=p;}for(const x of j.ids)ids.push(x);}
```

### P3B-1B-head-reason

Target: Shared Library LIB[3918] — occurrences: 1

OLD:
```js
const HEAD='SECOND READING. Each ITEM below is shown as it was first read. After that reading one judge was sent the enforcer\'s reason and replaced its line; the replaced line is given under the ITEM. Read only the replaced line, under the same rule and beside the same record, as the line of the id named. A replaced line is judged as it now stands: its grade, its ground and its quotations. Reply with exactly one ENFORCER line for each REPLY LINE DUE, in the form above, and nothing else.';
```
NEW:
```js
const HEAD='SECOND READING. Each ITEM below is shown as it was first read. After that reading one judge was sent the enforcer\'s first-reading reason and replaced its line; both the first-reading reason and the replaced line are given under the ITEM. Read only the replaced line, under the same rule and beside the same record, as the line of the id named, checking whether the replaced line cures the defect named in the first reading and stands under the rule: its grade, its ground and its quotations. Reply with exactly one ENFORCER line for each REPLY LINE DUE, in the form above, and nothing else.';
```

### P3B-1B-show-first-reason

Target: Shared Library LIB[3923] — occurrences: 1

OLD:
```js
 const text=blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+'\nTHE REPLACED LINE of '+y.id+', written after the send-back in place of its line above:\n'+String(x.to).trim()+'\nREPLY LINE DUE: '+y.id;
```
NEW:
```js
 const r1Txt=String(x.reason==null?'':x.reason).trim();const text=blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+(r1Txt?'\nTHE FIRST READING OF '+y.id+' (sent to the judge at the send-back):\n'+r1Txt:'')+'\nTHE REPLACED LINE of '+y.id+', written after the send-back in place of its line above:\n'+String(x.to).trim()+'\nREPLY LINE DUE: '+y.id;
```

### P3B-1B-collect-points

Target: Shared Library LIB[3928] — occurrences: 1

OLD:
```js
return C.map((c,ci)=>({json:{rr_skip:false,call:ci+1,calls:C.length,model,run_token,not_checked:ci===0?not_checked:[],ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,from:x.from,reason:x.reason})),
```
NEW:
```js
return C.map((c,ci)=>{const PE=[];for(const x of c)for(const q of (piById[x.id]||[])){const o=PE.find(y=>y.meta===q.meta&&y.e===q.e);if(o){if(!o.ids.includes(x.id))o.ids.push(x.id);}else PE.push({ids:[x.id],meta:q.meta,e:q.e});}const PS=PE.length?'\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\n'+PE.map(y=>'- for '+y.ids.join(', ')+' ('+y.meta+'): '+y.e).join('\n'):'';return {json:{rr_skip:false,call:ci+1,calls:C.length,model,run_token,not_checked:ci===0?not_checked:[],ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,from:x.from,reason:x.reason})),
```

### P3B-1B-attach-points

Target: Shared Library LIB[3929] — occurrences: 1

OLD:
```js
 body:{model,max_tokens:Math.max(Number(JB[0].body.max_tokens)||0,8000),temperature:0,messages:[{role:'system',content:SYS},{role:'user',content:RULES+'\n\n'+HEAD+'\n\n'+c.map(x=>x.text).join('\n\n')}]}}}));
```
NEW:
```js
 body:{model,max_tokens:Math.max(Number(JB[0].body.max_tokens)||0,8000),temperature:0,messages:[{role:'system',content:SYS},{role:'user',content:RULES+PS+'\n\n'+HEAD+'\n\n'+c.map(x=>x.text).join('\n\n')}]}}};});
```

### P3B-1C-wire-main

Target: main connection `Judge Enforcer Retry Needed?` main[1]: `Judge Enforcer Record` -> `Judge Enforcer Resend Build`

### P3B-1C-wire-alt

Target: main connection `Alt Judge Enforcer Retry Needed?` main[1]: `Alt Judge Enforcer Record` -> `Alt Judge Enforcer Resend Build`

### P3B-1C-wire-r2

Target: child connection `R2 Alt Judge Enforcer Retry Needed?` main[1]: `R2 Alt Judge Enforcer Record` -> `R2 Alt Judge Enforcer Resend Build`

### P3B-1C-resend-build-JudgeEnforcerResendBuild

Target: main node "Judge Enforcer Resend Build" — occurrences: 1

OLD:
```js
const RB=$('Judge Enforcer Retry Build').all().map(x=>x.json),RR=$input.all().map(x=>x.json),out=[];  
RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
return out.length?out:[{json:{ers_resend:false}}];
```
NEW:
```js
if(false){$("Judge Enforcer Build");$("Judge Enforcer Call openrouter");$("Judge Enforcer Retry Build");$("Judge Enforcer Retry Call openrouter");}
const RB=$('Judge Enforcer Retry Build').all().map(x=>x.json),out=[];
let RR=[];try{if($('Judge Enforcer Retry Call openrouter').isExecuted)RR=$('Judge Enforcer Retry Call openrouter').all().map(x=>x.json);}catch(e){RR=[];}
if(RR.length)RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
try{
 let B=[];try{B=$('Judge Enforcer Build').all().map(x=>x.json);}catch(e){B=[];}
 let R0=[];try{if($('Judge Enforcer Call openrouter').isExecuted)R0=$('Judge Enforcer Call openrouter').all().map(x=>x.json);}catch(e){R0=[];}
 const first=B[0]||{};
 if(!first.je_skip&&B.length&&R0.length){
  let nb=B.slice(),nr=R0.slice();
  if(RR.length){const nbx=[],nrx=[];B.forEach((b,i)=>{const hs=RB.map((h,k)=>({h,r:RR[k]})).filter(z=>z.h&&z.h.esr_retry===true&&z.h.esr_of===i);if(!hs.length){nbx.push(b);nrx.push(R0[i]);return;}for(const z of hs){nbx.push({...b,ids:z.h.ids,body:z.h.body});nrx.push(z.r||{});}});nb=nbx;nr=nrx;}
  const V1={};const RX=/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)(?:\s*(?:\(\s*[A-Za-z][\w.-]*\s*\)|,\s*[A-Za-z][\w.-]*))?\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i;
  const __eplSame=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const a=ids.map(x=>String(x.grade||'')+'|'+String(x.flagged_line||''));return a.every(y=>y===a[0]);};
  nr.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){return;}if(!txt.trim())return;const __sk=[];
   for(const l of txt.split('\n')){let __t=l.replace(/[*_`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)\s*\)\s*((?:--|—|–|-)[\s\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(RX);
    if(m&&!/\./.test(m[1])){const __c=((nb[i]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplSame(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!V1[id])V1[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}
    if(m){V1[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};continue;}
    const s=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\d/i.test(s[1]))__sk.push(s);}
   if(__sk.length){const ids=((nb[i]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!V1[id]){const s=__sk[k];V1[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase()};}});}
  });
  const byBlk=new Map();let sys0=null,hdr0=null;
  nb.forEach((b,i)=>{if(!b||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages)||b.body.messages.length<2)return;
   if(sys0==null)sys0=String(b.body.messages[0].content||'');
   const u=String(b.body.messages[1].content||'');const at=u.search(/\n\nITEM [A-Z]+\d+ \(/);
   if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
   const blks={};for(const p of u.split(/\n\n(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m)blks[m[1]]=p;}
   for(const x of b.ids){if(!x||x.rule!=='E-ANS')continue;const id=String(x.id||'').toUpperCase();const v=V1[id];if(!v||v.v!=='DISAGREE')continue;
    const g0=String(x.grade||'').toUpperCase();const g=g0==='FAILS'?'MISSES':g0;
    if(!((g==='MEETS'&&v.right==='MISSES')||(g==='MISSES'&&v.right==='MEETS')))continue;
    const bk=id.split('.')[0];const blk=blks[bk];if(!blk)continue;
    if(!byBlk.has(bk))byBlk.set(bk,{bk,blk,ids:[]});const gEnt=byBlk.get(bk);if(!gEnt.ids.some(z=>String(z.id).toUpperCase()===id))gEnt.ids.push({...x,id});
   }
  });
  if(byBlk.size&&sys0!=null&&hdr0!=null){
   const CALL_CHARS=40000;const batches=[[]];let used=0;
   for(const gEnt of byBlk.values()){
    const rline=gEnt.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+gEnt.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'\nREPLY LINE DUE FOR THIS ITEM: '+gEnt.ids[0].id;
    const txt=gEnt.blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+rline;
    const sz=txt.length+2;
    if(used+sz>CALL_CHARS&&batches[batches.length-1].length){batches.push([]);used=0;}
    batches[batches.length-1].push({bk:gEnt.bk,ids:gEnt.ids,txt});used+=sz;
   }
   const b0=nb.find(x=>x&&x.body)||first;const mt=Math.max(Number(b0.body&&b0.body.max_tokens)||0,16000);
   batches.forEach((c,ci)=>{if(!c.length)return;const body={model:b0.model,max_tokens:mt,temperature:0,messages:[{role:'system',content:sys0},{role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}]};
    out.push({json:{ers_resend:true,ers_s2:true,s2_call:ci+1,s2_calls:batches.length,ids:c.flatMap(z=>z.ids),body,model:b0.model,run_token:b0.run_token||first.run_token||null}});});
  }
 }
}catch(__e){if(out.length)out[0].json.s2_build_error=String(__e&&__e.message||__e).slice(0,200);}
return out.length?out:[{json:{ers_resend:false}}];
```

### P3B-1C-resend-build-AltJudgeEnforcerResendBuild

Target: main node "Alt Judge Enforcer Resend Build" — occurrences: 1

OLD:
```js
const RB=$('Alt Judge Enforcer Retry Build').all().map(x=>x.json),RR=$input.all().map(x=>x.json),out=[];  
RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
return out.length?out:[{json:{ers_resend:false}}];
```
NEW:
```js
if(false){$("Alt Judge Enforcer Build");$("Alt Judge Enforcer Call openrouter");$("Alt Judge Enforcer Retry Build");$("Alt Judge Enforcer Retry Call openrouter");}
const RB=$('Alt Judge Enforcer Retry Build').all().map(x=>x.json),out=[];
let RR=[];try{if($('Alt Judge Enforcer Retry Call openrouter').isExecuted)RR=$('Alt Judge Enforcer Retry Call openrouter').all().map(x=>x.json);}catch(e){RR=[];}
if(RR.length)RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
try{
 let B=[];try{B=$('Alt Judge Enforcer Build').all().map(x=>x.json);}catch(e){B=[];}
 let R0=[];try{if($('Alt Judge Enforcer Call openrouter').isExecuted)R0=$('Alt Judge Enforcer Call openrouter').all().map(x=>x.json);}catch(e){R0=[];}
 const first=B[0]||{};
 if(!first.je_skip&&B.length&&R0.length){
  let nb=B.slice(),nr=R0.slice();
  if(RR.length){const nbx=[],nrx=[];B.forEach((b,i)=>{const hs=RB.map((h,k)=>({h,r:RR[k]})).filter(z=>z.h&&z.h.esr_retry===true&&z.h.esr_of===i);if(!hs.length){nbx.push(b);nrx.push(R0[i]);return;}for(const z of hs){nbx.push({...b,ids:z.h.ids,body:z.h.body});nrx.push(z.r||{});}});nb=nbx;nr=nrx;}
  const V1={};const RX=/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)(?:\s*(?:\(\s*[A-Za-z][\w.-]*\s*\)|,\s*[A-Za-z][\w.-]*))?\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i;
  const __eplSame=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const a=ids.map(x=>String(x.grade||'')+'|'+String(x.flagged_line||''));return a.every(y=>y===a[0]);};
  nr.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){return;}if(!txt.trim())return;const __sk=[];
   for(const l of txt.split('\n')){let __t=l.replace(/[*_`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)\s*\)\s*((?:--|—|–|-)[\s\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(RX);
    if(m&&!/\./.test(m[1])){const __c=((nb[i]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplSame(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!V1[id])V1[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}
    if(m){V1[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};continue;}
    const s=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\d/i.test(s[1]))__sk.push(s);}
   if(__sk.length){const ids=((nb[i]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!V1[id]){const s=__sk[k];V1[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase()};}});}
  });
  const byBlk=new Map();let sys0=null,hdr0=null;
  nb.forEach((b,i)=>{if(!b||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages)||b.body.messages.length<2)return;
   if(sys0==null)sys0=String(b.body.messages[0].content||'');
   const u=String(b.body.messages[1].content||'');const at=u.search(/\n\nITEM [A-Z]+\d+ \(/);
   if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
   const blks={};for(const p of u.split(/\n\n(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m)blks[m[1]]=p;}
   for(const x of b.ids){if(!x||x.rule!=='E-ANS')continue;const id=String(x.id||'').toUpperCase();const v=V1[id];if(!v||v.v!=='DISAGREE')continue;
    const g0=String(x.grade||'').toUpperCase();const g=g0==='FAILS'?'MISSES':g0;
    if(!((g==='MEETS'&&v.right==='MISSES')||(g==='MISSES'&&v.right==='MEETS')))continue;
    const bk=id.split('.')[0];const blk=blks[bk];if(!blk)continue;
    if(!byBlk.has(bk))byBlk.set(bk,{bk,blk,ids:[]});const gEnt=byBlk.get(bk);if(!gEnt.ids.some(z=>String(z.id).toUpperCase()===id))gEnt.ids.push({...x,id});
   }
  });
  if(byBlk.size&&sys0!=null&&hdr0!=null){
   const CALL_CHARS=40000;const batches=[[]];let used=0;
   for(const gEnt of byBlk.values()){
    const rline=gEnt.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+gEnt.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'\nREPLY LINE DUE FOR THIS ITEM: '+gEnt.ids[0].id;
    const txt=gEnt.blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+rline;
    const sz=txt.length+2;
    if(used+sz>CALL_CHARS&&batches[batches.length-1].length){batches.push([]);used=0;}
    batches[batches.length-1].push({bk:gEnt.bk,ids:gEnt.ids,txt});used+=sz;
   }
   const b0=nb.find(x=>x&&x.body)||first;const mt=Math.max(Number(b0.body&&b0.body.max_tokens)||0,16000);
   batches.forEach((c,ci)=>{if(!c.length)return;const body={model:b0.model,max_tokens:mt,temperature:0,messages:[{role:'system',content:sys0},{role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}]};
    out.push({json:{ers_resend:true,ers_s2:true,s2_call:ci+1,s2_calls:batches.length,ids:c.flatMap(z=>z.ids),body,model:b0.model,run_token:b0.run_token||first.run_token||null}});});
  }
 }
}catch(__e){if(out.length)out[0].json.s2_build_error=String(__e&&__e.message||__e).slice(0,200);}
return out.length?out:[{json:{ers_resend:false}}];
```

### P3B-1C-resend-build-R2AltJudgeEnforcerResendBuild

Target: child node "R2 Alt Judge Enforcer Resend Build" — occurrences: 1

OLD:
```js
const RB=$('R2 Alt Judge Enforcer Retry Build').all().map(x=>x.json),RR=$input.all().map(x=>x.json),out=[];  
RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
return out.length?out:[{json:{ers_resend:false}}];
```
NEW:
```js
if(false){$("R2 Alt Judge Enforcer Build");$("R2 Alt Judge Enforcer Call openrouter");$("R2 Alt Judge Enforcer Retry Build");$("R2 Alt Judge Enforcer Retry Call openrouter");}
const RB=$('R2 Alt Judge Enforcer Retry Build').all().map(x=>x.json),out=[];
let RR=[];try{if($('R2 Alt Judge Enforcer Retry Call openrouter').isExecuted)RR=$('R2 Alt Judge Enforcer Retry Call openrouter').all().map(x=>x.json);}catch(e){RR=[];}
if(RR.length)RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
try{
 let B=[];try{B=$('R2 Alt Judge Enforcer Build').all().map(x=>x.json);}catch(e){B=[];}
 let R0=[];try{if($('R2 Alt Judge Enforcer Call openrouter').isExecuted)R0=$('R2 Alt Judge Enforcer Call openrouter').all().map(x=>x.json);}catch(e){R0=[];}
 const first=B[0]||{};
 if(!first.je_skip&&B.length&&R0.length){
  let nb=B.slice(),nr=R0.slice();
  if(RR.length){const nbx=[],nrx=[];B.forEach((b,i)=>{const hs=RB.map((h,k)=>({h,r:RR[k]})).filter(z=>z.h&&z.h.esr_retry===true&&z.h.esr_of===i);if(!hs.length){nbx.push(b);nrx.push(R0[i]);return;}for(const z of hs){nbx.push({...b,ids:z.h.ids,body:z.h.body});nrx.push(z.r||{});}});nb=nbx;nr=nrx;}
  const V1={};const RX=/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)(?:\s*(?:\(\s*[A-Za-z][\w.-]*\s*\)|,\s*[A-Za-z][\w.-]*))?\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i;
  const __eplSame=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const a=ids.map(x=>String(x.grade||'')+'|'+String(x.flagged_line||''));return a.every(y=>y===a[0]);};
  nr.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){return;}if(!txt.trim())return;const __sk=[];
   for(const l of txt.split('\n')){let __t=l.replace(/[*_`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)\s*\)\s*((?:--|—|–|-)[\s\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(RX);
    if(m&&!/\./.test(m[1])){const __c=((nb[i]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplSame(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!V1[id])V1[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}
    if(m){V1[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};continue;}
    const s=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\d/i.test(s[1]))__sk.push(s);}
   if(__sk.length){const ids=((nb[i]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!V1[id]){const s=__sk[k];V1[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase()};}});}
  });
  const byBlk=new Map();let sys0=null,hdr0=null;
  nb.forEach((b,i)=>{if(!b||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages)||b.body.messages.length<2)return;
   if(sys0==null)sys0=String(b.body.messages[0].content||'');
   const u=String(b.body.messages[1].content||'');const at=u.search(/\n\nITEM [A-Z]+\d+ \(/);
   if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
   const blks={};for(const p of u.split(/\n\n(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m)blks[m[1]]=p;}
   for(const x of b.ids){if(!x||x.rule!=='E-ANS')continue;const id=String(x.id||'').toUpperCase();const v=V1[id];if(!v||v.v!=='DISAGREE')continue;
    const g0=String(x.grade||'').toUpperCase();const g=g0==='FAILS'?'MISSES':g0;
    if(!((g==='MEETS'&&v.right==='MISSES')||(g==='MISSES'&&v.right==='MEETS')))continue;
    const bk=id.split('.')[0];const blk=blks[bk];if(!blk)continue;
    if(!byBlk.has(bk))byBlk.set(bk,{bk,blk,ids:[]});const gEnt=byBlk.get(bk);if(!gEnt.ids.some(z=>String(z.id).toUpperCase()===id))gEnt.ids.push({...x,id});
   }
  });
  if(byBlk.size&&sys0!=null&&hdr0!=null){
   const CALL_CHARS=40000;const batches=[[]];let used=0;
   for(const gEnt of byBlk.values()){
    const rline=gEnt.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+gEnt.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'\nREPLY LINE DUE FOR THIS ITEM: '+gEnt.ids[0].id;
    const txt=gEnt.blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+rline;
    const sz=txt.length+2;
    if(used+sz>CALL_CHARS&&batches[batches.length-1].length){batches.push([]);used=0;}
    batches[batches.length-1].push({bk:gEnt.bk,ids:gEnt.ids,txt});used+=sz;
   }
   const b0=nb.find(x=>x&&x.body)||first;const mt=Math.max(Number(b0.body&&b0.body.max_tokens)||0,16000);
   batches.forEach((c,ci)=>{if(!c.length)return;const body={model:b0.model,max_tokens:mt,temperature:0,messages:[{role:'system',content:sys0},{role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}]};
    out.push({json:{ers_resend:true,ers_s2:true,s2_call:ci+1,s2_calls:batches.length,ids:c.flatMap(z=>z.ids),body,model:b0.model,run_token:b0.run_token||first.run_token||null}});});
  }
 }
}catch(__e){if(out.length)out[0].json.s2_build_error=String(__e&&__e.message||__e).slice(0,200);}
return out.length?out:[{json:{ers_resend:false}}];
```

### P3B-1C-map-s2load-JudgeEnforcerRecord

Target: Shared Library MAP[Judge Enforcer Record].p[7] — occurrences: 1

OLD:
```js
const __esr={retried:[],halves:0,why:{}};try{if($('Judge Enforcer Retry Call openrouter').isExecuted){const RB=$('Judge Enforcer Retry Build').all().map(x=>x.json),RR=$('Judge Enforcer Retry Call openrouter').all().map(x=>x.json);const nb=[],nr=[];try{if($('Judge Enforcer Resend Call openrouter').isExecuted){const SB=$('Judge Enforcer Resend Build').all().map(x=>x.json),SR=$('Judge Enforcer Resend Call openrouter').all().map(x=>x.json);SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&SR[j]){RR[s.ers_k]=SR[j];__esr.resent=(__esr.resent||0)+1;}});}}catch(e){__esr.resend_error=String(e&&e.message||e).slice(0,120);} /* pkgERS */
```
NEW:
```js
const __s2B=[],__s2R=[];let __s2Err=null;try{if($('Judge Enforcer Resend Call openrouter').isExecuted){const SB=$('Judge Enforcer Resend Build').all().map(x=>x.json),SR=$('Judge Enforcer Resend Call openrouter').all().map(x=>x.json);SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&s.ers_s2===true){__s2B.push(s);__s2R.push(SR[j]||{});}});}}catch(e){__s2Err=String(e&&e.message||e).slice(0,160);}
const __esr={retried:[],halves:0,why:{}};try{if($('Judge Enforcer Retry Call openrouter').isExecuted){const RB=$('Judge Enforcer Retry Build').all().map(x=>x.json),RR=$('Judge Enforcer Retry Call openrouter').all().map(x=>x.json);const nb=[],nr=[];try{if($('Judge Enforcer Resend Call openrouter').isExecuted){const SB=$('Judge Enforcer Resend Build').all().map(x=>x.json),SR=$('Judge Enforcer Resend Call openrouter').all().map(x=>x.json);SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&!s.ers_s2&&s.ers_k!==undefined&&SR[j]){RR[s.ers_k]=SR[j];__esr.resent=(__esr.resent||0)+1;}});}}catch(e){__esr.resend_error=String(e&&e.message||e).slice(0,120);} /* pkgERS */
```

### P3B-1C-map-s2load-AltJudgeEnforcerRecord

Target: Shared Library MAP[Alt Judge Enforcer Record].p[7] — occurrences: 1

OLD:
```js
const __esr={retried:[],halves:0,why:{}};try{if($('Alt Judge Enforcer Retry Call openrouter').isExecuted){const RB=$('Alt Judge Enforcer Retry Build').all().map(x=>x.json),RR=$('Alt Judge Enforcer Retry Call openrouter').all().map(x=>x.json);const nb=[],nr=[];try{if($('Alt Judge Enforcer Resend Call openrouter').isExecuted){const SB=$('Alt Judge Enforcer Resend Build').all().map(x=>x.json),SR=$('Alt Judge Enforcer Resend Call openrouter').all().map(x=>x.json);SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&SR[j]){RR[s.ers_k]=SR[j];__esr.resent=(__esr.resent||0)+1;}});}}catch(e){__esr.resend_error=String(e&&e.message||e).slice(0,120);} /* pkgERS */
```
NEW:
```js
const __s2B=[],__s2R=[];let __s2Err=null;try{if($('Alt Judge Enforcer Resend Call openrouter').isExecuted){const SB=$('Alt Judge Enforcer Resend Build').all().map(x=>x.json),SR=$('Alt Judge Enforcer Resend Call openrouter').all().map(x=>x.json);SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&s.ers_s2===true){__s2B.push(s);__s2R.push(SR[j]||{});}});}}catch(e){__s2Err=String(e&&e.message||e).slice(0,160);}
const __esr={retried:[],halves:0,why:{}};try{if($('Alt Judge Enforcer Retry Call openrouter').isExecuted){const RB=$('Alt Judge Enforcer Retry Build').all().map(x=>x.json),RR=$('Alt Judge Enforcer Retry Call openrouter').all().map(x=>x.json);const nb=[],nr=[];try{if($('Alt Judge Enforcer Resend Call openrouter').isExecuted){const SB=$('Alt Judge Enforcer Resend Build').all().map(x=>x.json),SR=$('Alt Judge Enforcer Resend Call openrouter').all().map(x=>x.json);SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&!s.ers_s2&&s.ers_k!==undefined&&SR[j]){RR[s.ers_k]=SR[j];__esr.resent=(__esr.resent||0)+1;}});}}catch(e){__esr.resend_error=String(e&&e.message||e).slice(0,120);} /* pkgERS */
```

### P3B-1C-map-s2load-R2AltJudgeEnforcerRecord

Target: Shared Library MAP[R2 Alt Judge Enforcer Record].p[7] — occurrences: 1

OLD:
```js
const __esr={retried:[],halves:0,why:{}};try{if($('R2 Alt Judge Enforcer Retry Call openrouter').isExecuted){const RB=$('R2 Alt Judge Enforcer Retry Build').all().map(x=>x.json),RR=$('R2 Alt Judge Enforcer Retry Call openrouter').all().map(x=>x.json);const nb=[],nr=[];try{if($('R2 Alt Judge Enforcer Resend Call openrouter').isExecuted){const SB=$('R2 Alt Judge Enforcer Resend Build').all().map(x=>x.json),SR=$('R2 Alt Judge Enforcer Resend Call openrouter').all().map(x=>x.json);SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&SR[j]){RR[s.ers_k]=SR[j];__esr.resent=(__esr.resent||0)+1;}});}}catch(e){__esr.resend_error=String(e&&e.message||e).slice(0,120);} /* pkgERS */
```
NEW:
```js
const __s2B=[],__s2R=[];let __s2Err=null;try{if($('R2 Alt Judge Enforcer Resend Call openrouter').isExecuted){const SB=$('R2 Alt Judge Enforcer Resend Build').all().map(x=>x.json),SR=$('R2 Alt Judge Enforcer Resend Call openrouter').all().map(x=>x.json);SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&s.ers_s2===true){__s2B.push(s);__s2R.push(SR[j]||{});}});}}catch(e){__s2Err=String(e&&e.message||e).slice(0,160);}
const __esr={retried:[],halves:0,why:{}};try{if($('R2 Alt Judge Enforcer Retry Call openrouter').isExecuted){const RB=$('R2 Alt Judge Enforcer Retry Build').all().map(x=>x.json),RR=$('R2 Alt Judge Enforcer Retry Call openrouter').all().map(x=>x.json);const nb=[],nr=[];try{if($('R2 Alt Judge Enforcer Resend Call openrouter').isExecuted){const SB=$('R2 Alt Judge Enforcer Resend Build').all().map(x=>x.json),SR=$('R2 Alt Judge Enforcer Resend Call openrouter').all().map(x=>x.json);SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&!s.ers_s2&&s.ers_k!==undefined&&SR[j]){RR[s.ers_k]=SR[j];__esr.resent=(__esr.resent||0)+1;}});}}catch(e){__esr.resend_error=String(e&&e.message||e).slice(0,120);} /* pkgERS */
```

### P3B-1C-record-pkgES2

Target: Shared Library LIB[3456] — occurrences: 1

OLD:
```js
r.cure_reason=EAX_STATUS==='LIVE'?r.cure_reason.replace(/^ENFORCER DISAGREE/,'ENFORCER HELD (pkgEAX, not sent; W1 2904: '+note+')'):r.cure_reason+' (TRIAL pkgEAX: would not be sent: '+note+')';}}
```
NEW:
```js
r.cure_reason=EAX_STATUS==='LIVE'?r.cure_reason.replace(/^ENFORCER DISAGREE/,'ENFORCER HELD (pkgEAX, not sent; W1 2904: '+note+')'):r.cure_reason+' (TRIAL pkgEAX: would not be sent: '+note+')';}}
const __es2={calls:(__s2B&&__s2B.length)||0,asked:0,confirmed:0,held:0,fallback:0,errors:[],...(typeof __s2Err==='string'&&__s2Err?{load_error:__s2Err}:{})};if(__es2.calls){const __V2={};const __s2ErrAt={};const __RX2=/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)(?:\s*(?:\(\s*[A-Za-z][\w.-]*\s*\)|,\s*[A-Za-z][\w.-]*))?\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i;__s2R.forEach((r,ci)=>{let t='';try{t=String(r.choices[0].message.content||'');}catch(e){const w='s2 call '+(ci+1)+': no reply ('+String(r&&r.error&&(r.error.message||JSON.stringify(r.error))||r&&r.message||'empty').slice(0,160)+')';__s2ErrAt[ci]=w;__es2.errors.push(w);return;}if(!t.trim()){const w='s2 call '+(ci+1)+': empty content'+(r.choices[0].finish_reason?' (finish_reason '+r.choices[0].finish_reason+')':'');__s2ErrAt[ci]=w;__es2.errors.push(w);return;}const __sk=[];for(const l of t.split('\n')){let __t=l.replace(/[*_`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)\s*\)\s*((?:--|—|–|-)[\s\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(__RX2);if(m&&!/\./.test(m[1])){const __c=((__s2B[ci]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplOK(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!__V2[id])__V2[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase(),why:m[4].trim()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}if(m){__V2[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase(),why:m[4].trim()};continue;}const s=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\d/i.test(s[1]))__sk.push(s);}if(__sk.length){const ids=((__s2B[ci]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!__V2[id]){const s=__sk[k];__V2[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase(),why:s[4].trim()};}});}});const __s2Ask=new Map();__s2B.forEach((s,ci)=>(s.ids||[]).forEach(x=>{const key=String(x.seat)+'|'+String(x.item)+'|'+String(x.flagged_line);if(!__s2Ask.has(key))__s2Ask.set(key,{id:String(x.id).toUpperCase(),ci});}));__es2.asked=__s2Ask.size;for(const r of rows){if(r.rule!=='E-ANS')continue;const ask=__s2Ask.get(String(r.seat)+'|'+String(r.item)+'|'+String(r.flagged_line));if(!ask)continue;const rm=String(r.cure_reason||'').match(/^ENFORCER DISAGREE \(right: (MEETS|MISSES)\): ([\s\S]*?) \(judge wrote /);if(!rm)continue;const r1Right=rm[1],v2=__V2[ask.id];if(!v2){__es2.fallback++;const ew=(__s2ErrAt[ask.ci]||'no ENFORCER line for '+ask.id).replace(/[()]/g,' ').slice(0,200);r.cure_reason=r.cure_reason.replace(/ \(judge wrote /,' [pkgES2 second sample unavailable: '+ew+'; sample 1 stands] (judge wrote ');continue;}if(v2.v==='DISAGREE'&&v2.right===r1Right){__es2.confirmed++;const n2=String(v2.why||'').replace(/[()]/g,' ').slice(0,300);r.cure_reason=r.cure_reason.replace(/ \(judge wrote /,' [pkgES2 second sample confirmed DISAGREE (right: '+r1Right+'): '+n2+'] (judge wrote ');continue;}__es2.held++;const n2=(v2.v+(v2.right?' right: '+v2.right:'')+(v2.why?': '+String(v2.why).slice(0,300):'')).replace(/[()]/g,' ');r.cure_reason=r.cure_reason.replace(/^ENFORCER DISAGREE/,'ENFORCER HELD (pkgES2, RECORD-ONLY, not sent: second sample read '+n2+')');}}
```

### P3B-1C-enf428-es2

Target: Shared Library LIB[3458] — occurrences: 1

OLD:
```js
eid:__eid,esr:__esr,ecw:__ecw}
```
NEW:
```js
eid:__eid,esr:__esr,ecw:__ecw,es2:__es2}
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
  "lib_sha16": "79bfc276fca02551",
  "header_sha": "79bfc276fca02551",
  "map_sha16_engine": "5e2da81c9097eebd"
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
 "child_changed": true,
 "ok": true
}
```

## File hashes (SHA-256)

| file | sha256 |
|---|---|
| candidate/wf_main_phase4_3b_candidate.json | 6a04407bd38c751f4b0efd78cb41706e1a2586dd8f20ed47407109bd5d4ce8b5 |
| candidate/wf_child_phase4_3b_candidate.json | 88f8ca0c61f1facb33b81f90363ff5b208e4cd9289835e34c15277f9894aa927 |
| candidate/patch_phase3b_prompts.json | 192e79f88d0b9d7eae3331a8a89dc02853d7817c45a3a4d67963e3fce7867d4b |
| candidate/revert_phase3b_prompts.json | 52f646de8c378c379260c2b584234ddf8e2cac2e72b434c068027a6bc8838f4c |
| candidate/shared_library_phase3b_candidate.js | 88563a56cfd4ed376838ec877e0ab29fead199e20c1da02b057bb17809358a1d |
