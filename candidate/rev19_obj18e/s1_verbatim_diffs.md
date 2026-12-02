# Revision 19 (REV19-OBJ18E) Verbatim Diffs (`s1_verbatim_diffs`)

- **Base Main:** `live_snapshots/wf_main_rev18_readback.json` (`versionId=e650cdb9-6e0f-4327-88fa-838c21b5dbfc`, `lib_sha16=3305118449b3ae71`)
- **Base Child:** `live_snapshots/wf_child_rev14_readback.json` (`versionId=d5608c72-db3c-4487-affa-ec6ee9481b86`)
- **Candidate Main:** `candidate/rev19_obj18e/wf_main_rev19_obj18e_candidate.json` (`lib_sha16=73544fbefee3a1ce`, `map_sha16_engine=f468e1c407cb60e8`)
- **Candidate Child:** `candidate/rev19_obj18e/wf_child_rev19_obj18e_candidate.json` (`child_changed=true`)

## Core Library + Code Node Ops (27)

### `18E-LIB-3191` (`lib LIB[3191]`)
```diff
- return (ph()||rounds())+PS;};return {forCall,held:()=>ph()?rounds():null};}catch(e){const __m=String(e&&e.message||e).slice(0,200);return {forCall:()=>'THE ROUNDS IN FULL: (rounds not available: '+__m+')\n\n',held:()=>null};}})();
+ return PS;};return {forCall,roundsPrefix:()=>ph()||rounds(),held:()=>ph()?rounds():null};}catch(e){const __m=String(e&&e.message||e).slice(0,200);return {forCall:()=>'',roundsPrefix:()=>'THE ROUNDS IN FULL: (rounds not available: '+__m+')\n\n',held:()=>null};}})();
```

### `18E-LIB-3247` (`lib LIB[3247]`)
```diff
- messages:[{role:'system',content:SYS+__JAGR},{role:'user',content:RULES+'\n\n'+((typeof __REC515!=='undefined'&&__REC515)?__REC515.forCall(c):'')+c.map(x=>x.text+(Array.isArray(x.ids)&&x.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+x.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'')).join('\n\n')  }]
+ messages:[{role:'system',content:SYS+__JAGR+'\n\n'+RULES+'\n\n'+((typeof __REC515!=='undefined'&&__REC515&&__REC515.roundsPrefix)?__REC515.roundsPrefix():'')},{role:'user',content:((typeof __REC515!=='undefined'&&__REC515)?__REC515.forCall(c):'')+c.map(x=>x.text+(Array.isArray(x.ids)&&x.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+x.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'')).join('\n\n')  }]
```

### `18E-LIB-3405` (`lib LIB[3405]`)
```diff
- prompt_sent:k===0?((t,u)=>u==null?t:t.replace(/(\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\]/,(a,h)=>h+'; prompt_tokens '+u+']'))(b.body.messages[1].content,(()=>{try{const p=R[ci].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null
+ prompt_sent:k===0?((s,t,u)=>{const m=String(s||'').match(/\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run\]/);const h=m?(u==null?m[0]:m[0].replace(/\]$/,'; prompt_tokens '+u+']'))+'\n\n':'';return h+(u==null?t:t.replace(/(\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\]/,(a,x)=>x+'; prompt_tokens '+u+']'));})(b.body&&b.body.messages&&b.body.messages[0]&&b.body.messages[0].content,b.body.messages[1].content,(()=>{try{const p=R[ci].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null
```

### `18E-LIB-3915` (`lib LIB[3915]`)
```diff
- const at=U0.search(/\n\nITEM [A-Z]+\d+ \(/);
+ const at=/^ITEM [A-Z]+\d+ \(/.test(U0)?0:U0.search(/\n\nITEM [A-Z]+\d+ \(/);
```

### `18E-LIB-3916` (`lib LIB[3916]`)
```diff
- const piAt=RULES0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');const RULES=piAt>=0?RULES0.slice(0,piAt):RULES0;
+ const piAt=RULES0.indexOf('THE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');const RULES=piAt>=0?RULES0.slice(0,piAt).replace(/\n\n$/,''):RULES0;
```

