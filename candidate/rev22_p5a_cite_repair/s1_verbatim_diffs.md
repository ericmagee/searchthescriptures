# Revision 22E (`REV22E-P5A-CITE-REPAIR`) Verbatim Diffs

- Base Main: `live_snapshots/wf_main_rev22_bsb_readback.json` (`canon_md5=e8fe943e3b03dd0f543e5286bdbef735`, `canon_bytes=3389033`, `lib_sha16=f574dcd26526e58a`)
- Candidate Main: `candidate/rev22_p5a_cite_repair/wf_main_rev22e_candidate.json` (`canon_md5=e21acc23c253bc89cb70da030fa02c56`, `canon_bytes=3441670`, `lib_sha16=f574dcd26526e58a`)
- Live Child: `live_snapshots/wf_child_rev19_readback.json` (`versionId=d070fc9a-5fa1-428f-bfe3-259c2ec5beb7`, `canon_md5=717b8670b45d14556dbb024ede83a48f`, `child_changed=false`)
- Shared Library modified: `false`
- Added nodes (`9`): `D2 Cite Scan`, `D2 Cited Verses`, `D2 Cite Compare`, `D3 Cite Scan`, `D3 Cited Verses`, `D3 Cite Compare`, `D4 Cite Scan`, `D4 Cited Verses`, `D4 Cite Compare`
- Rewired connections (`3`): `D<n> Extract [0] -> D<n> Cite Scan -> D<n> Cited Verses -> D<n> Cite Compare -> D<n>B Build` for `n = 2, 3, 4` (`D<n> Extract [1] -> Failure Salvage` untouched).
- Guardrail scan on added code: `{"emDash":0,"cr":0,"r040":0,"s3":0}`

## `D2B Build` (`R22E-D2B-PASS`)
Before:
```js
let __lc=null;const pass=(why,c)=>[{json:{run_token:X.run_token,round:'D2B',resend:false,why,bar_check:c||null,lay_check:__lc}}];
```
After:
```js
let __lc=null,__cc5a=null;try{const __x=$('D2 Cite Compare');if(__x&&__x.isExecuted)__cc5a=__x.first().json;}catch(e){__cc5a=null;}const __cn=__cc5a&&Array.isArray(__cc5a.flagged)?__cc5a.flagged.length:0;const __cc5s=__cc5a?{scanned:Number(__cc5a.scanned||0),read_ok:__cc5a.read_ok!==false,flagged:__cn,skip:!!__cc5a.skip}:null;const pass=(why,c)=>[{json:{run_token:X.run_token,round:'D2B',resend:false,why,bar_check:c||null,lay_check:__lc,cite_check:__cc5s}}];
```

## `D2B Build` (`R22E-D2B-GATE`)
Before:
```js
if(!c.applies)return pass('no round text',c);if(c.pass&&!__ln)return pass(c.rebutted.length?'every harvested sentence rebuts the other side (NOT A REQUIREMENT verified)':'no barred move harvested',c);
```
After:
```js
if(!c.applies)return pass('no round text',c);if(c.pass&&!__ln&&!__cn)return pass(c.rebutted.length?'every harvested sentence rebuts the other side (NOT A REQUIREMENT verified)':'no barred move harvested',c);
```

## `D2B Build` (`R22E-D2B-NOTE`)
Before:
```js
const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c)].filter(Boolean).join('\n\n');
```
After:
```js
const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c),__cn?__cc5a.note:''].filter(Boolean).join('\n\n');
```

## `D2B Build` (`R22E-D2B-OUT`)
Before:
```js
why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s)',note,bar_check:c,lay_check:__lc,
```
After:
```js
why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s); '+__cn+' misquoted verse(s)',note,bar_check:c,lay_check:__lc,cite_check:__cc5a,
```

## `D3B Build` (`R22E-D3B-PASS`)
Before:
```js
let __lc=null;const pass=(why,c)=>[{json:{run_token:X.run_token,round:'D3B',resend:false,why,bar_check:c||null,lay_check:__lc}}];
```
After:
```js
let __lc=null,__cc5a=null;try{const __x=$('D3 Cite Compare');if(__x&&__x.isExecuted)__cc5a=__x.first().json;}catch(e){__cc5a=null;}const __cn=__cc5a&&Array.isArray(__cc5a.flagged)?__cc5a.flagged.length:0;const __cc5s=__cc5a?{scanned:Number(__cc5a.scanned||0),read_ok:__cc5a.read_ok!==false,flagged:__cn,skip:!!__cc5a.skip}:null;const pass=(why,c)=>[{json:{run_token:X.run_token,round:'D3B',resend:false,why,bar_check:c||null,lay_check:__lc,cite_check:__cc5s}}];
```

