# Revision 33 (`REV33-CLOSE-ROUND-NUMBERING-AND-D4N3`) -- Verbatim Node & LIB Diff Summary

- Base: `live_snapshots/wf_main_rev31_readback.json` (`versionId=00895e8e-1098-4fbd-b83b-2dc9509fc0ea`, `canon_md5=5983bdac0bcce4a0e1cb792102658440`)
- Candidate: `candidate/rev33_close_numbering/wf_main_rev33_candidate.json` (`canon_md5=9afb0183021d3d42a812fe72a67e1112`, `lib_sha16=8479abd1a21a45a3`, `10/499` nodes modified, `child_changed=false`)

## 1. `Shared Library` (`LIB[3763..3842]` + Rebuilt MAP Entries `X2 C4G Extract`, `X2 D4B Extract`, `X2 C4B Extract`)

- **`LIB[3763]`** (`users=["X2 C4G Extract","X2 D4B Extract","X2 C4B Extract"]`):
  - BEFORE: ` const declared=F=>{const t=String(F&&F.cr1||'');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
  - AFTER:  ` const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\r\n?/g,'\n');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
- **`LIB[3764]`** (`users=["X2 C4G Extract","X2 D4B Extract","X2 C4B Extract"]`):
  - BEFORE: `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}`
  - AFTER:  `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}`
- **`LIB[3765]`** (`users=["X2 C4G Extract","X2 D4B Extract","X2 C4B Extract"]`):
  - BEFORE: `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)){out.push(l);continue;}break;}`
  - AFTER:  `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)||/^\s*[*_]*\[L[1-4]\]/i.test(l)){out.push(l);continue;}break;}`
- **`LIB[3767]`** (`users=["X2 C4G Extract","X2 D4B Extract","X2 C4B Extract"]`):
  - BEFORE: ` const dlinks=F=>{const t=declared(F);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={n:+m[1],text:m[2]};L.push(cur);continue;}if(cur&&l.trim())cur.text+=' '+l.trim();}return L;};`
  - AFTER:  ` const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={n:+m[1],text:m[2]};L.push(cur);continue;}if(cur&&l.trim())cur.text+=' '+l.trim();}return L;}; const clinks=F=>dlinks(F,'gr1');`
- **`LIB[3770]`** (`users=["X2 C4G Extract","X2 D4B Extract","X2 C4B Extract"]`):
  - BEFORE: ` const nDecl=F=>{const L=dlinks(F);return L.length?Math.max(...L.map(x=>x.n)):0;};`
  - AFTER:  ` const nDecl=(F,fld='cr1')=>{const L=dlinks(F,fld);return L.length?Math.max(...L.map(x=>x.n)):0;};`
- **`LIB[3791]`** (`users=["X2 C4G Extract","X2 D4B Extract","X2 C4B Extract"]`):
  - BEFORE: `  const nd=nDecl(F),nc=nLink(F);const hd=[...new Set([...t.matchAll(/\bD(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\bC(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);`
  - AFTER:  `  const CL=clinks(F).map(x=>({k:x.n,text:x.text})),CB0=cblocks(F),CB=CB0.map(x=>({k:x.j,text:x.text}));const clMax=CL.length?Math.max(...CL.map(x=>x.k)):0;const Cref=CL.length?CL.concat(CB0.filter(x=>x.j>clMax).map(x=>({k:x.j,text:x.text}))):[];const nd=nDecl(F),nc=Math.max(nLink(F),clMax);const hd=[...new Set([...t.matchAll(/\bD(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\bC(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);`
- **`LIB[3792]`** (`users=["X2 C4G Extract","X2 D4B Extract","X2 C4B Extract"]`):
  - BEFORE: `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+' LINK blocks of [DR3]');`
  - AFTER:  `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+(CL.length&&nLink(F)<clMax?' declared [DR1] C links':' LINK blocks of [DR3]'));`
- **`LIB[3794]`** (`users=["X2 C4G Extract","X2 D4B Extract","X2 C4B Extract"]`):
  - BEFORE: `   const CB=cblocks(F).map(x=>({k:x.j,text:x.text}));if(CB.length&&sd==='C')mismatch(closeLabels(t,'C'),CB,'C','[DR3] LINK block C').forEach(x=>out.push(x));}catch(e){}`
  - AFTER:  `   if(sd==='C'){const cL=closeLabels(t,'C');const mCB=CB.length?mismatch(cL,CB,'C','[DR3] LINK block C'):[];const mCL=Cref.length?mismatch(cL,Cref,'C','declared [DR1] C'):[];if(CB.length&&Cref.length){if(mCB.length&&mCL.length)mCB.forEach(x=>out.push(x));}else if(CB.length){mCB.forEach(x=>out.push(x));}else if(Cref.length){mCL.forEach(x=>out.push(x));}}}catch(e){}`
