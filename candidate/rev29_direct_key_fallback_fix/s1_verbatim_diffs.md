# Revision 29 (`REV29-DIRECT-KEY-FALLBACK-FIX`, `#838`) Verbatim Diffs

- Main Base (`live_snapshots/wf_main_rev28_readback.json`, `versionId=b74f32fc-46a7-4a54-810a-7c76e2160cfd`, `canon_md5=55586901d5f723b62073f6517d08ebac`)
- Child Workflow (`live_snapshots/wf_child_rev27_readback.json`, `versionId=5e17ecd9-bd4a-4c98-9ad0-dc33eeaac6b8`, `canon_md5=717b8670b45d14556dbb024ede83a48f`): UNCHANGED (`child_changed=false`).
- Sibling Sub-Workflows (`ppj`, `direct`, `early_alt`, `cure`): UNCHANGED (`ppj_changed=false`, `direct_changed=false`, `early_alt_changed=false`, `cure_changed=false`).

### `main` `Shared Library` (`LIB[3860]`, `LIB[3870]` -- `Panel Tokens` / `Salvage Tokens`) -- `R29-SL-3860` / `R29-SL-3870`
Before (`LIB[3860]`): `,"Enforcer Batch Primer":()=>$('Enforcer Batch Primer'),"Enforcer Batch Rest Direct openai":()=>$('Enforcer Batch Rest Direct openai'),"Enforcer Batch Rest Direct grok":()=>$('Enforcer Batch Rest Direct grok'),"Enforcer Batch Rest Call openrouter":()=>$('Enforcer Batch Rest Call openrouter'),"Close Batch Primer":()=>$('Close Batch Primer'),"Close Batch Rest Direct openai":()=>$('Close Batch Rest Direct openai'),"Close Batch Rest Direct grok":()=>$('Close Batch Rest Direct grok'),"Close Batch Rest Call openrouter":()=>$('Close Batch Rest Call openrouter'),`
After (`LIB[3860]`): `,"Enforcer Batch Primer":()=>$('Enforcer Batch Primer'),"Enforcer Batch Rest Direct openai":()=>$('Enforcer Batch Rest Direct openai'),"Enforcer Batch Rest Direct grok":()=>$('Enforcer Batch Rest Direct grok'),"Enforcer Batch Rest Direct gemini":()=>$('Enforcer Batch Rest Direct gemini'),"Enforcer Batch Rest Call openrouter":()=>$('Enforcer Batch Rest Call openrouter'),"Close Batch Primer":()=>$('Close Batch Primer'),"Close Batch Rest Direct openai":()=>$('Close Batch Rest Direct openai'),"Close Batch Rest Direct grok":()=>$('Close Batch Rest Direct grok'),"Close Batch Rest Direct gemini":()=>$('Close Batch Rest Direct gemini'),"Close Batch Rest Call openrouter":()=>$('Close Batch Rest Call openrouter'),`
Before (`LIB[3870]`): `,()=>$('Enforcer Batch Primer'),()=>$('Enforcer Batch Rest Direct openai'),()=>$('Enforcer Batch Rest Direct grok'),()=>$('Enforcer Batch Rest Call openrouter'),()=>$('Close Batch Primer'),()=>$('Close Batch Rest Direct openai'),()=>$('Close Batch Rest Direct grok'),()=>$('Close Batch Rest Call openrouter'),`
After (`LIB[3870]`): `,()=>$('Enforcer Batch Primer'),()=>$('Enforcer Batch Rest Direct openai'),()=>$('Enforcer Batch Rest Direct grok'),()=>$('Enforcer Batch Rest Direct gemini'),()=>$('Enforcer Batch Rest Call openrouter'),()=>$('Close Batch Primer'),()=>$('Close Batch Rest Direct openai'),()=>$('Close Batch Rest Direct grok'),()=>$('Close Batch Rest Direct gemini'),()=>$('Close Batch Rest Call openrouter'),`

### `main` `Panel Tokens` -- `R29-PANEL-TOK-REF`
Before:
```js
;$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Direct grok");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Direct grok");$("Close Batch Rest Call openrouter");
```
After:
```js
;$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Direct grok");$("Enforcer Batch Rest Direct gemini");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Direct grok");$("Close Batch Rest Direct gemini");$("Close Batch Rest Call openrouter");
```

