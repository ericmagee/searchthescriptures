#!/usr/bin/env python3
"""Deterministic builder & verifier for REV43-BUG45137-3 offline candidate.

Builds from live_snapshots/wf_main_rev43_readback.json modifying ONLY:
  - Close Enforcer Record (fb6f0f72-3fda-d349-7473-c52c5f0ae667)
  - Judge Contradiction Record (e9e32aad-b1a3-9726-fadd-226d45d7b8c1)
Zero Shared Library edits, zero Child workflow edits, zero node/connection changes.
"""
import copy
import hashlib
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_PATH = os.path.join(ROOT, "live_snapshots", "wf_main_rev43_readback.json")
CHILD_PATH = os.path.join(ROOT, "live_snapshots", "wf_child_rev27_readback.json")

CAND_PATH = os.path.join(OUT_DIR, "wf_main_rev43_bug45137_3_candidate.json")
OPS_PATH = os.path.join(OUT_DIR, "ops_main_rev43_bug45137_3.json")
REV_PATH = os.path.join(OUT_DIR, "revert_main_rev43_bug45137_3.json")
MANIFEST_PATH = os.path.join(OUT_DIR, "manifest.json")

sys.path.insert(0, os.path.join(ROOT, "tools"))
import verify_canon_md5 as vcm  # noqa: E402


