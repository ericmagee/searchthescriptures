# Revision 28 (`REV28-GROK-CACHING-FIX`, `#833`) Verbatim Diffs

- Main Base (`live_snapshots/wf_main_rev27_readback.json`, `versionId=1f644a19-3bd8-401a-a3b6-7e815af1c659`, `canon_md5=f8bdcb00dbeccc177e64e0277b962c2d`)
- PPJ Base (`live_snapshots/wf_ppj_rev26_readback.json`, `versionId=36847e9b-b6ba-4f12-9e86-c1dc99af0169`, `canon_md5=bd962a370ef8cb1b831b7023f853f4c8`)
- Direct Base (`live_snapshots/wf_direct_rev26_readback.json`, `versionId=8fa0b4d6-8953-4fce-9135-2d71a46fb5a1`, `canon_md5=6b137cedc546478228f0170edcfc35f1`)
- Early Alt Base (`live_snapshots/wf_early_alt_rev26_readback.json`, `versionId=34eacbf7-2445-4c52-8d33-ab7830ac5542`, `canon_md5=1a5fc75ee855f8dfa0158a5919908fd0`)
- Cure Base (`live_snapshots/wf_cure_rev27_readback.json`, `versionId=8d37afc4-e5fc-410b-bad1-9b9ae280be98`, `canon_md5=0e6feaadd406b0d82e6e7575ff4d5cc2`)
- Child Workflow (`live_snapshots/wf_child_rev27_readback.json`, `versionId=5e17ecd9-bd4a-4c98-9ad0-dc33eeaac6b8`, `canon_md5=717b8670b45d14556dbb024ede83a48f`): UNCHANGED (`child_changed=false`; R2 child routes through updated Direct/Cure sub-workflows).

### `main` `Shared Library` (`LIB[3860]`, `LIB[3870]` -- `Panel Tokens` / `Salvage Tokens`) -- `R28-SL-3860` / `R28-SL-3870`
Before (`LIB[3860]`): `,"Enforcer Batch Primer":()=>$('Enforcer Batch Primer'),"Enforcer Batch Rest Direct openai":()=>$('Enforcer Batch Rest Direct openai'),"Enforcer Batch Rest Call openrouter":()=>$('Enforcer Batch Rest Call openrouter'),"Close Batch Primer":()=>$('Close Batch Primer'),"Close Batch Rest Direct openai":()=>$('Close Batch Rest Direct openai'),"Close Batch Rest Call openrouter":()=>$('Close Batch Rest Call openrouter'),`
After (`LIB[3860]`): `,"Enforcer Batch Primer":()=>$('Enforcer Batch Primer'),"Enforcer Batch Rest Direct openai":()=>$('Enforcer Batch Rest Direct openai'),"Enforcer Batch Rest Direct grok":()=>$('Enforcer Batch Rest Direct grok'),"Enforcer Batch Rest Call openrouter":()=>$('Enforcer Batch Rest Call openrouter'),"Close Batch Primer":()=>$('Close Batch Primer'),"Close Batch Rest Direct openai":()=>$('Close Batch Rest Direct openai'),"Close Batch Rest Direct grok":()=>$('Close Batch Rest Direct grok'),"Close Batch Rest Call openrouter":()=>$('Close Batch Rest Call openrouter'),`
Before (`LIB[3870]`): `,()=>$('Enforcer Batch Primer'),()=>$('Enforcer Batch Rest Direct openai'),()=>$('Enforcer Batch Rest Call openrouter'),()=>$('Close Batch Primer'),()=>$('Close Batch Rest Direct openai'),()=>$('Close Batch Rest Call openrouter'),`
After (`LIB[3870]`): `,()=>$('Enforcer Batch Primer'),()=>$('Enforcer Batch Rest Direct openai'),()=>$('Enforcer Batch Rest Direct grok'),()=>$('Enforcer Batch Rest Call openrouter'),()=>$('Close Batch Primer'),()=>$('Close Batch Rest Direct openai'),()=>$('Close Batch Rest Direct grok'),()=>$('Close Batch Rest Call openrouter'),`

### `main` `Panel Tokens` -- `R28-PANEL-TOK-REF`
Before:
```js
;$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Call openrouter");
```
After:
```js
;$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Direct grok");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Direct grok");$("Close Batch Rest Call openrouter");
```

