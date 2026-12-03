# Revision 26 v2 (`REV26-ANTHROPIC-CACHE-FOLLOWUPS`, `WALL-13819` Follow-ups 1, 2, 3, `#809`, & `WALL-13829` FIX 1 + FIX 2 `#813`) Verbatim Diffs

- Main Workflow (`moMxiV4Irg1uRBZN`, `3956ec63`): UNCHANGED (`main_changed=false`).
- Child Workflow (`MqQHRl7mQQ0z8QdT`, `d070fc9a`): UNCHANGED (`child_changed=false`).
- Shared Library (`lib_sha16=f574dcd26526e58a`): UNCHANGED (`shared_library_changed=false`).

### Shared `R26-SIB-STAGE` (All 4 Siblings)
Before:
```js
  const stage = String(input.stage || '');
  const isOneShot = /^(?:synthesis|diagnostic|accept(?:_return)?|lazy_accept_[a-z0-9_]+|r2_lazy_accept_[a-z0-9_]+)$/.test(stage.trim().toLowerCase());
```
After:
```js
  const stage = String(input.stage || '');
  const stNorm = stage.trim().toLowerCase();
  const isOneShot = /^(?:synthesis|diagnostic|accept(?:_return)?|lazy_accept_[a-z0-9_]+|r2_lazy_accept_[a-z0-9_]+|judge_contradiction|close_retry)$/.test(stNorm);
  const isTerminalTail = !isOneShot && /^(?:(?:alt_|r2_alt_)?late_gate|fum|sj_reask|qr_follow_ask|qr_retry_ask|qr_answer_[dc]|qr_follow_[dc]|(?:alt_|r2_alt_)?reread|(?:alt_|r2_alt_)?je(?:_retry|_resend)?|enf_(?:retry|resend))$/.test(stNorm);
```