- **`LIB[3809]`** (`users=["X2 C4G Extract","X2 C4B Extract"]`):
  - BEFORE: ` return {refs,fresh,renum,declared,dlinks,cblocks,};})();`
  - AFTER:  ` return {refs,fresh,renum,declared,dlinks,clinks,cblocks,};})();`
- **`LIB[3820]`** (`users=["X2 C4G Extract","X2 C4B Extract"]`):
  - BEFORE: `let renumbered=[];try{renumbered=C4P.renum({cr1:$('D1 Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw,dr4:raw},'C');}catch(x){renumbered=[];}`
  - AFTER:  `let renumbered=[];try{renumbered=C4P.renum({cr1:$('D1 Extract').first().json.raw,gr1:$('C1B Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw,dr4:raw},'C');}catch(x){renumbered=[];}`
- **`LIB[3842]`** (`users=["X2 D4B Extract"]`):
  - BEFORE: ` return {refs,fresh,ofD,renum,declared,dlinks,cblocks,};})();`
  - AFTER:  ` return {refs,fresh,ofD,renum,declared,dlinks,clinks,cblocks,};})();`

## 2. Modified Non-Stub Code Nodes (`9` nodes)

### `Build Synthesis` (`f1e00b33-96c1-4a79-bb6d-5e5a8ecb641a`, `jsCode 24681 -> 25412`)

- **L11**:
  - BEFORE: ` const declared=F=>{const t=String(F&&F.cr1||'');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
  - AFTER:  ` const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\r\n?/g,'\n');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
- **L12**:
  - BEFORE: `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}`
  - AFTER:  `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue; ...`
- **L13**:
  - BEFORE: `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)){out.push(l);continue;}break;}`
  - AFTER:  `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)||/^\s*[*_]*\[L[1-4]\]/i.test(l)){out.push(l);continue;}break;}`
- **L15**:
  - BEFORE: ` const dlinks=F=>{const t=declared(F);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={n:+m[1],text:m[2]}; ...`
  - AFTER:  ` const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={ ...`
- **L18**:
  - BEFORE: ` const nDecl=F=>{const L=dlinks(F);return L.length?Math.max(...L.map(x=>x.n)):0;};`
  - AFTER:  ` const nDecl=(F,fld='cr1')=>{const L=dlinks(F,fld);return L.length?Math.max(...L.map(x=>x.n)):0;};`
- **L42**:
  - BEFORE: `  const nd=nDecl(F),nc=nLink(F);const hd=[...new Set([...t.matchAll(/\bD(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\bC(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);`
  - AFTER:  `  const CL=clinks(F).map(x=>({k:x.n,text:x.text})),CB0=cblocks(F),CB=CB0.map(x=>({k:x.j,text:x.text}));const clMax=CL.length?Math.max(...CL.map(x=>x.k)):0;const Cref=CL.length?CL.concat(CB0.filter(x=>x.j>clMax).map(x=>({k:x.j,text:x.text}))):[];const nd=nDecl( ...`
- **L43**:
  - BEFORE: `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+' LINK blocks of [DR3]');`
  - AFTER:  `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+(CL.length&&nLink(F)<clMax?' declared [DR1] C links':' LINK blocks of [DR3]'));`
- **L45**:
  - BEFORE: `   const CB=cblocks(F).map(x=>({k:x.j,text:x.text}));if(CB.length&&sd==='C')mismatch(closeLabels(t,'C'),CB,'C','[DR3] LINK block C').forEach(x=>out.push(x));}catch(e){}`
  - AFTER:  `   if(sd==='C'){const cL=closeLabels(t,'C');const mCB=CB.length?mismatch(cL,CB,'C','[DR3] LINK block C'):[];const mCL=Cref.length?mismatch(cL,Cref,'C','declared [DR1] C'):[];if(CB.length&&Cref.length){if(mCB.length&&mCL.length)mCB.forEach(x=>out.push(x));}else ...`
- **L47**:
  - BEFORE: ` const noteR=(F,sd)=>{const r=renum(F,sd);return r.length?'\n\n[CLOSE-ROUND NUMBERING CHECK -- computed by the system, not by a model: ['+(sd==='D'?'CR4':'DR4')+'] does not keep the declared numbering (a TRIAL check): '+r.join('; ')+'. Grade by the D numbers o ...`
  - AFTER:  ` const noteR=(F,sd)=>{const r=renum(F,sd);return r.length?'\n\n[CLOSE-ROUND NUMBERING CHECK -- computed by the system, not by a model: ['+(sd==='D'?'CR4':'DR4')+'] does not keep the declared numbering (a TRIAL check): '+r.join('; ')+'. Grade by the D numbers o ...`
