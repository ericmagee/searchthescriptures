# Revision 25 (`REV25-ANTHROPIC-CACHING-QR-FIX`, `#794` / `#795` / `#796`) Verbatim Diffs

- Child Workflow (`live_snapshots/wf_child_rev19_readback.json`, `versionId=d070fc9a-5fa1-428f-bfe3-259c2ec5beb7`, `canon_md5=717b8670b45d14556dbb024ede83a48f`): UNCHANGED (`child_changed=false`; `R2 Alternate Build` uses `LIB[3303]` which already sets `1h` TTL).
- Shared Library (`lib_sha16=f574dcd26526e58a`): UNCHANGED (`shared_library_changed=false`).
- Guardrails on all replacement code: `{"emDash":0,"cr":0,"r040":0,"s3":0}`.
- Sibling `Prepare * Request` shared helper (`ppj` / `direct` / `early_alt` / `cure`): BYTE-IDENTICAL (`sha256=5731a2be79f6abde829d3c32e8b1ae6593cc15808240cb2f2480f9f1bfa8e022`, `len=18540`).

## Workflow Hashes

- **main** (`moMxiV4Irg1uRBZN`, `base=8b76915a-1fbe-4c2b-9990-77215afec3eb`): `74e2f10f13615ea602d9c4d7718f0ce6` (3390760 B) -> `3e108535dc4da6a5d494696e7e59ec28` (3398443 B), nodes: D1 Build, C1 Build, D2 Build, C2 Build, D3 Build, C3 Build, D4 Build, C4 Build, Early Alternate Build, QR Final, QR Follow Final
- **ppj** (`Y1VIsNB6KBrs1znP`, `base=5e13bd83-6520-4aa4-96b8-7c498a1a07d1`): `103f5cf94e0656d5dc7393ce4ddc01d3` (29203 B) -> `ed054d00ce857613e54c034afaf2dcf4` (35508 B), nodes: Prepare PPJ Request
- **direct** (`4mskYC013vUJARaE`, `base=f9a2b6e0-68e3-4a4f-a314-240517fc23a0`): `9204472524a7f0f9c5dd848b18a7bd73` (27661 B) -> `2178cd9f1c441d2f09e747f877553b9d` (33966 B), nodes: Prepare Direct Request
- **early_alt** (`SX4ZWtgHNs96uBOo`, `base=586f4034-64a6-458e-9782-80768b7a6b81`): `a46eea17d106cc87bc1d825d2606f950` (29474 B) -> `8f5583d11a7339d91cfcb8a7c480f2be` (35779 B), nodes: Prepare Early Alt Request
- **cure** (`c7366RPLb8vdMQg6`, `base=7d6c5633-bea0-418d-9ff1-7b31d31e14ee`): `9663d0c965e8ad2a20ad1cf1d71331ea` (28943 B) -> `f7cb8849bc9b6fa7f4d22344bd45256d` (35248 B), nodes: Prepare Cure Request

## Sibling `Prepare * Request` Shared Helper Ops (Applied Identically to PPJ, Direct, Early Alt, Cure)

### `R25-SIB-BP`
Before:
```js
function sanitizeAnthropicBreakpoints(sys, msgs) {
  const refs = [];
  if (Array.isArray(sys)) {
    sys.forEach((b, i) => {
      if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'sys', b, idx: i });
    });
  }
  if (Array.isArray(msgs)) {
    msgs.forEach((m, mi) => {
      if (m && Array.isArray(m.content)) {
        m.content.forEach((b, bi) => {
          if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'msg', b, mi, bi });
        });
      }
    });
  }
  // Anthropic allows max 4 cache_control breakpoints: keep earliest system breakpoints and latest message breakpoint(s).
  if (refs.length > 4) {
    const sysRefs = refs.filter(r => r.kind === 'sys');
    const msgRefs = refs.filter(r => r.kind === 'msg');
    const keep = new Set();
    for (const r of sysRefs.slice(0, 2)) keep.add(r);
    const rem = 4 - keep.size;
    for (const r of msgRefs.slice(-rem)) keep.add(r);
    for (const r of refs) {
      if (!keep.has(r)) delete r.b.cache_control;
    }
  }
}
```
After:
```js
function ttlRank(cc) {
  return cc && cc.ttl === '1h' ? 2 : 1;
}

function normCc(ttl) {
  return ttl === '1h' ? { type: 'ephemeral', ttl: '1h' } : { type: 'ephemeral' };
}

function sanitizeAnthropicBreakpoints(sys, msgs, topCc, tools) {
  const refs = [];
  if (Array.isArray(tools)) {
    tools.forEach((b, i) => {
      if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'tools', b, idx: i });
    });
  }
  if (Array.isArray(sys)) {
    sys.forEach((b, i) => {
      if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'sys', b, idx: i });
    });
  }
  if (Array.isArray(msgs)) {
    msgs.forEach((m, mi) => {
      if (m && Array.isArray(m.content)) {
        m.content.forEach((b, bi) => {
          if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'msg', b, mi, bi });
        });
      }
    });
  }
  // Rule 3: When top-level automatic caching is set, prevent last-block TTL mismatch.
  const topRank = topCc ? ttlRank(topCc) : 0;
  if (topCc) {
    let finalB = null;
    if (Array.isArray(msgs) && msgs.length) {
      const lastMsg = msgs[msgs.length - 1];
      if (lastMsg && Array.isArray(lastMsg.content)) {
        for (let bi = lastMsg.content.length - 1; bi >= 0; bi--) {
          const blk = lastMsg.content[bi];
          if (blk && typeof blk === 'object' && (blk.text === undefined || String(blk.text).length > 0)) {
            finalB = blk;
            break;
          }
        }
      }
    } else if (Array.isArray(sys) && sys.length) {
      finalB = sys[sys.length - 1];
    }
    if (finalB && typeof finalB === 'object' && finalB.cache_control && ttlRank(finalB.cache_control) !== topRank) {
      finalB.cache_control = normCc(topCc.ttl);
    }
  }
  // Rule 2: Strict descending TTL (tools -> system -> messages -> top-level auto): a 1h block must never follow a 5m block.
  let minLater = topRank;
  for (let i = refs.length - 1; i >= 0; i--) {
    const r = refs[i];
    const cur = ttlRank(r.b.cache_control);
    if (cur < minLater) {
      r.b.cache_control = normCc('1h');
    } else {
      minLater = Math.max(minLater, cur);
    }
  }
  // Rule 1: Anthropic allows max 4 total breakpoints; reserve 1 slot whenever top-level cache_control is active (max 3 explicit).
  const maxExplicit = topCc ? 3 : 4;
  if (refs.length > maxExplicit) {
    const toolRefs = refs.filter(r => r.kind === 'tools');
    const sysRefs = refs.filter(r => r.kind === 'sys');
    const msgRefs = refs.filter(r => r.kind === 'msg');
    const keep = new Set();
    for (const r of toolRefs) { if (keep.size < maxExplicit) keep.add(r); }
    for (const r of sysRefs.slice(0, 2)) { if (keep.size < maxExplicit) keep.add(r); }
    const rem = maxExplicit - keep.size;
    if (rem > 0) {
      for (const r of msgRefs.slice(-rem)) keep.add(r);
    }
    for (const r of refs) {
      if (!keep.has(r)) delete r.b.cache_control;
    }
  }
}
```

