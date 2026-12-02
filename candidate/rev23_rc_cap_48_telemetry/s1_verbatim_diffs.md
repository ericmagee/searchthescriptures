# Revision 23 (`REV23-RC-CAP-48-TELEMETRY`, `WALL-13788` Part B) Verbatim Diffs

- Base Main: `live_snapshots/wf_main_rev22_bsb_readback.json` (`versionId=efde2e31-07b5-4e6a-b214-d98f3e5a0c15`, `canon_md5=e8fe943e3b03dd0f543e5286bdbef735`, `canon_bytes=3389033`, `lib_sha16=f574dcd26526e58a`)
- Candidate Main: `candidate/rev23_rc_cap_48_telemetry/wf_main_rev23_candidate.json` (`canon_md5=85458b1c925c210c867b5c0d71cab555`, `canon_bytes=3390534`, `lib_sha16=f574dcd26526e58a`)
- Live Child: `live_snapshots/wf_child_rev19_readback.json` (`versionId=d070fc9a-5fa1-428f-bfe3-259c2ec5beb7`, `canon_md5=717b8670b45d14556dbb024ede83a48f`, `child_changed=false`)
- Shared Library modified: `false`
- Guardrail scan on added code: `{"emDash":0,"cr":0,"r040":0,"s3":0}`

## `Init with Guards` (`R23-INIT-CAP48`)
Before:
```js
let rcRaw=[];try{rcRaw=$('Retrieve Held Conclusions').all().map(i=>i.json).filter(x=>x&&x.id!==undefined);}catch(e){rcRaw=[];}
const rcSeen=new Set();const rc=[];for(const x of rcRaw){const k=String(x.status)+'#'+String(x.id);if(!rcSeen.has(k)&&rc.length<40){rcSeen.add(k);rc.push(x);}}
const rcLab=x=>((x.kind==='SIGHT'||String(x.status).indexOf('SIGHT/')===0)?('S-'+x.id):('#'+x.id));const labels=rc.map(rcLab);
```
After:
```js
const rcLab=x=>((x.kind==='SIGHT'||String(x.status).indexOf('SIGHT/')===0)?('S-'+x.id):('#'+x.id));
let rcRaw=[];let rc_rpc_error=null;try{const __all=$('Retrieve Held Conclusions').all().map(i=>i.json);const __err=__all.find(x=>x&&(x.error!==undefined||(x.message!==undefined&&x.id===undefined)||(x.code!==undefined&&x.id===undefined)));if(__err)rc_rpc_error=String(typeof __err.error==='object'&&__err.error?(__err.error.message||JSON.stringify(__err.error)):(__err.error||__err.message||__err.code||'rpc error')).replace(/[\[\]\r\n]+/g,' ').slice(0,200);rcRaw=__all.filter(x=>x&&x.id!==undefined);}catch(e){rcRaw=[];rc_rpc_error=String(e&&e.message||e).replace(/[\[\]\r\n]+/g,' ').slice(0,200);}
const RC_CAP=48;const rcSeen=new Set();const rc=[];const rc_dropped_labels=[];let rc_raw_count=0;for(const x of rcRaw){const k=String(x.status)+'#'+String(x.id);if(rcSeen.has(k))continue;rcSeen.add(k);rc_raw_count++;if(rc.length<RC_CAP)rc.push(x);else rc_dropped_labels.push(rcLab(x));}
const labels=rc.map(rcLab);
```

## `Init with Guards` (`R23-INIT-CUSTOMDATA`)
Before:
```js
$execution.customData.set('rc_count',String(rc.length));$execution.customData.set('rc_linked_count',String(rcLinked.length));
```
After:
```js
$execution.customData.set('rc_count',String(rc.length));$execution.customData.set('rc_raw_count',String(rc_raw_count));$execution.customData.set('rc_linked_count',String(rcLinked.length));
```

## `Init with Guards` (`R23-INIT-OUTPUT`)
Before:
```js
rc_labels:labels,rc_linked:rcLinked,
```
After:
```js
rc_labels:labels,rc_linked:rcLinked,rc_count:rc.length,rc_raw_count,rc_dropped_labels,rc_rpc_error,
```

## `Build Save Body` (`R23-BSB-AUDIT`)
Before:
```js
const RN=FF.length?FF.join(' '):null;
```
After:
```js
try{const __ig=$('Init with Guards').first().json||{};const __rcN=Number(__ig.rc_count!=null?__ig.rc_count:((__ig.rc_labels||[]).length));const __rcR=Number(__ig.rc_raw_count!=null?__ig.rc_raw_count:__rcN);const __rcD=Array.isArray(__ig.rc_dropped_labels)?__ig.rc_dropped_labels:[];const __rcE=__ig.rc_rpc_error?String(__ig.rc_rpc_error).replace(/[\[\]\r\n]+/g,' ').slice(0,200):null;if(__rcR>__rcN)FF.push('[AUDIT: HELD RECORD CAP (record-only) -- RAW: '+__rcR+'; KEPT: '+__rcN+'; DROPPED ('+__rcD.length+'): '+(__rcD.length?__rcD.join(', '):'none')+']');if(__rcE||__rcR===0)FF.push('[AUDIT: HELD RECORD EMPTY/ERROR (record-only) -- '+(__rcE?'RPC ERROR: '+__rcE:'0 ROWS RETURNED (fought without held record)')+'; RAW: '+__rcR+'; KEPT: '+__rcN+']');}catch(e){}
const RN=FF.length?FF.join(' '):null;
```