- **L95**:
  - BEFORE: ` return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,cblocks,press,noteL,all,};})();`
  - AFTER:  ` return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,clinks,cblocks,press,noteL,all,};})();`
- **L110**:
  - BEFORE: `const __out={topic:I.topic,cr1,gr1,cr2,gr2,cr3,dr3,cr4,dr4,gl:I.gl,sd:I.sd,close_graded:__CG,requestBody:{model:mc.api_model,max_tokens:Math.max(mc.max_tokens||0,20000),messages:[{role:'system',content:I.fref},{role:'user',content:'DEBATE COMPLETE\n\n'+I.posli ...`
  - AFTER:  `const __out={topic:I.topic,cr1,gr1,cr2,gr2,cr3,dr3,cr4,dr4,gl:I.gl,sd:I.sd,close_graded:__CG,requestBody:{model:mc.api_model,max_tokens:Math.max(mc.max_tokens||0,20000),messages:[{role:'system',content:I.fref},{role:'user',content:'DEBATE COMPLETE\n\n'+I.posli ...`

### `Build Independent Verdict` (`e2c80149-750b-479d-960a-30eab74cc1ce`, `jsCode 131106 -> 131829`)

- **L151**:
  - BEFORE: ` const declared=F=>{const t=String(F&&F.cr1||'');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
  - AFTER:  ` const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\r\n?/g,'\n');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
- **L152**:
  - BEFORE: `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}`
  - AFTER:  `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue; ...`
- **L153**:
  - BEFORE: `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)){out.push(l);continue;}break;}`
  - AFTER:  `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)||/^\s*[*_]*\[L[1-4]\]/i.test(l)){out.push(l);continue;}break;}`
- **L155**:
  - BEFORE: ` const dlinks=F=>{const t=declared(F);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={n:+m[1],text:m[2]}; ...`
  - AFTER:  ` const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={ ...`
- **L158**:
  - BEFORE: ` const nDecl=F=>{const L=dlinks(F);return L.length?Math.max(...L.map(x=>x.n)):0;};`
  - AFTER:  ` const nDecl=(F,fld='cr1')=>{const L=dlinks(F,fld);return L.length?Math.max(...L.map(x=>x.n)):0;};`
- **L182**:
  - BEFORE: `  const nd=nDecl(F),nc=nLink(F);const hd=[...new Set([...t.matchAll(/\bD(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\bC(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);`
  - AFTER:  `  const CL=clinks(F).map(x=>({k:x.n,text:x.text})),CB0=cblocks(F),CB=CB0.map(x=>({k:x.j,text:x.text}));const clMax=CL.length?Math.max(...CL.map(x=>x.k)):0;const Cref=CL.length?CL.concat(CB0.filter(x=>x.j>clMax).map(x=>({k:x.j,text:x.text}))):[];const nd=nDecl( ...`
- **L183**:
  - BEFORE: `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+' LINK blocks of [DR3]');`
  - AFTER:  `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+(CL.length&&nLink(F)<clMax?' declared [DR1] C links':' LINK blocks of [DR3]'));`
- **L185**:
  - BEFORE: `   const CB=cblocks(F).map(x=>({k:x.j,text:x.text}));if(CB.length&&sd==='C')mismatch(closeLabels(t,'C'),CB,'C','[DR3] LINK block C').forEach(x=>out.push(x));}catch(e){}`
  - AFTER:  `   if(sd==='C'){const cL=closeLabels(t,'C');const mCB=CB.length?mismatch(cL,CB,'C','[DR3] LINK block C'):[];const mCL=Cref.length?mismatch(cL,Cref,'C','declared [DR1] C'):[];if(CB.length&&Cref.length){if(mCB.length&&mCL.length)mCB.forEach(x=>out.push(x));}else ...`
- **L187**:
  - BEFORE: ` const noteR=(F,sd)=>{const r=renum(F,sd);return r.length?'\n\n[CLOSE-ROUND NUMBERING CHECK -- computed by the system, not by a model: ['+(sd==='D'?'CR4':'DR4')+'] does not keep the declared numbering (a TRIAL check): '+r.join('; ')+'. Grade by the D numbers o ...`
  - AFTER:  ` const noteR=(F,sd)=>{const r=renum(F,sd);return r.length?'\n\n[CLOSE-ROUND NUMBERING CHECK -- computed by the system, not by a model: ['+(sd==='D'?'CR4':'DR4')+'] does not keep the declared numbering (a TRIAL check): '+r.join('; ')+'. Grade by the D numbers o ...`