SHARED_HELPERS = (
    "const cecSrcLine=(q,raw)=>{const x=cecN(String(q||'').split(/\\.\\.\\.|…/)[0]);if(x.split(' ').length<3)return [];const L=String(raw||'').split(/\\r?\\n/);const o=[];for(let i=0;i<L.length;i++)if(cecN(L[i]).includes(x))o.push(i);return o;};\n"
    "const cecHdr=(sd,l)=>{const s=String(l||'');if(/^\\s*(?:[\\[*_#>-]+\\s*)*(?:[CD]|LINK\\s+)\\d+\\s*(?:,\\s*(?:and\\s+)?|\\s+and\\s+|\\s*&\\s*|\\s*\\/\\s*|\\s+through\\s+|\\s+to\\s+|\\s*[-\\u2010-\\u2015]\\s*)\\s*[CD]?\\d+\\b/i.test(s))return null;const pre=sd==='DEFENDER'?'(?:D|LINK\\\\s+)':'(?:C|LINK\\\\s+)';const re=new RegExp('^\\\\s*(?:#{1,4}\\\\s*|[*_]+|[>*_-]+\\\\s*)*(?:[*_]+)?'+pre+'(\\\\d+)\\\\b(?:[*_]*\\\\s*(?:[:\\\\])\\\\u2014\\\\u2013=]|\\\\.(?!\\\\d)|--|\\\\(|\\\\[L[1-4]\\\\]|-\\\\s|$)|\\\\s+\\\\**(?:NARROWED(?:\\\\s+TO)?|SUPPORTED|STANDS|CONCEDED?|WITHDRAWN|DROPPED|KEPT|AS\\\\s+DECLARED)\\\\b)','i');const m=s.match(re);if(!m)return null;const allR=new RegExp('\\\\b'+pre+'(\\\\d+)\\\\b(?=\\\\s*(?:[:\\\\])\\\\u2014\\\\u2013=]|--|NARROWED(?:\\\\s+TO)?|SUPPORTED|STANDS|CONCEDED?|WITHDRAWN|DROPPED|KEPT|AS\\\\s+DECLARED))','gi');const N=new Set([...s.matchAll(allR)].map(x=>+x[1]));return N.size>1?null:+m[1];};\n"
    "const cecStopR4=l=>/^\\s*-{3,}\\s*$/.test(l)||/^\\s*(?:#{1,6}\\s*|[*_]+|[>*_-]+\\s*)*(?:ANSWER\\s*:|ANSWERS?\\s+TO\\b|GAPS\\s+LEFT\\s+OPEN\\b|GAPS\\b|UNSUPPORTED(?:[-\\s]*\\[?L4\\]?)?\\s+PREMISES\\b|CLOSING\\s+STATEMENT\\b)/i.test(l);\n"
    "const cecIsOpp=(l,q)=>{const s=String(l||'');if(/^\\s*(?:[*_#>-]+\\s*)*(?:\\[\\s*(?:CR|DR)[1-4]\\s*\\]\\s*)?(?:MEANS\\s+\\[?(?:CR|DR)\\d|PRESSED\\s+WITH\\s*:)/i.test(s))return true;const m=s.match(/^\\s*(?:[*_#>-]+\\s*)*\\[L4\\]\\s*(?:The\\s+(?:challenger|defender)\\s+presses\\s*:\\s*)?\\[\\s*(?:CR|DR)[1-3]\\s*\\]\\s*(?:[CD]\\d+(?:\\.\\d+)?:\\s*)?[\"\\u201C](.+)[\"\\u201D](.*)$/i);if(!m)return false;if(!String(m[2]||'').replace(/[*\"_\\s.;:,)\\]-]/g,'').length)return true;const x=cecN(String(q||'').split(/\\.\\.\\.|…/)[0]);return !!(x&&cecN(m[1]).includes(x));};\n"
    "const cecR3Owner=(idx,L)=>{for(let j=idx;j>=0;j--){if(/^\\s*-{3,}\\s*$/.test(L[j]))return null;const m=L[j].match(/^\\s*(?:#{1,6}\\s*|[*_]+|[>*_-]+\\s*)*(?:[*_]+)?LINK\\s+(\\d+)\\b/i);if(m)return +m[1];if(/^\\s*(?:#{1,6}\\s*|[*_]+|[>*_-]+\\s*)*(?:(?:CHALLENGER|DEFENDER)(?:['\\u2019]?S)?\\s+)?(?:UNSUPPORTED(?:[-\\s]*\\[?L4\\]?)?\\s+PREMISES\\b|GAPS\\s+LEFT\\s+OPEN\\b|ANSWERS?\\s+TO\\b|CLOSING\\s+STATEMENT\\b)/i.test(L[j]))return null;}return null;};\n"
    "const cecR1Owner=(sd,idx,L)=>{let dc=-1;for(let i=0;i<=idx;i++)if(/DECLARED\\s+CHAIN\\b/i.test(L[i]))dc=i;if(dc<0||idx<=dc)return null;const pre=sd==='DEFENDER'?'D':'C';let hasPre=false;const pRe=new RegExp('^\\\\s*(?:#{1,4}\\\\s*[*_]*|[*_]{2}|[>*_-]+\\\\s*)?(?:[*_]+)?'+pre+'\\\\d+','i');for(let i=dc+1;i<=idx;i++)if(pRe.test(L[i])){hasPre=true;break;}const re=new RegExp('^\\\\s*(?:#{1,4}\\\\s*[*_]*|[*_]{2}|[>*_-]+\\\\s*)?(?:[*_]+)?'+(hasPre?pre+'(\\\\d+)':'(?:'+pre+'(\\\\d+)|(\\\\d+))')+'[*_]*(?:[.:)](?![0-9])|\\\\s*[-\\\\u2010-\\\\u2015\\\\u2212]{1,3}(?:\\\\s|$))','i');for(let j=idx;j>dc;j--){if(/^\\s*-{3,}\\s*$/.test(L[j])||/^\\s*#{1,6}\\s+(?!LINK\\b|[CD]?\\d+\\b)/i.test(L[j])||/^\\s*(?:[*_#>-]+\\s*)*(?:PRESSES?|ANSWERS?|GAPS|UNSUPPORTED(?:[-\\s]*\\[?L4\\]?)?\\s+PREMISES|CHALLENGE)\\b/i.test(L[j]))return null;const m=L[j].match(re);if(m)return +(m[1]||m[2]);}return null;};\n"
    "const cecR4Owner=(sd,idx,L)=>{for(let j=idx;j>=0;j--){if(cecStopR4(L[j]))return null;const n=cecHdr(sd,L[j]);if(n!=null)return n;}return null;};\n"
    "const cecBlk=(sd,q,raw)=>{const I=cecSrcLine(q,raw);if(I.length!==1)return null;return cecR4Owner(sd,I[0],String(raw||'').split(/\\r?\\n/));};\n"
    "const CEC_STOP=new Set('a an the of to in on for by with from as at into unto upon out till until before after within beside over under and or but nor not no is are was were be been being that this these those he she it they them his her their him who whom whose which what when where how why if then so there here all one two three four five six same own still also only both more such than other say says said state states stated claim claims claimed affirm affirms affirmed mean means meaning stand stands stood row rows verse chapter text line link block chain'.split(' '));\n"
    "const cecStem=w=>w.length>4&&w.endsWith('ies')?w.slice(0,-3)+'y':(w.length>3&&w.endsWith('s')&&!/(ss|us|is)$/.test(w)?w.slice(0,-1):w);\n"
    "const cecStripRef=s=>String(s||'').replace(/\\[[^\\]]*\\]/g,' ').replace(/\\b(?:\\d+\\s+)?[a-z]+\\s+\\d+:\\d+(?:[-\\u2013,]\\d+)*/gi,' ').replace(/\\b[ghcd]\\d+\\b/gi,' ');\n"
    "const cecToks=s=>cecStripRef(s).toLowerCase().replace(/[^a-z0-9\\s]/g,' ').split(/\\s+/).filter(w=>w.length>=3&&!CEC_STOP.has(w)).map(cecStem);\n"
    "const cecConcl=q=>{let s=String(q||'').trim().replace(/^.*?LINK\\s+\\d+\\s*(?:\\[[^\\]]+\\]\\s*)?:\\s*(?:SUPPORTED|CONCEDED|NOT\\s+SUPPORTED|NARROWED(?:\\s+TO)?)\\s*(?:--|[\\u2013\\u2014])?\\s*/i,'').replace(/\\bTheir\\s+step\\b.*$/i,'').replace(/,?\\s*(?:which\\s+holds\\s+with\\s+the\\s+link|exhibit\\s+its\\s+layer\\s+footing).*$/i,'');const mc=s.match(/\\bthe\\s+chain\\s+is\\s+that\\s+(.+)$/i);if(mc)return mc[1];if(/^(?:\\[L4\\]\\s*)?(?:Because|From\\s+\\[L1\\]|Since)\\b/i.test(s)){const mt=[...s.matchAll(/,\\s*(?:therefore|so)\\s+/gi)];if(mt.length){const lst=mt[mt.length-1];return s.slice(lst.index+lst[0].length);}const noq=s.replace(/\"[^\"]*\"/g,'\"\"');const mls=[...noq.matchAll(/\\[L[123]\\]/g)];if(mls.length){const idx=mls[mls.length-1].index+mls[mls.length-1][0].length;const cm=noq.indexOf(',',idx);if(cm>=0&&noq.length-cm>20)return noq.slice(cm+1).trim();}}return s;};\n"
    "const cecR1Chain=raw=>{const L=String(raw||'').split(/\\r?\\n/);let dc=L.findIndex(l=>/DECLARED\\s+(?:CHAIN|LINK)/i.test(l));if(dc<0)dc=L.findIndex(l=>/\\b(?:MY\\s+LINKS|CHALLENGER\\s+LINKS)\\b|^#+\\s*D\\.\\s*DECLARED/i.test(l));if(dc<0)dc=0;const blks=[];let cur=null,curN=0,mode=null;for(let i=dc+1;i<L.length;i++){const l=L[i].trim();if(!l)continue;if(/^(?:#{1,6}\\s*|[*_]+)?(?:PRESS(?:ES)?|UNSUPPORTED|CHALLENGE|GAPS|ROUND\\s+\\d|ANSWER\\s+TO\\s+DEFENDER|---)/i.test(l))break;const mCd=l.match(/^(?:#{1,6}\\s*|[*_]+)?(?:\\d+\\.\\s*)?(?:[*_]+)?(?:(?:LINK|PREMISE)\\s+)?([CD]\\d+)\\b(?:[*_]+)?(?=\\s*(?:[:.]|[\\u2013\\u2014-]|\\s))/i);const mNum=!mCd&&l.match(/^(?:[*_]+)?(\\d+)\\.(?:[*_]+)?\\s+(?!\\[R\\d\\])(.+)/);if(mCd){const n=+mCd[1].slice(1);if(mode==='CD'&&n<=curN&&blks.length>=2)break;mode='CD';if(cur)blks.push(cur);curN=n;cur=[l];}else if(mNum&&mode!=='CD'){const n=+mNum[1];if(mode==='NUM'&&n<=curN&&blks.length>=2)break;mode='NUM';if(cur)blks.push(cur);curN=n;cur=[l];}else if(cur){if(mode==='CD'&&/^\\d+\\.\\s+[A-Z]/.test(l))break;if(/^\\[L[123]\\]/i.test(l)||/^PRESSED\\s+WITH/i.test(l)||/^Supporting\\s+block\\b/i.test(l))continue;cur.push(l);}}if(cur)blks.push(cur);return blks.map(b=>{const rb=b.join(' '),m4=rb.match(/\\[L4\\]\\s*(.+)$/);const pre=rb.split(/\\s*(?:[\\u2013\\u2014]|--)?\\s*\\[L[123]\\]/)[0].replace(/^(?:#{1,6}\\s*|[*_]+)?(?:\\d+\\.\\s*)?(?:[*_]+)?(?:(?:LINK|PREMISE)\\s+)?(?:[CD]\\d+|\\d+)\\b(?:[*_]+)?\\s*(?:[:.\\u2013\\u2014-]+|\\s)\\s*/i,'').trim();const cl=cecToks(pre).length>=4?(pre+(m4?' '+m4[1]:'')):(m4?pre+' '+m4[1]:rb);return [cecToks(cl),cecToks(rb)];});};\n"
    "const cecSimPair=(qt,lt)=>{if(!qt.length||!lt.length)return 0;const qs=new Set(qt),ls=new Set(lt);const qb=new Set(),lb=new Set();for(let i=0;i<qt.length-1;i++)qb.add(qt[i]+'|'+qt[i+1]);for(let i=0;i<lt.length-1;i++)lb.add(lt[i]+'|'+lt[i+1]);let ovU=0,ovB=0;for(const w of qs)if(ls.has(w))ovU++;for(const g of qb)if(lb.has(g))ovB++;return 0.45*(ovU/Math.sqrt(qs.size*ls.size))+0.15*(ovU/qs.size)+0.40*(qb.size?ovB/qb.size:0);};\n"
    "const cecBestChain=(qt,ch)=>{let best=0;for(const [ct,rt] of ch){const s1=cecSimPair(qt,ct),s2=cecSimPair(qt,rt);if(s1>best)best=s1;if(s2>best)best=s2;}return best;};\n"
    "const cecIsOppDecl=(sd,q,Le,eHits,F)=>{const oppRaw=F&&F[sd==='DEFENDER'?'gr1':'cr1'],ownRaw=F&&F[sd==='DEFENDER'?'cr1':'gr1'];if(typeof oppRaw!=='string'||typeof ownRaw!=='string')return false;const oppC=cecR1Chain(oppRaw),ownC=cecR1Chain(ownRaw);if(!oppC.length||!ownC.length)return false;let qt=cecToks(cecConcl(q));if((qt.length<4||/\\.\\.\\.|…/.test(q||''))&&eHits&&eHits.length&&Le){const qt2=cecToks(cecConcl(Le[eHits[0]]||''));if(qt2.length>=qt.length)qt=qt2;if(qt.length<4){for(let j=eHits[0]+1;j<Le.length&&j<=eHits[0]+20;j++){if(/^\\s*(?:#{1,6}\\s*)?(?:LINK\\s+\\d+|ANSWER:|MEANS\\b|-{3,})/i.test(Le[j]))break;if(/^\\s*\\[L4\\]/.test(Le[j])){qt=cecToks(cecConcl(Le[j]));break;}}}}if(qt.length<5)return false;const oppSc=cecBestChain(qt,oppC),ownSc=cecBestChain(qt,ownC);return oppSc>=0.415&&(oppSc-ownSc)>=0.25;};"
)