### `main` `Salvage Tokens` -- `R29-SALVAGE-TOK-REF`
Before:
```js
;$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Direct grok");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Direct grok");$("Close Batch Rest Call openrouter");
```
After:
```js
;$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Direct grok");$("Enforcer Batch Rest Direct gemini");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Direct grok");$("Close Batch Rest Direct gemini");$("Close Batch Rest Call openrouter");
```

### `main` `Enforcer Batch Split` -- `R29-ENF-SPLIT`
Before:
```js
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(body0&&body0.model||''))?'grok':'openai'));
```
After:
```js
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(body0&&body0.model||''))?'grok':(/^(?:google\/|models\/)?gemini-/i.test(String(body0&&body0.model||''))?'gemini':'openai')));
```

### `main` `Enforcer Batch Rest Prep` -- `R29-ENF-REST-PREP`
Before:
```js
for(let i=0;i<allIn.length;i++){if(i===primerIdx)continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));const md=String((b&&b.model)||'');
 const ck=RT+(it&&it.bt==='E'?':enf_e':':enforcer');
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}
 else if(fam==='grok'){const dm=md.replace(/^x-ai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}
 out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:1),fam,cache_key:ck,req_body:req}});
}
```
After:
```js
for(let i=0;i<allIn.length;i++){if(i===primerIdx)continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(b&&b.model||''))?'grok':(/^(?:google\/|models\/)?gemini-/i.test(String(b&&b.model||''))?'gemini':'openai')));const md=String((b&&b.model)||'');const gmDm=fam==='gemini'?md.replace(/^google\//i,'').replace(/^models\//i,''):'';
 const ck=RT+(it&&it.bt==='E'?':enf_e':':enforcer');
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}
 else if(fam==='grok'){const dm=md.replace(/^x-ai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}
 else if(fam==='gemini'){const dm=md.replace(/^google\//i,'').replace(/^models\//i,'');const _f04=new Set(['reason'+'ing','eff'+'ort','reason'+'ing_effort','think'+'ing','think'+'ingConfig','think'+'ingBudget','think'+'ing_budget','budg'+'et_tokens']);const _flt=c=>typeof c==='string'?c:(Array.isArray(c)?c.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\n'):(c==null?'':String(c)));if(Array.isArray(b.contents)){const gCfg=Object.assign({},b.generationConfig||{});for(const k of _f04)delete gCfg[k];req={};if(b.systemInstruction)req.systemInstruction=b.systemInstruction;req.contents=b.contents.map(c=>({role:c&&c.role==='assistant'?'model':(c&&c.role?c.role:'user'),parts:Array.isArray(c&&c.parts)?c.parts.map(p=>({text:String((p&&p.text)||'')})):[{text:_flt(c&&c.content)}]}));if(Object.keys(gCfg).length)req.generationConfig=gCfg;}else{const gm=Array.isArray(b.messages)?b.messages:[];const gSys=[],gC=[];for(const m of gm){if(!m)continue;const t=_flt(m.content);if(m.role==='system'){if(t)gSys.push(t);continue;}const gr=m.role==='assistant'||m.role==='model'?'model':'user';if(gC.length&&gC[gC.length-1].role===gr)gC[gC.length-1].parts.push({text:t});else gC.push({role:gr,parts:[{text:t}]});}if(!gC.length)gC.push({role:'user',parts:[{text:''}]});if(gC[0].role!=='user')gC.unshift({role:'user',parts:[{text:'(continue)'}]});const gCfg={};if(typeof b.temperature==='number')gCfg.temperature=b.temperature;const gMt=b.max_completion_tokens!=null?b.max_completion_tokens:b.max_tokens;if(gMt!=null)gCfg.maxOutputTokens=gMt;if(b.response_format&&b.response_format.type==='json_object')gCfg.responseMimeType='application/json';req={};if(gSys.length)req.systemInstruction={parts:[{text:gSys.join('\n\n')}]};req.contents=gC;if(Object.keys(gCfg).length)req.generationConfig=gCfg;}}
 out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:(fam==='gemini'?3:1)),fam,...(fam==='gemini'?{direct_model:gmDm}:{}),cache_key:ck,req_body:req}});
}
```

### `main` `Enforcer Batch Rest Route` (`parameters.numberOutputs`) -- `R29-ENF-ROUTE-N`
- Before: `3`
- After: `4`

