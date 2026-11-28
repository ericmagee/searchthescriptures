# Phase 2 candidate: exact diff per node

Base: `inputs/wf_main_moMxiV4Irg1uRBZN.json` versionId `66ba992d-58b5-4dd8-8ca4-85bbfe79e447`, Shared Library sha `fb8658437cad8fbf` (3910 lines), engine MAP sha `2baa80e9e6217752`.
Candidate: `candidate/wf_main_candidate.json`, Shared Library sha `05af59128eb40a64` (3910 lines; header line updated, ASK 661), engine MAP sha `81420dec12b8b858`.

## Child workflow MqQHRl7mQQ0z8QdT (Alternate Pass Call)

No node changes (`candidate/wf_child_candidate.json` is the live child, re-serialised; changed: false). The child has no Shared Library node: its 14 R2 stubs rebuild from `pass.lib`, the engine Shared Library text passed by `Alternate Pass Call` (ASK 578), and its `Library Check (ASK 422a)` compares that text's lib/map sha with `__lib422`/`__map422` computed by the engine's `Library Sha (ASK 422a)` at run time. So the R2 Alt Send Back Build/Record copies take every library change with the engine, and the candidate keeps main and child in sync. Verified: all 14 child stubs rebuild to their MAP n from the candidate library (`verify_child` in the repack report).

## Shared Library (main): LIB lines changed (0-based /*LIB*/ index)

- LIB[2773]: 2320 -> 4575 chars; users (3): Alt Send Back Record, R2 Alt Send Back Record, Send Back Record
- LIB[3563]: 8745 -> 8751 chars; users (23): Alt Gate Build, Alt Gate Record, Alt Send Back Build, Alt Send Back Record, Alternate Merge 1, Alternate Merge Seat, Alternate Payloads, Extract Independent Verdict, Gate Build, Gate Record, Panel Payloads, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alt Send Back Build, R2 Alt Send Back Record, R2 Alternate Merge, R2 Alternate Merge Seat, R2 Alternate Payloads, Send Back Build, Send Back Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build

MAP entries whose length n changed (stub nodes unchanged; each stub checks its rebuilt length against MAP n):

- Alt Gate Build: 266994 -> 267000
- Alt Gate Record: 355495 -> 355501
- Alt Send Back Build: 205066 -> 205072
- Alt Send Back Record: 204457 -> 206718
- Alternate Merge 1: 196977 -> 196983
- Alternate Merge Seat: 414381 -> 414387
- Alternate Payloads: 258434 -> 258440
- Extract Independent Verdict: 270915 -> 270921
- Gate Build: 268480 -> 268486
- Gate Record: 356959 -> 356965
- Panel Payloads: 264304 -> 264310
- R2 Alt Gate Build: 267015 -> 267021
- R2 Alt Gate Record: 355531 -> 355537
- R2 Alt Send Back Build: 205038 -> 205044
- R2 Alt Send Back Record: 204511 -> 206772
- R2 Alternate Merge: 197037 -> 197043
- R2 Alternate Merge Seat: 414405 -> 414411
- R2 Alternate Payloads: 258340 -> 258346
- Send Back Build: 206321 -> 206327
- Send Back Record: 204497 -> 206758
- Late Gate Build: 335486 -> 335492
- Alt Late Gate Build: 333992 -> 333998
- R2 Alt Late Gate Build: 334007 -> 334013

All MAP entries whose rebuilt source text changed: Alt Gate Build, Alt Gate Record, Alt Send Back Build, Alt Send Back Record, Alternate Merge 1, Alternate Merge Seat, Alternate Payloads, Extract Independent Verdict, Gate Build, Gate Record, Panel Payloads, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alt Send Back Build, R2 Alt Send Back Record, R2 Alternate Merge, R2 Alternate Merge Seat, R2 Alternate Payloads, Send Back Build, Send Back Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build

## Engine nodes changed