### `18E-LIB-3917` (`lib LIB[3917]`)
```diff
- const ia=u.search(/\n\nITEM [A-Z]+\d+ \(/);const hd=ia>=0?u.slice(0,ia):u;const pm=hd.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');if(pm>=0){const bp=hd.slice(pm+2).replace(/^[^\n]*\n?/,'');
+ const ia=/^ITEM [A-Z]+\d+ \(/.test(u)?0:u.search(/\n\nITEM [A-Z]+\d+ \(/);const hd=ia>=0?u.slice(0,ia):u;const pm=hd.indexOf('THE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');if(pm>=0){const bp=hd.slice(pm).replace(/^[^\n]*\n?/,'');
```

### `18E-LIB-3929` (`lib LIB[3929]`)
```diff
- {role:'user',content:RULES+PS+'\n\n'+HEAD+'\n\n'+c.map(x=>x.text).join('\n\n')}
+ {role:'user',content:(RULES?RULES:'')+(PS?(RULES?PS:PS.replace(/^\n\n/,'')):'')+(RULES||PS?'\n\n':'')+HEAD+'\n\n'+c.map(x=>x.text).join('\n\n')}
```

### `18E-LIB-3941` (`lib LIB[3941]`)
```diff
- prompt_sent:k===0?((t,u)=>u==null?t:t.replace(/(\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\]/,(a,h)=>h+'; prompt_tokens '+u+']'))(String(b.body&&b.body.messages&&b.body.messages[1]&&b.body.messages[1].content||''),(()=>{try{const p=R[i].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null
+ prompt_sent:k===0?((s,t,u)=>{const m=String(s||'').match(/\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run\]/);const h=m?(u==null?m[0]:m[0].replace(/\]$/,'; prompt_tokens '+u+']'))+'\n\n':'';return h+(u==null?t:t.replace(/(\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\]/,(a,x)=>x+'; prompt_tokens '+u+']'));})(b.body&&b.body.messages&&b.body.messages[0]&&b.body.messages[0].content,String(b.body&&b.body.messages&&b.body.messages[1]&&b.body.messages[1].content||''),(()=>{try{const p=R[i].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null
```

### `18E-BATCH-Enforcer_Batch_Split` (`node main:Enforcer Batch Split`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-BATCH-MAP-Enforcer_Batch_Split` (`node main:Enforcer Batch Split`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-BATCH-Enforcer_Batch_Rest_Prep` (`node main:Enforcer Batch Rest Prep`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-BATCH-MAP-Enforcer_Batch_Rest_Prep` (`node main:Enforcer Batch Rest Prep`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-RETRY1-main-Judge_Enforcer_Retry_Build` (`stub_upgrade main:Judge Enforcer Retry Build`)
```diff
- const msg=String(b.body.messages[1]&&b.body.messages[1].content||'');const parts=msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const head=parts[0];const its=parts.slice(1).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
+ const msg=String(b.body.messages[1]&&b.body.messages[1].content||'');const parts=msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const hasHead=parts.length>0&&!/^ITEM [A-Z]\d+ \(/.test(parts[0]);const head=hasHead?parts[0]:'';const its=(hasHead?parts.slice(1):parts).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
```

### `18E-RETRY2-main-Judge_Enforcer_Retry_Build` (`stub_upgrade main:Judge Enforcer Retry Build`)
```diff
- content:head+'\n\n'+g.map(x=>x.t).join('\n\n')
+ content:(head?head+'\n\n':'')+g.map(x=>x.t).join('\n\n')
```

### `18E-RETRY1-main-Alt_Judge_Enforcer_Retry_Build` (`stub_upgrade main:Alt Judge Enforcer Retry Build`)
```diff
- const msg=String(b.body.messages[1]&&b.body.messages[1].content||'');const parts=msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const head=parts[0];const its=parts.slice(1).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
+ const msg=String(b.body.messages[1]&&b.body.messages[1].content||'');const parts=msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const hasHead=parts.length>0&&!/^ITEM [A-Z]\d+ \(/.test(parts[0]);const head=hasHead?parts[0]:'';const its=(hasHead?parts.slice(1):parts).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
```

### `18E-RETRY2-main-Alt_Judge_Enforcer_Retry_Build` (`stub_upgrade main:Alt Judge Enforcer Retry Build`)
```diff
- content:head+'\n\n'+g.map(x=>x.t).join('\n\n')
+ content:(head?head+'\n\n':'')+g.map(x=>x.t).join('\n\n')
```