### `main` + Node `Enforcer Batch Rest Direct gemini` (`c8e2a103-7f4d-4b8c-9e1a-29e001000003`) -- `R29-ENF-ADD-GEMINI`
- Wired from `Enforcer Batch Rest Route.main[3]` -> `Enforcer Batch Rest Direct gemini` -> `Enforcer Group Batch Call openrouter`
```json
{
  "id": "c8e2a103-7f4d-4b8c-9e1a-29e001000003",
  "name": "Enforcer Batch Rest Direct gemini",
  "type": "n8n-nodes-base.httpRequest",
  "typeVersion": 4.3,
  "onError": "continueRegularOutput",
  "position": [
    14488,
    836
  ],
  "parameters": {
    "method": "POST",
    "url": "={{ 'https://generativelanguage.googleapis.com/v1beta/models/' + String($json.direct_model || '').replace(/^models\\//, '') + ':generateContent' }}",
    "authentication": "genericCredentialType",
    "genericAuthType": "httpHeaderAuth",
    "sendBody": true,
    "specifyBody": "json",
    "jsonBody": "={{ $json.req_body }}",
    "options": {
      "timeout": 900000
    }
  },
  "credentials": {
    "httpHeaderAuth": {
      "id": "81PQ7Yd7S5c2ezLr",
      "name": "Gemini API Key"
    }
  }
}
```

### `main` `Enforcer Group Batch Call openrouter` -- `R29-ENF-MERGE`
Before:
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
After:
```js
const p0 = $('Enforcer Batch Primer').all().map(x => ({ json: x.json }));
const normGem = (j, fm) => {
  if (!j || typeof j !== 'object') return { error: { message: 'empty response object' } };
  if (j.error) return j;
  const out = Object.assign({}, j);
  if (!out.model) { if (out.modelVersion) out.model = out.modelVersion; else if (fm) out.model = fm; }
  if ((!Array.isArray(out.choices) || !out.choices.length) && Array.isArray(out.candidates) && out.candidates.length) {
    const c0 = out.candidates[0] || {};
    const ps = (c0.content && Array.isArray(c0.content.parts)) ? c0.content.parts : [];
    const text = ps.filter(p => p && !p.thought).map(p => String(p.text || '')).join('');
    const frRaw = String(c0.finishReason || 'STOP').toUpperCase();
    const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());
    out.choices = [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: fr }];
  }
  return out;
};
let rOa = [], rOr = [], rGk = [], rGm = [];
try { if ($('Enforcer Batch Rest Direct openai').isExecuted) rOa = $('Enforcer Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }
try { if ($('Enforcer Batch Rest Call openrouter').isExecuted) rOr = $('Enforcer Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }
try { if ($('Enforcer Batch Rest Direct grok').isExecuted) rGk = $('Enforcer Batch Rest Direct grok').all().map(x => ({ json: x.json })); } catch (e) { rGk = []; }
try { if ($('Enforcer Batch Rest Direct gemini').isExecuted) rGm = $('Enforcer Batch Rest Direct gemini').all().map(x => ({ json: x.json })); } catch (e) { rGm = []; }
let restPrep = [];
try { if ($('Enforcer Batch Rest Prep').isExecuted) restPrep = $('Enforcer Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }
let _gmSeq = 0;
const rGmNorm = rGm.map((x, idx) => {
  let rp = null;
  if (restPrep.some(p => p && p.route_idx === 3)) {
    const gList = restPrep.filter(p => p && p.route_idx === 3);
    rp = gList[_gmSeq++];
  } else { rp = restPrep[idx]; }
  return { json: normGem(x && x.json, rp && rp.direct_model) };
});
const multiBranch = ((rOa.length ? 1 : 0) + (rOr.length ? 1 : 0) + (rGk.length ? 1 : 0) + (rGmNorm.length ? 1 : 0)) > 1;
const rRest = rOa.length ? rOa : (rGk.length ? rGk : (rGmNorm.length ? rGmNorm : rOr));
let primerIdx = 0;
try { const sp = $('Enforcer Batch Split').first().json; if (sp && Number.isInteger(sp.idx) && sp.idx >= 0) primerIdx = sp.idx; } catch (e) { primerIdx = 0; }
if (!restPrep.length) return p0.concat(rRest);
const maxIdx = Math.max(primerIdx, ...restPrep.map(x => (x && Number.isInteger(x.idx)) ? x.idx : 0));
const ordered = new Array(maxIdx + 1);
if (p0.length) ordered[primerIdx] = p0[0];
if (multiBranch) {
  let oaI = 0, orI = 0, gkI = 0, gmI = 0;
  for (let ri = 0; ri < restPrep.length; ri++) {
    const rp = restPrep[ri];
    const ti = (rp && Number.isInteger(rp.idx)) ? rp.idx : (ri < primerIdx ? ri : ri + 1);
    const item = rp && rp.route_idx === 0 ? rOa[oaI++] : (rp && rp.route_idx === 2 ? rGk[gkI++] : (rp && rp.route_idx === 3 ? rGmNorm[gmI++] : rOr[orI++]));
    if (item !== undefined) ordered[ti] = item;
  }
} else {
  for (let ri = 0; ri < rRest.length; ri++) {
    const ti = (restPrep[ri] && Number.isInteger(restPrep[ri].idx)) ? restPrep[ri].idx : (ri < primerIdx ? ri : ri + 1);
    ordered[ti] = rRest[ri];
  }
}
```

