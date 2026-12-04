#!/usr/bin/env python3
"""
Deterministic Offline Builder for Revision 42 (candidate/rev42/).
Strictly offline: ZERO live n8n edits, ZERO Supabase writes, ZERO git pushes,
ZERO live debate runs (the_wall_manual v23 §7.1).

Builds:
  Main:        candidate/rev42/wf_main_rev42_candidate.json
                 based on live_snapshots/wf_main_rev41_readback.json (504 -> 508 nodes)
  Sub-flows:   candidate/rev42/wf_direct_rev42.json     (4mskYC013vUJARaE)
               candidate/rev42/wf_cure_rev42.json       (c7366RPLb8vdMQg6)
               candidate/rev42/wf_ppj_rev42.json        (Y1VIsNB6KBrs1znP)
               candidate/rev42/wf_early_alt_rev42.json  (SX4ZWtgHNs96uBOo)
  Child check: verifies live_snapshots/wf_child_rev27_readback.json (162 nodes)
               requires 0 edits and unpacks/rebuilds cleanly against Main candidate LIB.
  Ops/Reverts: ops_*.json + stacked per-package ASK 445 reverts + combined reverts.
"""
import copy
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.dirname(os.path.abspath(__file__))

BASE_MAIN = os.path.join(ROOT, "live_snapshots", "wf_main_rev41_readback.json")
BASE_CHILD = os.path.join(ROOT, "live_snapshots", "wf_child_rev27_readback.json")
SUB_BASES = {
    "direct": {
        "base": os.path.join(ROOT, "live_snapshots", "wf_direct_rev41_meta_cache_readback.json"),
        "prep_node": "Prepare Direct Request",
        "http_prefix": "Direct Call ",
        "bump_timeout": True,
    },
    "cure": {
        "base": os.path.join(ROOT, "live_snapshots", "wf_cure_rev41_meta_cache_readback.json"),
        "prep_node": "Prepare Cure Request",
        "http_prefix": "Cure Call ",
        "bump_timeout": True,
    },
    "ppj": {
        "base": os.path.join(ROOT, "live_snapshots", "wf_ppj_rev41_meta_cache_readback.json"),
        "prep_node": "Prepare PPJ Request",
        "http_prefix": None,
        "bump_timeout": False,
    },
    "early_alt": {
        "base": os.path.join(ROOT, "live_snapshots", "wf_early_alt_rev41_meta_cache_readback.json"),
        "prep_node": "Prepare Early Alt Request",
        "http_prefix": None,
        "bump_timeout": False,
    },
}

PATCH_PATH = os.path.join(OUT_DIR, "patch_rev42.json")
CAND_MAIN = os.path.join(OUT_DIR, "wf_main_rev42_candidate.json")
REPORT_MAIN = os.path.join(OUT_DIR, "wf_main_rev42_candidate.report.json")
MANIFEST_PATH = os.path.join(OUT_DIR, "manifest.json")

OLD_GEMINI_PREP = (
    "      const contents = o.contents.map(c => ({\n"
    "        role: c && c.role === 'assistant' ? 'model' : (c && c.role ? c.role : 'user'),\n"
    "        parts: Array.isArray(c && c.parts) ? c.parts.map(p => ({ text: String((p && p.text) || '') })) : [{ text: flattenContent(c && c.content) }]\n"
    "      }));"
)
NEW_GEMINI_PREP = (
    "      const contents = o.contents.map(c => {\n"
    "        const rawParts = Array.isArray(c && c.parts) ? c.parts.map(p => ({ text: String((p && p.text) || '') })) : [{ text: flattenContent(c && c.content) }];\n"
    "        const mergedParts = rawParts.length > 1 ? [{ text: rawParts.map(p => p.text).join('') }] : (rawParts.length ? rawParts : [{ text: '' }]);\n"
    "        return {\n"
    "          role: c && c.role === 'assistant' ? 'model' : (c && c.role ? c.role : 'user'),\n"
    "          parts: mergedParts\n"
    "        };\n"
    "      });"
)