## `D3B Build` (`R22E-D3B-GATE`)
Before:
```js
if(c.pass&&!__ln&&(!__pn||!__plyResend))return pass(
```
After:
```js
if(c.pass&&!__ln&&!__cn&&(!__pn||!__plyResend))return pass(
```

## `D3B Build` (`R22E-D3B-NOTE`)
Before:
```js
const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c),(__pn&&__plyResend)?PLY.note(__ply.items):''].filter(Boolean).join('\n\n');
```
After:
```js
const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c),(__pn&&__plyResend)?PLY.note(__ply.items):'',__cn?__cc5a.note:''].filter(Boolean).join('\n\n');
```

## `D3B Build` (`R22E-D3B-OUT`)
Before:
```js
why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s); '+__pn+' pressed verse(s) short of their layers',press_layers:__ply,note,bar_check:c,lay_check:__lc,
```
After:
```js
why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s); '+__pn+' pressed verse(s) short of their layers; '+__cn+' misquoted verse(s)',press_layers:__ply,note,bar_check:c,lay_check:__lc,cite_check:__cc5a,
```

## `D4B Build` (`R22E-D4B-PASS`)
Before:
```js
let __lc=null;const pass=(why,c)=>[{json:{run_token:X.run_token,round:'D4B',resend:false,why,bar_check:c||null,lay_check:__lc}}];
```
After:
```js
let __lc=null,__cc5a=null;try{const __x=$('D4 Cite Compare');if(__x&&__x.isExecuted)__cc5a=__x.first().json;}catch(e){__cc5a=null;}const __cn=__cc5a&&Array.isArray(__cc5a.flagged)?__cc5a.flagged.length:0;const __cc5s=__cc5a?{scanned:Number(__cc5a.scanned||0),read_ok:__cc5a.read_ok!==false,flagged:__cn,skip:!!__cc5a.skip}:null;const pass=(why,c)=>[{json:{run_token:X.run_token,round:'D4B',resend:false,why,bar_check:c||null,lay_check:__lc,cite_check:__cc5s}}];
```

## `D4B Build` (`R22E-D4B-GATE`)
Before:
```js
if(c.pass&&!__ln&&!__un.length&&(!__pn||!__plyResend))return pass(
```
After:
```js
if(c.pass&&!__ln&&!__un.length&&!__cn&&(!__pn||!__plyResend))return pass(
```

## `D4B Build` (`R22E-D4B-NOTE`)
Before:
```js
(__pn&&__plyResend)?PLY.note(__ply.items):''].filter(Boolean).join('\n\n');
```
After:
```js
(__pn&&__plyResend)?PLY.note(__ply.items):'',__cn?__cc5a.note:''].filter(Boolean).join('\n\n');
```

## `D4B Build` (`R22E-D4B-OUT`)
Before:
```js
why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s); '+__un.length+' pressed verse(s) with no ANSWER line; '+__pn+' pressed verse(s) short of their layers',press_open:__un,press_layers:__ply,note,bar_check:c,lay_check:__lc,
```
After:
```js
why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s); '+__un.length+' pressed verse(s) with no ANSWER line; '+__pn+' pressed verse(s) short of their layers; '+__cn+' misquoted verse(s)',press_open:__un,press_layers:__ply,note,bar_check:c,lay_check:__lc,cite_check:__cc5a,
```

## `Build Save Body` (`R22E-BSB-P5A-AUDIT`)
Before:
```js
const RN=FF.length?FF.join(' '):null;
```
After:
```js
try{const __P5=[];for(const nm of ['D2B Build','D3B Build','D4B Build']){try{const nd=$(nm);if(nd&&nd.isExecuted){const j=nd.first().json||{};const ck=j.cite_check;if(ck){const fc=Array.isArray(ck.flagged)?ck.flagged.length:Number(ck.flagged||0);__P5.push(nm.slice(0,2)+': '+(ck.skip?'skip':'scanned='+(ck.scanned||0)+' read_ok='+(ck.read_ok!==false)+' flagged='+fc)+(j.resend&&fc>0?' (repaired)':' (pass)'));}}}catch(e){}}if(__P5.length)FF.push('[AUDIT: P5a CITE REPAIR (record-only) -- '+__P5.join('; ')+']');}catch(e){}
const RN=FF.length?FF.join(' '):null;
```
