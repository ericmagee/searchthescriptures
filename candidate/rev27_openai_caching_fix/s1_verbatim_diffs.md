# Revision 27 (`REV27-OPENAI-CACHING-FIX`, `#817` / `#818`) Verbatim Diffs

- Main Base (`live_snapshots/wf_main_rev25_readback.json`, `versionId=3956ec63-2e19-4932-af4f-3744339d122c`, `canon_md5=3e108535dc4da6a5d494696e7e59ec28`)
- Child Base (`live_snapshots/wf_child_rev19_readback.json`, `versionId=d070fc9a-5fa1-428f-bfe3-259c2ec5beb7`, `canon_md5=717b8670b45d14556dbb024ede83a48f`)
- Cure Base (`live_snapshots/wf_cure_rev26_readback.json`, `versionId=ed7d151c-de96-433f-8a57-9305a6592eae`, `canon_md5=fab881e11848cc90fe6af2b5e9af1cfd`)
- Sibling `ppj`, `direct`, `early_alt`: UNCHANGED (`ppj_changed=false`, `direct_changed=false`, `early_alt_changed=false`).

### `main` `Shared Library` (`LIB[3344]`: `Alternate Cure Build` & Child `R2 Alternate Cure Build`) -- `R27-SL-3344`
Before:
```js
const __afam=a.fam||'openrouter';const __ajidx=CURE_FAMS.indexOf(__afam)>=0?CURE_FAMS.indexOf(__afam):5;const __art=r.run_token||a.run_token||(String((a&&a.body&&a.body.prompt_cache_key)||'').split(':')[0]||null);out.push({json:{...(__art?{run_token:__art}:{}),cure:{...(__art?{run_token:__art}:{}),who:'alternate',k,idx:a.idx,seat:a.seat,fam:__afam,jidx:__ajidx,model:a.api_model,items:r.drv,broken:cureBroken(wt),rounds:cureRounds(a.body),body:cureBody(__afam,a.body,answer,cureAsk(r.drv,cureBroken(wt))+POSTURE.quote(r.drv,a.posture))}}});});
```
After:
```js
const __afam=a.fam||'openrouter';const __ajidx=CURE_FAMS.indexOf(__afam)>=0?CURE_FAMS.indexOf(__afam):5;const __art=r.run_token||a.run_token||(String((a&&a.body&&a.body.prompt_cache_key)||'').split(':')[0]||null);const __aps=a.pool_seat||a.seat;out.push({json:{...(__art?{run_token:__art}:{}),pool_seat:__aps,cure:{...(__art?{run_token:__art}:{}),who:'alternate',k,idx:a.idx,seat:a.seat,pool_seat:__aps,fam:__afam,jidx:__ajidx,model:a.api_model,items:r.drv,broken:cureBroken(wt),rounds:cureRounds(a.body),body:cureBody(__afam,a.body,answer,cureAsk(r.drv,cureBroken(wt))+POSTURE.quote(r.drv,a.posture))}}});});
```

### `main` `Shared Library` (`MAP["Cure Build"].p[334]`) -- `R27-MAP-CURE`
Before:
```js
return [{json:{cure:{who:'single',seat:B.judge_model,fam,jidx:__cjidx,model:B.judge_model,items,broken:cureBroken(answer),rounds:cureRounds(B.verdictBody),body:cureBody(fam,B.verdictBody,answer,cureAsk(items,cureBroken(answer))+__sjQuote(items))}}}];
```
After:
```js
const __sc=(()=>{try{return $('Init Seats').first().json||{};}catch(e){return {};}})();const __srt=__sc.run_token||B.run_token||null;const __sseat=__sc.single_judge||B.judge_model;return [{json:{...(__srt?{run_token:__srt}:{}),cure:{...(__srt?{run_token:__srt}:{}),who:'single',seat:__sseat,fam,jidx:__cjidx,model:B.judge_model,items,broken:cureBroken(answer),rounds:cureRounds(B.verdictBody),body:cureBody(fam,B.verdictBody,answer,cureAsk(items,cureBroken(answer))+__sjQuote(items))}}}];
```

### `main` `Enforcer Batch Split` -- `R27-ENF-SPLIT`
Before:
```js
const it0=items[0];const body0=resolveBody(it0);
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');
return [{json:{idx:0,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:RT+':enforcer',body:body0}}];
```
After:
```js
const jIdx=items.findIndex(x=>x&&x.bt==='J');
const primerIdx=jIdx>=0?jIdx:0;
const it0=items[primerIdx];const body0=resolveBody(it0);
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');
const primerCk=RT+(it0&&it0.bt==='E'?':enf_e':':enforcer');
return [{json:{idx:primerIdx,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:primerCk,body:body0}}];
```