### `R25-SIB-STAGE`
Before:
```js
  const stage = String(input.stage || '');
```
After:
```js
  const stage = String(input.stage || '');
  const isOneShot = /^(?:synthesis|diagnostic|accept(?:_return)?|lazy_accept_[a-z0-9_]+|r2_lazy_accept_[a-z0-9_]+)$/.test(stage.trim().toLowerCase());
```

### `R25-SIB-ANT`
Before:
```js
  if (fam === 'anthropic') {
    const isDebater = /^(?:d|c)[1-4](?:b)?\b/i.test(stage);
    const msgsIn = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const sysTexts = [];
    const nonSys = [];
    for (const m of msgsIn) {
      if (!m) continue;
      if (m.role === 'system') sysTexts.push(flattenContent(m.content));
      else nonSys.push(m);
    }
    let sysOut = o.system;
    if (sysOut === undefined && sysTexts.length) {
      const cc = isDebater ? { type: 'ephemeral' } : { type: 'ephemeral', ttl: '1h' };
      sysOut = [{ type: 'text', text: sysTexts.join('\n\n'), cache_control: cc }];
    }
    const cleanedMsgs = [];
    for (const m of nonSys) {
      const role = m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user';
      let content = m.content;
      if (Array.isArray(content)) {
        content = content.map(b => {
          if (typeof b === 'string') return { type: 'text', text: b };
          const nb = Object.assign({}, b);
          if (nb.type == null) nb.type = 'text';
          return nb;
        });
      } else {
        content = String(content == null ? '' : content);
      }
      if (cleanedMsgs.length && cleanedMsgs[cleanedMsgs.length - 1].role === role) {
        const prev = cleanedMsgs[cleanedMsgs.length - 1];
        const prevArr = Array.isArray(prev.content) ? prev.content : [{ type: 'text', text: prev.content }];
        const curArr = Array.isArray(content) ? content : [{ type: 'text', text: content }];
        prev.content = prevArr.concat(curArr);
      } else {
        cleanedMsgs.push({ role, content });
      }
    }
    if (!cleanedMsgs.length) cleanedMsgs.push({ role: 'user', content: '' });
    if (sysOut !== undefined) sanitizeAnthropicBreakpoints(sysOut, cleanedMsgs);
    else sanitizeAnthropicBreakpoints(null, cleanedMsgs);
    const req = {
      model: directModel,
      max_tokens: o.max_tokens != null ? o.max_tokens : (o.max_completion_tokens != null ? o.max_completion_tokens : 8192)
    };
    if (sysOut !== undefined) req.system = sysOut;
    req.messages = cleanedMsgs;
    if (typeof o.temperature === 'number') req.temperature = o.temperature;
    return { fam, model: directModel, req_body: req };
  }
```
After:
```js
  if (fam === 'anthropic') {
    const cc = { type: 'ephemeral', ttl: '1h' };
    const msgsIn = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const sysTexts = [];
    const nonSys = [];
    for (const m of msgsIn) {
      if (!m) continue;
      if (m.role === 'system') {
        const st = flattenContent(m.content);
        if (st) sysTexts.push(st);
      } else nonSys.push(m);
    }
    let sysOut = o.system;
    if (sysOut === undefined) {
      if (sysTexts.length) {
        const st = sysTexts.join('\n\n');
        sysOut = isOneShot ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];
      }
    } else if (typeof sysOut === 'string') {
      if (sysOut.length > 0) {
        sysOut = isOneShot
          ? [{ type: 'text', text: sysOut }]
          : [{ type: 'text', text: sysOut, cache_control: Object.assign({}, cc) }];
        if (sysTexts.length) sysOut.push({ type: 'text', text: sysTexts.join('\n\n') });
      } else if (sysTexts.length) {
        const st = sysTexts.join('\n\n');
        sysOut = isOneShot ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];
      }
    } else if (Array.isArray(sysOut)) {
      sysOut = sysOut
        .filter(b => b != null)
        .map(b => typeof b === 'string' ? { type: 'text', text: b } : Object.assign({ type: 'text' }, b));
      if (!isOneShot && sysOut.length && !sysOut.some(b => b && b.cache_control)) {
        const lastS = sysOut[sysOut.length - 1];
        if (lastS && (lastS.text === undefined || String(lastS.text).length > 0)) {
          lastS.cache_control = Object.assign({}, cc);
        }
      }
      if (sysTexts.length) {
        sysOut.push({ type: 'text', text: sysTexts.join('\n\n') });
      }
    }
    const cleanedMsgs = [];
    for (const m of nonSys) {
      const role = m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user';
      let content = m.content;
      if (Array.isArray(content)) {
        content = content.map(b => {
          if (typeof b === 'string') return { type: 'text', text: b };
          const nb = Object.assign({}, b);
          if (nb.type == null) nb.type = 'text';
          if (isOneShot && nb.cache_control) delete nb.cache_control;
          return nb;
        });
      } else {
        content = String(content == null ? '' : content);
      }
      if (cleanedMsgs.length && cleanedMsgs[cleanedMsgs.length - 1].role === role) {
        const prev = cleanedMsgs[cleanedMsgs.length - 1];
        const prevArr = Array.isArray(prev.content) ? prev.content : [{ type: 'text', text: prev.content }];
        const curArr = Array.isArray(content) ? content : [{ type: 'text', text: content }];
        prev.content = prevArr.concat(curArr);
      } else {
        cleanedMsgs.push({ role, content });
      }
    }
    if (!cleanedMsgs.length) cleanedMsgs.push({ role: 'user', content: '' });
    if (isOneShot && Array.isArray(sysOut)) {
      sysOut.forEach(b => { if (b && typeof b === 'object' && b.cache_control) delete b.cache_control; });
    }
    const topCc = isOneShot ? null : Object.assign({}, cc);
    sanitizeAnthropicBreakpoints(sysOut !== undefined ? sysOut : null, cleanedMsgs, topCc, o.tools);
    const req = {
      model: directModel,
      max_tokens: o.max_tokens != null ? o.max_tokens : (o.max_completion_tokens != null ? o.max_completion_tokens : 8192)
    };
    if (topCc) req.cache_control = topCc;
    if (sysOut !== undefined) req.system = sysOut;
    req.messages = cleanedMsgs;
    if (o.tools !== undefined) req.tools = o.tools;
    if (typeof o.temperature === 'number') req.temperature = o.temperature;
    return { fam, model: directModel, req_body: req };
  }
```