### `main` `Close Batch Split` -- `R29-CLOSE-SPLIT`
Before:
```js
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));
```
After:
```js
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(b&&b.model||''))?'grok':(/^(?:google\/|models\/)?gemini-/i.test(String(b&&b.model||''))?'gemini':'openai')));
```

### `main` `Close Batch Rest Prep` -- `R29-CLOSE-REST-PREP`
Before:
```js
for(let i=0;i<allIn.length;i++){if(primerSet.has(i))continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));const md=String((b&&b.model)||'');
 const ck=RT+closeSuffix(it);
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}
 else if(fam==='grok'){const dm=md.replace(/^x-ai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}
 out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:1),fam,cache_key:ck,req_body:req}});
}
```
After:
```js
for(let i=0;i<allIn.length;i++){if(primerSet.has(i))continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\/)?grok-/i.test(String(b&&b.model||''))?'grok':(/^(?:google\/|models\/)?gemini-/i.test(String(b&&b.model||''))?'gemini':'openai')));const md=String((b&&b.model)||'');const gmDm=fam==='gemini'?md.replace(/^google\//i,'').replace(/^models\//i,''):'';
 const ck=RT+closeSuffix(it);
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}
 else if(fam==='grok'){const dm=md.replace(/^x-ai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}
 else if(fam==='gemini'){const dm=md.replace(/^google\//i,'').replace(/^models\//i,'');const _f04=new Set(['reason'+'ing','eff'+'ort','reason'+'ing_effort','think'+'ing','think'+'ingConfig','think'+'ingBudget','think'+'ing_budget','budg'+'et_tokens']);const _flt=c=>typeof c==='string'?c:(Array.isArray(c)?c.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\n'):(c==null?'':String(c)));if(Array.isArray(b.contents)){const gCfg=Object.assign({},b.generationConfig||{});for(const k of _f04)delete gCfg[k];req={};if(b.systemInstruction)req.systemInstruction=b.systemInstruction;req.contents=b.contents.map(c=>({role:c&&c.role==='assistant'?'model':(c&&c.role?c.role:'user'),parts:Array.isArray(c&&c.parts)?c.parts.map(p=>({text:String((p&&p.text)||'')})):[{text:_flt(c&&c.content)}]}));if(Object.keys(gCfg).length)req.generationConfig=gCfg;}else{const gm=Array.isArray(b.messages)?b.messages:[];const gSys=[],gC=[];for(const m of gm){if(!m)continue;const t=_flt(m.content);if(m.role==='system'){if(t)gSys.push(t);continue;}const gr=m.role==='assistant'||m.role==='model'?'model':'user';if(gC.length&&gC[gC.length-1].role===gr)gC[gC.length-1].parts.push({text:t});else gC.push({role:gr,parts:[{text:t}]});}if(!gC.length)gC.push({role:'user',parts:[{text:''}]});if(gC[0].role!=='user')gC.unshift({role:'user',parts:[{text:'(continue)'}]});const gCfg={};if(typeof b.temperature==='number')gCfg.temperature=b.temperature;const gMt=b.max_completion_tokens!=null?b.max_completion_tokens:b.max_tokens;if(gMt!=null)gCfg.maxOutputTokens=gMt;if(b.response_format&&b.response_format.type==='json_object')gCfg.responseMimeType='application/json';req={};if(gSys.length)req.systemInstruction={parts:[{text:gSys.join('\n\n')}]};req.contents=gC;if(Object.keys(gCfg).length)req.generationConfig=gCfg;}}
 out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:(fam==='gemini'?3:1)),fam,...(fam==='gemini'?{direct_model:gmDm}:{}),cache_key:ck,req_body:req}});
}
```