### `main` `Salvage Tokens` -- `R28-SALVAGE-TOK-REF`
Before:
```js
;$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Call openrouter");
```
After:
```js
;$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Direct grok");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Direct grok");$("Close Batch Rest Call openrouter");
```

### `main` `Enforcer Batch Split` -- `R28-ENF-SPLIT`
Before:
```js
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');
```
After:
```js
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(body0&&body0.model||''))?'grok':'openai'));
```

### `main` `Enforcer Batch Rest Prep` -- `R28-ENF-REST-PREP`
Before:
```js
for(let i=0;i<allIn.length;i++){if(i===primerIdx)continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');
 const ck=RT+(it&&it.bt==='E'?':enf_e':':enforcer');
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}
 out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:1,fam,cache_key:ck,req_body:req}});
}
```
After:
```js
for(let i=0;i<allIn.length;i++){if(i===primerIdx)continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));const md=String((b&&b.model)||'');
 const ck=RT+(it&&it.bt==='E'?':enf_e':':enforcer');
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}
 else if(fam==='grok'){const dm=md.replace(/^x-ai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}
 out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:1),fam,cache_key:ck,req_body:req}});
}
```

### `main` `Enforcer Batch Rest Route` (`parameters.numberOutputs`) -- `R28-ENF-ROUTE-N`
- Before: `2`
- After: `3`

### `main` + Node `Enforcer Batch Rest Direct grok` (`c8e2a101-7f4d-4b8c-9e1a-28e001000001`) -- `R28-ENF-ADD-GROK`
- Wired from `Enforcer Batch Rest Route.main[2]` -> `Enforcer Batch Rest Direct grok` -> `Enforcer Group Batch Call openrouter`
```json
{
  "id": "c8e2a101-7f4d-4b8c-9e1a-28e001000001",
  "name": "Enforcer Batch Rest Direct grok",
  "type": "n8n-nodes-base.httpRequest",
  "typeVersion": 4.3,
  "onError": "continueRegularOutput",
  "position": [
    14488,
    676
  ],
  "parameters": {
    "method": "POST",
    "url": "https://api.x.ai/v1/chat/completions",
    "authentication": "genericCredentialType",
    "genericAuthType": "httpHeaderAuth",
    "sendHeaders": true,
    "specifyHeaders": "keypair",
    "headerParameters": {
      "parameters": [
        {
          "name": "x-grok-conv-id",
          "value": "={{ $json.cache_key || (\"odv1-\" + $execution.id) }}"
        }
      ]
    },
    "sendBody": true,
    "specifyBody": "json",
    "jsonBody": "={{ $json.req_body }}",
    "options": {
      "timeout": 900000
    }
  },
  "credentials": {
    "httpHeaderAuth": {
      "id": "2bQmRJpPY4najNac",
      "name": "Grok API Key"
    }
  }
}
```