### `R25-SIB-OR`
Before:
```js
  if (/^(?:meta|qwen|google|anthropic)\//.test(directModel) && Array.isArray(req.messages)) {
    let longestIdx = -1, longestLen = 0;
    req.messages.forEach((m, i) => {
      if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > longestLen) {
        longestLen = m.content.length;
        longestIdx = i;
      }
    });
    let marks = 0;
    req.messages = req.messages.map((m, i) => {
      if (!m) return m;
      if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 4) {
        marks++;
        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };
      }
      if (i === longestIdx && typeof m.content === 'string' && marks < 4) {
        marks++;
        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };
      }
      return m;
    });
  }
```
After:
```js
  if (/^anthropic\//i.test(directModel) && Array.isArray(req.messages)) {
    if (isOneShot) {
      delete req.cache_control;
      req.messages = req.messages.map(m => {
        if (m && Array.isArray(m.content)) {
          return Object.assign({}, m, { content: m.content.map(b => { if (b && typeof b === 'object' && b.cache_control) { const nb = Object.assign({}, b); delete nb.cache_control; return nb; } return b; }) });
        }
        return m;
      });
    } else {
      const orCc = { type: 'ephemeral', ttl: '1h' };
      req.messages = req.messages.map(m => {
        if (m && Array.isArray(m.content)) {
          return Object.assign({}, m, {
            content: m.content.map(b => {
              if (b && typeof b === 'object') {
                const nb = Object.assign({}, b);
                if (nb.cache_control) nb.cache_control = Object.assign({}, orCc);
                return nb;
              }
              return b;
            }),
          });
        }
        return m;
      });
      let existingMarks = 0;
      req.messages.forEach(m => {
        if (m && Array.isArray(m.content)) {
          m.content.forEach(b => { if (b && typeof b === 'object' && b.cache_control) existingMarks++; });
        }
      });
      if (Array.isArray(req.tools)) {
        req.tools = req.tools.map(t => {
          if (t && typeof t === 'object' && t.cache_control) {
            existingMarks++;
            return Object.assign({}, t, { cache_control: Object.assign({}, orCc) });
          }
          return t;
        });
      }
      let longestIdx = -1, longestLen = 0;
      req.messages.forEach((m, i) => {
        if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > longestLen) {
          longestLen = m.content.length;
          longestIdx = i;
        }
      });
      let marks = existingMarks;
      req.messages = req.messages.map((m, i) => {
        if (!m) return m;
        if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 3) {
          marks++;
          return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: Object.assign({}, orCc) }] };
        }
        if (i === longestIdx && typeof m.content === 'string' && marks < 3) {
          marks++;
          return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: Object.assign({}, orCc) }] };
        }
        return m;
      });
      sanitizeAnthropicBreakpoints(null, req.messages, orCc, req.tools);
      req.cache_control = Object.assign({}, orCc);
    }
  } else if (/^(?:meta|qwen|google)\//.test(directModel) && Array.isArray(req.messages)) {
    let longestIdx = -1, longestLen = 0;
    req.messages.forEach((m, i) => {
      if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > longestLen) {
        longestLen = m.content.length;
        longestIdx = i;
      }
    });
    let marks = 0;
    req.messages = req.messages.map((m, i) => {
      if (!m) return m;
      if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 4) {
        marks++;
        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };
      }
      if (i === longestIdx && typeof m.content === 'string' && marks < 4) {
        marks++;
        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };
      }
      return m;
    });
  }
```