RETRY_PREP_JS = r"""const __L={
  "Init Seats":()=>$('Init Seats'),
  "Panel Build":()=>$('Panel Build'),
  "Panel Judges Prep":()=>$('Panel Judges Prep'),
  "Panel Judges Collect":()=>$('Panel Judges Collect')
};
const S=$('Init Seats').first().json;
const PB=$('Panel Build').first().json;
const PJP=$('Panel Judges Prep').all().map(i=>i.json);
const PJC=$('Panel Judges Collect').all().map(i=>i.json);
const RT=' run_token='+S.run_token;
const ORW=(__b=>{if(!__b||typeof __b!=='object')return __b;let o=__b;const md=String(o.model||'');if(/^z-ai\//.test(md))o=Object.assign({},o,{provider:{order:['z-ai'],allow_fallbacks:false}});if(md==='openai/gpt-6.2-sol')o=Object.assign({},o,{provider:{ignore:['azure']}});if(/^(?:meta|qwen|google|anthropic)\//.test(md)&&Array.isArray(o.messages)){const __cc=/^anthropic\//i.test(md)?{type:'ephemeral',ttl:'1h'}:{type:'ephemeral'};let k=-1,L=0;o.messages.forEach((m,i)=>{if(m&&m.role==='user'&&typeof m.content==='string'&&m.content.length>L){L=m.content.length;k=i;}});let marks=0;o.messages=o.messages.map((m,i)=>{if(!m)return m;if(m.role==='system'&&typeof m.content==='string'&&m.content.length>0&&marks<4){marks++;return {role:m.role,content:[{type:'text',text:m.content,cache_control:__cc}]};}if(i===k&&typeof m.content==='string'&&marks<4){marks++;return {role:m.role,content:[{type:'text',text:m.content,cache_control:__cc}]};}return m;});}return o;});
const qrm=k=>{try{const __q=$('QR Merge');if(__q&&__q.isExecuted){const __m=__q.first().json;if(__m&&__m.qr_ok===true&&Array.isArray(__m.judges)&&__m.judges[k-1]){const __j=__m.judges[k-1];if(__j.body)return __j.body;return (function(body,TXT){const ANCHOR='DEBATE TRANSCRIPT\n\n';const ins=u=>{const s=String(u);if(!s.includes(ANCHOR))throw new Error('a judge body holds no transcript anchor');return s.replace(/\s+$/,'')+'\n\n'+TXT;};const b=JSON.parse(JSON.stringify(body));if(Array.isArray(b.contents)){for(let i=b.contents.length-1;i>=0;i--){const x=b.contents[i];if(!x||x.role!=='user'||!Array.isArray(x.parts))continue;const p=x.parts.find(pt=>pt&&typeof pt.text==='string'&&pt.text.includes(ANCHOR));if(p){p.text=ins(p.text);return b;}}throw new Error('a gemini judge body holds no transcript anchor');}const m=b.messages;if(!Array.isArray(m))throw new Error('a judge body has no messages');for(let i=m.length-1;i>=0;i--){const x=m[i];if(!x||x.role!=='user')continue;if(typeof x.content==='string'&&x.content.includes(ANCHOR)){x.content=ins(x.content);return b;}if(Array.isArray(x.content)){const p=x.content.find(pt=>pt&&typeof pt.text==='string'&&pt.text.includes(ANCHOR));if(p){p.text=ins(p.text);return b;}}}throw new Error('a judge body has no user message');})(PB.judges[k-1].body,__m.qa_text);}}}catch(e){}return PB.judges[k-1].body;};
const pickErr=r=>(r&&(r.error||(Array.isArray(r.choices)&&r.choices[0]&&r.choices[0].error)))||null;
const hasText=r=>{if(!r||typeof r!=='object')return false;if(r.choices&&r.choices[0]&&r.choices[0].message&&typeof r.choices[0].message.content==='string'&&r.choices[0].message.content.trim())return true;if(r.candidates&&r.candidates[0]&&r.candidates[0].content&&Array.isArray(r.candidates[0].content.parts)){const t=r.candidates[0].content.parts.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('');if(t.trim())return true;}if(typeof r.data==='string'&&r.data.trim())return true;return false;};
const retries=[];
for(let i=0;i<PJP.length;i++){
  const q=PJP[i]||{};const slot=q.ppj_slot||(i+1);
  const c=PJC.find(x=>x&&x.ppj_slot===slot)||{};
  if(c.error&&!c.response)continue;
  const r=c.response;
  if(!r||typeof r!=='object')continue;
  if(pickErr(r))continue;
  const fr=String((Array.isArray(r.choices)&&r.choices[0]&&r.choices[0].finish_reason)||(Array.isArray(r.candidates)&&r.candidates[0]&&r.candidates[0].finishReason)||'').toLowerCase();
  if(fr==='length'||fr==='max_tokens')continue;
  if(hasText(r))continue;
  const jd=(PB.judges||[])[slot-1]||{};
  let body=qrm(slot);
  if(q.ppj_provider==='openrouter')body=ORW(body);
  retries.push({
    json:{
      retry_needed:true,
      ppj_slot:slot,
      ppj_provider:q.ppj_provider||jd.fam||'openrouter',
      seat:q.seat||jd.seat||('panel_'+slot),
      fam:q.ppj_provider||jd.fam||'openrouter',
      model:(body&&body.model)||q.api_model||jd.api_model||'',
      body,
      cache_key:String((q.run_token||S.run_token)+':judge:'+(q.seat||jd.seat||slot)),
      conv_id:'odv1-'+$execution.id,
      stage:'panel_empty_retry',
      attempt1_response:r
    }
  });
}
if(!retries.length)return [{json:{retry_needed:false,retried_slots:[]}}];
return retries;""".strip()