- **L236**:
  - BEFORE: ` return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,cblocks,press,noteP,noteL,stored};})();`
  - AFTER:  ` return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,clinks,cblocks,press,noteP,noteL,stored};})();`

### `Panel Build` (`15cbe1bd-3a00-4bed-800e-f7f5bd843020`, `jsCode 165127 -> 165850`)

- **L150**:
  - BEFORE: ` const declared=F=>{const t=String(F&&F.cr1||'');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
  - AFTER:  ` const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\r\n?/g,'\n');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
- **L151**:
  - BEFORE: `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}`
  - AFTER:  `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue; ...`
- **L152**:
  - BEFORE: `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)){out.push(l);continue;}break;}`
  - AFTER:  `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)||/^\s*[*_]*\[L[1-4]\]/i.test(l)){out.push(l);continue;}break;}`
- **L154**:
  - BEFORE: ` const dlinks=F=>{const t=declared(F);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={n:+m[1],text:m[2]}; ...`
  - AFTER:  ` const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={ ...`
- **L157**:
  - BEFORE: ` const nDecl=F=>{const L=dlinks(F);return L.length?Math.max(...L.map(x=>x.n)):0;};`
  - AFTER:  ` const nDecl=(F,fld='cr1')=>{const L=dlinks(F,fld);return L.length?Math.max(...L.map(x=>x.n)):0;};`
- **L181**:
  - BEFORE: `  const nd=nDecl(F),nc=nLink(F);const hd=[...new Set([...t.matchAll(/\bD(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\bC(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);`
  - AFTER:  `  const CL=clinks(F).map(x=>({k:x.n,text:x.text})),CB0=cblocks(F),CB=CB0.map(x=>({k:x.j,text:x.text}));const clMax=CL.length?Math.max(...CL.map(x=>x.k)):0;const Cref=CL.length?CL.concat(CB0.filter(x=>x.j>clMax).map(x=>({k:x.j,text:x.text}))):[];const nd=nDecl( ...`
- **L182**:
  - BEFORE: `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+' LINK blocks of [DR3]');`
  - AFTER:  `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+(CL.length&&nLink(F)<clMax?' declared [DR1] C links':' LINK blocks of [DR3]'));`
- **L184**:
  - BEFORE: `   const CB=cblocks(F).map(x=>({k:x.j,text:x.text}));if(CB.length&&sd==='C')mismatch(closeLabels(t,'C'),CB,'C','[DR3] LINK block C').forEach(x=>out.push(x));}catch(e){}`
  - AFTER:  `   if(sd==='C'){const cL=closeLabels(t,'C');const mCB=CB.length?mismatch(cL,CB,'C','[DR3] LINK block C'):[];const mCL=Cref.length?mismatch(cL,Cref,'C','declared [DR1] C'):[];if(CB.length&&Cref.length){if(mCB.length&&mCL.length)mCB.forEach(x=>out.push(x));}else ...`
- **L186**:
  - BEFORE: ` const noteR=(F,sd)=>{const r=renum(F,sd);return r.length?'\n\n[CLOSE-ROUND NUMBERING CHECK -- computed by the system, not by a model: ['+(sd==='D'?'CR4':'DR4')+'] does not keep the declared numbering (a TRIAL check): '+r.join('; ')+'. Grade by the D numbers o ...`
  - AFTER:  ` const noteR=(F,sd)=>{const r=renum(F,sd);return r.length?'\n\n[CLOSE-ROUND NUMBERING CHECK -- computed by the system, not by a model: ['+(sd==='D'?'CR4':'DR4')+'] does not keep the declared numbering (a TRIAL check): '+r.join('; ')+'. Grade by the D numbers o ...`
- **L235**:
  - BEFORE: ` return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,cblocks,press,noteP,noteL,stored};})();`
  - AFTER:  ` return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,clinks,cblocks,press,noteP,noteL,stored};})();`

### `Build Save Body` (`1a405a1c-1064-40e3-82a4-e2b65b556035`, `jsCode 78281 -> 78938`)

- **L61**:
  - BEFORE: ` const declared=F=>{const t=String(F&&F.cr1||'');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
  - AFTER:  ` const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\r\n?/g,'\n');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
- **L62**:
  - BEFORE: `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}`
  - AFTER:  `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue; ...`
- **L63**:
  - BEFORE: `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)){out.push(l);continue;}break;}`
  - AFTER:  `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)||/^\s*[*_]*\[L[1-4]\]/i.test(l)){out.push(l);continue;}break;}`
- **L65**:
  - BEFORE: ` const dlinks=F=>{const t=declared(F);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={n:+m[1],text:m[2]}; ...`
  - AFTER:  ` const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={ ...`