## Main Workflow Ops (`moMxiV4Irg1uRBZN`, on top of Rev 24 `8b76915a`)

### `D1 Build` -- `R25-D1-MK`
Before:
```js
const __cc={type:'ephemeral'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-1;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};
```
After:
```js
const __cc={type:'ephemeral',ttl:'1h'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=(m,sysN)=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:__cc}:{})}:p):String(x.content||'')});const k=c.length-1;if(k>=0){if(typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};else if(Array.isArray(c[k].content)&&c[k].content.length){const lb=c[k].content[c[k].content.length-1];if(lb&&typeof lb==='object')lb.cache_control=__cc;}}const refs=[];c.forEach(x=>{if(Array.isArray(x.content))x.content.forEach(p=>{if(p&&p.cache_control)refs.push(p);});});const lim=Math.max(1,3-(sysN||1));if(refs.length>lim)for(const p of refs.slice(0,refs.length-lim))delete p.cache_control;return c;};
```

### `D1 Build` -- `R25-D1-BODY`
Before:
```js
 if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:__mk(msgs),diagnostics:{previous_message_id:__DPREV}};
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model))return {model,max_tokens:tok,messages:[{role:'system',content:__sysB(sys)},...__mk(msgs)]};
```
After:
```js
 if(fam==='anthropic'){const __sb=__sysB(sys);return {model:__AIDV(model),max_tokens:tok,cache_control:__cc,system:__sb,messages:__mk(msgs,__sb.length),diagnostics:{previous_message_id:__DPREV}};}
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model)){const __sb=__sysB(sys);return {model,max_tokens:tok,messages:[{role:'system',content:__sb},...__mk(msgs,__sb.length).map(x=>x&&x.role==='user'&&typeof x.content==='string'?{role:'user',content:[{type:'text',text:x.content}]}:x)]};}
```

### `C1 Build` -- `R25-C1-MK`
Before:
```js
const __cc={type:'ephemeral'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-1;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};
```
After:
```js
const __cc={type:'ephemeral',ttl:'1h'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=(m,sysN)=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:__cc}:{})}:p):String(x.content||'')});const k=c.length-1;if(k>=0){if(typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};else if(Array.isArray(c[k].content)&&c[k].content.length){const lb=c[k].content[c[k].content.length-1];if(lb&&typeof lb==='object')lb.cache_control=__cc;}}const refs=[];c.forEach(x=>{if(Array.isArray(x.content))x.content.forEach(p=>{if(p&&p.cache_control)refs.push(p);});});const lim=Math.max(1,3-(sysN||1));if(refs.length>lim)for(const p of refs.slice(0,refs.length-lim))delete p.cache_control;return c;};
```

### `C1 Build` -- `R25-C1-BODY`
Before:
```js
 if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:__mk(msgs),diagnostics:{previous_message_id:__DPREV}};
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model))return {model,max_tokens:tok,messages:[{role:'system',content:__sysB(sys)},...__mk(msgs)]};
```
After:
```js
 if(fam==='anthropic'){const __sb=__sysB(sys);return {model:__AIDV(model),max_tokens:tok,cache_control:__cc,system:__sb,messages:__mk(msgs,__sb.length),diagnostics:{previous_message_id:__DPREV}};}
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model)){const __sb=__sysB(sys);return {model,max_tokens:tok,messages:[{role:'system',content:__sb},...__mk(msgs,__sb.length).map(x=>x&&x.role==='user'&&typeof x.content==='string'?{role:'user',content:[{type:'text',text:x.content}]}:x)]};}
```

### `D2 Build` -- `R25-D2-MK`
Before:
```js
const __cc={type:'ephemeral'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-1;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};
```
After:
```js
const __cc={type:'ephemeral',ttl:'1h'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=(m,sysN)=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:__cc}:{})}:p):String(x.content||'')});const k=c.length-1;if(k>=0){if(typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};else if(Array.isArray(c[k].content)&&c[k].content.length){const lb=c[k].content[c[k].content.length-1];if(lb&&typeof lb==='object')lb.cache_control=__cc;}}const refs=[];c.forEach(x=>{if(Array.isArray(x.content))x.content.forEach(p=>{if(p&&p.cache_control)refs.push(p);});});const lim=Math.max(1,3-(sysN||1));if(refs.length>lim)for(const p of refs.slice(0,refs.length-lim))delete p.cache_control;return c;};
```

### `D2 Build` -- `R25-D2-BODY`
Before:
```js
 if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:__mk(msgs),diagnostics:{previous_message_id:__DPREV}};
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model))return {model,max_tokens:tok,messages:[{role:'system',content:__sysB(sys)},...__mk(msgs)]};
```
After:
```js
 if(fam==='anthropic'){const __sb=__sysB(sys);return {model:__AIDV(model),max_tokens:tok,cache_control:__cc,system:__sb,messages:__mk(msgs,__sb.length),diagnostics:{previous_message_id:__DPREV}};}
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model)){const __sb=__sysB(sys);return {model,max_tokens:tok,messages:[{role:'system',content:__sb},...__mk(msgs,__sb.length).map(x=>x&&x.role==='user'&&typeof x.content==='string'?{role:'user',content:[{type:'text',text:x.content}]}:x)]};}
```