### `18E-RETRY1-child-R2_Alt_Judge_Enforcer_Retry_Build` (`stub_upgrade child:R2 Alt Judge Enforcer Retry Build`)
```diff
- const msg=String(b.body.messages[1]&&b.body.messages[1].content||'');const parts=msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const head=parts[0];const its=parts.slice(1).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
+ const msg=String(b.body.messages[1]&&b.body.messages[1].content||'');const parts=msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const hasHead=parts.length>0&&!/^ITEM [A-Z]\d+ \(/.test(parts[0]);const head=hasHead?parts[0]:'';const its=(hasHead?parts.slice(1):parts).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
```

### `18E-RETRY2-child-R2_Alt_Judge_Enforcer_Retry_Build` (`stub_upgrade child:R2 Alt Judge Enforcer Retry Build`)
```diff
- content:head+'\n\n'+g.map(x=>x.t).join('\n\n')
+ content:(head?head+'\n\n':'')+g.map(x=>x.t).join('\n\n')
```

### `18E-RESEND1-main-Judge_Enforcer_Resend_Build` (`stub_upgrade main:Judge Enforcer Resend Build`)
```diff
- const u=String(b.body.messages[1].content||'');const at=u.search(/\n\nITEM [A-Z]+\d+ \(/);
+ const u=String(b.body.messages[1].content||'');const at=/^ITEM [A-Z]+\d+ \(/.test(u)?0:u.search(/\n\nITEM [A-Z]+\d+ \(/);
```

### `18E-RESEND2-main-Judge_Enforcer_Resend_Build` (`stub_upgrade main:Judge Enforcer Resend Build`)
```diff
- if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
+ if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('THE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi).replace(/\n\n$/,''):h0;}
```

### `18E-RESEND3-main-Judge_Enforcer_Resend_Build` (`stub_upgrade main:Judge Enforcer Resend Build`)
```diff
- {role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}
+ {role:'user',content:(hdr0?hdr0+'\n\n':'')+c.map(z=>z.txt).join('\n\n')}
```

### `18E-RESEND1-main-Alt_Judge_Enforcer_Resend_Build` (`stub_upgrade main:Alt Judge Enforcer Resend Build`)
```diff
- const u=String(b.body.messages[1].content||'');const at=u.search(/\n\nITEM [A-Z]+\d+ \(/);
+ const u=String(b.body.messages[1].content||'');const at=/^ITEM [A-Z]+\d+ \(/.test(u)?0:u.search(/\n\nITEM [A-Z]+\d+ \(/);
```

### `18E-RESEND2-main-Alt_Judge_Enforcer_Resend_Build` (`stub_upgrade main:Alt Judge Enforcer Resend Build`)
```diff
- if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
+ if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('THE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi).replace(/\n\n$/,''):h0;}
```

### `18E-RESEND3-main-Alt_Judge_Enforcer_Resend_Build` (`stub_upgrade main:Alt Judge Enforcer Resend Build`)
```diff
- {role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}
+ {role:'user',content:(hdr0?hdr0+'\n\n':'')+c.map(z=>z.txt).join('\n\n')}
```

### `18E-RESEND1-child-R2_Alt_Judge_Enforcer_Resend_Build` (`stub_upgrade child:R2 Alt Judge Enforcer Resend Build`)
```diff
- const u=String(b.body.messages[1].content||'');const at=u.search(/\n\nITEM [A-Z]+\d+ \(/);
+ const u=String(b.body.messages[1].content||'');const at=/^ITEM [A-Z]+\d+ \(/.test(u)?0:u.search(/\n\nITEM [A-Z]+\d+ \(/);
```

### `18E-RESEND2-child-R2_Alt_Judge_Enforcer_Resend_Build` (`stub_upgrade child:R2 Alt Judge Enforcer Resend Build`)
```diff
- if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
+ if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('THE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi).replace(/\n\n$/,''):h0;}
```

### `18E-RESEND3-child-R2_Alt_Judge_Enforcer_Resend_Build` (`stub_upgrade child:R2 Alt Judge Enforcer Resend Build`)
```diff
- {role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}
+ {role:'user',content:(hdr0?hdr0+'\n\n':'')+c.map(z=>z.txt).join('\n\n')}
```

## executeWorkflow Parameter Ops (33)