### `main` `Enforcer Group Batch Call openrouter` -- `R28-ENF-MERGE`
Before:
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
```
After:
```js
const p0 = $('Enforcer Batch Primer').all().map(x => ({ json: x.json }));
let rOa = [], rOr = [], rGk = [];
try { if ($('Enforcer Batch Rest Direct openai').isExecuted) rOa = $('Enforcer Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }
try { if ($('Enforcer Batch Rest Call openrouter').isExecuted) rOr = $('Enforcer Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }
try { if ($('Enforcer Batch Rest Direct grok').isExecuted) rGk = $('Enforcer Batch Rest Direct grok').all().map(x => ({ json: x.json })); } catch (e) { rGk = []; }
const multiBranch = ((rOa.length ? 1 : 0) + (rOr.length ? 1 : 0) + (rGk.length ? 1 : 0)) > 1;
const rRest = rOa.length ? rOa : (rGk.length ? rGk : rOr);
let primerIdx = 0;
try { const sp = $('Enforcer Batch Split').first().json; if (sp && Number.isInteger(sp.idx) && sp.idx >= 0) primerIdx = sp.idx; } catch (e) { primerIdx = 0; }
let restPrep = [];
try { if ($('Enforcer Batch Rest Prep').isExecuted) restPrep = $('Enforcer Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }
if (!restPrep.length) return p0.concat(rRest);
const maxIdx = Math.max(primerIdx, ...restPrep.map(x => (x && Number.isInteger(x.idx)) ? x.idx : 0));
const ordered = new Array(maxIdx + 1);
if (p0.length) ordered[primerIdx] = p0[0];
if (multiBranch) {
  let oaI = 0, orI = 0, gkI = 0;
  for (let ri = 0; ri < restPrep.length; ri++) {
    const rp = restPrep[ri];
    const ti = (rp && Number.isInteger(rp.idx)) ? rp.idx : (ri < primerIdx ? ri : ri + 1);
    const item = rp && rp.route_idx === 0 ? rOa[oaI++] : (rp && rp.route_idx === 2 ? rGk[gkI++] : rOr[orI++]);
    if (item !== undefined) ordered[ti] = item;
  }
} else {
  for (let ri = 0; ri < rRest.length; ri++) {
    const ti = (restPrep[ri] && Number.isInteger(restPrep[ri].idx)) ? restPrep[ri].idx : (ri < primerIdx ? ri : ri + 1);
    ordered[ti] = rRest[ri];
  }
}
```

### `main` `Close Batch Split` -- `R28-CLOSE-SPLIT`
Before:
```js
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');
```
After:
```js
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));
```

### `main` `Close Batch Rest Prep` -- `R28-CLOSE-REST-PREP`
Before:
```js
for(let i=0;i<allIn.length;i++){if(primerSet.has(i))continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');
 const ck=RT+closeSuffix(it);
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}
 out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:1,fam,cache_key:ck,req_body:req}});
}
```
After:
```js
for(let i=0;i<allIn.length;i++){if(primerSet.has(i))continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));const md=String((b&&b.model)||'');
 const ck=RT+closeSuffix(it);
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}
 else if(fam==='grok'){const dm=md.replace(/^x-ai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}
 out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:1),fam,cache_key:ck,req_body:req}});
}
```

### `main` `Close Batch Rest Route` (`parameters.numberOutputs`) -- `R28-CLOSE-ROUTE-N`
- Before: `2`
- After: `3`

### `main` + Node `Close Batch Rest Direct grok` (`c8e2a102-7f4d-4b8c-9e1a-28e001000002`) -- `R28-CLOSE-ADD-GROK`
- Wired from `Close Batch Rest Route.main[2]` -> `Close Batch Rest Direct grok` -> `Close Group Batch Call openrouter`
```json
{
  "id": "c8e2a102-7f4d-4b8c-9e1a-28e001000002",
  "name": "Close Batch Rest Direct grok",
  "type": "n8n-nodes-base.httpRequest",
  "typeVersion": 4.3,
  "onError": "continueRegularOutput",
  "position": [
    8776,
    484
  ],
  "parameters": {
    "method": "POST",
    "url": "https://api.x.ai/v1/chat/completions",
    "authentication": "genericCredentialType",
    "genericAuthType": "httpHeaderAuth",
    "sendHeaders": true,
    "specifyHeaders": "keypair",
    "headerParameters": {
      "parameters": [
        {
          "name": "x-grok-conv-id",
          "value": "={{ $json.cache_key || (\"odv1-\" + $execution.id) }}"
        }
      ]
    },
    "sendBody": true,
    "specifyBody": "json",
    "jsonBody": "={{ $json.req_body }}",
    "options": {
      "timeout": 900000
    }
  },
  "credentials": {
    "httpHeaderAuth": {
      "id": "2bQmRJpPY4najNac",
      "name": "Grok API Key"
    }
  }
}
```

### `main` `Close Group Batch Call openrouter` -- `R28-CLOSE-MERGE`
Before:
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
```
After:
```js
const pList = $('Close Batch Primer').all().map(x => ({ json: x.json }));
let rOa = [], rOr = [], rGk = [];
try { if ($('Close Batch Rest Direct openai').isExecuted) rOa = $('Close Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }
try { if ($('Close Batch Rest Call openrouter').isExecuted) rOr = $('Close Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }
try { if ($('Close Batch Rest Direct grok').isExecuted) rGk = $('Close Batch Rest Direct grok').all().map(x => ({ json: x.json })); } catch (e) { rGk = []; }
const multiBranch = ((rOa.length ? 1 : 0) + (rOr.length ? 1 : 0) + (rGk.length ? 1 : 0)) > 1;
const rRest = rOa.length ? rOa : (rGk.length ? rGk : rOr);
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
  (pList.length + rOa.length + rOr.length + rGk.length) - 1
);
if (maxIdx < 0) return [];
const ordered = new Array(maxIdx + 1).fill(null);
for (let pi = 0; pi < pList.length; pi++) {
  const ti = (splitItems[pi] && Number.isInteger(splitItems[pi].idx)) ? splitItems[pi].idx : pi;
  if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = pList[pi];
}
if (multiBranch) {
  let oaI = 0, orI = 0, gkI = 0;
  for (let ri = 0; ri < restPrep.length; ri++) {
    const rp = restPrep[ri];
    const ti = (rp && Number.isInteger(rp.idx)) ? rp.idx : (splitItems.length + ri);
    const item = rp && rp.route_idx === 0 ? rOa[oaI++] : (rp && rp.route_idx === 2 ? rGk[gkI++] : rOr[orI++]);
    if (item !== undefined && ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = item;
  }
} else {
  for (let ri = 0; ri < rRest.length; ri++) {
    const ti = (restPrep[ri] && Number.isInteger(restPrep[ri].idx)) ? restPrep[ri].idx : (splitItems.length + ri);
    if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = rRest[ri];
  }
}
```