### `C2 Build` -- `R25-C2-MK`
Before:
```js
const __cc={type:'ephemeral'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-1;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};
```
After:
```js
const __cc={type:'ephemeral',ttl:'1h'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=(m,sysN)=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:__cc}:{})}:p):String(x.content||'')});const k=c.length-1;if(k>=0){if(typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};else if(Array.isArray(c[k].content)&&c[k].content.length){const lb=c[k].content[c[k].content.length-1];if(lb&&typeof lb==='object')lb.cache_control=__cc;}}const refs=[];c.forEach(x=>{if(Array.isArray(x.content))x.content.forEach(p=>{if(p&&p.cache_control)refs.push(p);});});const lim=Math.max(1,3-(sysN||1));if(refs.length>lim)for(const p of refs.slice(0,refs.length-lim))delete p.cache_control;return c;};
```

### `C2 Build` -- `R25-C2-BODY`
Before:
```js
 if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:__mk(msgs),diagnostics:{previous_message_id:__DPREV}};
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model))return {model,max_tokens:tok,messages:[{role:'system',content:__sysB(sys)},...__mk(msgs)]};
```
After:
```js
 if(fam==='anthropic'){const __sb=__sysB(sys);return {model:__AIDV(model),max_tokens:tok,cache_control:__cc,system:__sb,messages:__mk(msgs,__sb.length),diagnostics:{previous_message_id:__DPREV}};}
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model)){const __sb=__sysB(sys);return {model,max_tokens:tok,messages:[{role:'system',content:__sb},...__mk(msgs,__sb.length).map(x=>x&&x.role==='user'&&typeof x.content==='string'?{role:'user',content:[{type:'text',text:x.content}]}:x)]};}
```

### `D3 Build` -- `R25-D3-MK`
Before:
```js
const __cc={type:'ephemeral'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-1;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};
```
After:
```js
const __cc={type:'ephemeral',ttl:'1h'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=(m,sysN)=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:__cc}:{})}:p):String(x.content||'')});const k=c.length-1;if(k>=0){if(typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};else if(Array.isArray(c[k].content)&&c[k].content.length){const lb=c[k].content[c[k].content.length-1];if(lb&&typeof lb==='object')lb.cache_control=__cc;}}const refs=[];c.forEach(x=>{if(Array.isArray(x.content))x.content.forEach(p=>{if(p&&p.cache_control)refs.push(p);});});const lim=Math.max(1,3-(sysN||1));if(refs.length>lim)for(const p of refs.slice(0,refs.length-lim))delete p.cache_control;return c;};
```

### `D3 Build` -- `R25-D3-BODY`
Before:
```js
 if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:__mk(msgs),diagnostics:{previous_message_id:__DPREV}};
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model))return {model,max_tokens:tok,messages:[{role:'system',content:__sysB(sys)},...__mk(msgs)]};
```
After:
```js
 if(fam==='anthropic'){const __sb=__sysB(sys);return {model:__AIDV(model),max_tokens:tok,cache_control:__cc,system:__sb,messages:__mk(msgs,__sb.length),diagnostics:{previous_message_id:__DPREV}};}
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model)){const __sb=__sysB(sys);return {model,max_tokens:tok,messages:[{role:'system',content:__sb},...__mk(msgs,__sb.length).map(x=>x&&x.role==='user'&&typeof x.content==='string'?{role:'user',content:[{type:'text',text:x.content}]}:x)]};}
```

### `D3 Build` -- `R25-D3-ZH`
Before:
```js
const __ZH=(side,prev,seat,ms)=>{try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;if(!pb||typeof raw!=='string'||!raw)return ms;const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join('\n'):'';if(Array.isArray(pb.messages))return pb.messages.filter(m=>m&&m.role!=='system').map(m=>({role:m.role,content:txt(m.content)})).concat([{role:'assistant',content:raw}],ms);if(Array.isArray(pb.contents))return pb.contents.map(c=>({role:c&&c.role==='model'?'assistant':'user',content:Array.isArray(c&&c.parts)?c.parts.map(p=>p&&p.text||'').join('\n'):''})).concat([{role:'assistant',content:raw}],ms);return ms;}catch(e){return ms;}};
```
After:
```js
const __ZH=(side,prev,seat,ms)=>{try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;if(!pb||typeof raw!=='string'||!raw)return ms;const isAnt=Boolean(seat&&(seat.fam==='anthropic'||/^anthropic\//i.test(String(seat.model||''))));const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join('\n'):'';const cp=c=>isAnt?(typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:p.cache_control}:{})}:null).filter(Boolean):''):txt(c);if(Array.isArray(pb.messages))return pb.messages.filter(m=>m&&m.role!=='system').map(m=>({role:m.role,content:cp(m.content)})).concat([{role:'assistant',content:raw}],ms);if(Array.isArray(pb.contents))return pb.contents.map(c=>({role:c&&c.role==='model'?'assistant':'user',content:Array.isArray(c&&c.parts)?c.parts.map(p=>p&&p.text||'').join('\n'):''})).concat([{role:'assistant',content:raw}],ms);return ms;}catch(e){return ms;}};
```