CHECK_AB = (
    "/* Check A (BUG-45137-3): reject CONFIRMED rows whose EARLIER quotation only hits opponent-quote/press lines */\n"
    "rows.forEach(row=>{if(row.status!=='CONFIRMED'||!row.side)return;const raw=F[CEC_RK[row.earlier_round]];if(typeof raw!=='string')return;const L=raw.split(/\\r?\\n/),I=cecSrcLine(row.earlier_q,raw);if(!I.length)return;if(I.every(i=>cecIsOpp(L[i],row.earlier_q))){row.status='NOT CONFIRMED (opponent quote)';row.note=(row.note?row.note+'; ':'')+'the EARLIER quotation in '+row.earlier_round+' stands only inside an opponent-quote/press line (Check A)';}});\n"
    "/* Check B (BUG-45137-3 / WALL-14225): reject CONFIRMED rows on closing cross-link OR earlier cross-link that restates opponent's declared link */\n"
    "rows.forEach(row=>{if(row.status!=='CONFIRMED'||!row.side)return;const cRaw=F[CEC_RK[row.closing_round]],L_C=typeof cRaw==='string'?cRaw.split(/\\r?\\n/):null;\n"
    " const eRaw=F[CEC_RK[row.earlier_round]],L_E=typeof eRaw==='string'?eRaw.split(/\\r?\\n/):null;let eOwn=null;\n"
    " if(L_E&&/[13]$/.test(row.earlier_round)){const eHits=cecSrcLine(row.earlier_q,eRaw).filter(i=>!cecIsOpp(L_E[i],row.earlier_q));if(eHits.length){const o=/3$/.test(row.earlier_round)?eHits.map(i=>cecR3Owner(i,L_E)):eHits.map(i=>cecR1Owner(row.side,i,L_E));if(o.every(m=>m!=null&&m!==row.link)&&cecIsOppDecl(row.side,row.earlier_q,L_E,eHits,F))eOwn=[...new Set(o)];}}\n"
    " let cOwn=null;if(L_C&&/4$/.test(row.closing_round)){const cHits=cecSrcLine(row.closing_q,cRaw);if(cHits.length){const o=cHits.map(i=>cecR4Owner(row.side,i,L_C));if(o.every(m=>m!=null&&m!==row.link))cOwn=[...new Set(o)];}}\n"
    " if(eOwn||cOwn){const parts=[];if(eOwn)parts.push('EARLIER in '+row.earlier_round+' under LINK '+eOwn.join(', '));if(cOwn)parts.push('CLOSING in '+row.closing_round+' under LINK '+cOwn.join(', '));row.status='NOT CONFIRMED (cross-link mismatch)';row.note=(row.note?row.note+'; ':'')+parts.join(' and ')+' != named LINK '+row.link+' (Check B)';}});"
)