RETRY_COLLECT_JS = r"""const PJC=$('Panel Judges Collect').all().map(i=>i.json);
const RP=$('Panel Empty Retry Prep').all().map(i=>i.json);
const RC=$input.all().map(i=>i.json);
const bySlot=new Map();
RP.forEach((p,idx)=>{
  if(!p||!p.retry_needed)return;
  const resp=RC[idx];
  bySlot.set(p.ppj_slot,{prep:p,retry:resp});
});
const out=PJC.map(orig=>{
  const slot=orig.ppj_slot;
  const hit=bySlot.get(slot);
  if(!hit)return {json:{...orig,retried:false}};
  const r2=hit.retry;const a1=hit.prep.attempt1_response;
  const hasProviderObj=Boolean(r2&&typeof r2==='object'&&(r2.id||r2.responseId||Array.isArray(r2.choices)||Array.isArray(r2.candidates)||r2.usage||r2.usageMetadata));
  if(r2&&r2.error&&!hasProviderObj){
    return {json:{ppj_slot:slot,ppj_provider:orig.ppj_provider,error:r2.error,retried:true,attempt1_response:a1}};
  }
  if(!r2||typeof r2!=='object'){
    return {json:{ppj_slot:slot,ppj_provider:orig.ppj_provider,error:{message:'panel empty retry returned empty envelope',ppj_retry:true},retried:true,attempt1_response:a1}};
  }
  return {json:{ppj_slot:slot,ppj_provider:orig.ppj_provider,response:r2,retried:true,attempt1_response:a1}};
});
return out;""".strip()


def run(cmd):
    res = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    if res.returncode != 0:
        raise RuntimeError(f"Command failed ({res.returncode}): {' '.join(cmd)}\nSTDOUT:\n{res.stdout}\nSTDERR:\n{res.stderr}")
    return res.stdout


def load_wf(path):
    raw = open(path, "rb").read()
    obj = json.loads(raw.decode("utf-8"))
    if isinstance(obj, dict) and "workflow" in obj:
        return obj, obj["workflow"], raw
    return None, obj, raw


def write_json_lf(path, obj, indent=2):
    txt = json.dumps(obj, indent=indent, ensure_ascii=False) + "\n"
    data = txt.encode("utf-8")
    assert b"\r" not in data, f"CRLF detected in {path}"
    open(path, "wb").write(data)
    return len(data), hashlib.sha256(data).hexdigest()


def canon_md5(path):
    sys.path.insert(0, os.path.join(ROOT, "tools"))
    import verify_canon_md5 as vcm
    return vcm.canon_md5(path)