### Shared `R26-SIB-ANT` (All 4 Siblings)
Before:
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
After:
```js
  if (fam === 'anthropic') {
    const cc = { type: 'ephemeral', ttl: '1h' };
    const msgsIn = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const hasBaseSys = o.system !== undefined && !(typeof o.system === 'string' && o.system.length === 0) && !(Array.isArray(o.system) && o.system.length === 0);
    const sysTexts = [];
    const deferredExtraSys = [];
    const cleanedMsgs = [];
    for (const m of msgsIn) {
      if (!m) continue;
      if (m.role === 'system') {
        const st = flattenContent(m.content);
        if (!st) continue;
        if (hasBaseSys) {
          const prev = cleanedMsgs.length ? cleanedMsgs[cleanedMsgs.length - 1] : null;
          if (prev && prev.role === 'user') {
            if (Array.isArray(prev.content)) prev.content.push({ type: 'text', text: st });
            else prev.content = [{ type: 'text', text: String(prev.content == null ? '' : prev.content) }, { type: 'text', text: st }];
          } else {
            deferredExtraSys.push(st);
          }
        } else {
          sysTexts.push(st);
        }
        continue;
      }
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
    if (deferredExtraSys.length) {
      const extraStr = deferredExtraSys.join('\n\n');
      const lastM = cleanedMsgs.length ? cleanedMsgs[cleanedMsgs.length - 1] : null;
      if (lastM && lastM.role === 'user') {
        if (Array.isArray(lastM.content)) lastM.content.push({ type: 'text', text: extraStr });
        else lastM.content = [{ type: 'text', text: String(lastM.content == null ? '' : lastM.content) }, { type: 'text', text: extraStr }];
      } else {
        cleanedMsgs.push({ role: 'user', content: extraStr });
      }
    }
    let sysOut = o.system;
    if (sysOut === undefined) {
      if (sysTexts.length) {
        const st = sysTexts.join('\n\n');
        sysOut = (isOneShot || isTerminalTail) ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];
      }
    } else if (typeof sysOut === 'string') {
      if (sysOut.length > 0) {
        sysOut = (isOneShot || isTerminalTail)
          ? [{ type: 'text', text: sysOut }]
          : [{ type: 'text', text: sysOut, cache_control: Object.assign({}, cc) }];
      } else if (sysTexts.length) {
        const st = sysTexts.join('\n\n');
        sysOut = (isOneShot || isTerminalTail) ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];
      }
    } else if (Array.isArray(sysOut)) {
      sysOut = sysOut
        .filter(b => b != null)
        .map(b => typeof b === 'string' ? { type: 'text', text: b } : Object.assign({ type: 'text' }, b));
      if (!isOneShot && !isTerminalTail && sysOut.length && !sysOut.some(b => b && b.cache_control)) {
        const lastS = sysOut[sysOut.length - 1];
        if (lastS && (lastS.text === undefined || String(lastS.text).length > 0)) {
          lastS.cache_control = Object.assign({}, cc);
        }
      } else if (!hasBaseSys && sysTexts.length) {
        const st = sysTexts.join('\n\n');
        sysOut = (isOneShot || isTerminalTail) ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];
      }
    }
    if (!cleanedMsgs.length) cleanedMsgs.push({ role: 'user', content: '' });
    if (isOneShot && Array.isArray(sysOut)) {
      sysOut.forEach(b => { if (b && typeof b === 'object' && b.cache_control) delete b.cache_control; });
    }
    let toolsOut = o.tools;
    if (isOneShot && Array.isArray(toolsOut)) {
      toolsOut = toolsOut.map(t => {
        if (t && typeof t === 'object' && t.cache_control) { const nt = Object.assign({}, t); delete nt.cache_control; return nt; }
        return t;
      });
    }
    if (isTerminalTail) {
      const hasAntMark =
        (Array.isArray(sysOut) && sysOut.some(b => b && typeof b === 'object' && b.cache_control)) ||
        cleanedMsgs.some(m => m && Array.isArray(m.content) && m.content.some(b => b && typeof b === 'object' && b.cache_control)) ||
        (Array.isArray(toolsOut) && toolsOut.some(t => t && typeof t === 'object' && t.cache_control));
      if (!hasAntMark && Array.isArray(sysOut) && sysOut.length) {
        for (let si = sysOut.length - 1; si >= 0; si--) {
          const lastS = sysOut[si];
          if (lastS && typeof lastS === 'object' && (lastS.text === undefined || String(lastS.text).length > 0)) {
            lastS.cache_control = Object.assign({}, cc);
            break;
          }
        }
      }
    }
    const topCc = (isOneShot || isTerminalTail) ? null : Object.assign({}, cc);
    sanitizeAnthropicBreakpoints(sysOut !== undefined ? sysOut : null, cleanedMsgs, topCc, toolsOut);
    const req = {
      model: directModel,
      max_tokens: o.max_tokens != null ? o.max_tokens : (o.max_completion_tokens != null ? o.max_completion_tokens : 8192)
    };
    if (topCc) req.cache_control = topCc;
    if (sysOut !== undefined) req.system = sysOut;
    req.messages = cleanedMsgs;
    if (toolsOut !== undefined) req.tools = toolsOut;
    if (typeof o.temperature === 'number') req.temperature = o.temperature;
    return { fam, model: directModel, req_body: req };
  }
```

### Shared `R26-SIB-OR` (All 4 Siblings)
Before:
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
  }
