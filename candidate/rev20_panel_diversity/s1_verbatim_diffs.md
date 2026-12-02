# Revision 20 (REV20-PANEL-DIVERSITY-ENFORCER) Verbatim Diffs (`s1_verbatim_diffs`)

- **Base Main:** `live_snapshots/wf_main_rev19_readback.json` (`versionId=60564580-469c-4844-995d-db8af68d6ef7`, `lib_sha16=73544fbefee3a1ce`)
- **Candidate Main:** `candidate/rev20_panel_diversity/wf_main_rev20_panel_diversity_candidate.json` (`lib_sha16=73544fbefee3a1ce`, `child_changed=false`)

## Code Node Ops (10)

### `R20-AB-1` (`stub_upgrade main:Accept Build`)
```diff
- const __DS637={claude:'claude_synthesis',deepseek:'deepseek_debate'};const __MN637=m=>String(m||'').trim().toLowerCase().replace(/^anthropic\//,'').replace(/\./g,'-');const __DR637=deb.map(e=>M[__DS637[e]||e]).filter(Boolean);const __DF637=__DR637.map(x=>x.family).filter(Boolean);const __DM637=__DR637.map(x=>x.api_model).filter(Boolean).map(__MN637);const __BA637=__DF637.length===2&&__DF637.every(f=>f==='anthropic');const __BAR637=s=>{const x=M[s];if(!x)return false;if(x.family&&__DF637.indexOf(x.family)>=0&&!(x.family==='anthropic'&&__BA637))return true;return !!(x.api_model&&__DM637.indexOf(__MN637(x.api_model))>=0);};const seats=ORDER.filter(s=>deb.indexOf(s)<0&&s!=='qwen'&&!__BAR637(s));
+ const __DS637={claude:'claude_synthesis',deepseek:'deepseek_debate'};const __MN637=m=>String(m||'').trim().toLowerCase().replace(/^anthropic\//,'').replace(/\./g,'-');const __FAM637=s=>{const x=M[s];return (x&&x.family)?String(x.family).trim().toLowerCase():null;};const __DR637=deb.map(e=>M[__DS637[e]||e]).filter(Boolean);const __DF637=deb.map(e=>__FAM637(__DS637[e]||e)||__FAM637(e)).filter(Boolean);const __DM637=__DR637.map(x=>x.api_model).filter(Boolean).map(__MN637);const __BA637=__DF637.length===2&&__DF637.every(f=>f==='anthropic');const __SM637=s=>{const x=M[s];return !!(x&&x.api_model&&__DM637.indexOf(__MN637(x.api_model))>=0);};const __ENF637=(['luna','grok','neon'].find(k=>{const x=M[k],f=__FAM637(k);return x&&x.api_model&&(Number(x.max_tokens)||0)>0&&f&&__DF637.indexOf(f)<0&&!__SM637(k);})||null);const __BAR637=s=>{if(s===__ENF637)return true;const f=__FAM637(s);if(f&&__DF637.indexOf(f)>=0&&!(f==='anthropic'&&__BA637))return true;return __SM637(s);};const seats=ORDER.filter(s=>deb.indexOf(s)<0&&s!=='qwen'&&s!=='deepseek'&&s!=='mimo'&&!__BAR637(s));
```

### `R20-AB-2` (`stub_upgrade main:Accept Build`)
```diff
-  ask=__ord.slice(0,3);
+  const __ask=[],__seen=new Set();for(const o of __ord){if(__ask.length>=3)break;const f=__FAM637(o.json.acc.seat);if(f!=='anthropic'&&(!f||!__seen.has(f))){__ask.push(o);if(f)__seen.add(f);}}if(__ask.length<3){for(const o of __ord){if(__ask.length>=3)break;const f=__FAM637(o.json.acc.seat);if(f!=='anthropic'&&__ask.indexOf(o)<0)__ask.push(o);}}if(__ask.length<3){for(const o of __ord){if(__ask.length>=3)break;if(__ask.indexOf(o)<0)__ask.push(o);}}ask=__ask;
```