- Shared Library (sha256 ffc81e7672fa64ef -> 4fab894f06dd27bc)
- Assume Check Build (16202 -> 16479 chars, sha256 631897d4d8919556 -> 76bc88db2ce7423d)
- Assume Check Record (21510 -> 21523 chars, sha256 cb908feb93f27a97 -> 1df2f8bfd4eb127d)
- QR Final (11079 -> 11081 chars, sha256 cd0248b95206bb06 -> bf8635c232810697)
- QR Follow Final (15699 -> 15862 chars, sha256 3c49513e7eb88f15 -> aa6562e4e2732f6c)
- QR Follow Build (15202 -> 15363 chars, sha256 1b3250843df3d568 -> 34066938da85e4cd)
- QR Merge (14742 -> 14903 chars, sha256 c599ab245f005e3c -> 16d3130e23af4735)

## Every edit (exact find -> replace; each matched exactly the stated number of times)

### FIX1-vp524Verses-reverse-order

Target: main node "Assume Check Build" — occurrences: 1

OLD:
```js
const vp524Verses=ts=>{const by=new Map();for(const t of ts)for(const m of String(t||'').matchAll(/((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d+:\d+(?:[-\u2013]\d+)?)(?: margin)?:?[ \t]*["\u201c]([^"\u201d\n]{2,})["\u201d]/g)){if(!by.has(m[1]))by.set(m[1],[]);by.get(m[1]).push(m[2]);}
```
NEW:
```js
const vp524Verses=ts=>{const by=new Map();const put=(r,w)=>{if(!by.has(r))by.set(r,[]);by.get(r).push(w);};for(const t of ts)for(const m of String(t||'').matchAll(/((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d+:\d+(?:[-\u2013]\d+)?)(?: margin)?:?[ \t]*["\u201c]([^"\u201d\n]{2,})["\u201d]/g))put(m[1],m[2]);for(const t of ts)for(const m of String(t||'').matchAll(/["\u201c]([^"\u201d\n]{2,})["\u201d][ \t]*(?:\[L[1-4]\][ \t]*)?\([ \t]*((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d+:\d+(?:[-\u2013]\d+)?)(?:[ \t]*(?:[,;]|\[L[1-4]\])[^()\n]*)?\)/g))put(m[2],m[1]);
```

### FIX3-sendback-colon-form-pkgSBC

Target: Shared Library LIB[2773] — occurrences: 1

OLD:
```js
if(hit)A[id]={ans:'CHANGE',to:hit,why,line:l};}});}
```
NEW:
```js
if(hit)A[id]={ans:'CHANGE',to:hit,why,line:l};}});
 /* pkgSBC (Phase 2 Fix 3): a "SENDBACK Sn: KEEP|KEPT|CHANGE|CHANGED [AS TO THE COUNT] -- why" line (no double bar) answers item Sn when no line above answered it. KEEP and KEPT read KEEP. For CHANGE and CHANGED, TO is the reply line whose head matches the flagged line's head by the ASK 527 rule (later lines first, then earlier lines nearest first, never a SENDBACK line; an ANSWER CHECK item may match the same verse under another round bracket; among several, the one sharing most MEANS words with the flagged line); else the WHY when it begins RETRACTED or WITHDRAWN; with neither the item stays WRITTEN, NOT READ. In a JSON reply the WHY and the TO lose a trailing quote, comma and closing brackets. */
 const __sbc=/^SENDBACK\s*:?\s*(?:ITEM\s*)?#?\s*S\s*(\d+)\s*:\s*(KEEP|KEPT|CHANGED|CHANGE(?!\s+TO\b))\b(?:\s+AS\s+TO\s+THE\s+COUNT\b)?\s*(?:--|\u2014|\u2013|:)?\s*(.*)$/i;
 const __mw=s=>{const m=String(s==null?'':s).match(/MEANS\s*(?:\[[^\]]*\])?\s*:\s*["\u201c]([^"\u201d]*)/i);return new Set((m?m[1]:'').toLowerCase().replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w.length>2));};const __ack=s=>{const g=__hk(s);return g&&/^ANSWER CHECK /.test(g.k)?g.k.replace(/\s*\[[^\]]*\]$/,''):null;};
  __rl.forEach((l,i)=>{if(/\|\|/.test(l))return;const m=l.match(__sbc);if(!m)return;const id='S'+(+m[1]);if(A[id])return;const it=(b.items||[]).find(y=>String(y.sid).toUpperCase()===id);if(!it)return;const ans=/^(?:KEEP|KEPT)$/i.test(m[2])?'KEEP':'CHANGE';const why=(J?String(m[3]||'').replace(/"\s*,?\s*[}\]]*\s*$/,''):String(m[3]||'')).trim();
   if(ans==='KEEP'){A[id]={ans:'KEEP',to:'',why,line:l};return;}const h=__hk(it.line);const pool=__rl.slice(i+1).concat(__rl.slice(0,i).reverse()).filter(x=>!__sbc.test(x));
   let c=h?pool.filter(x=>{const g=__hk(x);return !!g&&g.k===h.k&&g.f===h.f;}):[];if(!c.length&&h&&/^ANSWER CHECK /.test(h.k)){const k0=__ack(it.line);c=pool.filter(x=>__ack(x)===k0);}
   let hit=c.length?c[0]:null;if(c.length>1){const w0=__mw(it.line);let best=-1;for(const x of c){let s=0;for(const y of __mw(x))if(w0.has(y))s++;if(s>best){best=s;hit=x;}}}if(!hit&&/^(?:RETRACTED|WITHDRAWN)\b/i.test(why))hit=why;if(hit&&J)hit=String(hit).replace(/"\s*,?\s*[}\]]*\s*$/,'').trim();if(hit)A[id]={ans:'CHANGE',to:hit,why,line:l};});}
```