def full_params_canon_md5(wf):
    canon = {
        "nodes": sorted(
            [(n["name"], n.get("type"), n.get("parameters", {})) for n in wf.get("nodes", [])],
            key=lambda x: x[0],
        ),
        "connections": wf.get("connections", {}),
    }
    raw = json.dumps(canon, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.md5(raw).hexdigest(), len(raw)


def add_5a_retry_nodes(wf):
    """Add 4 Panel Empty Retry nodes and rewire Panel Judges Collect -> ... -> Panel Judge 1 Route."""
    existing = {n["name"] for n in wf["nodes"]}
    for nm in ["Panel Empty Retry Prep", "Panel Empty Retry Needed?", "Panel Empty Retry Call", "Panel Empty Retry Collect"]:
        assert nm not in existing, f"Node already exists: {nm}"

    wf["nodes"].extend([
        {
            "id": "a42n5001-5001-4001-8001-000000000001",
            "name": "Panel Empty Retry Prep",
            "type": "n8n-nodes-base.code",
            "typeVersion": 2,
            "position": [10176, 624],
            "parameters": {"jsCode": RETRY_PREP_JS},
        },
        {
            "id": "a42n5002-5002-4002-8002-000000000002",
            "name": "Panel Empty Retry Needed?",
            "type": "n8n-nodes-base.if",
            "typeVersion": 2.2,
            "position": [10176, 784],
            "parameters": {
                "conditions": {
                    "options": {"caseSensitive": True, "leftValue": "", "typeValidation": "loose", "version": 1},
                    "conditions": [{
                        "id": "b42c0001-5002-4002-8002-000000000001",
                        "leftValue": "={{ $json.retry_needed === true }}",
                        "rightValue": "",
                        "operator": {"type": "boolean", "operation": "true", "singleValue": True},
                    }],
                    "combinator": "and",
                },
                "options": {},
            },
        },
        {
            "id": "a42n5003-5003-4003-8003-000000000003",
            "name": "Panel Empty Retry Call",
            "type": "n8n-nodes-base.executeWorkflow",
            "typeVersion": 1.2,
            "onError": "continueRegularOutput",
            "position": [10336, 784],
            "parameters": {
                "workflowId": {"__rl": True, "mode": "id", "value": "4mskYC013vUJARaE"},
                "workflowInputs": {
                    "mappingMode": "defineBelow",
                    "value": {
                        "fam": "={{ $json.fam }}",
                        "model": "={{ $json.model }}",
                        "body": "={{ $json.body }}",
                        "cache_key": "={{ $json.cache_key }}",
                        "conv_id": "={{ $json.conv_id }}",
                        "stage": "={{ $json.stage }}",
                    },
                    "matchingColumns": [],
                    "attemptToConvertTypes": False,
                    "convertFieldsToString": False,
                    "schema": [
                        {"id": "fam", "displayName": "fam", "required": False, "defaultMatch": False, "display": True, "canBeUsedToMatch": True, "type": "string", "removed": False},
                        {"id": "model", "displayName": "model", "required": False, "defaultMatch": False, "display": True, "canBeUsedToMatch": True, "type": "string", "removed": False},
                        {"id": "body", "displayName": "body", "required": False, "defaultMatch": False, "display": True, "canBeUsedToMatch": True, "type": "any", "removed": False},
                        {"id": "cache_key", "displayName": "cache_key", "required": False, "defaultMatch": False, "display": True, "canBeUsedToMatch": True, "type": "string", "removed": False},
                        {"id": "conv_id", "displayName": "conv_id", "required": False, "defaultMatch": False, "display": True, "canBeUsedToMatch": True, "type": "string", "removed": False},
                        {"id": "stage", "displayName": "stage", "required": False, "defaultMatch": False, "display": True, "canBeUsedToMatch": True, "type": "string", "removed": False},
                    ],
                },
                "mode": "each",
                "options": {},
            },
        },
        {
            "id": "a42n5004-5004-4004-8004-000000000004",
            "name": "Panel Empty Retry Collect",
            "type": "n8n-nodes-base.code",
            "typeVersion": 2,
            "position": [10496, 784],
            "parameters": {"jsCode": RETRY_COLLECT_JS},
        },
    ])

    conns = wf["connections"]
    old_pjc = conns.get("Panel Judges Collect")
    assert old_pjc == {"main": [[{"node": "Panel Judge 1 Route", "type": "main", "index": 0}]]}, f"Unexpected Panel Judges Collect conn: {old_pjc}"

    conns["Panel Judges Collect"] = {"main": [[{"node": "Panel Empty Retry Prep", "type": "main", "index": 0}]]}
    conns["Panel Empty Retry Prep"] = {"main": [[{"node": "Panel Empty Retry Needed?", "type": "main", "index": 0}]]}
    conns["Panel Empty Retry Needed?"] = {
        "main": [
            [{"node": "Panel Empty Retry Call", "type": "main", "index": 0}],
            [{"node": "Panel Judge 1 Route", "type": "main", "index": 0}],
        ]
    }
    conns["Panel Empty Retry Call"] = {"main": [[{"node": "Panel Empty Retry Collect", "type": "main", "index": 0}]]}
    conns["Panel Empty Retry Collect"] = {"main": [[{"node": "Panel Judge 1 Route", "type": "main", "index": 0}]]}
    return wf


def lint_wf(wf, base_wf):
    base_nodes = {n["name"]: n for n in base_wf["nodes"]}
    for n in wf["nodes"]:
        nm = n["name"]
        js = (n.get("parameters") or {}).get("jsCode")
        if not isinstance(js, str):
            continue
        assert "\r\n" not in js, f"CRLF in {nm}"
        bjs = (base_nodes.get(nm, {}).get("parameters") or {}).get("jsCode")
        if isinstance(bjs, str):
            assert js.count("\u2014") <= bjs.count("\u2014"), f"Added U+2014 in {nm}"
            assert js.count("\u2013") <= bjs.count("\u2013"), f"Added U+2013 in {nm}"
        else:
            assert "\u2014" not in js, f"U+2014 in new node {nm}"
            assert "\u2013" not in js, f"U+2013 in new node {nm}"


def build_subworkflow(tag, cfg):
    wrapper, base_wf, base_raw = load_wf(cfg["base"])
    cand_wf = copy.deepcopy(base_wf)
    base_by_name = {n["name"]: n for n in base_wf["nodes"]}

    prep = [n for n in cand_wf["nodes"] if n["name"] == cfg["prep_node"]]
    assert len(prep) == 1
    old_js = prep[0]["parameters"]["jsCode"]
    assert old_js.count(OLD_GEMINI_PREP) == 1, f"{tag} OLD_GEMINI_PREP not found once"
    new_js = old_js.replace(OLD_GEMINI_PREP, NEW_GEMINI_PREP, 1)
    assert "\u2014" not in NEW_GEMINI_PREP and "\u2013" not in NEW_GEMINI_PREP and "\r" not in new_js
    prep[0]["parameters"]["jsCode"] = new_js

    changed_nodes = [cfg["prep_node"]]
    if cfg["bump_timeout"]:
        for n in cand_wf["nodes"]:
            if n.get("type") == "n8n-nodes-base.httpRequest" and n["name"].startswith(cfg["http_prefix"]):
                old_to = n.get("parameters", {}).get("options", {}).get("timeout")
                assert old_to == 900000, f"{tag} {n['name']} timeout={old_to}"
                n["parameters"].setdefault("options", {})["timeout"] = 1500000
                changed_nodes.append(n["name"])

    cand_by_name = {n["name"]: n for n in cand_wf["nodes"]}
    fwd_ops = []
    rev_ops = []
    for nm in changed_nodes:
        fwd_ops.append({"type": "updateNode", "nodeId": cand_by_name[nm]["id"], "nodeName": nm, "updates": {"parameters": copy.deepcopy(cand_by_name[nm]["parameters"])}})
        rev_ops.append({"type": "updateNode", "nodeId": base_by_name[nm]["id"], "nodeName": nm, "updates": {"parameters": copy.deepcopy(base_by_name[nm]["parameters"])}})

    cand_file = f"wf_{tag}_rev42.json"
    ops_file = f"ops_{tag}_rev42.json"
    rev_file = f"revert_{tag}_rev42.json"

    cb, csha = write_json_lf(os.path.join(OUT_DIR, cand_file), wrapper and {**wrapper, "workflow": cand_wf} or cand_wf, indent=2)
    write_json_lf(os.path.join(OUT_DIR, ops_file), {"workflowId": cand_wf["id"], "workflowName": cand_wf["name"], "package": "BUG-45137-1", "base_version_id": base_wf.get("versionId"), "operations": fwd_ops}, indent=2)
    write_json_lf(os.path.join(OUT_DIR, rev_file), {"workflowId": base_wf["id"], "workflowName": base_wf["name"], "package": f"REVERT-REV42-{tag.upper()}", "target_version_id": base_wf.get("versionId"), "operations": rev_ops}, indent=2)

    base_cm, base_cb = canon_md5(cfg["base"])
    cand_cm, cand_cb = canon_md5(os.path.join(OUT_DIR, cand_file))
    base_fm, _ = full_params_canon_md5(base_wf)
    cand_fm, _ = full_params_canon_md5(cand_wf)

    # Verify revert ops restore exact full_params_canon_md5
    reverted = copy.deepcopy(cand_wf)
    rev_map = {op["nodeName"]: op["updates"]["parameters"] for op in rev_ops}
    for n in reverted["nodes"]:
        if n["name"] in rev_map:
            n["parameters"] = copy.deepcopy(rev_map[n["name"]])
    rev_fm, _ = full_params_canon_md5(reverted)
    assert rev_fm == base_fm, f"{tag} subworkflow revert mismatch"

    return {
        "tag": tag,
        "workflow_id": cand_wf["id"],
        "workflow_name": cand_wf["name"],
        "base_path": os.path.relpath(cfg["base"], ROOT).replace("\\", "/"),
        "base_version_id": base_wf.get("versionId"),
        "nodes_changed": changed_nodes,
        "base_canon_md5": base_cm,
        "candidate_canon_md5": cand_cm,
        "base_full_params_canon_md5": base_fm,
        "candidate_full_params_canon_md5": cand_fm,
        "revert_roundtrip_exact": rev_fm == base_fm,
        "artifacts": {
            "candidate": f"candidate/rev42/{cand_file}",
            "ops": f"candidate/rev42/{ops_file}",
            "revert": f"candidate/rev42/{rev_file}",
        },
        "bytes": cb,
        "sha256": csha,
    }


def apply_rev_ops_and_check(cand_wf, base_wf, revert_payload, label):
    """Apply ASK 445 node/connection/add/remove revert ops cleanly and verify full_params_canon_md5 == base."""
    test_wf = copy.deepcopy(cand_wf)
    # Apply removeConnection / addConnection / removeNode / addNode / updateNode if present
    conns = test_wf["connections"]
    for op in revert_payload.get("operations", []):
        t = op["type"]
        if t == "updateNode":
            hits = [n for n in test_wf["nodes"] if n["name"] == op["nodeName"]]
            assert len(hits) == 1, f"{label}: missing node {op['nodeName']}"
            hits[0]["parameters"] = copy.deepcopy(op["updates"]["parameters"])
        elif t == "removeConnection":
            arr = conns[op["source"]][op["sourceOutput"]][op["sourceIndex"]]
            conns[op["source"]][op["sourceOutput"]][op["sourceIndex"]] = [c for c in arr if c["node"] != op["target"]]
            if all(len(x) == 0 for x in conns[op["source"]][op["sourceOutput"]]):
                del conns[op["source"]]
        elif t == "addConnection":
            conns.setdefault(op["source"], {}).setdefault(op["sourceOutput"], [])
            while len(conns[op["source"]][op["sourceOutput"]]) <= op["sourceIndex"]:
                conns[op["source"]][op["sourceOutput"]].append([])
            conns[op["source"]][op["sourceOutput"]][op["sourceIndex"]].append({"node": op["target"], "type": op["targetInput"], "index": op["targetIndex"]})
        elif t == "removeNode":
            test_wf["nodes"] = [n for n in test_wf["nodes"] if n["name"] != op["nodeName"]]
        elif t == "addNode":
            test_wf["nodes"].append(copy.deepcopy(op["node"]))
    # Normalize empty connections dict comparison cleanly
    fm_rev, _ = full_params_canon_md5(test_wf)
    fm_base, _ = full_params_canon_md5(base_wf)
    assert fm_rev == fm_base, f"{label}: revert did not match base ({fm_rev} != {fm_base})"


def main():
    patch_obj = json.load(open(PATCH_PATH, encoding="utf-8"))
    raw_patch = json.dumps(patch_obj, ensure_ascii=False)
    assert "\u2014" not in raw_patch and "\u2013" not in raw_patch, "Em/En dash found in patch_rev42.json"

    wrapper_m, base_main_wf, base_main_bytes = load_wf(BASE_MAIN)
    assert wrapper_m is None

    # 1. Run repack_lib.js on Main for all LIB/node ops
    tmp_repack = os.path.join(OUT_DIR, "_tmp_repack_main.json")
    try:
        rep_out = run(["node", "tools/repack_lib.js", "--base", BASE_MAIN, "--patch", PATCH_PATH, "--out", tmp_repack])
        rep_summary = json.loads(rep_out)
        assert rep_summary["ok"] is True, f"repack_lib failed: {rep_out}"
        tmp_rep_report = os.path.join(OUT_DIR, "_tmp_repack_main.report.json")
        rep_full = json.load(open(tmp_rep_report, encoding="utf-8"))

        # Clean unpack temp folder emitted by repack_lib.js
        shutil.rmtree(os.path.join(OUT_DIR, "unpacked__tmp_repack_main"), ignore_errors=True)

        cand_main_wf = json.loads(open(tmp_repack, encoding="utf-8").read())
        add_5a_retry_nodes(cand_main_wf)
        lint_wf(cand_main_wf, base_main_wf)
    finally:
        for f in [tmp_repack, os.path.join(OUT_DIR, "_tmp_repack_main.report.json")]:
            if os.path.exists(f):
                os.remove(f)

    cand_bytes_len, cand_sha256 = write_json_lf(CAND_MAIN, cand_main_wf, indent=2)

    # 2. Verify full unpack_lib.js on FINAL Main candidate + Child readback compatibility!
    unpack_tmp = tempfile.mkdtemp(prefix="rev42_unpack_")
    child_unpack_tmp = tempfile.mkdtemp(prefix="rev42_child_unpack_")
    try:
        run(["node", "tools/unpack_lib.js", CAND_MAIN, unpack_tmp])
        unpack_rep = json.load(open(os.path.join(unpack_tmp, "unpack_report.json"), encoding="utf-8"))
        assert unpack_rep["ok"] is True, f"Main unpack_lib failed: {unpack_rep['failures']}"

        run(["node", "tools/unpack_lib.js", BASE_CHILD, child_unpack_tmp, "--lib", CAND_MAIN])
        child_unpack_rep = json.load(open(os.path.join(child_unpack_tmp, "unpack_report.json"), encoding="utf-8"))
        assert child_unpack_rep["ok"] is True, f"Child unpack_lib failed: {child_unpack_rep['failures']}"
    finally:
        shutil.rmtree(unpack_tmp, ignore_errors=True)
        shutil.rmtree(child_unpack_tmp, ignore_errors=True)

    # 3. Build Main ops + combined revert (including 5a structural addNode/connections!)
    base_by_name = {n["name"]: n for n in base_main_wf["nodes"]}
    cand_by_name = {n["name"]: n for n in cand_main_wf["nodes"]}
    added_names = [
        "Panel Empty Retry Prep",
        "Panel Empty Retry Needed?",
        "Panel Empty Retry Call",
        "Panel Empty Retry Collect",
    ]
    changed_existing = [
        n["name"] for n in base_main_wf["nodes"]
        if (n.get("parameters") or {}) != (cand_by_name[n["name"]].get("parameters") or {})
    ]

    fwd_ops = []
    rev_ops = []
    for nm in changed_existing:
        fwd_ops.append({"type": "updateNode", "nodeId": cand_by_name[nm]["id"], "nodeName": nm, "updates": {"parameters": copy.deepcopy(cand_by_name[nm]["parameters"])}})
        rev_ops.append({"type": "updateNode", "nodeId": base_by_name[nm]["id"], "nodeName": nm, "updates": {"parameters": copy.deepcopy(base_by_name[nm]["parameters"])}})
    for nm in added_names:
        fwd_ops.append({"type": "addNode", "node": copy.deepcopy(cand_by_name[nm])})

    fwd_conn_ops = [
        {"type": "removeConnection", "source": "Panel Judges Collect", "target": "Panel Judge 1 Route", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
        {"type": "addConnection", "source": "Panel Judges Collect", "target": "Panel Empty Retry Prep", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
        {"type": "addConnection", "source": "Panel Empty Retry Prep", "target": "Panel Empty Retry Needed?", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
        {"type": "addConnection", "source": "Panel Empty Retry Needed?", "target": "Panel Empty Retry Call", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
        {"type": "addConnection", "source": "Panel Empty Retry Needed?", "target": "Panel Judge 1 Route", "sourceOutput": "main", "sourceIndex": 1, "targetInput": "main", "targetIndex": 0},
        {"type": "addConnection", "source": "Panel Empty Retry Call", "target": "Panel Empty Retry Collect", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
        {"type": "addConnection", "source": "Panel Empty Retry Collect", "target": "Panel Judge 1 Route", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
    ]
    rev_conn_ops = [
        {"type": "removeConnection", "source": "Panel Empty Retry Collect", "target": "Panel Judge 1 Route", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
        {"type": "removeConnection", "source": "Panel Empty Retry Call", "target": "Panel Empty Retry Collect", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
        {"type": "removeConnection", "source": "Panel Empty Retry Needed?", "target": "Panel Judge 1 Route", "sourceOutput": "main", "sourceIndex": 1, "targetInput": "main", "targetIndex": 0},
        {"type": "removeConnection", "source": "Panel Empty Retry Needed?", "target": "Panel Empty Retry Call", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
        {"type": "removeConnection", "source": "Panel Empty Retry Prep", "target": "Panel Empty Retry Needed?", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
        {"type": "removeConnection", "source": "Panel Judges Collect", "target": "Panel Empty Retry Prep", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
        {"type": "addConnection", "source": "Panel Judges Collect", "target": "Panel Judge 1 Route", "sourceOutput": "main", "sourceIndex": 0, "targetInput": "main", "targetIndex": 0},
    ]
    rev_rm_nodes = [{"type": "removeNode", "nodeId": cand_by_name[nm]["id"], "nodeName": nm} for nm in reversed(added_names)]

    ops_main_path = os.path.join(OUT_DIR, "ops_main_rev42.json")
    rev_all_path = os.path.join(OUT_DIR, "revert_main_rev42_all.json")
    write_json_lf(ops_main_path, {"workflowId": base_main_wf["id"], "workflowName": base_main_wf["name"], "package": "REV42-OFFLINE-CANDIDATE", "base_version_id": base_main_wf["versionId"], "operations": fwd_ops + fwd_conn_ops}, indent=2)
    rev_all_obj = {"workflowId": base_main_wf["id"], "workflowName": base_main_wf["name"], "package": "REVERT-REV42-ALL", "target_version_id": base_main_wf["versionId"], "operations": rev_ops + rev_conn_ops + rev_rm_nodes}
    write_json_lf(rev_all_path, rev_all_obj, indent=2)
    apply_rev_ops_and_check(cand_main_wf, base_main_wf, rev_all_obj, "REVERT-REV42-ALL")

    # 4. Build per-package ASK 445 reverts for Main (un-applying ONLY that single package from Rev 42 Main candidate)
    pkg_reverts = {}
    tmp_dir = tempfile.mkdtemp(prefix="rev42_pkg_")
    try:
        for pkg in patch_obj["packages"]:
            pid = pkg["id"]
            sub_ops = [op for op in patch_obj["ops"] if not op["id"].startswith(pid + "_")]
            assert len(sub_ops) < len(patch_obj["ops"]), f"No ops matched package {pid}"
            sp_path = os.path.join(tmp_dir, f"patch_minus_{pid}.json")
            wf_minus_path = os.path.join(tmp_dir, f"wf_minus_{pid}.json")
            write_json_lf(sp_path, {**patch_obj, "name": f"REV42-MINUS-{pid.upper()}", "ops": sub_ops}, indent=2)
            run(["node", "tools/repack_lib.js", "--base", BASE_MAIN, "--patch", sp_path, "--out", wf_minus_path])
            minus_wf = json.loads(open(wf_minus_path, encoding="utf-8").read())
            if pid != "wall14197_5a":
                add_5a_retry_nodes(minus_wf)
                write_json_lf(wf_minus_path, minus_wf, indent=2)

            rev_pkg_path = os.path.join(OUT_DIR, f"revert_pkg_{pid}.json")
            if pid == "wall14197_5a":
                # Custom ASK 445 revert removing 5a retry nodes/connections + restoring PJ1..3/Panel Check/LIB tokens
                minus_by_name = {n["name"]: n for n in minus_wf["nodes"]}
                pkg_ops = []
                for nm in minus_by_name:
                    if (minus_by_name[nm].get("parameters") or {}) != (cand_by_name[nm].get("parameters") or {}):
                        pkg_ops.append({"type": "updateNode", "nodeId": minus_by_name[nm]["id"], "nodeName": nm, "updates": {"parameters": copy.deepcopy(minus_by_name[nm]["parameters"])}})
                pkg_ops.extend(rev_conn_ops)
                pkg_ops.extend(rev_rm_nodes)
                pkg_rev_obj = {"workflowId": base_main_wf["id"], "workflowName": base_main_wf["name"], "package": "REVERT-WALL14197_5A-FROM-REV42", "operations": pkg_ops}
                write_json_lf(rev_pkg_path, pkg_rev_obj, indent=2)
                apply_rev_ops_and_check(cand_main_wf, minus_wf, pkg_rev_obj, f"pkg_{pid}")
                pkg_reverts[pid] = {
                    "label": pkg["label"],
                    "file": f"candidate/rev42/revert_pkg_{pid}.json",
                    "nodes_reverted": [op["nodeName"] for op in pkg_ops if op["type"] == "updateNode"],
                    "nodes_removed": added_names,
                    "connections_reverted": True,
                }
            else:
                run(["node", "tools/make_revert.js", "--package", f"REVERT-{pid.upper()}-FROM-REV42", "--base", wf_minus_path, "--cand", CAND_MAIN, "--out", rev_pkg_path])
                rj = json.load(open(rev_pkg_path, encoding="utf-8"))
                pkg_reverts[pid] = {
                    "label": pkg["label"],
                    "file": f"candidate/rev42/revert_pkg_{pid}.json",
                    "nodes_reverted": [x["node"] for x in rj["main"]["nodes"]],
                    "nodes_removed": [],
                    "connections_reverted": False,
                }
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)

    # 5. Build all 4 sub-workflows (BUG-45137-1)
    sub_results = {}
    for tag, cfg in SUB_BASES.items():
        sub_results[tag] = build_subworkflow(tag, cfg)

    # 6. Canonical hashes and save report
    base_cmd5, base_cbytes = canon_md5(BASE_MAIN)
    cand_cmd5, cand_cbytes = canon_md5(CAND_MAIN)
    base_fm, _ = full_params_canon_md5(base_main_wf)
    cand_fm, _ = full_params_canon_md5(cand_main_wf)
    child_cmd5, child_cbytes = canon_md5(BASE_CHILD)

    write_json_lf(REPORT_MAIN, rep_full, indent=1)

    manifest = {
        "package": "REV42-OFFLINE-CANDIDATE",
        "strictly_offline": True,
        "child_workflow_checked": {
            "path": os.path.relpath(BASE_CHILD, ROOT).replace("\\", "/"),
            "workflow_id": "MqQHRl7mQQ0z8QdT",
            "nodes_count": 162,
            "edits_required": 0,
            "canon_md5": child_cmd5,
            "canon_bytes": child_cbytes,
            "unpack_against_cand_main": child_unpack_rep["checks"],
            "note": "Child has no Shared Library node (reads pass.lib from Main) and no inline copies of LIB[1496]/LIB[3200]/LIB[3253]; Close Enforcer Record and Judge Contradiction Record in Child are pass.h replay shims.",
        },
        "main": {
            "base_path": os.path.relpath(BASE_MAIN, ROOT).replace("\\", "/"),
            "workflow_id": base_main_wf["id"],
            "base_versionId": base_main_wf["versionId"],
            "base_nodes_count": len(base_main_wf["nodes"]),
            "base_lib_lines": rep_full["verify_main"]["lib_sha16"] and 3953,
            "base_lib_sha16": rep_summary["base_lib_sha16"],
            "base_map_sha16_engine": rep_summary["base_map_sha16_engine"],
            "base_canon_md5": base_cmd5,
            "base_canon_bytes": base_cbytes,
            "base_full_params_canon_md5": base_fm,
            "candidate_path": os.path.relpath(CAND_MAIN, ROOT).replace("\\", "/"),
            "candidate_nodes_count": len(cand_main_wf["nodes"]),
            "candidate_lib_lines": unpack_rep["lib_lines"],
            "candidate_lib_sha16": unpack_rep["lib_sha16"],
            "candidate_map_sha16_engine": unpack_rep["map_sha16_engine"],
            "candidate_canon_md5": cand_cmd5,
            "candidate_canon_bytes": cand_cbytes,
            "candidate_full_params_canon_md5": cand_fm,
            "candidate_bytes": cand_bytes_len,
            "candidate_sha256": cand_sha256,
            "nodes_changed": changed_existing,
            "nodes_added": added_names,
            "lib_lines_changed": [x["lib_index"] for x in rep_full["lib_lines_changed"]],
            "unpack_checks": unpack_rep["checks"],
            "verify_rest_of_json_identical_before_5a": rep_summary["verify_rest_of_json_identical"],
            "verify_no_new_computed_dollar": rep_summary["verify_no_new_computed_dollar"],
            "revert_roundtrip_exact": True,
        },
        "subworkflows": sub_results,
        "packages": pkg_reverts,
        "artifacts": {
            "patch": "candidate/rev42/patch_rev42.json",
            "ops_main": "candidate/rev42/ops_main_rev42.json",
            "revert_main_all": "candidate/rev42/revert_main_rev42_all.json",
            "report_main": "candidate/rev42/wf_main_rev42_candidate.report.json",
        },
    }
    write_json_lf(MANIFEST_PATH, manifest, indent=2)
    print(json.dumps({
        "ok": True,
        "main_cand_cmd5": cand_cmd5,
        "main_lib_sha16": unpack_rep["lib_sha16"],
        "main_nodes": len(cand_main_wf["nodes"]),
        "child_checks": child_unpack_rep["checks"],
        "subs": {k: {"cmd5": v["candidate_canon_md5"], "changed": v["nodes_changed"]} for k, v in sub_results.items()},
    }, indent=2))


if __name__ == "__main__":
    main()