### `C3 Build` -- `R25-C3-MK`
Before:
```js
const __cc={type:'ephemeral'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-1;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};
```
After:
```js
const __cc={type:'ephemeral',ttl:'1h'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=(m,sysN)=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:__cc}:{})}:p):String(x.content||'')});const k=c.length-1;if(k>=0){if(typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};else if(Array.isArray(c[k].content)&&c[k].content.length){const lb=c[k].content[c[k].content.length-1];if(lb&&typeof lb==='object')lb.cache_control=__cc;}}const refs=[];c.forEach(x=>{if(Array.isArray(x.content))x.content.forEach(p=>{if(p&&p.cache_control)refs.push(p);});});const lim=Math.max(1,3-(sysN||1));if(refs.length>lim)for(const p of refs.slice(0,refs.length-lim))delete p.cache_control;return c;};
```

### `C3 Build` -- `R25-C3-BODY`
Before:
```js
 if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:__mk(msgs),diagnostics:{previous_message_id:__DPREV}};
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model))return {model,max_tokens:tok,messages:[{role:'system',content:__sysB(sys)},...msgs]};
```
After:
```js
 if(fam==='anthropic'){const __sb=__sysB(sys);return {model:__AIDV(model),max_tokens:tok,cache_control:__cc,system:__sb,messages:__mk(msgs,__sb.length),diagnostics:{previous_message_id:__DPREV}};}
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model)){const __sb=__sysB(sys);return {model,max_tokens:tok,messages:[{role:'system',content:__sb},...__mk(msgs,__sb.length).map(x=>x&&x.role==='user'&&typeof x.content==='string'?{role:'user',content:[{type:'text',text:x.content}]}:x)]};}
```

### `C3 Build` -- `R25-C3-ZH`
Before:
```js
const __ZH=(side,prev,seat,ms)=>{try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;if(!pb||typeof raw!=='string'||!raw)return ms;const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join('\n'):'';if(Array.isArray(pb.messages))return pb.messages.filter(m=>m&&m.role!=='system').map(m=>({role:m.role,content:txt(m.content)})).concat([{role:'assistant',content:raw}],ms);if(Array.isArray(pb.contents))return pb.contents.map(c=>({role:c&&c.role==='model'?'assistant':'user',content:Array.isArray(c&&c.parts)?c.parts.map(p=>p&&p.text||'').join('\n'):''})).concat([{role:'assistant',content:raw}],ms);return ms;}catch(e){return ms;}};
```
After:
```js
const __ZH=(side,prev,seat,ms)=>{try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;if(!pb||typeof raw!=='string'||!raw)return ms;const isAnt=Boolean(seat&&(seat.fam==='anthropic'||/^anthropic\//i.test(String(seat.model||''))));const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join('\n'):'';const cp=c=>isAnt?(typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:p.cache_control}:{})}:null).filter(Boolean):''):txt(c);if(Array.isArray(pb.messages))return pb.messages.filter(m=>m&&m.role!=='system').map(m=>({role:m.role,content:cp(m.content)})).concat([{role:'assistant',content:raw}],ms);if(Array.isArray(pb.contents))return pb.contents.map(c=>({role:c&&c.role==='model'?'assistant':'user',content:Array.isArray(c&&c.parts)?c.parts.map(p=>p&&p.text||'').join('\n'):''})).concat([{role:'assistant',content:raw}],ms);return ms;}catch(e){return ms;}};
```

### `D4 Build` -- `R25-D4-MK`
Before:
```js
const __cc={type:'ephemeral'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-2;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};
```
After:
```js
const __cc={type:'ephemeral',ttl:'1h'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=(m,sysN)=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:__cc}:{})}:p):String(x.content||'')});const k=c.length-1;if(k>=0){if(typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};else if(Array.isArray(c[k].content)&&c[k].content.length){const lb=c[k].content[c[k].content.length-1];if(lb&&typeof lb==='object')lb.cache_control=__cc;}}const refs=[];c.forEach(x=>{if(Array.isArray(x.content))x.content.forEach(p=>{if(p&&p.cache_control)refs.push(p);});});const lim=Math.max(1,3-(sysN||1));if(refs.length>lim)for(const p of refs.slice(0,refs.length-lim))delete p.cache_control;return c;};
```

### `D4 Build` -- `R25-D4-BODY`
Before:
```js
 if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:__mk(msgs),diagnostics:{previous_message_id:__DPREV}};
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model))return {model,max_tokens:tok,messages:[{role:'system',content:__sysB(sys)},...__mk(msgs)]};
```
After:
```js
 if(fam==='anthropic'){const __sb=__sysB(sys);return {model:__AIDV(model),max_tokens:tok,cache_control:__cc,system:__sb,messages:__mk(msgs,__sb.length),diagnostics:{previous_message_id:__DPREV}};}
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model)){const __sb=__sysB(sys);return {model,max_tokens:tok,messages:[{role:'system',content:__sb},...__mk(msgs,__sb.length).map(x=>x&&x.role==='user'&&typeof x.content==='string'?{role:'user',content:[{type:'text',text:x.content}]}:x)]};}
```