### `R20-IS-1` (`node main:Init Seats`)
```diff
- const NOT_PANEL=['deepseek','qwen'];const FAM_PANEL={chatgpt:'openai',sol:'openai',sol62:'openai',luna:'openai',grok:'xai',gemini:'google',hydrogen:'google',neon:'google'/* ASK 623 */,argon:'google',spark:'meta',ember:'meta',ernie:'baidu',sonnet:'anthropic',claude:'anthropic',opus:'anthropic',glm:'zhipu',qwen:'qwen',qwen4max:'qwen',glm_legal:'zhipu',hy4:'tencent',hy4_flash:'tencent'};  const dfam=[FAM_PANEL[D.engine],FAM_PANEL[C.engine]].filter(Boolean);const __BOTHC=FAM_PANEL[D.engine]==='anthropic'&&FAM_PANEL[C.engine]==='anthropic';  
+ const NOT_PANEL=['deepseek','qwen','mimo'];const __M=(()=>{const R={};try{$('Accept Models').all().forEach(i=>{const x=i.json;if(x&&x.seat)R[x.seat]=x;});}catch(e){}return R;})();const __FAM=k=>{const x=__M[k];return (x&&x.family)?String(x.family).trim().toLowerCase():null;};const __df1=__FAM(D.mc_seat)||__FAM(D.engine),__df2=__FAM(C.mc_seat)||__FAM(C.engine);const dfam=[__df1,__df2].filter(Boolean);const __BOTHC=__df1==='anthropic'&&__df2==='anthropic';
```

### `R20-IS-2` (`node main:Init Seats`)
```diff
- const pfree0=free.filter(s=>(NOT_PANEL.indexOf(s)<0||__d(s,'not a panel seat'))&&(!(FAM_PANEL[s]&&dfam.indexOf(FAM_PANEL[s])>=0&&!(FAM_PANEL[s]==='anthropic'&&__BOTHC))||__d(s,'family '+FAM_PANEL[s]+' debates in this debate'))&&(!__SAMEM(s)||__d(s,'runs the same model as a debater ('+__SAMEM(s)+')')));const __ALT=__JO.alternate.slice(); /* ASK 591 */          const pfree=pfree0.filter(s=>!JFL_MOVED.has(s)&&__ALT.indexOf(s)<0).concat(pfree0.filter(s=>JFL_MOVED.has(s)&&__ALT.indexOf(s)<0)).concat(pfree0.filter(s=>__ALT.indexOf(s)>=0));    const panel_order=pfree.slice(0,3);
+ const __ENF=(['luna','grok','neon'].find(k=>{const x=__M[k],f=__FAM(k);return x&&x.api_model&&(Number(x.max_tokens)||0)>0&&f&&dfam.indexOf(f)<0&&!__SAMEM(k);})||null);const pfree0=free.filter(s=>{const f=__FAM(s);return (NOT_PANEL.indexOf(s)<0||__d(s,'not a panel seat'))&&(s!==__ENF||__d(s,'is the enforcer seat'))&&(!(f&&dfam.indexOf(f)>=0&&!(f==='anthropic'&&__BOTHC))||__d(s,'family '+f+' debates in this debate'))&&(!__SAMEM(s)||__d(s,'runs the same model as a debater ('+__SAMEM(s)+')'));});const __ALT=__JO.alternate.slice(); /* ASK 591 */const pfree=pfree0.filter(s=>!JFL_MOVED.has(s)&&__ALT.indexOf(s)<0).concat(pfree0.filter(s=>JFL_MOVED.has(s)&&__ALT.indexOf(s)<0)).concat(pfree0.filter(s=>__ALT.indexOf(s)>=0));const panel_order=[];const __seenFam=new Set();for(const s of pfree){if(panel_order.length>=3)break;const f=__FAM(s);if(f!=='anthropic'&&(!f||!__seenFam.has(f))){panel_order.push(s);if(f)__seenFam.add(f);}}if(panel_order.length<3){for(const s of pfree){if(panel_order.length>=3)break;const f=__FAM(s);if(f!=='anthropic'&&panel_order.indexOf(s)<0)panel_order.push(s);}}if(panel_order.length<3){for(const s of pfree){if(panel_order.length>=3)break;if(panel_order.indexOf(s)<0)panel_order.push(s);}}
```

### `R20-IS-3` (`node main:Init Seats`)
```diff
- const panel_reserve=pfree.slice(3).find(s=>JUDGE_TIME_REMOVED.indexOf(s)<0&&!JFL_MOVED.has(s))||null; /* ASK 629: the reserve is the first seat after the panel that is neither time-removed nor JFL-moved */
+ const rem=pfree.filter(s=>panel_order.indexOf(s)<0);const __panFam=new Set(panel_order.map(__FAM).filter(Boolean));const __resOk=s=>JUDGE_TIME_REMOVED.indexOf(s)<0&&!JFL_MOVED.has(s);const panel_reserve=rem.find(s=>__resOk(s)&&__FAM(s)!=='anthropic'&&(!__FAM(s)||!__panFam.has(__FAM(s))))||rem.find(s=>__resOk(s)&&__FAM(s)!=='anthropic')||rem.find(__resOk)||null; /* ASK 629: the reserve is the first eligible seat after the panel, preferring a cheaper non-anthropic seat (unseen family first, then any cheaper capable seat), falling back to anthropic only if no cheaper seat remains */
```