- **L68**:
  - BEFORE: ` const nDecl=F=>{const L=dlinks(F);return L.length?Math.max(...L.map(x=>x.n)):0;};`
  - AFTER:  ` const nDecl=(F,fld='cr1')=>{const L=dlinks(F,fld);return L.length?Math.max(...L.map(x=>x.n)):0;};`
- **L92**:
  - BEFORE: `  const nd=nDecl(F),nc=nLink(F);const hd=[...new Set([...t.matchAll(/\bD(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\bC(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);`
  - AFTER:  `  const CL=clinks(F).map(x=>({k:x.n,text:x.text})),CB0=cblocks(F),CB=CB0.map(x=>({k:x.j,text:x.text}));const clMax=CL.length?Math.max(...CL.map(x=>x.k)):0;const Cref=CL.length?CL.concat(CB0.filter(x=>x.j>clMax).map(x=>({k:x.j,text:x.text}))):[];const nd=nDecl( ...`
- **L93**:
  - BEFORE: `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+' LINK blocks of [DR3]');`
  - AFTER:  `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+(CL.length&&nLink(F)<clMax?' declared [DR1] C links':' LINK blocks of [DR3]'));`
- **L95**:
  - BEFORE: `   const CB=cblocks(F).map(x=>({k:x.j,text:x.text}));if(CB.length&&sd==='C')mismatch(closeLabels(t,'C'),CB,'C','[DR3] LINK block C').forEach(x=>out.push(x));}catch(e){}`
  - AFTER:  `   if(sd==='C'){const cL=closeLabels(t,'C');const mCB=CB.length?mismatch(cL,CB,'C','[DR3] LINK block C'):[];const mCL=Cref.length?mismatch(cL,Cref,'C','declared [DR1] C'):[];if(CB.length&&Cref.length){if(mCB.length&&mCL.length)mCB.forEach(x=>out.push(x));}else ...`
- **L146**:
  - BEFORE: ` return {refs,fresh,of,ofD,renum,declared,dlinks,cblocks,press,all,storeLine,stored};})();`
  - AFTER:  ` return {refs,fresh,of,ofD,renum,declared,dlinks,clinks,cblocks,press,all,storeLine,stored};})();`

### `Format Markdown` (`94e366b1-9190-4ccd-a71b-e422a6ad2bdb`, `jsCode 96861 -> 97620`)

- **L14**:
  - BEFORE: ` const declared=F=>{const t=String(F&&F.cr1||'');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
  - AFTER:  ` const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\r\n?/g,'\n');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
- **L15**:
  - BEFORE: `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}`
  - AFTER:  `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue; ...`
- **L16**:
  - BEFORE: `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)){out.push(l);continue;}break;}`
  - AFTER:  `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)||/^\s*[*_]*\[L[1-4]\]/i.test(l)){out.push(l);continue;}break;}`
- **L18**:
  - BEFORE: ` const dlinks=F=>{const t=declared(F);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={n:+m[1],text:m[2]}; ...`
  - AFTER:  ` const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={ ...`
- **L21**:
  - BEFORE: ` const nDecl=F=>{const L=dlinks(F);return L.length?Math.max(...L.map(x=>x.n)):0;};`
  - AFTER:  ` const nDecl=(F,fld='cr1')=>{const L=dlinks(F,fld);return L.length?Math.max(...L.map(x=>x.n)):0;};`
- **L45**:
  - BEFORE: `  const nd=nDecl(F),nc=nLink(F);const hd=[...new Set([...t.matchAll(/\bD(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\bC(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);`
  - AFTER:  `  const CL=clinks(F).map(x=>({k:x.n,text:x.text})),CB0=cblocks(F),CB=CB0.map(x=>({k:x.j,text:x.text}));const clMax=CL.length?Math.max(...CL.map(x=>x.k)):0;const Cref=CL.length?CL.concat(CB0.filter(x=>x.j>clMax).map(x=>({k:x.j,text:x.text}))):[];const nd=nDecl( ...`
- **L46**:
  - BEFORE: `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+' LINK blocks of [DR3]');`
  - AFTER:  `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+(CL.length&&nLink(F)<clMax?' declared [DR1] C links':' LINK blocks of [DR3]'));`
- **L48**:
  - BEFORE: `   const CB=cblocks(F).map(x=>({k:x.j,text:x.text}));if(CB.length&&sd==='C')mismatch(closeLabels(t,'C'),CB,'C','[DR3] LINK block C').forEach(x=>out.push(x));}catch(e){}`
  - AFTER:  `   if(sd==='C'){const cL=closeLabels(t,'C');const mCB=CB.length?mismatch(cL,CB,'C','[DR3] LINK block C'):[];const mCL=Cref.length?mismatch(cL,Cref,'C','declared [DR1] C'):[];if(CB.length&&Cref.length){if(mCB.length&&mCL.length)mCB.forEach(x=>out.push(x));}else ...`