### FIX2a-acx531Items-r2-record-only

Target: Shared Library LIB[3563] — occurrences: 1

OLD:
```js
for(const f of acx.facts){if(!f||!f.both_not_stated)continue;
```
NEW:
```js
for(const f of acx.facts){if(!f||!f.both_not_stated||f.r2)continue;
```

### FIX2b-AssumeCheckRecord-local-acx531Items-r2

Target: main node "Assume Check Record" — occurrences: 1

OLD:
```js
for(const f of acx.facts){if(!f||!f.both_not_stated)continue;
```
NEW:
```js
for(const f of acx.facts){if(!f||!f.both_not_stated||f.r2)continue;
```

### FIX2c-AssumeCheckRecord-no-r2-items

Target: main node "Assume Check Record" — occurrences: 1

OLD:
```js
if(both)for(const j of spared)if(j.grade==='SPARED')items.push(
```
NEW:
```js
if(both&&!p.r2)for(const j of spared)if(j.grade==='SPARED')items.push(
```

### FIX4a-QRFinal-max_tokens

Target: main node "QR Final" — occurrences: 2

OLD:
```js
max_tokens:4000
```
NEW:
```js
max_tokens:16000
```

### FIX4a-QRFollowFinal-max_tokens

Target: main node "QR Follow Final" — occurrences: 2

OLD:
```js
max_tokens:4000
```
NEW:
```js
max_tokens:16000
```

### FIX4b-QRFollowBuild-qrQA-empty-is-null

Target: main node "QR Follow Build" — occurrences: 1

OLD:
```js
const a=raw?qrText(raw):null;
```
NEW:
```js
const a0=raw?qrText(raw):null;const a=a0!=null&&String(a0).trim()!==''?a0:null;
```

### FIX4c-QRFollowBuild-qrLine-cut-note

Target: main node "QR Follow Build" — occurrences: 1

OLD:
```js
(x.answer==null?'(no answer)':qrSafe(x.answer))
```
NEW:
```js
(x.answer==null?(/^(?:length|max_tokens)$/.test(String(x.finish||''))?'(no answer: the reply was cut off at its token limit)':'(no answer)'):qrSafe(x.answer))
```

### FIX4b-QRFollowFinal-qrQA-empty-is-null

Target: main node "QR Follow Final" — occurrences: 1

OLD:
```js
const a=raw?qrText(raw):null;
```
NEW:
```js
const a0=raw?qrText(raw):null;const a=a0!=null&&String(a0).trim()!==''?a0:null;
```

### FIX4c-QRFollowFinal-qrLine-cut-note

Target: main node "QR Follow Final" — occurrences: 1

OLD:
```js
(x.answer==null?'(no answer)':qrSafe(x.answer))
```
NEW:
```js
(x.answer==null?(/^(?:length|max_tokens)$/.test(String(x.finish||''))?'(no answer: the reply was cut off at its token limit)':'(no answer)'):qrSafe(x.answer))
```

### FIX4b-QRMerge-qrQA-empty-is-null

