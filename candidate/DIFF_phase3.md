# PHASE3-CANDIDATE (3A) on PHASE2-CANDIDATE rev 2: exact diff per node

Base: `candidate\wf_main_candidate.json` (Shared Library sha `05af59128eb40a64`, engine MAP sha `81420dec12b8b858`). Candidate: `candidate\wf_main_phase2_3_candidate.json` (Shared Library sha `05af59128eb40a64`, engine MAP sha `81420dec12b8b858`).

## Nodes changed

**main moMxiV4Irg1uRBZN (TRUTH - ORACLE_DEBATE_V1 (BB-4607))**: Panel Check (8424 -> 8564 chars, sha256 7c12fbfedec410fe -> 992cfb549dbed639); Reread Build (3965 -> 4029 chars, sha256 8a1239b1f85971bd -> 7542c041ffaf2945); Reread Record (4339 -> 6442 chars, sha256 e2257c64c43bc912 -> 75ca96edc71f99fc); Alt Reread Build (3973 -> 4037 chars, sha256 f24ede33598d5eda -> 6b927c7b22336fb0); Alt Reread Record (4355 -> 6458 chars, sha256 455a2fe5f0ae8234 -> 9bbcf04819736adb)

**child MqQHRl7mQQ0z8QdT (ODV1 Alternate Pass)**: R2 Alt Reread Build (3979 -> 4043 chars, sha256 456a7d8d19738a44 -> eeb09bcf319a9b58); R2 Alt Reread Record (4361 -> 6464 chars, sha256 4e7ac54add65dcfd -> 2055f8825d1e634f)

## Shared Library

LIB lines changed: none (the Shared Library is byte-identical to the base). MAP n changed: none.

## Every edit (exact find -> replace; each matched exactly the stated number of times)

### P3-A1-from-RereadBuild

Target: main node "Reread Build" — occurrences: 1

OLD:
```js
const it={id:y.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item||null,to:String(x.to),reason:String(x.reason||''),text};
```
NEW:
```js
const it={id:y.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item||null,to:String(x.to),from:String(y.flagged_line==null?'':y.flagged_line),reason:String(x.reason||''),text};
```

### P3-A1-ids-RereadBuild

Target: main node "Reread Build" — occurrences: 1

OLD:
```js
ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,reason:x.reason}))
```
NEW:
```js
ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,from:x.from,reason:x.reason}))
```

### P3-A1-from-AltRereadBuild

Target: main node "Alt Reread Build" — occurrences: 1

OLD:
```js
const it={id:y.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item||null,to:String(x.to),reason:String(x.reason||''),text};
```
NEW:
```js
const it={id:y.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item||null,to:String(x.to),from:String(y.flagged_line==null?'':y.flagged_line),reason:String(x.reason||''),text};
```

### P3-A1-ids-AltRereadBuild

Target: main node "Alt Reread Build" — occurrences: 1

OLD:
```js
ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,reason:x.reason}))
```
NEW:
```js
ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,from:x.from,reason:x.reason}))
```

### P3-A1-from-R2AltRereadBuild

Target: child node "R2 Alt Reread Build" — occurrences: 1

OLD:
```js
const it={id:y.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item||null,to:String(x.to),reason:String(x.reason||''),text};
```
NEW:
```js
const it={id:y.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item||null,to:String(x.to),from:String(y.flagged_line==null?'':y.flagged_line),reason:String(x.reason||''),text};
```

### P3-A1-ids-R2AltRereadBuild

Target: child node "R2 Alt Reread Build" — occurrences: 1

OLD:
```js
ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,reason:x.reason}))
```
NEW:
```js
ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,from:x.from,reason:x.reason}))
```

### P3-A2-helpers-RereadRecord

Target: main node "Reread Record" — occurrences: 1