### `main` `Close Batch Rest Route` (`parameters.numberOutputs`) -- `R29-CLOSE-ROUTE-N`
- Before: `3`
- After: `4`

### `main` + Node `Close Batch Rest Direct gemini` (`c8e2a104-7f4d-4b8c-9e1a-29e001000004`) -- `R29-CLOSE-ADD-GEMINI`
- Wired from `Close Batch Rest Route.main[3]` -> `Close Batch Rest Direct gemini` -> `Close Group Batch Call openrouter`
```json
{
  "id": "c8e2a104-7f4d-4b8c-9e1a-29e001000004",
  "name": "Close Batch Rest Direct gemini",
  "type": "n8n-nodes-base.httpRequest",
  "typeVersion": 4.3,
  "onError": "continueRegularOutput",
  "position": [
    8776,
    644
  ],
  "parameters": {
    "method": "POST",
    "url": "={{ 'https://generativelanguage.googleapis.com/v1beta/models/' + String($json.direct_model || '').replace(/^models\\//, '') + ':generateContent' }}",
    "authentication": "genericCredentialType",
    "genericAuthType": "httpHeaderAuth",
    "sendBody": true,
    "specifyBody": "json",
    "jsonBody": "={{ $json.req_body }}",
    "options": {
      "timeout": 900000
    }
  },
  "credentials": {
    "httpHeaderAuth": {
      "id": "81PQ7Yd7S5c2ezLr",
      "name": "Gemini API Key"
    }
  }
}
```

### `main` `Close Group Batch Call openrouter` -- `R29-CLOSE-MERGE`
Before:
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
After:
```js
const pList = $('Close Batch Primer').all().map(x => ({ json: x.json }));
const normGem = (j, fm) => {
  if (!j || typeof j !== 'object') return { error: { message: 'empty response object' } };
  if (j.error) return j;
  const out = Object.assign({}, j);
  if (!out.model) { if (out.modelVersion) out.model = out.modelVersion; else if (fm) out.model = fm; }
  if ((!Array.isArray(out.choices) || !out.choices.length) && Array.isArray(out.candidates) && out.candidates.length) {
    const c0 = out.candidates[0] || {};
    const ps = (c0.content && Array.isArray(c0.content.parts)) ? c0.content.parts : [];
    const text = ps.filter(p => p && !p.thought).map(p => String(p.text || '')).join('');
    const frRaw = String(c0.finishReason || 'STOP').toUpperCase();
    const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());
    out.choices = [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: fr }];
  }
  return out;
};
let rOa = [], rOr = [], rGk = [], rGm = [];
try { if ($('Close Batch Rest Direct openai').isExecuted) rOa = $('Close Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }
try { if ($('Close Batch Rest Call openrouter').isExecuted) rOr = $('Close Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }
try { if ($('Close Batch Rest Direct grok').isExecuted) rGk = $('Close Batch Rest Direct grok').all().map(x => ({ json: x.json })); } catch (e) { rGk = []; }
try { if ($('Close Batch Rest Direct gemini').isExecuted) rGm = $('Close Batch Rest Direct gemini').all().map(x => ({ json: x.json })); } catch (e) { rGm = []; }
let splitItems = [];
try { if ($('Close Batch Split').isExecuted) splitItems = $('Close Batch Split').all().map(x => x.json); } catch (e) { splitItems = []; }
let restPrep = [];
try { if ($('Close Batch Rest Prep').isExecuted) restPrep = $('Close Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }
let _gmSeq = 0;
const rGmNorm = rGm.map((x, idx) => {
  let rp = null;
  if (restPrep.some(p => p && p.route_idx === 3)) {
    const gList = restPrep.filter(p => p && p.route_idx === 3);
    rp = gList[_gmSeq++];
  } else { rp = restPrep[idx]; }
  return { json: normGem(x && x.json, rp && rp.direct_model) };
});
const multiBranch = ((rOa.length ? 1 : 0) + (rOr.length ? 1 : 0) + (rGk.length ? 1 : 0) + (rGmNorm.length ? 1 : 0)) > 1;
const rRest = rOa.length ? rOa : (rGk.length ? rGk : (rGmNorm.length ? rGmNorm : rOr));
let totalBuild = 0;
try { if ($('Close Group Batch Build').isExecuted) totalBuild = $('Close Group Batch Build').all().map(x => x.json).filter(x => x && x.bt_skip !== true).length; } catch (e) { totalBuild = 0; }
const maxIdx = Math.max(
  totalBuild - 1,
  splitItems.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),
  restPrep.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),
  (pList.length + rOa.length + rOr.length + rGk.length + rGmNorm.length) - 1
);
if (maxIdx < 0) return [];
const ordered = new Array(maxIdx + 1).fill(null);
for (let pi = 0; pi < pList.length; pi++) {
  const ti = (splitItems[pi] && Number.isInteger(splitItems[pi].idx)) ? splitItems[pi].idx : pi;
  if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = pList[pi];
}
if (multiBranch) {
  let oaI = 0, orI = 0, gkI = 0, gmI = 0;
  for (let ri = 0; ri < restPrep.length; ri++) {
    const rp = restPrep[ri];
    const ti = (rp && Number.isInteger(rp.idx)) ? rp.idx : (splitItems.length + ri);
    const item = rp && rp.route_idx === 0 ? rOa[oaI++] : (rp && rp.route_idx === 2 ? rGk[gkI++] : (rp && rp.route_idx === 3 ? rGmNorm[gmI++] : rOr[orI++]));
    if (item !== undefined && ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = item;
  }
} else {
  for (let ri = 0; ri < rRest.length; ri++) {
    const ti = (restPrep[ri] && Number.isInteger(restPrep[ri].idx)) ? restPrep[ri].idx : (splitItems.length + ri);
    if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = rRest[ri];
  }
}
```