### `D4 Build` -- `R25-D4-ZH`
Before:
```js
const __ZH=(side,prev,seat,ms)=>{try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;if(!pb||typeof raw!=='string'||!raw)return ms;const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join('\n'):'';if(Array.isArray(pb.messages))return pb.messages.filter(m=>m&&m.role!=='system').map(m=>({role:m.role,content:txt(m.content)})).concat([{role:'assistant',content:raw}],ms);if(Array.isArray(pb.contents))return pb.contents.map(c=>({role:c&&c.role==='model'?'assistant':'user',content:Array.isArray(c&&c.parts)?c.parts.map(p=>p&&p.text||'').join('\n'):''})).concat([{role:'assistant',content:raw}],ms);return ms;}catch(e){return ms;}};
```
After:
```js
const __ZH=(side,prev,seat,ms)=>{try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;if(!pb||typeof raw!=='string'||!raw)return ms;const isAnt=Boolean(seat&&(seat.fam==='anthropic'||/^anthropic\//i.test(String(seat.model||''))));const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join('\n'):'';const cp=c=>isAnt?(typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:p.cache_control}:{})}:null).filter(Boolean):''):txt(c);if(Array.isArray(pb.messages))return pb.messages.filter(m=>m&&m.role!=='system').map(m=>({role:m.role,content:cp(m.content)})).concat([{role:'assistant',content:raw}],ms);if(Array.isArray(pb.contents))return pb.contents.map(c=>({role:c&&c.role==='model'?'assistant':'user',content:Array.isArray(c&&c.parts)?c.parts.map(p=>p&&p.text||'').join('\n'):''})).concat([{role:'assistant',content:raw}],ms);return ms;}catch(e){return ms;}};
```

### `C4 Build` -- `R25-C4-MK`
Before:
```js
const __cc={type:'ephemeral'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-2;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};
```
After:
```js
const __cc={type:'ephemeral',ttl:'1h'};const __sysB=s=>{const i=s.indexOf('\n\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};
const __mk=(m,sysN)=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:__cc}:{})}:p):String(x.content||'')});const k=c.length-1;if(k>=0){if(typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};else if(Array.isArray(c[k].content)&&c[k].content.length){const lb=c[k].content[c[k].content.length-1];if(lb&&typeof lb==='object')lb.cache_control=__cc;}}const refs=[];c.forEach(x=>{if(Array.isArray(x.content))x.content.forEach(p=>{if(p&&p.cache_control)refs.push(p);});});const lim=Math.max(1,3-(sysN||1));if(refs.length>lim)for(const p of refs.slice(0,refs.length-lim))delete p.cache_control;return c;};
```

### `C4 Build` -- `R25-C4-BODY`
Before:
```js
 if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:__mk(msgs),diagnostics:{previous_message_id:__DPREV}};
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model))return {model,max_tokens:tok,messages:[{role:'system',content:__sysB(sys)},...msgs]};
```
After:
```js
 if(fam==='anthropic'){const __sb=__sysB(sys);return {model:__AIDV(model),max_tokens:tok,cache_control:__cc,system:__sb,messages:__mk(msgs,__sb.length),diagnostics:{previous_message_id:__DPREV}};}
 if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};
 const m=[{role:'system',content:sys},...msgs];
 if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};
 if(fam==='openrouter'&&/^anthropic\//.test(model)){const __sb=__sysB(sys);return {model,max_tokens:tok,messages:[{role:'system',content:__sb},...__mk(msgs,__sb.length).map(x=>x&&x.role==='user'&&typeof x.content==='string'?{role:'user',content:[{type:'text',text:x.content}]}:x)]};}
```

### `C4 Build` -- `R25-C4-ZH`
Before:
```js
const __ZH=(side,prev,seat,ms)=>{try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;if(!pb||typeof raw!=='string'||!raw)return ms;const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join('\n'):'';if(Array.isArray(pb.messages))return pb.messages.filter(m=>m&&m.role!=='system').map(m=>({role:m.role,content:txt(m.content)})).concat([{role:'assistant',content:raw}],ms);if(Array.isArray(pb.contents))return pb.contents.map(c=>({role:c&&c.role==='model'?'assistant':'user',content:Array.isArray(c&&c.parts)?c.parts.map(p=>p&&p.text||'').join('\n'):''})).concat([{role:'assistant',content:raw}],ms);return ms;}catch(e){return ms;}};
```
After:
```js
const __ZH=(side,prev,seat,ms)=>{try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;if(!pb||typeof raw!=='string'||!raw)return ms;const isAnt=Boolean(seat&&(seat.fam==='anthropic'||/^anthropic\//i.test(String(seat.model||''))));const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join('\n'):'';const cp=c=>isAnt?(typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:p.cache_control}:{})}:null).filter(Boolean):''):txt(c);if(Array.isArray(pb.messages))return pb.messages.filter(m=>m&&m.role!=='system').map(m=>({role:m.role,content:cp(m.content)})).concat([{role:'assistant',content:raw}],ms);if(Array.isArray(pb.contents))return pb.contents.map(c=>({role:c&&c.role==='model'?'assistant':'user',content:Array.isArray(c&&c.parts)?c.parts.map(p=>p&&p.text||'').join('\n'):''})).concat([{role:'assistant',content:raw}],ms);return ms;}catch(e){return ms;}};
```