- **L50**:
  - BEFORE: ` const noteR=(F,sd)=>{const r=renum(F,sd);return r.length?'\n\n[CLOSE-ROUND NUMBERING CHECK -- computed by the system, not by a model: ['+(sd==='D'?'CR4':'DR4')+'] does not keep the declared numbering (a TRIAL check): '+r.join('; ')+'. Grade by the D numbers o ...`
  - AFTER:  ` const noteR=(F,sd)=>{const r=renum(F,sd);return r.length?'\n\n[CLOSE-ROUND NUMBERING CHECK -- computed by the system, not by a model: ['+(sd==='D'?'CR4':'DR4')+'] does not keep the declared numbering (a TRIAL check): '+r.join('; ')+'. Grade by the D numbers o ...`
- **L99**:
  - BEFORE: ` return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,cblocks,press,noteP,noteL,stored};})();`
  - AFTER:  ` return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,clinks,cblocks,press,noteP,noteL,stored};})();`
- **L358**:
  - BEFORE: `const rounds = [['Round 1 - Defender (' + D + ')', r.claude_r1], ['Round 1 - Challenger (' + C + ')', r.engine_r1], ['Round 2 - Defender (' + D + ')', r.claude_r2], ['Round 2 - Challenger (' + C + ')', r.engine_r2], ['Round 3 - Defender (' + D + '): link round ...`
  - AFTER:  `const rounds = [['Round 1 - Defender (' + D + ')', r.claude_r1], ['Round 1 - Challenger (' + C + ')', r.engine_r1], ['Round 2 - Defender (' + D + ')', r.claude_r2], ['Round 2 - Challenger (' + C + ')', r.engine_r2], ['Round 3 - Defender (' + D + '): link round ...`

### `D4 Extract` (`cfc80d65-e67a-5b87-afd5-b8a3f1ca9f01`, `jsCode 24513 -> 25170`)

- **L28**:
  - BEFORE: ` const declared=F=>{const t=String(F&&F.cr1||'');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
  - AFTER:  ` const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\r\n?/g,'\n');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
- **L29**:
  - BEFORE: `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}`
  - AFTER:  `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue; ...`
- **L30**:
  - BEFORE: `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)){out.push(l);continue;}break;}`
  - AFTER:  `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)||/^\s*[*_]*\[L[1-4]\]/i.test(l)){out.push(l);continue;}break;}`
- **L32**:
  - BEFORE: ` const dlinks=F=>{const t=declared(F);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={n:+m[1],text:m[2]}; ...`
  - AFTER:  ` const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={ ...`
- **L35**:
  - BEFORE: ` const nDecl=F=>{const L=dlinks(F);return L.length?Math.max(...L.map(x=>x.n)):0;};`
  - AFTER:  ` const nDecl=(F,fld='cr1')=>{const L=dlinks(F,fld);return L.length?Math.max(...L.map(x=>x.n)):0;};`
- **L59**:
  - BEFORE: `  const nd=nDecl(F),nc=nLink(F);const hd=[...new Set([...t.matchAll(/\bD(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\bC(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);`
  - AFTER:  `  const CL=clinks(F).map(x=>({k:x.n,text:x.text})),CB0=cblocks(F),CB=CB0.map(x=>({k:x.j,text:x.text}));const clMax=CL.length?Math.max(...CL.map(x=>x.k)):0;const Cref=CL.length?CL.concat(CB0.filter(x=>x.j>clMax).map(x=>({k:x.j,text:x.text}))):[];const nd=nDecl( ...`
- **L60**:
  - BEFORE: `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+' LINK blocks of [DR3]');`
  - AFTER:  `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+(CL.length&&nLink(F)<clMax?' declared [DR1] C links':' LINK blocks of [DR3]'));`
- **L62**:
  - BEFORE: `   const CB=cblocks(F).map(x=>({k:x.j,text:x.text}));if(CB.length&&sd==='C')mismatch(closeLabels(t,'C'),CB,'C','[DR3] LINK block C').forEach(x=>out.push(x));}catch(e){}`
  - AFTER:  `   if(sd==='C'){const cL=closeLabels(t,'C');const mCB=CB.length?mismatch(cL,CB,'C','[DR3] LINK block C'):[];const mCL=Cref.length?mismatch(cL,Cref,'C','declared [DR1] C'):[];if(CB.length&&Cref.length){if(mCB.length&&mCL.length)mCB.forEach(x=>out.push(x));}else ...`