### `main` `QR Final` -- `R29-QR-FINAL-RGR`
Before:
```js
if(RGR){const m=side==='defender'?RGR.defender_model:RGR.challenger_model;r=!m?{route:'skip',why:'the saved row names no '+side+' model'}:/^anthropic\//.test(m)?{route:'anthropic',model:aid(m)}:/^(?:qwen\/)?qwen4-max$/i.test(m)?{route:'qwen',model:m}:/^(?:meta\/)?muse-spark-/i.test(m)?{route:'meta',model:m}:{route:'openrouter',model:m};}
```
After:
```js
if(RGR){const m=side==='defender'?RGR.defender_model:RGR.challenger_model;const ms=String(m||'').trim();r=!ms?{route:'skip',why:'the saved row names no '+side+' model'}:/^anthropic\/|^claude-/i.test(ms)?{route:'anthropic',model:ms.replace(/^anthropic\//i,'').replace(/(\d)\.(\d)/g,'$1-$2')}:/^openai\/|^gpt-/i.test(ms)?{route:'openai',model:ms}:/^(?:google\/|models\/)?gemini-/i.test(ms)?{route:'gemini',model:ms}:/^(?:x-ai\/)?grok-/i.test(ms)?{route:'grok',model:ms}:/^(?:xiaomi\/)?mimo-/i.test(ms)?{route:'mimo',model:ms}:/^(?:deepseek\/)?deepseek-/i.test(ms)?{route:'deepseek',model:ms}:/^(?:qwen\/)?qwen4-max$/i.test(ms)?{route:'qwen',model:ms}:/^(?:meta\/)?muse-spark-/i.test(ms)?{route:'meta',model:ms}:{route:'openrouter',model:m};}
```