### `R20-IS-4` (`node main:Init Seats`)
```diff
- const ALT_ORDER=pfree.slice(3).filter(        s=>
+ const ALT_ORDER=rem.filter(s=>
```

### `R20-IS-5` (`node main:Init Seats`)
```diff
- family:FAM_PANEL[s]||null
+ family:__FAM(s)||null
```

### `R20-IS-6` (`node main:Init Seats`)
```diff
- single_judge:(free.filter(s=>s!=='sonnet'&&JUDGE_TIME_REMOVED.indexOf(s)<0&&!(FAM_PANEL[s]&&dfam.indexOf(FAM_PANEL[s])>=0))[0]||null)
+ single_judge:(free.filter(s=>s!=='sonnet'&&NOT_PANEL.indexOf(s)<0&&s!==__ENF&&JUDGE_TIME_REMOVED.indexOf(s)<0&&!(__FAM(s)&&dfam.indexOf(__FAM(s))>=0)&&!__SAMEM(s))[0]||null)
```

### `R20-RS-1` (`node main:Resolve Seats`)
```diff
- const enf=need('luna');const __synRow=M['deepseek_debate']
+ const __synRow=M['deepseek_debate']
```

### `R20-RS-2` (`node main:Resolve Seats`)
```diff
- const __EF608=(()=>{const fo=k=>{const x=M[k];return x&&x.family?String(x.family).trim().toLowerCase():'';};if(debFam.indexOf(fo('luna'))<0)return {seat:'luna',fam:__dbFam(enf.provider),x:enf};const k='glm';const x=M[k];const why='luna is of family '+fo('luna')+', which debates in this debate';if(!x||!x.api_model||!(Number(x.max_tokens)>0))fail('ENFORCER: '+why+', and the backup enforcer seat "'+k+'" has no active model_config row with api_model and max_tokens (ASK 608).');if(!fo(k)||debFam.indexOf(fo(k))>=0)fail('ENFORCER: '+why+', and the backup enforcer seat "'+k+'" is of family '+(fo(k)||'(none)')+', which may not enforce here (ASK 608).');if([...(S.panel_order||[]),S.panel_reserve,S.single_judge].indexOf(k)>=0)fail('ENFORCER: '+why+', and the backup enforcer seat "'+k+'" is seated as a judge in this run (ASK 608).');return {seat:k,fam:__dbFam(x.provider),x,barred:why};})(); /* ASK 608: ruling 537, the enforcer is never of a debater's family; luna stays unless barred, else the operator's backup seat */
+ const __EF608=(()=>{const fo=k=>{const x=M[k];return x&&x.family?String(x.family).trim().toLowerCase():'';};const __reasons=[];for(const k of ['luna','grok','neon']){const x=M[k];if(!x||!x.api_model||!(Number(x.max_tokens)>0)){__reasons.push(k+': no active model_config row with api_model and max_tokens');continue;}const fk=fo(k);if(!fk||debFam.indexOf(fk)>=0){__reasons.push(k+': is of family '+(fk||'(none)')+', which debates in this debate');continue;}if(__SM601(x.api_model)){__reasons.push(k+': runs '+x.api_model+', the same model as a debater (ASK 601)');continue;}if([...(S.panel_order||[]),S.panel_reserve,S.single_judge].indexOf(k)>=0)fail('ENFORCER: candidate enforcer seat "'+k+'" is seated as a judge in this run (ASK 608).');return {seat:k,fam:__dbFam(x.provider),x,...(__reasons.length?{barred:__reasons.join('; ')}:{})};}fail('ENFORCER: no active non-debating enforcer seat in [luna, grok, neon] ('+__reasons.join('; ')+') (ASK 608).');})(); /* ASK 608: ruling 537, the enforcer chain is luna -> grok -> neon; never glm or a debater family/model or a seated judge */
```

## Changed Nodes (3 Code nodes; Child unchanged)

- `main:Accept Build` (Code `sha256` `3842651044efc2a2` -> `1f8eac9c97fd33a5`, len `5600` -> `6411`)
- `main:Init Seats` (Code `sha256` `d19e114626827565` -> `83af0ebd338f10c4`, len `12295` -> `13249`)
- `main:Resolve Seats` (Code `sha256` `94efb5d8368ee94d` -> `c3670cff8ea80543`, len `6863` -> `6902`)