### `main` `Enforcer Batch Rest Prep` -- `R27-ENF-REST`
Before:
```js
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const out=[];
for(let i=1;i<allIn.length;i++){const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(RT+':enforcer').slice(0,64),prompt_cache_retention:'24h'};}
 out.push({json:{has_rest:true,idx:i,route_idx:fam==='openai'?0:1,fam,req_body:req}});
}
```
After:
```js
const jIdx=allIn.findIndex(x=>x&&x.bt==='J');
const primerIdx=jIdx>=0?jIdx:0;
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const out=[];
for(let i=0;i<allIn.length;i++){if(i===primerIdx)continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');
 const ck=RT+(it&&it.bt==='E'?':enf_e':':enforcer');
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}
 out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:1,fam,cache_key:ck,req_body:req}});
}
```

### `main` `Enforcer Group Batch Call openrouter` -- `R27-ENF-MERGE`
Before:
```js
const p0 = $('Enforcer Batch Primer').all().map(x => ({ json: x.json }));
let rOa = [], rOr = [];
try { if ($('Enforcer Batch Rest Direct openai').isExecuted) rOa = $('Enforcer Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }
try { if ($('Enforcer Batch Rest Call openrouter').isExecuted) rOr = $('Enforcer Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }
return p0.concat(rOa.length ? rOa : rOr);
```
After:
```js
const p0 = $('Enforcer Batch Primer').all().map(x => ({ json: x.json }));
let rOa = [], rOr = [];
try { if ($('Enforcer Batch Rest Direct openai').isExecuted) rOa = $('Enforcer Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }
try { if ($('Enforcer Batch Rest Call openrouter').isExecuted) rOr = $('Enforcer Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }
const rRest = rOa.length ? rOa : rOr;
let primerIdx = 0;
try { const sp = $('Enforcer Batch Split').first().json; if (sp && Number.isInteger(sp.idx) && sp.idx >= 0) primerIdx = sp.idx; } catch (e) { primerIdx = 0; }
let restPrep = [];
try { if ($('Enforcer Batch Rest Prep').isExecuted) restPrep = $('Enforcer Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }
if (!restPrep.length) return p0.concat(rRest);
const maxIdx = Math.max(primerIdx, ...restPrep.map(x => (x && Number.isInteger(x.idx)) ? x.idx : 0));
const ordered = new Array(maxIdx + 1);
if (p0.length) ordered[primerIdx] = p0[0];
for (let ri = 0; ri < rRest.length; ri++) {
  const ti = (restPrep[ri] && Number.isInteger(restPrep[ri].idx)) ? restPrep[ri].idx : (ri < primerIdx ? ri : ri + 1);
  ordered[ti] = rRest[ri];
}
for (let i = 0; i < ordered.length; i++) { if (!ordered[i]) ordered[i] = { json: { error: 'pkgPDS: missing batch response slot ' + i } }; }
return ordered;
```

### `main` `Enforcer Retry Call openrouter` (`workflowInputs.value.cache_key`) -- `R27-ENF-RETRY-CK`
Before:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}
```
After:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enf_e' }}
```

### `main` `Enforcer Resend Call openrouter` (`workflowInputs.value.cache_key`) -- `R27-ENF-RESEND-CK`
Before:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}
```
After:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enf_e' }}
```

### `main` `Alt Judge Enforcer Call openrouter` (`workflowInputs.value.cache_key`) -- `R27-AJE-CALL-CK`
Before:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}
```
After:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + (($json.eak || !/RULE ONE VERSE/.test(String(($json.body && $json.body.messages && $json.body.messages[0] && $json.body.messages[0].content) || ''))) ? ':alt_eak' : ':enforcer') }}
```

### `main` `Alt Judge Enforcer Retry Call openrouter` (`workflowInputs.value.cache_key`) -- `R27-AJE-RETRY-CK`
Before:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}
```
After:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + (($json.eak || !/RULE ONE VERSE/.test(String(($json.body && $json.body.messages && $json.body.messages[0] && $json.body.messages[0].content) || ''))) ? ':alt_eak' : ':enforcer') }}
```

### `main` `Alt Judge Enforcer Resend Call openrouter` (`workflowInputs.value.cache_key`) -- `R27-AJE-RESEND-CK`
Before:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}
```
After:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + (($json.eak || !/RULE ONE VERSE/.test(String(($json.body && $json.body.messages && $json.body.messages[0] && $json.body.messages[0].content) || ''))) ? ':alt_eak' : ':enforcer') }}
```

### `child` `R2 Alt Judge Enforcer Call openrouter` (`workflowInputs.value.cache_key`) -- `R27-R2AJE-CALL-CK`
Before:
```
={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + ':enforcer' }}
```
After:
```
={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + (($json.eak || !/RULE ONE VERSE/.test(String(($json.body && $json.body.messages && $json.body.messages[0] && $json.body.messages[0].content) || ''))) ? ':alt_eak' : ':enforcer') }}
```