Target: main node "QR Merge" — occurrences: 1

OLD:
```js
const a=raw?qrText(raw):null;
```
NEW:
```js
const a0=raw?qrText(raw):null;const a=a0!=null&&String(a0).trim()!==''?a0:null;
```

### FIX4c-QRMerge-qrLine-cut-note

Target: main node "QR Merge" — occurrences: 1

OLD:
```js
(x.answer==null?'(no answer)':qrSafe(x.answer))
```
NEW:
```js
(x.answer==null?(/^(?:length|max_tokens)$/.test(String(x.finish||''))?'(no answer: the reply was cut off at its token limit)':'(no answer)'):qrSafe(x.answer))
```

## Verification (from the repack ledger)

```js
{
 "verify_main": {
  "checks": {
   "V1_roundtrip_bytes_identical": true,
   "V2_header_sha_matches": true,
   "V2b_header_linecount_matches": true,
   "V3_all_map_entries_rebuild_to_n": true,
   "V4a_all_map_sources_compile": true,
   "V4b_all_code_nodes_compile": true,
   "V5_all_stubs_rebuild": true
  },
  "failures": [],
  "lib_sha16": "05af59128eb40a64",
  "header_sha": "05af59128eb40a64",
  "map_sha16_engine": "81420dec12b8b858"
 },
 "verify_child": {
  "checks": {
   "V4b_all_code_nodes_compile": true,
   "V5_all_stubs_rebuild": true
  },
  "failures": [],
  "stub_nodes": 14
 },
 "verify_rest_of_json_identical": true,
 "verify_no_new_computed_dollar": true,
 "ok": true
}
```

## File hashes (SHA-256)

| file | sha256 |
|---|---|
| candidate/build_patch.js | f671163c9cb1ba4bbcfe7088d33d6f23cfdf1647ddc6504edd252edc53846ef4 |
| candidate/patch_phase2.json | e5426378f69603b1904ae65c73d74adf0a0f477084154b4bd8b96674a7231c54 |
| candidate/wf_main_candidate.json | b89cf35d96e44189c93946fdd4224618d0d34626b876585fb00d79aaaddc49fd |
| candidate/wf_child_candidate.json | fac192180c1addfe22d47815b7bcadbe18b655703090e3372fcbb64393cf0f4c |
| candidate/wf_main_candidate.report.json | a5f353ccab3342879f26bfc7bde5e2cd9788b82183b65fe63fb8b0df58694b05 |
| tools/libcore.js | 6523bed31c34e3f1089793195997b928817d7496d4bb2ce92af63dc79fc78c8a |
| tools/unpack_lib.js | d70a0cc83b7cb1b675f1e028c4cb93aae80e6db5ab602c1eb94993c9456d1030 |
| tools/repack_lib.js | f899ac571f7ebf7464d2a2b5df96f70108e6eac43ce7c9081396fe9d677d46e5 |
| tools/replay_phase2.js | 6b65fe8da281868f370b0eeaf840b26f6aa3e322678c334337f12de20dbb5673 |
| tools/diff_candidate.js | 7eefb27406cb46877e3dbe8ca1d2ca247d566d3f4b579ee4800d96e909e7e3f8 |
| replay/phase2_replay_report.json | 7e7f4c8652e7d45bd80666b63bda7e8b5d856dfb9071e4b25619d5da0ae8d182 |
| replay/phase2_replay_report.md | 1e2f8b39d40059a8a4ce78c47975913f77fa4e0d90a1f266d57721905b109c6a |
| live_snapshots/main_moMxiV4Irg1uRBZN.raw.json | b2045c7bb2ceaf5e5de5fce0e0e471546adfc21a631402b0b7794604bea07c82 |
| live_snapshots/child_MqQHRl7mQQ0z8QdT.json | 25525aef83e62b0516fc760f800fa90637ea426fef4f3f47081575eb2a693cbc |
| inputs/wf_main_moMxiV4Irg1uRBZN.json | f0033cfbd1b33ad10cb293b23cf942e62974c52f638bbbc1d9c1afd727dee845 |
| inputs/wf_child_MqQHRl7mQQ0z8QdT.json | 25525aef83e62b0516fc760f800fa90637ea426fef4f3f47081575eb2a693cbc |