- **L85**:
  - BEFORE: ` return {refs,fresh,ofD,renum,declared,dlinks,cblocks,};})();`
  - AFTER:  ` return {refs,fresh,ofD,renum,declared,dlinks,clinks,cblocks,};})();`

### `C4 Extract` (`403fa31a-6291-5816-8914-0228f513408a`, `jsCode 25706 -> 26401`)

- **L34**:
  - BEFORE: ` const declared=F=>{const t=String(F&&F.cr1||'');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
  - AFTER:  ` const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\r\n?/g,'\n');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
- **L35**:
  - BEFORE: `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}`
  - AFTER:  `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue; ...`
- **L36**:
  - BEFORE: `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)){out.push(l);continue;}break;}`
  - AFTER:  `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)||/^\s*[*_]*\[L[1-4]\]/i.test(l)){out.push(l);continue;}break;}`
- **L38**:
  - BEFORE: ` const dlinks=F=>{const t=declared(F);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={n:+m[1],text:m[2]}; ...`
  - AFTER:  ` const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={ ...`
- **L41**:
  - BEFORE: ` const nDecl=F=>{const L=dlinks(F);return L.length?Math.max(...L.map(x=>x.n)):0;};`
  - AFTER:  ` const nDecl=(F,fld='cr1')=>{const L=dlinks(F,fld);return L.length?Math.max(...L.map(x=>x.n)):0;};`
- **L65**:
  - BEFORE: `  const nd=nDecl(F),nc=nLink(F);const hd=[...new Set([...t.matchAll(/\bD(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\bC(\d+)\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);`
  - AFTER:  `  const CL=clinks(F).map(x=>({k:x.n,text:x.text})),CB0=cblocks(F),CB=CB0.map(x=>({k:x.j,text:x.text}));const clMax=CL.length?Math.max(...CL.map(x=>x.k)):0;const Cref=CL.length?CL.concat(CB0.filter(x=>x.j>clMax).map(x=>({k:x.j,text:x.text}))):[];const nd=nDecl( ...`
- **L66**:
  - BEFORE: `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+' LINK blocks of [DR3]');`
  - AFTER:  `  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+(CL.length&&nLink(F)<clMax?' declared [DR1] C links':' LINK blocks of [DR3]'));`
- **L68**:
  - BEFORE: `   const CB=cblocks(F).map(x=>({k:x.j,text:x.text}));if(CB.length&&sd==='C')mismatch(closeLabels(t,'C'),CB,'C','[DR3] LINK block C').forEach(x=>out.push(x));}catch(e){}`
  - AFTER:  `   if(sd==='C'){const cL=closeLabels(t,'C');const mCB=CB.length?mismatch(cL,CB,'C','[DR3] LINK block C'):[];const mCL=Cref.length?mismatch(cL,Cref,'C','declared [DR1] C'):[];if(CB.length&&Cref.length){if(mCB.length&&mCL.length)mCB.forEach(x=>out.push(x));}else ...`
- **L91**:
  - BEFORE: ` return {refs,fresh,renum,declared,dlinks,cblocks,};})();`
  - AFTER:  ` return {refs,fresh,renum,declared,dlinks,clinks,cblocks,};})();`
- **L133**:
  - BEFORE: `let renumbered=[];try{renumbered=C4P.renum({cr1:$('D1 Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw,dr4:raw},'C');}catch(x){renumbered=[];}`
  - AFTER:  `let renumbered=[];try{renumbered=C4P.renum({cr1:$('D1 Extract').first().json.raw,gr1:$('C1B Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw,dr4:raw},'C');}catch(x){renumbered=[];}`

### `D4 Build` (`cf08b09f-5c23-5870-993a-7d9340db01ff`, `jsCode 55213 -> 55982`)

- **L136**:
  - BEFORE: ` const declared=F=>{const t=String(F&&F.cr1||'');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
  - AFTER:  ` const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\r\n?/g,'\n');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
- **L137**:
  - BEFORE: `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}`
  - AFTER:  `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue; ...`
- **L138**:
  - BEFORE: `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)){out.push(l);continue;}break;}`
  - AFTER:  `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)||/^\s*[*_]*\[L[1-4]\]/i.test(l)){out.push(l);continue;}break;}`
- **L140**:
  - BEFORE: ` `
  - AFTER:  ` const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={ ...`
- **L175**:
  - BEFORE: ` return {refs,declared,cblocks,};})();`
  - AFTER:  ` return {refs,declared,dlinks,clinks,cblocks,};})();`
- **L241**:
  - BEFORE: `const G1F={cr1:$('D1 Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw};`
  - AFTER:  `const G1F={cr1:$('D1 Extract').first().json.raw,gr1:$('C1B Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw};`