### `child` `R2 Alt Judge Enforcer Retry Call openrouter` (`workflowInputs.value.cache_key`) -- `R27-R2AJE-RETRY-CK`
Before:
```
={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + ':enforcer' }}
```
After:
```
={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + (($json.eak || !/RULE ONE VERSE/.test(String(($json.body && $json.body.messages && $json.body.messages[0] && $json.body.messages[0].content) || ''))) ? ':alt_eak' : ':enforcer') }}
```

### `child` `R2 Alt Judge Enforcer Resend Call openrouter` (`workflowInputs.value.cache_key`) -- `R27-R2AJE-RESEND-CK`
Before:
```
={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + ':enforcer' }}
```
After:
```
={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + (($json.eak || !/RULE ONE VERSE/.test(String(($json.body && $json.body.messages && $json.body.messages[0] && $json.body.messages[0].content) || ''))) ? ':alt_eak' : ':enforcer') }}
```

### `main` `Close Batch Split` -- `R27-CLOSE-SPLIT`
Before:
```js
const it0=items[0];const body0=resolveBody(it0);
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');
return [{json:{idx:0,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:RT+':enforcer',body:body0}}];
```
After:
```js
function closeSuffix(it){if(!it||it.bt==='S')return ':acx';const a=$('Close Enforcer Build').all().map(x=>x.json).filter(j=>j&&j.cec_skip!==true);const j=a[it.k];return (j&&j.side==='CHALLENGER')?':close_c':':close_d';}
function closePrimers(arr){const idxs=[];const seen=new Set();arr.forEach((it,i)=>{if(!it||it.bt!=='C')return;const s=closeSuffix(it);if(!seen.has(s)){seen.add(s);idxs.push(i);}});if(!idxs.length&&arr.length)idxs.push(0);return idxs;}
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
return closePrimers(items).map(idx=>{const it=items[idx];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');return {json:{idx,total:items.length,bt:it.bt,k:it.k,fam,model:(b&&b.model)||'',cache_key:RT+closeSuffix(it),body:b}};});
```

### `main` `Close Batch Rest Prep` -- `R27-CLOSE-REST`
Before:
```js
if(allIn.length<=1)return [{json:{has_rest:false}}];
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const out=[];
for(let i=1;i<allIn.length;i++){const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(RT+':enforcer').slice(0,64),prompt_cache_retention:'24h'};}
 out.push({json:{has_rest:true,idx:i,route_idx:fam==='openai'?0:1,fam,req_body:req}});
}
```
After:
```js
function closeSuffix(it){if(!it||it.bt==='S')return ':acx';const a=$('Close Enforcer Build').all().map(x=>x.json).filter(j=>j&&j.cec_skip!==true);const j=a[it.k];return (j&&j.side==='CHALLENGER')?':close_c':':close_d';}
function closePrimers(arr){const idxs=[];const seen=new Set();arr.forEach((it,i)=>{if(!it||it.bt!=='C')return;const s=closeSuffix(it);if(!seen.has(s)){seen.add(s);idxs.push(i);}});if(!idxs.length&&arr.length)idxs.push(0);return idxs;}
const primerSet=new Set();try{if($('Close Batch Split').isExecuted){for(const x of $('Close Batch Split').all()){if(x&&x.json&&Number.isInteger(x.json.idx))primerSet.add(x.json.idx);}}}catch(e){}
if(!primerSet.size){for(const idx of closePrimers(allIn))primerSet.add(idx);}
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const out=[];
for(let i=0;i<allIn.length;i++){if(primerSet.has(i))continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');
 const ck=RT+closeSuffix(it);
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}
 out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:1,fam,cache_key:ck,req_body:req}});
}
if(!out.length)return [{json:{has_rest:false}}];
```