OLD:
```js
const B=$('Reread Build').all()
```
NEW:
```js
const __wd=(rule,to,item)=>{const t=String(to==null?'':to).replace(/[*_`]+/g,'').replace(/^\s*RESTATED\s*:\s*/i,'').trim();let m;if(rule==='E-ANS'){m=t.match(/--\s*(MEETS|MISSES|FAILS)\b/);return m?(m[1]==='FAILS'?'MISSES':m[1]):'';}if(rule==='E-COL'||rule==='E-HOLD'){if(/^FORCED\b/.test(t))return 'BROKEN';m=t.match(/^D\d+\s+vs\.?\s+C\d+\b(?:\s*\([^)\n]*\))?[^:\n(]*:\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/);return m?(/BROKEN$/.test(m[1])?'BROKEN':m[1]):'';}if(rule==='E-PREM'){const n=(String(item==null?'':item).match(/(\d+)\s*$/)||[])[1];if(!n)return '';const sg=t.split(/(?=\bPremises?\s+\d)/i).find(s=>new RegExp('^Premises?\\s+(?:\\d+\\s*(?:,|and|&)\\s*)*'+n+'\\b','i').test(s));m=sg&&sg.match(/\b(UNEXHIBITED|CONCEDED|COUNTED|SPARED|NOT VOID|VOID)\b/);return m?(/^(?:UNEXHIBITED|CONCEDED)$/.test(m[1])?'COUNTED':m[1]):'';}if(rule==='E-KEY'){m=t.match(/^KEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN)\b/);return m?m[1]:'';}return '';};
const __rv=(x,v,st)=>{try{if(st!=='DISAGREE')return null;const U=s=>String(s==null?'':s).replace(/[*_`]+/g,'').trim().toUpperCase();const r1=U((String((x&&x.reason)||'').match(/\(right:\s*([A-Za-z ]+?)\)/i)||[])[1]);const r2=U(v&&v.right);if(r1&&r2&&r1!==r2)return 'T1: FIRST READING NOT CONFIRMED';const g=__wd(x.rule,x.to,x.item);if(r1&&r2===r1&&g&&g===r1&&x.rule!=='E-RES')return 'T2: GROUND CHANGED BY THE REPLACEMENT';if((x.rule==='E-RES'||x.rule==='E-KEY')&&String(x.from==null?'':x.from).trim()){const N=s=>String(s==null?'':s).replace(/\\+"/g,'"').replace(/[\u201c\u201d]/g,'"').replace(/[,.;:]+/g,' ').replace(/\s+/g,' ').trim().toLowerCase();const T=N(x.to),F=N(x.from);for(const q0 of String((v&&v.why)||'').matchAll(/["\u201c]([^"\u201d\n]{3,})["\u201d]/g)){const q=N(q0[1]);if(q&&T.includes(q)&&!F.includes(q))return 'T3: NEW DEFECT IN REPLACED TEXT';}}return null;}catch(e){return null;}}; /* Phase 3A (pkgRRV): second-reading checks T1, T2, T3 */
const B=$('Reread Build').all()
```

### P3-A2-checks-RereadRecord

Target: main node "Reread Record" — occurrences: 1

OLD:
```js
const v=V[String(x.id).toUpperCase()]||null;const st=v?v.v:'NO VERDICT';tally[st]=(tally[st]||0)+1;
```
NEW:
```js
const v=V[String(x.id).toUpperCase()]||null;const st=v?v.v:'NO VERDICT';tally[st]=(tally[st]||0)+1;const __vd=__rv(x,v,st);const __dr=st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY');const __dl=__dr&&!__fr(x)&&!__vd;
```

### P3-A2-label-RereadRecord

Target: main node "Reread Record" — occurrences: 1

OLD:
```js
(st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY')&&!__fr(x)?'DECIDING LINE, pkgDLU, ASK 523: counted in drv_uncured unless the same item is already counted at the send-back or asked at the gate (rr_dlu_skipped)':'RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed')
```
NEW:
```js
(__dl?'DECIDING LINE, pkgDLU, ASK 523: counted in drv_uncured unless the same item is already counted at the send-back or asked at the gate (rr_dlu_skipped)':'RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed'+(__vd?'; NOT COUNTED ('+__vd+')':__dr?'; NOT COUNTED (C2: the changed line carries the first reading\'s own grade)':''))
```

### P3-A2-count-RereadRecord

Target: main node "Reread Record" — occurrences: 1

OLD:
```js
if(st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY')&&!__fr(x))DLU.push(
```
NEW:
```js
if(__dl)DLU.push(
```

### P3-A2-helpers-AltRereadRecord

Target: main node "Alt Reread Record" — occurrences: 1

OLD:
```js
const B=$('Alt Reread Build').all()
```
NEW:
```js
const __wd=(rule,to,item)=>{const t=String(to==null?'':to).replace(/[*_`]+/g,'').replace(/^\s*RESTATED\s*:\s*/i,'').trim();let m;if(rule==='E-ANS'){m=t.match(/--\s*(MEETS|MISSES|FAILS)\b/);return m?(m[1]==='FAILS'?'MISSES':m[1]):'';}if(rule==='E-COL'||rule==='E-HOLD'){if(/^FORCED\b/.test(t))return 'BROKEN';m=t.match(/^D\d+\s+vs\.?\s+C\d+\b(?:\s*\([^)\n]*\))?[^:\n(]*:\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/);return m?(/BROKEN$/.test(m[1])?'BROKEN':m[1]):'';}if(rule==='E-PREM'){const n=(String(item==null?'':item).match(/(\d+)\s*$/)||[])[1];if(!n)return '';const sg=t.split(/(?=\bPremises?\s+\d)/i).find(s=>new RegExp('^Premises?\\s+(?:\\d+\\s*(?:,|and|&)\\s*)*'+n+'\\b','i').test(s));m=sg&&sg.match(/\b(UNEXHIBITED|CONCEDED|COUNTED|SPARED|NOT VOID|VOID)\b/);return m?(/^(?:UNEXHIBITED|CONCEDED)$/.test(m[1])?'COUNTED':m[1]):'';}if(rule==='E-KEY'){m=t.match(/^KEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN)\b/);return m?m[1]:'';}return '';};
const __rv=(x,v,st)=>{try{if(st!=='DISAGREE')return null;const U=s=>String(s==null?'':s).replace(/[*_`]+/g,'').trim().toUpperCase();const r1=U((String((x&&x.reason)||'').match(/\(right:\s*([A-Za-z ]+?)\)/i)||[])[1]);const r2=U(v&&v.right);if(r1&&r2&&r1!==r2)return 'T1: FIRST READING NOT CONFIRMED';const g=__wd(x.rule,x.to,x.item);if(r1&&r2===r1&&g&&g===r1&&x.rule!=='E-RES')return 'T2: GROUND CHANGED BY THE REPLACEMENT';if((x.rule==='E-RES'||x.rule==='E-KEY')&&String(x.from==null?'':x.from).trim()){const N=s=>String(s==null?'':s).replace(/\\+"/g,'"').replace(/[\u201c\u201d]/g,'"').replace(/[,.;:]+/g,' ').replace(/\s+/g,' ').trim().toLowerCase();const T=N(x.to),F=N(x.from);for(const q0 of String((v&&v.why)||'').matchAll(/["\u201c]([^"\u201d\n]{3,})["\u201d]/g)){const q=N(q0[1]);if(q&&T.includes(q)&&!F.includes(q))return 'T3: NEW DEFECT IN REPLACED TEXT';}}return null;}catch(e){return null;}}; /* Phase 3A (pkgRRV): second-reading checks T1, T2, T3 */
const B=$('Alt Reread Build').all()
```

### P3-A2-checks-AltRereadRecord

Target: main node "Alt Reread Record" — occurrences: 1

OLD:
```js
const v=V[String(x.id).toUpperCase()]||null;const st=v?v.v:'NO VERDICT';tally[st]=(tally[st]||0)+1;
```
NEW:
```js
const v=V[String(x.id).toUpperCase()]||null;const st=v?v.v:'NO VERDICT';tally[st]=(tally[st]||0)+1;const __vd=__rv(x,v,st);const __dr=st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY');const __dl=__dr&&!__fr(x)&&!__vd;
```

### P3-A2-label-AltRereadRecord

Target: main node "Alt Reread Record" — occurrences: 1

OLD:
```js
(st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY')&&!__fr(x)?'DECIDING LINE, pkgDLU, ASK 523: counted in drv_uncured unless the same item is already counted at the send-back or asked at the gate (rr_dlu_skipped)':'RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed')
```
NEW:
```js
(__dl?'DECIDING LINE, pkgDLU, ASK 523: counted in drv_uncured unless the same item is already counted at the send-back or asked at the gate (rr_dlu_skipped)':'RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed'+(__vd?'; NOT COUNTED ('+__vd+')':__dr?'; NOT COUNTED (C2: the changed line carries the first reading\'s own grade)':''))
```

### P3-A2-count-AltRereadRecord

Target: main node "Alt Reread Record" — occurrences: 1

OLD:
```js
if(st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY')&&!__fr(x))DLU.push(
```
NEW:
```js
if(__dl)DLU.push(
```

### P3-A2-helpers-R2AltRereadRecord

Target: child node "R2 Alt Reread Record" — occurrences: 1

OLD:
```js
const B=$('R2 Alt Reread Build').all()
```
NEW:
```js
const __wd=(rule,to,item)=>{const t=String(to==null?'':to).replace(/[*_`]+/g,'').replace(/^\s*RESTATED\s*:\s*/i,'').trim();let m;if(rule==='E-ANS'){m=t.match(/--\s*(MEETS|MISSES|FAILS)\b/);return m?(m[1]==='FAILS'?'MISSES':m[1]):'';}if(rule==='E-COL'||rule==='E-HOLD'){if(/^FORCED\b/.test(t))return 'BROKEN';m=t.match(/^D\d+\s+vs\.?\s+C\d+\b(?:\s*\([^)\n]*\))?[^:\n(]*:\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/);return m?(/BROKEN$/.test(m[1])?'BROKEN':m[1]):'';}if(rule==='E-PREM'){const n=(String(item==null?'':item).match(/(\d+)\s*$/)||[])[1];if(!n)return '';const sg=t.split(/(?=\bPremises?\s+\d)/i).find(s=>new RegExp('^Premises?\\s+(?:\\d+\\s*(?:,|and|&)\\s*)*'+n+'\\b','i').test(s));m=sg&&sg.match(/\b(UNEXHIBITED|CONCEDED|COUNTED|SPARED|NOT VOID|VOID)\b/);return m?(/^(?:UNEXHIBITED|CONCEDED)$/.test(m[1])?'COUNTED':m[1]):'';}if(rule==='E-KEY'){m=t.match(/^KEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN)\b/);return m?m[1]:'';}return '';};
const __rv=(x,v,st)=>{try{if(st!=='DISAGREE')return null;const U=s=>String(s==null?'':s).replace(/[*_`]+/g,'').trim().toUpperCase();const r1=U((String((x&&x.reason)||'').match(/\(right:\s*([A-Za-z ]+?)\)/i)||[])[1]);const r2=U(v&&v.right);if(r1&&r2&&r1!==r2)return 'T1: FIRST READING NOT CONFIRMED';const g=__wd(x.rule,x.to,x.item);if(r1&&r2===r1&&g&&g===r1&&x.rule!=='E-RES')return 'T2: GROUND CHANGED BY THE REPLACEMENT';if((x.rule==='E-RES'||x.rule==='E-KEY')&&String(x.from==null?'':x.from).trim()){const N=s=>String(s==null?'':s).replace(/\\+"/g,'"').replace(/[\u201c\u201d]/g,'"').replace(/[,.;:]+/g,' ').replace(/\s+/g,' ').trim().toLowerCase();const T=N(x.to),F=N(x.from);for(const q0 of String((v&&v.why)||'').matchAll(/["\u201c]([^"\u201d\n]{3,})["\u201d]/g)){const q=N(q0[1]);if(q&&T.includes(q)&&!F.includes(q))return 'T3: NEW DEFECT IN REPLACED TEXT';}}return null;}catch(e){return null;}}; /* Phase 3A (pkgRRV): second-reading checks T1, T2, T3 */
const B=$('R2 Alt Reread Build').all()
```

### P3-A2-checks-R2AltRereadRecord

Target: child node "R2 Alt Reread Record" — occurrences: 1

OLD:
```js
const v=V[String(x.id).toUpperCase()]||null;const st=v?v.v:'NO VERDICT';tally[st]=(tally[st]||0)+1;
```
NEW:
```js
const v=V[String(x.id).toUpperCase()]||null;const st=v?v.v:'NO VERDICT';tally[st]=(tally[st]||0)+1;const __vd=__rv(x,v,st);const __dr=st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY');const __dl=__dr&&!__fr(x)&&!__vd;
```

### P3-A2-label-R2AltRereadRecord

Target: child node "R2 Alt Reread Record" — occurrences: 1

OLD:
```js
(st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY')&&!__fr(x)?'DECIDING LINE, pkgDLU, ASK 523: counted in drv_uncured unless the same item is already counted at the send-back or asked at the gate (rr_dlu_skipped)':'RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed')
```
NEW:
```js
(__dl?'DECIDING LINE, pkgDLU, ASK 523: counted in drv_uncured unless the same item is already counted at the send-back or asked at the gate (rr_dlu_skipped)':'RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed'+(__vd?'; NOT COUNTED ('+__vd+')':__dr?'; NOT COUNTED (C2: the changed line carries the first reading\'s own grade)':''))
```

### P3-A2-count-R2AltRereadRecord

Target: child node "R2 Alt Reread Record" — occurrences: 1

OLD:
```js
if(st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY')&&!__fr(x))DLU.push(
```
NEW:
```js
if(__dl)DLU.push(
```

### P3-B1a-PanelCheck-code

Target: main node "Panel Check" — occurrences: 1

OLD:
```js
const code=(e&&typeof e==='object'&&(e.httpCode||e.status||e.statusCode))||null;
```
NEW:
```js
const code=(e&&typeof e==='object'&&(e.httpCode||e.status||e.statusCode||e.code))||null;
```

### P3-B1b-PanelCheck-timeout

Target: main node "Panel Check" — occurrences: 1

OLD:
```js
const kind=/timeout|timed out|ETIMEDOUT|ECONNABORTED/i.test(m)?'timeout':
```
NEW:
```js
const kind=/timeout|timed out|ETIMEDOUT|ECONNABORTED/i.test(m+' '+(code||''))?'timeout':
```

### P3-B1c-PanelCheck-http_status

Target: main node "Panel Check" — occurrences: 1

OLD:
```js
const st=(j.error&&typeof j.error==='object'&&(j.error.httpCode||j.error.status||j.error.statusCode))||null;
```
NEW:
```js
const st=(()=>{const e=j.error;const rc=(e&&typeof e==='object')?[e.httpCode,e.status,e.statusCode,e.code].find(x=>x!=null&&x!==''):null;const rn=Number(rc);return rc!=null&&Number.isInteger(rn)&&rn>=100&&rn<600?rn:null;})();
```

## Repack verification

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
 "child_changed": true,
 "ok": true
}
```

## File hashes (SHA-256)

| file | sha256 |
|---|---|
| candidate/build_patch3.js | 103b3f2b036d43df1e9fec605a5b9cdd01eecb8d1ee8a15267aa85cc6e1e27ad |
| candidate/patch_phase3.json | b07462cae3f953b2da2caae659731be4b845b0e5d9fb33e3291bc22b7971c194 |
| candidate/wf_main_phase2_3_candidate.json | 8367a068e667c156308a543faee9157897d607777bcabedeb557fdbfe0e9833b |
| candidate/wf_child_phase2_3_candidate.json | 791e386178e215ced8e3564ea9bb44de30d464e121b150861f9b7d467991d70f |
| candidate/wf_main_phase2_3_candidate.report.json | 379ce9d3cbfed562bcdf5b17ac244873e46575925392f684c4b55046494d2248 |
| candidate/shared_library_phase2_3_candidate.js | 4fab894f06dd27bcd31033ff097f05a2e7951d1c9d1584188a8613b78434e355 |
| candidate/shared_library_candidate.js | 4fab894f06dd27bcd31033ff097f05a2e7951d1c9d1584188a8613b78434e355 |
| candidate/revert_phase3.json | 0e382c61570620a9287bfe673e39123e863f6a76fb38f18fb6c0f5c2977fd6f2 |
| candidate/revert_phase2.json | cc7b86d6edbb11702d47d96f9ecd7872a087b9199a5aaf97889e7c5da274a534 |
| candidate/README_phase3.md | 4e73b851614586f2cf63bbc36b499d32a727700a52aba213bf62d708efb74f78 |
| candidate/phase3B_prompt_proposals.md | 4f75183016817b1cb61e25d090cb315fe5009638a12be285c3b4b99927dd134c |
| tools/replay_phase3.js | de0a5f7da1b1f90363ac6816069d17f46f3214c96bac9d6280d284cff33080da |
| tools/make_revert.js | b34a2ecc5b564e1ec08b92c0fc36544add97043a2df667ff7460747f54775f06 |
| tools/export_lib.js | 8139727c508964bbe9c18883572a5e9a625ebbbe05dfb34d085d9eb04d0b60c2 |
| tools/diff_package.js | 81ea251c3be242944cef4c62491bbd89a82c00b839cde33a57bd0c8195624f24 |
| tools/replay_phase2.js | 7c47913c8c39e939ca1f0e588428be98c86840c78a5ef7b6390d60c7639dfa05 |
| tools/repack_lib.js | f899ac571f7ebf7464d2a2b5df96f70108e6eac43ce7c9081396fe9d677d46e5 |
| tools/libcore.js | 6523bed31c34e3f1089793195997b928817d7496d4bb2ce92af63dc79fc78c8a |
| tools/unpack_lib.js | d70a0cc83b7cb1b675f1e028c4cb93aae80e6db5ab602c1eb94993c9456d1030 |
| replay/phase3_replay_report.json | a00347a41aaf2c9fa984f102561e6859b22883d33f12b68f0ec02ba63aa0a1b3 |
| replay/phase3_replay_report.md | c239d54b5e5de865d2cd25d9a3325ab61469db025c7c517ff25113ac543a01f4 |
| replay/phase2_on_phase3_stack.json | 4349492003843a9ad58c063c641e848946fcfd67c18906909752bb6ac7810b5c |
| candidate/patch_phase2.json | e5426378f69603b1904ae65c73d74adf0a0f477084154b4bd8b96674a7231c54 |
| candidate/wf_main_candidate.json | b89cf35d96e44189c93946fdd4224618d0d34626b876585fb00d79aaaddc49fd |
| candidate/wf_child_candidate.json | fac192180c1addfe22d47815b7bcadbe18b655703090e3372fcbb64393cf0f4c |
