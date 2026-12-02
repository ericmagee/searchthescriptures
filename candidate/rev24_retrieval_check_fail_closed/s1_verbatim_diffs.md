# Revision 24 (`REV24-RETRIEVAL-CHECK-FAIL-CLOSED`, `WALL-13799` Part A) Verbatim Diffs

- Base Main: `live_snapshots/wf_main_rev23_readback.json` (`versionId=632aa414-7b55-4a05-a075-6d116e58a43b`, `canon_md5=85458b1c925c210c867b5c0d71cab555`, `canon_bytes=3390534`, `lib_sha16=f574dcd26526e58a`)
- Candidate Main: `candidate/rev24_retrieval_check_fail_closed/wf_main_rev24_candidate.json` (`canon_md5=74e2f10f13615ea602d9c4d7718f0ce6`, `canon_bytes=3390760`, `lib_sha16=f574dcd26526e58a`)
- Live Child: `live_snapshots/wf_child_rev19_readback.json` (`versionId=d070fc9a-5fa1-428f-bfe3-259c2ec5beb7`, `canon_md5=717b8670b45d14556dbb024ede83a48f`, `child_changed=false`)
- Shared Library modified: `false`
- Nodes modified: `Retrieval Check` (`id=72ef2038-c202-44c6-9509-e54f3d11e588`) ONLY
- Guardrail scan on replacement code: `{"emDash":0,"cr":0,"r040":0,"s3":0}`

## `Retrieval Check` (`R24-RC-FAIL-CLOSED`)
Before:
```js
const S=$('Init Seats').first().json;const items=$input.all().map(i=>i.json);const er=items.find(x=>x&&x.error);
let msg=null;if(er){const e=er.error;msg=(e&&(e.message||e.description))?String(e.message||e.description).slice(0,300):JSON.stringify(e).slice(0,300);}
```
After:
```js
const S=$('Init Seats').first().json;const items=$input.all().map(i=>i.json);const er=items.find(x=>x&&(x.error!==undefined||(x.message!==undefined&&x.id===undefined)||(x.code!==undefined&&x.id===undefined)));
let msg=null;if(er){const e=er.error!==undefined?er.error:er;msg=(e&&(e.message||e.description))?((er.error===undefined&&er.code?String(er.code)+': ':'')+String(e.message||e.description)).slice(0,300):String(typeof e==='string'?(e||'empty error'):JSON.stringify(e)).slice(0,300);}
```
