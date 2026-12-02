# Revision 22E (`REV22E-P5A-CITE-REPAIR`) Verbatim Diffs

- Base Main: `candidate/rev22_oracle_prompts/wf_main_rev22b_candidate.json` (`canon_md5=48adb97d74a9153edc4659b765c61a87`, `canon_bytes=3388275`, `lib_sha16=f574dcd26526e58a`)
- Candidate Main: `candidate/rev22_p5a_cite_repair/wf_main_rev22e_candidate.json` (`canon_md5=854ed9c5c3559d2b5fcb4ffcbe1c9124`, `canon_bytes=3439980`, `lib_sha16=f574dcd26526e58a`)
- Live Child: `live_snapshots/wf_child_rev19_readback.json` (`versionId=d070fc9a-5fa1-428f-bfe3-259c2ec5beb7`, `canon_md5=717b8670b45d14556dbb024ede83a48f`, `child_changed=false`)
- Shared Library modified: `false`
- Added nodes (`9`): `D2 Cite Scan`, `D2 Cited Verses`, `D2 Cite Compare`, `D3 Cite Scan`, `D3 Cited Verses`, `D3 Cite Compare`, `D4 Cite Scan`, `D4 Cited Verses`, `D4 Cite Compare`
- Rewired connections (`3`): `D<n> Extract [0] -> D<n> Cite Scan -> D<n> Cited Verses -> D<n> Cite Compare -> D<n>B Build` for `n = 2, 3, 4` (`D<n> Extract [1] -> Failure Salvage` untouched).
- Guardrail scan on added code: `{"emDash":0,"cr":0,"r040":0,"s3":0}`

## `D2B Build` (`R22E-D2B-GATE`)
Before:
```js
if(!c.applies)return pass('no round text',c);if(c.pass&&!__ln)return pass(c.rebutted.length?'every harvested sentence rebuts the other side (NOT A REQUIREMENT verified)':'no barred move harvested',c);
```
After:
```js
let __cc5a=null;try{const __x=$('D2 Cite Compare');if(__x&&__x.isExecuted)__cc5a=__x.first().json;}catch(e){__cc5a=null;}const __cn=__cc5a&&Array.isArray(__cc5a.flagged)?__cc5a.flagged.length:0;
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

## `D3B Build` (`R22E-D3B-GATE`)
Before:
```js
if(c.pass&&!__ln&&(!__pn||!__plyResend))return pass(
```
After:
```js
let __cc5a=null;try{const __x=$('D3 Cite Compare');if(__x&&__x.isExecuted)__cc5a=__x.first().json;}catch(e){__cc5a=null;}const __cn=__cc5a&&Array.isArray(__cc5a.flagged)?__cc5a.flagged.length:0;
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

## `D4B Build` (`R22E-D4B-GATE`)
Before:
```js
if(c.pass&&!__ln&&!__un.length&&(!__pn||!__plyResend))return pass(
```
After:
```js
let __cc5a=null;try{const __x=$('D4 Cite Compare');if(__x&&__x.isExecuted)__cc5a=__x.first().json;}catch(e){__cc5a=null;}const __cn=__cc5a&&Array.isArray(__cc5a.flagged)?__cc5a.flagged.length:0;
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