### `Early Alternate Build` -- `R25-EA-CARRY-1H`
Before:
```js
if(/^(?:google|qwen|openai|anthropic)\//.test(md)&&Array.isArray(o.messages)){let k=-1,L=0;o.messages.forEach((m,i)=>{if(m&&m.role==='user'&&typeof m.content==='string'&&m.content.length>L){L=m.content.length;k=i;} });if(k>=0)o=Object.assign({},o,{messages:o.messages.map((m,i)=>i===k?{role:m.role,content:[{type:'text',text:m.content,cache_control:{type:'ephemeral'} }]}:m)});}
```
After:
```js
if(/^anthropic\//i.test(md)&&Array.isArray(o.messages)){const __ac={type:'ephemeral',ttl:'1h'};const hasArrCc=o.messages.some(m=>m&&Array.isArray(m.content)&&m.content.some(b=>b&&b.cache_control));if(hasArrCc){o=Object.assign({},o,{cache_control:__ac});}else{let k=-1,L=0;o.messages.forEach((m,i)=>{if(m&&m.role==='user'&&typeof m.content==='string'&&m.content.length>L){L=m.content.length;k=i;} });o=Object.assign({},o,{cache_control:__ac,messages:o.messages.map((m,i)=>((m&&m.role==='system'&&typeof m.content==='string'&&m.content.length>0)||i===k)?{role:m.role,content:[{type:'text',text:m.content,cache_control:__ac}]}:m)});}}else if(/^(?:google|qwen|openai)\//.test(md)&&Array.isArray(o.messages)){let k=-1,L=0;o.messages.forEach((m,i)=>{if(m&&m.role==='user'&&typeof m.content==='string'&&m.content.length>L){L=m.content.length;k=i;} });if(k>=0)o=Object.assign({},o,{messages:o.messages.map((m,i)=>i===k?{role:m.role,content:[{type:'text',text:m.content,cache_control:{type:'ephemeral'} }]}:m)});}
```

### `QR Final` -- `R25-QR-FINAL-CACHE`
Before:
```js
  const U='YOUR ROUNDS IN THIS DEBATE:\n\n'+rounds+'\n\n=== A JUDGE\'S QUESTION ===\n'+(ag?'The judge quotes your earlier round '+er+': "'+q.earlier_quote+'"\nand your closing round '+rd+': "'+q.quote+'"':'The judge quotes your round '+rd+': "'+q.quote+'"')+'\nQuestion: '+question;
  const rt=ROUTE[side];const body=rt.route==='anthropic'?{model:rt.model,max_tokens:16000,system:SYS(side),messages:[{role:'user',content:U}]}:(rt.route&&rt.route!=='skip')?{model:rt.model,max_tokens:16000,messages:[{role:'system',content:SYS(side)},{role:'user',content:U}]}:null;
```
After:
```js
  const roundsHead='YOUR ROUNDS IN THIS DEBATE:\n\n'+rounds;
  const qTail='\n\n=== A JUDGE\'S QUESTION ===\n'+(ag?'The judge quotes your earlier round '+er+': "'+q.earlier_quote+'"\nand your closing round '+rd+': "'+q.quote+'"':'The judge quotes your round '+rd+': "'+q.quote+'"')+'\nQuestion: '+question;
  const U=roundsHead+qTail;
  const rt=ROUTE[side];const __orAnt=rt.route==='openrouter'&&/^anthropic\//i.test(String(rt.model||''));
  const __uBlk=(rt.route==='anthropic'||__orAnt)?[{type:'text',text:roundsHead,cache_control:{type:'ephemeral'}},{type:'text',text:qTail}]:U;
  const body=rt.route==='anthropic'?{model:rt.model,max_tokens:16000,system:SYS(side),messages:[{role:'user',content:__uBlk}]}:(rt.route&&rt.route!=='skip')?{model:rt.model,max_tokens:16000,messages:[{role:'system',content:SYS(side)},{role:'user',content:__uBlk}]}:null;
```

### `QR Follow Final` -- `R25-QR-FOLLOW-CACHE`
Before:
```js
  const U='YOUR ROUNDS IN THIS DEBATE:\n\n'+rounds+'\n\n=== A JUDGE\'S QUESTION (Q'+x.n+') ===\n'+(x.earlier_quote?'The judge quoted your earlier round '+x.earlier_round+': "'+x.earlier_quote+'"\nand your closing round '+x.round+': "'+x.quote+'"':'The judge quoted your round '+x.round+': "'+x.quote+'"')+'\nQuestion: '+x.question+'\nYour answer: '+x.answer+'\n\n=== THE FOLLOW-UP OF JUDGE '+a.seat+' ===\n'+question;
  const rt=ROUTE[side];const body=rt.route==='anthropic'?{model:rt.model,max_tokens:16000,system:SYS(side),messages:[{role:'user',content:U}]}:(rt.route&&rt.route!=='skip')?{model:rt.model,max_tokens:16000,messages:[{role:'system',content:SYS(side)},{role:'user',content:U}]}:null;
```
After:
```js
  const roundsHead='YOUR ROUNDS IN THIS DEBATE:\n\n'+rounds;
  const qTail='\n\n=== A JUDGE\'S QUESTION (Q'+x.n+') ===\n'+(x.earlier_quote?'The judge quoted your earlier round '+x.earlier_round+': "'+x.earlier_quote+'"\nand your closing round '+x.round+': "'+x.quote+'"':'The judge quoted your round '+x.round+': "'+x.quote+'"')+'\nQuestion: '+x.question+'\nYour answer: '+x.answer+'\n\n=== THE FOLLOW-UP OF JUDGE '+a.seat+' ===\n'+question;
  const U=roundsHead+qTail;
  const rt=ROUTE[side];const __orAnt=rt.route==='openrouter'&&/^anthropic\//i.test(String(rt.model||''));
  const __uBlk=(rt.route==='anthropic'||__orAnt)?[{type:'text',text:roundsHead,cache_control:{type:'ephemeral'}},{type:'text',text:qTail}]:U;
  const body=rt.route==='anthropic'?{model:rt.model,max_tokens:16000,system:SYS(side),messages:[{role:'user',content:__uBlk}]}:(rt.route&&rt.route!=='skip')?{model:rt.model,max_tokens:16000,messages:[{role:'system',content:SYS(side)},{role:'user',content:__uBlk}]}:null;
```