```
After:
```js
  if (/^anthropic\//i.test(directModel) && Array.isArray(req.messages)) {
    const cloneArrBlocks = arr => arr.filter(b => b != null).map(b => {
      if (typeof b === 'string') return { type: 'text', text: b };
      if (typeof b === 'object') {
        const nb = Object.assign({}, b);
        if (nb.type == null) nb.type = 'text';
        if (nb.cache_control) nb.cache_control = Object.assign({}, nb.cache_control);
        return nb;
      }
      return b;
    });
    if (Array.isArray(req.system)) req.system = cloneArrBlocks(req.system);
    req.messages = req.messages.map(m => {
      if (m && Array.isArray(m.content)) return Object.assign({}, m, { content: cloneArrBlocks(m.content) });
      return m;
    });
    if (Array.isArray(req.tools)) {
      req.tools = req.tools.map(t => (t && typeof t === 'object') ? Object.assign({}, t, t.cache_control ? { cache_control: Object.assign({}, t.cache_control) } : {}) : t);
    }
    if (isOneShot) {
      delete req.cache_control;
      if (Array.isArray(req.system)) req.system.forEach(b => { if (b && typeof b === 'object') delete b.cache_control; });
      req.messages.forEach(m => { if (m && Array.isArray(m.content)) m.content.forEach(b => { if (b && typeof b === 'object') delete b.cache_control; }); });
      if (Array.isArray(req.tools)) req.tools.forEach(t => { if (t && typeof t === 'object') delete t.cache_control; });
    } else if (isTerminalTail) {
      delete req.cache_control;
      const hasOrMark =
        (Array.isArray(req.system) && req.system.some(b => b && typeof b === 'object' && b.cache_control)) ||
        req.messages.some(m => m && Array.isArray(m.content) && m.content.some(b => b && typeof b === 'object' && b.cache_control)) ||
        (Array.isArray(req.tools) && req.tools.some(t => t && typeof t === 'object' && t.cache_control));
      if (!hasOrMark) {
        const orCc = { type: 'ephemeral', ttl: '1h' };
        let marked = false;
        if (typeof req.system === 'string' && req.system.length > 0) {
          req.system = [{ type: 'text', text: req.system, cache_control: Object.assign({}, orCc) }];
          marked = true;
        } else if (Array.isArray(req.system) && req.system.length) {
          for (let si = req.system.length - 1; si >= 0; si--) {
            const b = req.system[si];
            if (b && typeof b === 'object' && (b.text === undefined || String(b.text).length > 0)) {
              b.cache_control = Object.assign({}, orCc);
              marked = true;
              break;
            }
          }
        }
        if (!marked) {
          for (let mi = req.messages.length - 1; mi >= 0; mi--) {
            const m = req.messages[mi];
            if (!m || m.role !== 'system') continue;
            if (typeof m.content === 'string' && m.content.length > 0) {
              req.messages[mi] = Object.assign({}, m, {
                content: [{ type: 'text', text: m.content, cache_control: Object.assign({}, orCc) }],
              });
              marked = true;
              break;
            } else if (Array.isArray(m.content) && m.content.length) {
              for (let bi = m.content.length - 1; bi >= 0; bi--) {
                const b = m.content[bi];
                if (b && typeof b === 'object' && (b.text === undefined || String(b.text).length > 0)) {
                  b.cache_control = Object.assign({}, orCc);
                  marked = true;
                  break;
                }
              }
              if (marked) break;
            }
          }
        }
      }
      sanitizeAnthropicBreakpoints(Array.isArray(req.system) ? req.system : null, req.messages, null, req.tools);
    } else {
      const orCc = { type: 'ephemeral', ttl: '1h' };
      let existingMarks = 0;
      if (Array.isArray(req.system)) {
        req.system.forEach(b => { if (b && typeof b === 'object' && b.cache_control) { b.cache_control = Object.assign({}, orCc); existingMarks++; } });
      }
      req.messages.forEach(m => {
        if (m && Array.isArray(m.content)) {
          m.content.forEach(b => { if (b && typeof b === 'object' && b.cache_control) { b.cache_control = Object.assign({}, orCc); existingMarks++; } });
        }
      });
      if (Array.isArray(req.tools)) {
        req.tools.forEach(t => { if (t && typeof t === 'object' && t.cache_control) { t.cache_control = Object.assign({}, orCc); existingMarks++; } });
      }
      if (typeof req.system === 'string' && req.system.length > 0 && existingMarks < 3) {
        existingMarks++;
        req.system = [{ type: 'text', text: req.system, cache_control: Object.assign({}, orCc) }];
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
      sanitizeAnthropicBreakpoints(Array.isArray(req.system) ? req.system : null, req.messages, orCc, req.tools);
      req.cache_control = Object.assign({}, orCc);
    }
  }
```

### `cure` Only -- `R26-CURE-STAGE` (`Prepare Cure Request`)
Before:
```js
    cache_key: runToken + ':judge:' + seat,
    conv_id: convId,
    stage: 'cure'
```
After:
```js
    cache_key: runToken + ':judge:' + seat,
    conv_id: convId,
    stage: itemObj.fum ? 'fum' : 'cure'
```