### `main` `QR Merge` -- `R29-QR-MERGE-RGR`
Before:
```js
if(RGR){const m=side==='defender'?RGR.defender_model:RGR.challenger_model;r=!m?{route:'skip',why:'the saved row names no '+side+' model'}:/^anthropic\//.test(m)?{route:'anthropic',model:aid(m)}:/^(?:qwen\/)?qwen4-max$/i.test(m)?{route:'qwen',model:m}:/^(?:meta\/)?muse-spark-/i.test(m)?{route:'meta',model:m}:{route:'openrouter',model:m};}
```
After:
```js
if(RGR){const m=side==='defender'?RGR.defender_model:RGR.challenger_model;const ms=String(m||'').trim();r=!ms?{route:'skip',why:'the saved row names no '+side+' model'}:/^anthropic\/|^claude-/i.test(ms)?{route:'anthropic',model:ms.replace(/^anthropic\//i,'').replace(/(\d)\.(\d)/g,'$1-$2')}:/^openai\/|^gpt-/i.test(ms)?{route:'openai',model:ms}:/^(?:google\/|models\/)?gemini-/i.test(ms)?{route:'gemini',model:ms}:/^(?:x-ai\/)?grok-/i.test(ms)?{route:'grok',model:ms}:/^(?:xiaomi\/)?mimo-/i.test(ms)?{route:'mimo',model:ms}:/^(?:deepseek\/)?deepseek-/i.test(ms)?{route:'deepseek',model:ms}:/^(?:qwen\/)?qwen4-max$/i.test(ms)?{route:'qwen',model:ms}:/^(?:meta\/)?muse-spark-/i.test(ms)?{route:'meta',model:ms}:{route:'openrouter',model:m};}
```

### `main` `QR Follow Build` -- `R29-QR-FBLD-RGR`
Before:
```js
if(RGR){const m=side==='defender'?RGR.defender_model:RGR.challenger_model;r=!m?{route:'skip',why:'the saved row names no '+side+' model'}:/^anthropic\//.test(m)?{route:'anthropic',model:aid(m)}:/^(?:qwen\/)?qwen4-max$/i.test(m)?{route:'qwen',model:m}:/^(?:meta\/)?muse-spark-/i.test(m)?{route:'meta',model:m}:{route:'openrouter',model:m};}
```
After:
```js
if(RGR){const m=side==='defender'?RGR.defender_model:RGR.challenger_model;const ms=String(m||'').trim();r=!ms?{route:'skip',why:'the saved row names no '+side+' model'}:/^anthropic\/|^claude-/i.test(ms)?{route:'anthropic',model:ms.replace(/^anthropic\//i,'').replace(/(\d)\.(\d)/g,'$1-$2')}:/^openai\/|^gpt-/i.test(ms)?{route:'openai',model:ms}:/^(?:google\/|models\/)?gemini-/i.test(ms)?{route:'gemini',model:ms}:/^(?:x-ai\/)?grok-/i.test(ms)?{route:'grok',model:ms}:/^(?:xiaomi\/)?mimo-/i.test(ms)?{route:'mimo',model:ms}:/^(?:deepseek\/)?deepseek-/i.test(ms)?{route:'deepseek',model:ms}:/^(?:qwen\/)?qwen4-max$/i.test(ms)?{route:'qwen',model:ms}:/^(?:meta\/)?muse-spark-/i.test(ms)?{route:'meta',model:ms}:{route:'openrouter',model:m};}
```

### `main` `QR Follow Final` -- `R29-QR-FFIN-RGR`
Before:
```js
if(RGR){const m=side==='defender'?RGR.defender_model:RGR.challenger_model;r=!m?{route:'skip',why:'the saved row names no '+side+' model'}:/^anthropic\//.test(m)?{route:'anthropic',model:aid(m)}:/^(?:qwen\/)?qwen4-max$/i.test(m)?{route:'qwen',model:m}:/^(?:meta\/)?muse-spark-/i.test(m)?{route:'meta',model:m}:{route:'openrouter',model:m};}
```
After:
```js
if(RGR){const m=side==='defender'?RGR.defender_model:RGR.challenger_model;const ms=String(m||'').trim();r=!ms?{route:'skip',why:'the saved row names no '+side+' model'}:/^anthropic\/|^claude-/i.test(ms)?{route:'anthropic',model:ms.replace(/^anthropic\//i,'').replace(/(\d)\.(\d)/g,'$1-$2')}:/^openai\/|^gpt-/i.test(ms)?{route:'openai',model:ms}:/^(?:google\/|models\/)?gemini-/i.test(ms)?{route:'gemini',model:ms}:/^(?:x-ai\/)?grok-/i.test(ms)?{route:'grok',model:ms}:/^(?:xiaomi\/)?mimo-/i.test(ms)?{route:'mimo',model:ms}:/^(?:deepseek\/)?deepseek-/i.test(ms)?{route:'deepseek',model:ms}:/^(?:qwen\/)?qwen4-max$/i.test(ms)?{route:'qwen',model:ms}:/^(?:meta\/)?muse-spark-/i.test(ms)?{route:'meta',model:ms}:{route:'openrouter',model:m};}
```