- **L243**:
  - BEFORE: `const G1CL=(()=>{try{const c=C4P.cblocks(G1F);return c.length?'THE C NUMBERS -- the LINK blocks of the challenger\'s round 3 link round, in its order, read by the system; C<j> is the j-th block and no other:\n'+c.map(x=>'C'+x.j+' = [DR3] '+x.head.slice(0,220)) ...`
  - AFTER:  `const G1CL=(()=>{try{const c=C4P.cblocks(G1F),cl=C4P.clinks(G1F);return c.length?'THE C NUMBERS -- the LINK blocks of the challenger\'s round 3 link round, in its order, read by the system; C<j> is the j-th block and no other'+(cl.length?' (the challenger also ...`
- **L262**:
  - BEFORE: `const sys=I.dsys;const msgs=[{role:'user',content:'SUBJECT: '+I.topic+'\n\nYou opened as the DEFENDER, holding '+$('Init Seats').first().json.dpos+' of the topic. The challenger\'s LINK ROUND reply follows; in it the challenger answered your premise list and m ...`
  - AFTER:  `const sys=I.dsys;const msgs=[{role:'user',content:'SUBJECT: '+I.topic+'\n\nYou opened as the DEFENDER, holding '+$('Init Seats').first().json.dpos+' of the topic. The challenger\'s LINK ROUND reply follows; in it the challenger answered your premise list and m ...`

### `C4 Build` (`bf2b3eaa-2464-5c82-9e61-1532aee0d654`, `jsCode 39360 -> 40321`)

- **L54**:
  - BEFORE: ` const declared=F=>{const t=String(F&&F.cr1||'');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
  - AFTER:  ` const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\r\n?/g,'\n');const i=t.search(/DECLARED CHAIN\b/);if(i<0)return null;const a=t.lastIndexOf('\n',i)+1;const L=t.slice(a).split('\n');const out=[L[0]];let on=false,pre=0;`
- **L55**:
  - BEFORE: `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}`
  - AFTER:  `  for(const l of L.slice(1)){const num=/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\s*#/.test(l)||++pre>3)break;}out.push(l);continue; ...`
- **L56**:
  - BEFORE: `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)){out.push(l);continue;}break;}`
  - AFTER:  `   if(!l.trim()||/^\s+\S/.test(l)||/^\s*[-*•]\s/.test(l)||/^\s*[*_]*\[L[1-4]\]/i.test(l)){out.push(l);continue;}break;}`
- **L58**:
  - BEFORE: ` `
  - AFTER:  ` const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\n').slice(1)){const m=l.match(/^\s*(?:#+\s*)?[*_]*\s*[CD]?([0-9]+)[*_]*(?:[.:)](?![0-9])|\s+[-‐-―−]{1,3}(?:\s|$))[*_]*\s*(.*)$/i);if(m){cur={ ...`
- **L93**:
  - BEFORE: ` return {refs,declared,cblocks,};})();`
  - AFTER:  ` return {refs,declared,dlinks,clinks,cblocks,};})();`
- **L149**:
  - BEFORE: `const G1F={cr1:$('D1 Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw};`
  - AFTER:  `const G1F={cr1:$('D1 Extract').first().json.raw,gr1:$('C1B Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw};`
- **L151**:
  - BEFORE: `const G1CL=(()=>{try{const c=C4P.cblocks(G1F);return c.length?'YOUR C NUMBERS -- the LINK blocks of your round 3 link round, in its order, read by the system. Keep these numbers in this round: C<j> is the j-th block and no other; do not renumber or restate you ...`
  - AFTER:  `const G1CL=(()=>{try{const c=C4P.cblocks(G1F),cl=C4P.clinks(G1F);let s=c.length?'YOUR C NUMBERS -- the LINK blocks of your round 3 link round, in its order, read by the system. Keep these numbers in this round: C<j> is the j-th block and no other'+(cl.length?' ...`
- **L155**:
  - BEFORE: `const sys=I.csys;const msgs=[{role:'user',content:'SUBJECT: '+I.topic+'\n\nYou pressed the challenge. The defender\'s CLOSE ROUND, its final defense, follows:\n\n'+$('D4B Extract').first().json.raw+(OWN?'\n\n'+OWN:'')+(G1CL?'\n\n'+G1CL:'')+(G1DECL?'\n\n'+G1DEC ...`
  - AFTER:  `const sys=I.csys;const msgs=[{role:'user',content:'SUBJECT: '+I.topic+'\n\nYou pressed the challenge. The defender\'s CLOSE ROUND, its final defense, follows:\n\n'+$('D4B Extract').first().json.raw+(OWN?'\n\n'+OWN:'')+(G1CL?'\n\n'+G1CL:'')+(G1DECL?'\n\n'+G1DEC ...`