### `main` `Close Group Batch Call openrouter` -- `R27-CLOSE-MERGE`
Before:
```js
const p0 = $('Close Batch Primer').all().map(x => ({ json: x.json }));
let rOa = [], rOr = [];
try { if ($('Close Batch Rest Direct openai').isExecuted) rOa = $('Close Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }
try { if ($('Close Batch Rest Call openrouter').isExecuted) rOr = $('Close Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }
return p0.concat(rOa.length ? rOa : rOr);
```
After:
```js
const pList = $('Close Batch Primer').all().map(x => ({ json: x.json }));
let rOa = [], rOr = [];
try { if ($('Close Batch Rest Direct openai').isExecuted) rOa = $('Close Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }
try { if ($('Close Batch Rest Call openrouter').isExecuted) rOr = $('Close Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }
const rRest = rOa.length ? rOa : rOr;
let splitItems = [];
try { if ($('Close Batch Split').isExecuted) splitItems = $('Close Batch Split').all().map(x => x.json); } catch (e) { splitItems = []; }
let restPrep = [];
try { if ($('Close Batch Rest Prep').isExecuted) restPrep = $('Close Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }
let totalBuild = 0;
try { if ($('Close Group Batch Build').isExecuted) totalBuild = $('Close Group Batch Build').all().map(x => x.json).filter(x => x && x.bt_skip !== true).length; } catch (e) { totalBuild = 0; }
const maxIdx = Math.max(
  totalBuild - 1,
  splitItems.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),
  restPrep.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),
  (pList.length + rRest.length) - 1
);
if (maxIdx < 0) return [];
const ordered = new Array(maxIdx + 1).fill(null);
for (let pi = 0; pi < pList.length; pi++) {
  const ti = (splitItems[pi] && Number.isInteger(splitItems[pi].idx)) ? splitItems[pi].idx : pi;
  if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = pList[pi];
}
for (let ri = 0; ri < rRest.length; ri++) {
  const ti = (restPrep[ri] && Number.isInteger(restPrep[ri].idx)) ? restPrep[ri].idx : (splitItems.length + ri);
  if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = rRest[ri];
}
for (let i = 0; i < ordered.length; i++) { if (!ordered[i]) ordered[i] = { json: { error: 'pkgPDS: missing close batch response slot ' + i } }; }
return ordered;
```

### `main` `Close Group Retry Build` -- `R27-CLOSE-RETRY-BLD`
Before:
```js
R.forEach((r,i)=>{const __b=P[i]?(P[i].body||__RB(P[i].bt,P[i].k)):undefined;if(r&&r.error&&P[i]&&__b)out.push({json:{rt:i,body:__b}});});
```
After:
```js
const __CS=(bt,k)=>{if(bt==='S')return ':acx';const a=$('Close Enforcer Build').all().map(x=>x.json).filter(j=>j&&j.cec_skip!==true);const j=a[k];return (j&&j.side==='CHALLENGER')?':close_c':':close_d';};R.forEach((r,i)=>{const __b=P[i]?(P[i].body||__RB(P[i].bt,P[i].k)):undefined;if(r&&r.error&&P[i]&&__b)out.push({json:{rt:i,cache_suffix:__CS(P[i].bt,P[i].k),body:__b}});});
```

### `main` `Close Group Retry Call openrouter` (`workflowInputs.value.cache_key`) -- `R27-CLOSE-RETRY-CK`
Before:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}
```
After:
```
={{ ($json.run_token || $('Init Seats').first().json.run_token) + ($json.cache_suffix || ':close_d') }}
```

### `cure` `Prepare Cure Request` -- `R27-CURE-PREP`
Before:
```js
  const itemObj = raw.item && typeof raw.item === 'object' ? raw.item : {};
  const cureObj = itemObj.cure || itemObj.fum || {};
  const runToken = String(itemObj.run_token || cureObj.run_token || raw.parent_exec || 'odv1');
  const seat = String(cureObj.seat || itemObj.seat || 'judge');
  const convId = 'odv1-' + String(raw.parent_exec || '');
  const res = sanitizeRequest({
    fam,
    model: raw.body.model || raw.api_model || raw.model || cureObj.api_model || cureObj.model || itemObj.api_model || itemObj.model,
    body: raw.body,
    cache_key: runToken + ':judge:' + seat,
    conv_id: convId,
    stage: itemObj.fum ? 'fum' : 'cure'
  });
```
After:
```js
  const itemObj = raw.item && typeof raw.item === 'object' ? raw.item : {};
  const cureObj = itemObj.cure || itemObj.fum || {};
  const runToken = String(itemObj.run_token || cureObj.run_token || (itemObj.fum && itemObj.fum.run_token) || raw.parent_exec || 'odv1');
  const seat = String(cureObj.pool_seat || cureObj.seat || (itemObj.fum && (itemObj.fum.pool_seat || itemObj.fum.seat)) || itemObj.pool_seat || itemObj.seat || 'judge');
  const scope = (cureObj.who === 'single' || (itemObj.fum && itemObj.fum.who === 'single') || itemObj.who === 'single') ? 'single' : 'judge';
  const convId = 'odv1-' + String(raw.parent_exec || '');
  const res = sanitizeRequest({
    fam,
    model: raw.body.model || raw.api_model || raw.model || cureObj.api_model || cureObj.model || itemObj.api_model || itemObj.model,
    body: raw.body,
    cache_key: runToken + ':' + scope + ':' + seat,
    conv_id: convId,
    stage: itemObj.fum ? 'fum' : 'cure'
  });
```