### `ppj` `Prepare PPJ Request` -- `R28-PPJ-CONV-ID`
Before:
```js
      route_idx,
      conv_id: q.conv_id || '',
      req_body: res.req_body,
```
After:
```js
      route_idx,
      conv_id: res.fam === 'grok' ? String(cacheKey || q.conv_id || '') : (q.conv_id || ''),
      req_body: res.req_body,
```

### `ppj` `Call grok` (`header x-grok-conv-id`) -- `R28-PPJ-GROK-HDR`
Before:
```
={{ $('Panel Judge Call').first().json.body.conv_id || $json.conv_id || '' }}
```
After:
```
={{ $json.conv_id || $('Panel Judge Call').first().json.body.conv_id || '' }}
```

### `direct` `Prepare Direct Request` -- `R28-DIRECT-CONV-ID`
Before:
```js
      route_idx: ORDER.indexOf(res.fam),
      conv_id: String(j.conv_id || ''),
      stage: String(j.stage || ''),
```
After:
```js
      route_idx: ORDER.indexOf(res.fam),
      conv_id: res.fam === 'grok' ? String(j.cache_key || j.conv_id || '') : String(j.conv_id || ''),
      stage: String(j.stage || ''),
```

### `early_alt` `Prepare Early Alt Request` -- `R28-EARLY-ALT-CONV-ID`
Before:
```js
      route_idx,
      conv_id: convId,
      req_body: res.req_body,
```
After:
```js
      route_idx,
      conv_id: res.fam === 'grok' ? String(cacheKey || convId || '') : convId,
      req_body: res.req_body,
```

### `cure` `Prepare Cure Request` -- `R28-CURE-CONV-ID`
Before:
```js
  const convId = 'odv1-' + String(raw.parent_exec || '');
  const res = sanitizeRequest({
    fam,
    model: raw.body.model || raw.api_model || raw.model || cureObj.api_model || cureObj.model || itemObj.api_model || itemObj.model,
    body: raw.body,
    cache_key: runToken + ':' + scope + ':' + seat,
    conv_id: convId,
    stage: itemObj.fum ? 'fum' : 'cure'
  });
  return {
    json: {
      route_idx: r,
      fam: res.fam,
      model: res.model,
      conv_id: convId,
      req_body: res.req_body,
```
After:
```js
  const convId = 'odv1-' + String(raw.parent_exec || '');
  const cacheKey = runToken + ':' + scope + ':' + seat;
  const res = sanitizeRequest({
    fam,
    model: raw.body.model || raw.api_model || raw.model || cureObj.api_model || cureObj.model || itemObj.api_model || itemObj.model,
    body: raw.body,
    cache_key: cacheKey,
    conv_id: convId,
    stage: itemObj.fum ? 'fum' : 'cure'
  });
  return {
    json: {
      route_idx: r,
      fam: res.fam,
      model: res.model,
      conv_id: res.fam === 'grok' ? String(cacheKey || convId || '') : convId,
      req_body: res.req_body,
```