### `18E-EW-BODY-main-Judge_Enforcer_Retry_Call_openrouter` (`main:Judge Enforcer Retry Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-MAP-main-Judge_Enforcer_Retry_Call_openrouter` (`main:Judge Enforcer Retry Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-main-Judge_Enforcer_Resend_Call_openrouter` (`main:Judge Enforcer Resend Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-MAP-main-Judge_Enforcer_Resend_Call_openrouter` (`main:Judge Enforcer Resend Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-main-Enforcer_Retry_Call_openrouter` (`main:Enforcer Retry Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-MAP-main-Enforcer_Retry_Call_openrouter` (`main:Enforcer Retry Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-main-Enforcer_Resend_Call_openrouter` (`main:Enforcer Resend Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-MAP-main-Enforcer_Resend_Call_openrouter` (`main:Enforcer Resend Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-main-Reread_Call_openrouter` (`main:Reread Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-MAP-main-Reread_Call_openrouter` (`main:Reread Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-main-Alt_Judge_Enforcer_Call_openrouter` (`main:Alt Judge Enforcer Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-ALT-main-Alt_Judge_Enforcer_Call_openrouter` (`main:Alt Judge Enforcer Call openrouter workflowInputs.value.body`)
```diff
- let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}
+ let r=null;try{r=$('Alt Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(!r)try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}
```

### `18E-EW-MAP-main-Alt_Judge_Enforcer_Call_openrouter` (`main:Alt Judge Enforcer Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-main-Alt_Judge_Enforcer_Retry_Call_openrouter` (`main:Alt Judge Enforcer Retry Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-ALT-main-Alt_Judge_Enforcer_Retry_Call_openrouter` (`main:Alt Judge Enforcer Retry Call openrouter workflowInputs.value.body`)
```diff
- let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}
+ let r=null;try{r=$('Alt Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(!r)try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}
```

### `18E-EW-MAP-main-Alt_Judge_Enforcer_Retry_Call_openrouter` (`main:Alt Judge Enforcer Retry Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-main-Alt_Judge_Enforcer_Resend_Call_openrouter` (`main:Alt Judge Enforcer Resend Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-ALT-main-Alt_Judge_Enforcer_Resend_Call_openrouter` (`main:Alt Judge Enforcer Resend Call openrouter workflowInputs.value.body`)
```diff
- let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}
+ let r=null;try{r=$('Alt Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(!r)try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}
```

### `18E-EW-MAP-main-Alt_Judge_Enforcer_Resend_Call_openrouter` (`main:Alt Judge Enforcer Resend Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-main-Alt_Reread_Call_openrouter` (`main:Alt Reread Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-ALT-main-Alt_Reread_Call_openrouter` (`main:Alt Reread Call openrouter workflowInputs.value.body`)
```diff
- let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}
+ let r=null;try{r=$('Alt Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(!r)try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}
```

### `18E-EW-MAP-main-Alt_Reread_Call_openrouter` (`main:Alt Reread Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-child-R2_Alt_Reread_Call_openrouter` (`child:R2 Alt Reread Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-MAP-child-R2_Alt_Reread_Call_openrouter` (`child:R2 Alt Reread Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-child-R2_Alt_Judge_Enforcer_Call_openrouter` (`child:R2 Alt Judge Enforcer Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-MAP-child-R2_Alt_Judge_Enforcer_Call_openrouter` (`child:R2 Alt Judge Enforcer Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-child-R2_Alt_Judge_Enforcer_Retry_Call_openrouter` (`child:R2 Alt Judge Enforcer Retry Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-MAP-child-R2_Alt_Judge_Enforcer_Retry_Call_openrouter` (`child:R2 Alt Judge Enforcer Retry Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-EW-BODY-child-R2_Alt_Judge_Enforcer_Resend_Call_openrouter` (`child:R2 Alt Judge Enforcer Resend Call openrouter workflowInputs.value.body`)
```diff
- const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;
+ const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);
```

### `18E-EW-MAP-child-R2_Alt_Judge_Enforcer_Resend_Call_openrouter` (`child:R2 Alt Judge Enforcer Resend Call openrouter workflowInputs.value.body`)
```diff
- return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
+ return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});
```

### `18E-CACHEKEY-main-Reread_Call_openrouter` (`main:Reread Call openrouter workflowInputs.value.cache_key`)
```diff
- ={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':reread' }}
+ ={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}
```

### `18E-CACHEKEY-main-Alt_Reread_Call_openrouter` (`main:Alt Reread Call openrouter workflowInputs.value.cache_key`)
```diff
- ={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':reread' }}
+ ={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}
```