def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def sha256_str(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def full_params_canon_md5(path: str) -> tuple[str, int]:
    wf = json.load(open(path, encoding="utf-8"))
    nodes = sorted(
        (
            {
                "id": n.get("id"),
                "name": n.get("name"),
                "type": n.get("type"),
                "typeVersion": n.get("typeVersion"),
                "parameters": n.get("parameters"),
            }
            for n in wf.get("nodes", [])
        ),
        key=lambda x: (str(x.get("name") or ""), str(x.get("id") or "")),
    )
    payload = {
        "name": wf.get("name"),
        "nodes": nodes,
        "connections": wf.get("connections"),
        "settings": wf.get("settings"),
    }
    raw = json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.md5(raw).hexdigest(), len(raw)


def write_json_lf(path: str, data) -> bytes:
    raw = (json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    with open(path, "wb") as f:
        f.write(raw)
    return raw


def replace_once(src: str, old: str, new: str, label: str) -> str:
    cnt = src.count(old)
    if cnt != 1:
        raise AssertionError(f"{label}: expected count==1, got {cnt}")
    return src.replace(old, new, 1)


def patch_close_enforcer_record(js: str) -> tuple[str, str]:
    old_cecblk = (
        "const cecBlk=(sd,q,raw)=>{const L=String(raw||'').split(/\\r?\\n/);const x=cecN(String(q).split(/\\.\\.\\.|…/)[0]);if(x.split(' ').length<3)return null;const I=L.map((l,i)=>cecN(l).includes(x)?i:-1).filter(i=>i>=0);if(I.length!==1)return null;for(let j=I[0]-1;j>=0;j--){const h=L[j].match(/^\\s*(?:#{1,4}\\s*[*_]*|[*_]{2})(.*)$/);if(h&&/^\\s*[*_]{2}\\s*ANSWER\\b/i.test(L[j]))continue;if(!h){if(/^\\s*-{3,}\\s*$/.test(L[j]))return null;continue;}const R=sd==='DEFENDER'?/\\b(?:D|LINK\\s+)(\\d+)\\b/gi:/\\b(?:C|LINK\\s+)(\\d+)\\b/gi;const N=new Set([...h[1].matchAll(R)].map(m=>+m[1]));return N.size===1&&R.test(h[1].slice(0,12))?[...N][0]:null;}return null;};  "
    )
    js = replace_once(js, old_cecblk, SHARED_HELPERS, "CER:cecBlk")

    # Capture pkgOSW exact block verbatim so we can also port it identically into Judge Contradiction Record.
    osw_start = "{const __OSW_FLOOR=40;"
    osw_end = ";});}  \nif(__two)rows.forEach(x=>{if(x.status!=='CONFIRMED')return;if(rows.some(y=>y!==x&&y.copy!==x.copy&&y.status==='CONFIRMED'&&y.side===x.side&&y.link===x.link))"
    i_start = js.index(osw_start)
    i_end = js.index(osw_end, i_start)
    pkgosw_end_tok = ";});}  \n"
    pkgosw_block = js[i_start:i_start + js[i_start:].index(pkgosw_end_tok) + len(";});}")]

    old_twc = (
        "if(__two)rows.forEach(x=>{if(x.status!=='CONFIRMED')return;if(rows.some(y=>y!==x&&y.copy!==x.copy&&y.status==='CONFIRMED'&&y.side===x.side&&y.link===x.link))return;"
    )
    js = replace_once(js, old_twc, CHECK_AB + "\n" + old_twc, "CER:insert_checks")
    return js, pkgosw_block


def patch_judge_contradiction_record(js: str, pkgosw_block: str) -> str:
    old_anchor = "const cecLinks=F=>({DEFENDER:[...new Set(cecDlinks(F).map(x=>x.n))],CHALLENGER:[...new Set(cecCblocks(F).map(x=>x.n))]});\n"
    js = replace_once(js, old_anchor, old_anchor + SHARED_HELPERS + "\n", "JCR:helpers")

    old_jc2 = (
        "if(__two)rows.forEach(x=>{if(x.status!=='CONFIRMED')return;if(rows.some(y=>y!==x&&y.copy!==x.copy&&y.status==='CONFIRMED'&&y.id===x.id&&y.side===x.side&&y.link===x.link))return;"
    )
    js = replace_once(
        js,
        old_jc2,
        pkgosw_block + "\n" + CHECK_AB + "\n" + old_jc2,
        "JCR:pkgOSW_CheckAB",
    )
    return js


def main():
    base_wf = json.load(open(BASE_PATH, encoding="utf-8"))
    cand_wf = copy.deepcopy(base_wf)

    nodes_by_name = {n["name"]: n for n in cand_wf["nodes"]}
    assert len(base_wf["nodes"]) == 508, f"Expected 508 nodes, got {len(base_wf['nodes'])}"

    cer_node = nodes_by_name["Close Enforcer Record"]
    jcr_node = nodes_by_name["Judge Contradiction Record"]
    cer_base_js = cer_node["parameters"]["jsCode"]
    jcr_base_js = jcr_node["parameters"]["jsCode"]

    cer_cand_js, pkgosw_block = patch_close_enforcer_record(cer_base_js)
    jcr_cand_js = patch_judge_contradiction_record(jcr_base_js, pkgosw_block)

    cer_node["parameters"]["jsCode"] = cer_cand_js
    jcr_node["parameters"]["jsCode"] = jcr_cand_js

    # Lint new code for CRLF, added em/en dashes, added computed $ lookup
    for name, base_js, cand_js in [
        ("Close Enforcer Record", cer_base_js, cer_cand_js),
        ("Judge Contradiction Record", jcr_base_js, jcr_cand_js),
    ]:
        assert "\r\n" not in cand_js, f"{name}: contains CRLF"
        assert cand_js.count("\u2014") <= base_js.count("\u2014"), f"{name}: added U+2014"
        assert cand_js.count("\u2013") <= base_js.count("\u2013"), f"{name}: added U+2013"
        assert cand_js != base_js, f"{name}: no change applied"

    # Verify exact scope: ONLY those 2 nodes differ, connections & other 506 nodes untouched
    changed_nodes = []
    for bn, cn in zip(base_wf["nodes"], cand_wf["nodes"]):
        if bn != cn:
            bn_copy = copy.deepcopy(bn)
            cn_copy = copy.deepcopy(cn)
            bn_copy["parameters"].pop("jsCode", None)
            cn_copy["parameters"].pop("jsCode", None)
            assert bn_copy == cn_copy, f"Non-jsCode change in {bn['name']}"
            changed_nodes.append(bn["name"])
    assert changed_nodes == ["Close Enforcer Record", "Judge Contradiction Record"], f"Unexpected changed_nodes: {changed_nodes}"
    for k in base_wf:
        if k != "nodes":
            assert base_wf[k] == cand_wf[k], f"Top-level key {k} changed"

    cand_bytes = write_json_lf(CAND_PATH, cand_wf)

    ops = {
        "workflowId": base_wf["id"],
        "workflowName": base_wf["name"],
        "package": "REV43-BUG45137-3",
        "base_version_id": base_wf["versionId"],
        "operations": [
            {
                "type": "updateNode",
                "nodeId": cer_node["id"],
                "nodeName": cer_node["name"],
                "updates": {"parameters": {"jsCode": cer_cand_js}},
            },
            {
                "type": "updateNode",
                "nodeId": jcr_node["id"],
                "nodeName": jcr_node["name"],
                "updates": {"parameters": {"jsCode": jcr_cand_js}},
            },
        ],
    }
    ops_bytes = write_json_lf(OPS_PATH, ops)

    # Generate revert file via tools/make_revert.js
    mr = subprocess.run(
        [
            "node",
            os.path.join(ROOT, "tools", "make_revert.js"),
            "--package",
            "REVERT-REV43-BUG45137-3",
            "--base",
            BASE_PATH,
            "--cand",
            CAND_PATH,
            "--out",
            REV_PATH,
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    )

    rev_data = json.load(open(REV_PATH, encoding="utf-8"))
    rev_nodes = {n["node"]: n for n in rev_data["main"]["nodes"]}
    assert sorted(rev_nodes.keys()) == ["Close Enforcer Record", "Judge Contradiction Record"]

    # Verify ops roundtrip & revert roundtrip via verify_canon_md5 on temp files
    with tempfile.TemporaryDirectory() as tmpd:
        ops_wf = copy.deepcopy(base_wf)
        ops_map = {n["id"]: n for n in ops_wf["nodes"]}
        for op in ops["operations"]:
            ops_map[op["nodeId"]]["parameters"]["jsCode"] = op["updates"]["parameters"]["jsCode"]
        ops_tmp = os.path.join(tmpd, "ops_applied.json")
        write_json_lf(ops_tmp, ops_wf)
        assert vcm.canon_md5(ops_tmp) == vcm.canon_md5(CAND_PATH)
        assert full_params_canon_md5(ops_tmp) == full_params_canon_md5(CAND_PATH)

        restored_wf = copy.deepcopy(cand_wf)
        restored_map = {n["id"]: n for n in restored_wf["nodes"]}
        for rn in rev_data["main"]["nodes"]:
            restored_map[rn["id"]]["parameters"]["jsCode"] = rn["base_jsCode"]
        rev_tmp = os.path.join(tmpd, "reverted.json")
        write_json_lf(rev_tmp, restored_wf)
        assert vcm.canon_md5(rev_tmp) == vcm.canon_md5(BASE_PATH)
        assert full_params_canon_md5(rev_tmp) == full_params_canon_md5(BASE_PATH)

        # Verify unpack_lib.js on candidate main + live child against candidate main
        un_main = subprocess.run(
            ["node", os.path.join(ROOT, "tools", "unpack_lib.js"), CAND_PATH, os.path.join(tmpd, "main")],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=True,
        )
        un_child = subprocess.run(
            [
                "node",
                os.path.join(ROOT, "tools", "unpack_lib.js"),
                CHILD_PATH,
                os.path.join(tmpd, "child"),
                "--lib",
                CAND_PATH,
            ],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=True,
        )

    base_cmd5, base_cbytes = vcm.canon_md5(BASE_PATH)
    base_fmd5, base_fbytes = full_params_canon_md5(BASE_PATH)
    cand_cmd5, cand_cbytes = vcm.canon_md5(CAND_PATH)
    cand_fmd5, cand_fbytes = full_params_canon_md5(CAND_PATH)

    manifest = {
        "package": "REV43-BUG45137-3",
        "strictly_offline": True,
        "scope_notes": "WALL-14278/#1288 rework rebased onto Rev 43 v3 (live_snapshots/wf_main_rev43_readback.json, 884f3e42): live B.cands_only ordering restored BEFORE Checks A & B + WALL-14225 Check B opponent-declared-link criterion + Check A + hardened cecHdr/cecBlk + pkgOSW parity across Close Enforcer Record and Judge Contradiction Record ONLY. Zero Shared Library edits, zero Child edits, zero subworkflow edits, zero node/connection changes.",
        "child_workflow_checked": {
            "path": "live_snapshots/wf_child_rev27_readback.json",
            "workflow_id": "MqQHRl7mQQ0z8QdT",
            "nodes_count": 162,
            "edits_required": 0,
            "unpack_against_cand_main_stdout": un_child.stdout.strip().splitlines(),
        },
        "main": {
            "base_path": "live_snapshots/wf_main_rev43_readback.json",
            "workflow_id": base_wf["id"],
            "workflow_name": base_wf["name"],
            "base_versionId": base_wf["versionId"],
            "base_nodes_count": len(base_wf["nodes"]),
            "base_canon_md5": base_cmd5,
            "base_canon_bytes": base_cbytes,
            "base_full_params_canon_md5": base_fmd5,
            "base_full_params_canon_bytes": base_fbytes,
            "candidate_path": "candidate/rev43_bug45137_3/wf_main_rev43_bug45137_3_candidate.json",
            "candidate_nodes_count": len(cand_wf["nodes"]),
            "candidate_canon_md5": cand_cmd5,
            "candidate_canon_bytes": cand_cbytes,
            "candidate_full_params_canon_md5": cand_fmd5,
            "candidate_full_params_canon_bytes": cand_fbytes,
            "candidate_bytes": len(cand_bytes),
            "candidate_sha256": sha256_bytes(cand_bytes),
            "ops_path": "candidate/rev43_bug45137_3/ops_main_rev43_bug45137_3.json",
            "ops_bytes": len(ops_bytes),
            "ops_sha256": sha256_bytes(ops_bytes),
            "revert_path": "candidate/rev43_bug45137_3/revert_main_rev43_bug45137_3.json",
            "revert_bytes": os.path.getsize(REV_PATH),
            "revert_sha256": sha256_bytes(open(REV_PATH, "rb").read()),
            "nodes_changed": changed_nodes,
            "shared_library_changed": False,
            "connections_changed": False,
            "ops_apply_roundtrip_exact": True,
            "revert_roundtrip_exact": True,
            "unpack_main_stdout": un_main.stdout.strip().splitlines(),
            "make_revert_stdout": mr.stdout.strip().splitlines(),
            "node_diffs": {
                "Close Enforcer Record": {
                    "id": cer_node["id"],
                    "base_len": len(cer_base_js),
                    "cand_len": len(cer_cand_js),
                    "base_lines": len(cer_base_js.splitlines()),
                    "cand_lines": len(cer_cand_js.splitlines()),
                    "base_sha256": sha256_str(cer_base_js),
                    "cand_sha256": sha256_str(cer_cand_js),
                },
                "Judge Contradiction Record": {
                    "id": jcr_node["id"],
                    "base_len": len(jcr_base_js),
                    "cand_len": len(jcr_cand_js),
                    "base_lines": len(jcr_base_js.splitlines()),
                    "cand_lines": len(jcr_cand_js.splitlines()),
                    "base_sha256": sha256_str(jcr_base_js),
                    "cand_sha256": sha256_str(jcr_cand_js),
                },
            },
        },
    }
    write_json_lf(MANIFEST_PATH, manifest)
    print("BUILD OK")
    print(f"Changed nodes: {changed_nodes}")
    print(f"Base canon_md5={base_cmd5} full_params_canon_md5={base_fmd5}")
    print(f"Cand canon_md5={cand_cmd5} full_params_canon_md5={cand_fmd5}")
    print("unpack_main:", un_main.stdout.strip())
    print("unpack_child:", un_child.stdout.strip())
    print("make_revert:", mr.stdout.strip())


if __name__ == "__main__":
    main()