### `18E-CACHEKEY-child-R2_Alt_Reread_Call_openrouter` (`child:R2 Alt Reread Call openrouter workflowInputs.value.cache_key`)
```diff
- ={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + ':reread' }}
+ ={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + ':enforcer' }}
```

## Changed Nodes (Main: 7 Code + 9 executeWorkflow; Child: 2 Code + 4 executeWorkflow)

- `moMxiV4Irg1uRBZN:Shared Library` (Code `sha256` `b94405e0afe262db` -> `0fa815c41a699d1e`, len `1494759` -> `1495633`)
- `moMxiV4Irg1uRBZN:Enforcer Batch Split` (Code `sha256` `6a1e662727889005` -> `5e0066a87857ac2a`, len `1104` -> `1137`)
- `moMxiV4Irg1uRBZN:Enforcer Batch Rest Prep` (Code `sha256` `7d05ed6505842f63` -> `04c0770f8344c2d4`, len `1600` -> `1633`)
- `moMxiV4Irg1uRBZN:Judge Enforcer Retry Build` (Code `sha256` `6df7f6f59f2c4b0b` -> `88b53dfbb54e7de8`, len `4170` -> `4273`)
- `moMxiV4Irg1uRBZN:Alt Judge Enforcer Retry Build` (Code `sha256` `26ea011cda392c52` -> `47813fb5299b9fb5`, len `4175` -> `4278`)
- `moMxiV4Irg1uRBZN:Judge Enforcer Resend Build` (Code `sha256` `59170e7ba4dcf75a` -> `9617fe6aa2fc30df`, len `6140` -> `6197`)
- `moMxiV4Irg1uRBZN:Alt Judge Enforcer Resend Build` (Code `sha256` `d5e3c626328d3787` -> `535969b4334ab147`, len `6180` -> `6237`)
- `MqQHRl7mQQ0z8QdT:R2 Alt Judge Enforcer Retry Build` (Code `sha256` `fc9aa0f9756ef3f7` -> `3668d5cd44ec6803`, len `4247` -> `4350`)
- `MqQHRl7mQQ0z8QdT:R2 Alt Judge Enforcer Resend Build` (Code `sha256` `a9a6501256a70217` -> `338d15eb728f9210`, len `6210` -> `6267`)
- `moMxiV4Irg1uRBZN:Judge Enforcer Retry Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `c0287c70f91d6cff` -> `e1b8faeda6df87a3`)
- `moMxiV4Irg1uRBZN:Judge Enforcer Resend Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `5e90f3d087bc3708` -> `cae9daa025a1bc8d`)
- `moMxiV4Irg1uRBZN:Enforcer Retry Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `bbbd7c946134f0bb` -> `11bcc0dbff1cc89a`)
- `moMxiV4Irg1uRBZN:Enforcer Resend Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `d43857417292d950` -> `b8557c199589b504`)
- `moMxiV4Irg1uRBZN:Reread Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `e9deb5f8cb92af2a` -> `cffda27bbbe5a269`)
- `moMxiV4Irg1uRBZN:Alt Judge Enforcer Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `890c647ee564efb8` -> `4441eaaf1a519d84`)
- `moMxiV4Irg1uRBZN:Alt Judge Enforcer Retry Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `f9c406a3651aae28` -> `9a03a1bc0e76b596`)
- `moMxiV4Irg1uRBZN:Alt Judge Enforcer Resend Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `b3b49c4a1fc9dd95` -> `7ab501eb6531c42e`)
- `moMxiV4Irg1uRBZN:Alt Reread Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `902f679200150fd8` -> `ff9b2b3fbe0503d0`)
- `MqQHRl7mQQ0z8QdT:R2 Alt Reread Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `42ae298db722b40e` -> `db0f955a7de844c5`)
- `MqQHRl7mQQ0z8QdT:R2 Alt Judge Enforcer Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `b4b29b496389130b` -> `f2d0999f0d27e6b8`)
- `MqQHRl7mQQ0z8QdT:R2 Alt Judge Enforcer Retry Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `d0dd0f92063e7340` -> `d4b2d154c11fc6f1`)
- `MqQHRl7mQQ0z8QdT:R2 Alt Judge Enforcer Resend Call openrouter` (executeWorkflow `workflowInputs.value` `sha256` `917e947453e45e0a` -> `e13a99b6279a956c`)
