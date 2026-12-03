#!/usr/bin/env node
'use strict';
/**
 * Deterministic offline builder for Revision 33 v2 (REV33-CLOSE-ROUND-NUMBERING-AND-D4N3).
 *
 * Fixes:
 *   1. AAR Item 3 (Close-round numbering check, TRIAL) across ALL 10 C4P sites in Main 00895e8e:
 *      - `Shared Library` (`LIB[3763..3842]`, rebuilding dynamic stubs `X2 C4B Extract`, `X2 C4G Extract`,
 *        and `X2 D4B Extract` via `tools/repack_lib.js`).
 *      - 7 full inline nodes: `Build Synthesis`, `Build Independent Verdict`, `Panel Build`,
 *        `Build Save Body`, `Format Markdown`, `D4 Extract`, `C4 Extract`.
 *      - 2 prompt/subset nodes: `D4 Build`, `C4 Build`.
 *      Changes (including WALL-13919/13920/13921 Rev 33 v2 findings F1 + W4):
 *        - Side-specific `linkRe(fld, tail)` (`fld === 'gr1' ? 'C' : 'D'`), CRLF normalization
 *          (`\r\n?` -> `\n`), and `[L1]`..`[L4]` continuation in `declared` and `dlinks` (`clinks(F) = dlinks(F, 'gr1')`).
 *        - Dual-scheme validation + `dr1Map` in `renum(F, 'C')`:
 *          - When `[DR4]` differs from `[DR3]` (`mCB.length > 0`) AND matches `[DR1] DECLARED CHAIN`
 *            (`mCL.length === 0`, e.g. Run `44610`), `renum(F, 'C')` adds zero violation items (`renumbered = []`,
 *            `0` re-call flags) and attaches non-enumerable `out.dr1Map` (`['C4 = [DR1] C4 = [DR3] LINK 3']`),
 *            also exposed via `C4P.dr1Map(F)`.
 *          - `noteR(F, 'C')` emits `[CLOSE-ROUND NUMBERING MAP ...]` to judges/synthesis/markdown
 *            without marking a numbering violation; `Build Save Body` emits informational
 *            `[AUDIT v25: CLOSE-ROUND NUMBERING MAP (C4) -- informational: ...]` with zero `REVIEW THIS ROW.`.
 *          - Run `43666` (`mCB=0, mCL=5`) stays completely silent (`0`); Run `43759` keeps genuine catch (`2`).
 *        - Upper bound `nc = Math.max(nLink(F), clMax)` and `gr1` passed at all call sites.
 *   2. WALL-13891 / WALL-13904 `N3` wording clarity in `D4 Build` (Oracle-only `NO NEW VERSES IN CLOSE.` block,
 *      Rulings 382/383 compliant): clarify `(from rounds 1 to 3)` on `[L1]` and `[L3]`.
 *
 * Disjointness (`ASK 445` vs `REV34-V2-N4-ONLY`):
 *   - `Shared Library`: edits `LIB[3763..3842]`, rebuilding ONLY `X2 C4G/D4B/C4B Extract` (`0` overlap with N4 `Send Back Record` MAPs).
 *
 * Strictly offline: ZERO live n8n or Supabase writes.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;
const { repack } = require(path.join(ROOT, 'tools', 'repack_lib.js'));
const { unpack } = require(path.join(ROOT, 'tools', 'unpack_lib.js'));
const libcore = require(path.join(ROOT, 'tools', 'libcore.js'));
const { analyzeScope } = require(path.join(ROOT, 'candidate', 'rev30_uxdrop_scope_fix', 'ast_scope_audit.js'));

function argVal(flag, defVal) {
  const i = process.argv.indexOf(flag);
  return (i >= 0 && i + 1 < process.argv.length) ? process.argv[i + 1] : defVal;
}

const BASE_PATH = path.resolve(ROOT, argVal('--base', 'live_snapshots/wf_main_rev31_readback.json'));
const CHILD_PATH = path.resolve(ROOT, 'live_snapshots/wf_child_rev27_readback.json');
const OUT_WF_NAME = argVal('--out-wf', 'wf_main_rev33_candidate.json');
const OUT_MANIFEST_NAME = argVal('--out-manifest', 'manifest.json');
const IS_STACKED = OUT_WF_NAME !== 'wf_main_rev33_candidate.json';

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}
function pyJsonDumps(val) {
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean' || t === 'number' || t === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(pyJsonDumps).join(', ') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ': ' + pyJsonDumps(val[k])).join(', ') + '}';
}
function canonMd5(wfObj) {
  const wf = wfObj.workflow || wfObj;
  const nodes = (wf.nodes || []).map(n => [
    n.name || '',
    n.type !== undefined ? n.type : null,
    (n.parameters && n.parameters.jsCode !== undefined) ? n.parameters.jsCode : '',
  ]).sort((a, b) => {
    for (let i = 0; i < 3; i++) {
      if (a[i] < b[i]) return -1;
      if (a[i] > b[i]) return 1;
    }
    return 0;
  });
  const payload = pyJsonDumps({ connections: wf.connections || {}, nodes });
  return {
    md5: crypto.createHash('md5').update(payload, 'utf8').digest('hex'),
    bytes: Buffer.byteLength(payload, 'utf8'),
  };
}
function replaceExactOnce(src, target, replacement, label) {
  const first = src.indexOf(target);
  if (first < 0) throw new Error('Anchor not found for ' + label);
  const second = src.indexOf(target, first + 1);
  if (second >= 0) throw new Error('Anchor matched multiple times for ' + label);
  return src.slice(0, first) + replacement + src.slice(first + target.length);
}
function checkAddedGuardrails(before, after, label) {
  const count = (s, re) => (s.match(re) || []).length;
  assert.strictEqual(count(after, /\r/g) - count(before, /\r/g), 0, 'CR introduced in ' + label);
  assert.strictEqual(count(after, /\u2014/g) - count(before, /\u2014/g), 0, 'U+2014 em dash introduced in ' + label);
  assert.strictEqual(
    count(after, /\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort|budget_tokens|thinkingConfig)\b/gi) -
      count(before, /\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort|budget_tokens|thinkingConfig)\b/gi),
    0,
    '04.0 reasoning key introduced in ' + label
  );
}

// =========================================================================
// Exact verbatim C4P targets & replacements (matching 00895e8e byte-for-byte)
// =========================================================================

// Group A: linkRe + declared + dlinks + nDecl (used in all 7 full nodes, D4/C4 Build, AND LIB[3763..3770])
const DECL_L0_OLD = " const declared=F=>{const t=String(F&&F.cr1||'');const i=t.search(/DECLARED CHAIN\\b/);if(i<0)return null;const a=t.lastIndexOf('\\n',i)+1;const L=t.slice(a).split('\\n');const out=[L[0]];let on=false,pre=0;";
const DECL_L0_NEW = " const linkRe=(fld,tail)=>new RegExp('^\\\\s*(?:#+\\\\s*)?[*_]*\\\\s*'+(fld==='gr1'?'C':'D')+'?([0-9]+)[*_]*(?:[.:)](?![0-9])|\\\\s+[-‐-―−]{1,3}(?:\\\\s|$))[*_]*\\\\s*'+tail,'i'); const declared=(F,fld='cr1')=>{const t=String(F&&F[fld]||'').replace(/\\r\\n?/g,'\\n');const i=t.search(/DECLARED CHAIN\\b/);if(i<0)return null;const a=t.lastIndexOf('\\n',i)+1;const L=t.slice(a).split('\\n');const out=[L[0]],re=linkRe(fld,'\\\\S');let on=false,pre=0;";

const DECL_L1_OLD = "  for(const l of L.slice(1)){const num=/^\\s*(?:#+\\s*)?[*_]*\\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\\s+[-‐-―−]{1,3}(?:\\s|$))[*_]*\\s*\\S/i.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}";
const DECL_L1_NEW = "  for(const l of L.slice(1)){const num=re.test(l);  if(num){on=true;out.push(l);continue;}if(!on){if(l.trim()){if(/^\\s*#/.test(l)||++pre>3)break;}out.push(l);continue;}";

const DECL_L2_OLD = "   if(!l.trim()||/^\\s+\\S/.test(l)||/^\\s*[-*•]\\s/.test(l)){out.push(l);continue;}break;}";
const DECL_L2_NEW = "   if(!l.trim()||/^\\s+\\S/.test(l)||/^\\s*[-*•]\\s/.test(l)||/^\\s*[*_]*\\[L[1-4]\\]/i.test(l)){out.push(l);continue;}break;}";

const DLINKS_OLD = " const dlinks=F=>{const t=declared(F);if(!t)return [];const L=[];let cur=null;for(const l of t.split('\\n').slice(1)){const m=l.match(/^\\s*(?:#+\\s*)?[*_]*\\s*D?([0-9]+)[*_]*(?:[.:)](?![0-9])|\\s+[-‐-―−]{1,3}(?:\\s|$))[*_]*\\s*(.*)$/i);if(m){cur={n:+m[1],text:m[2]};L.push(cur);continue;}if(cur&&l.trim())cur.text+=' '+l.trim();}return L;};";
const DLINKS_NEW = " const dlinks=(F,fld='cr1')=>{const t=declared(F,fld);if(!t)return [];const L=[],re=linkRe(fld,'(.*)$');let cur=null;for(const l of t.split('\\n').slice(1)){const m=l.match(re);if(m){cur={n:+m[1],text:m[2]};L.push(cur);continue;}if(cur&&l.trim())cur.text+=' '+l.trim();}return L;}; const clinks=F=>dlinks(F,'gr1');";

const NDECL_OLD = " const nDecl=F=>{const L=dlinks(F);return L.length?Math.max(...L.map(x=>x.n)):0;};";
const NDECL_NEW = " const nDecl=(F,fld='cr1')=>{const L=dlinks(F,fld);return L.length?Math.max(...L.map(x=>x.n)):0;};";

// Group B: mismatch pairs + renum dual-scheme + dr1Map (LIB[3783,3788,3791..3794] and 7 full inline nodes)
const MM_0_OLD = " const mismatch=(labels,targets,lab,tlab)=>{const out=[];const TG=targets.map(x=>({k:x.k,w:stems(x.text),v:vkeys(x.text)}));const df={};TG.forEach(x=>x.w.forEach(w=>{df[w]=(df[w]||0)+1;}));";
const MM_0_NEW = " const mismatch=(labels,targets,lab,tlab)=>{const out=[],pairs=[];const TG=targets.map(x=>({k:x.k,w:stems(x.text),v:vkeys(x.text)}));const df={};TG.forEach(x=>x.w.forEach(w=>{df[w]=(df[w]||0)+1;}));";

const MM_5_OLD = "   if(best&&best.s>=3)out.push(lab+c.n+' (\"'+String(c.text).replace(/\\s+/g,' ').replace(/[\\[\\]\"*_#]/g,'').trim().slice(0,70)+'\") shares no verse and no distinctive word with '+tlab+c.n+' and matches '+tlab+best.k+' (score '+best.s+')');}";
const MM_5_NEW = "   if(best&&best.s>=3){pairs.push({from:c.n,to:best.k,score:best.s});out.push(lab+c.n+' (\"'+String(c.text).replace(/\\s+/g,' ').replace(/[\\[\\]\"*_#]/g,'').trim().slice(0,70)+'\") shares no verse and no distinctive word with '+tlab+c.n+' and matches '+tlab+best.k+' (score '+best.s+')');}}Object.defineProperty(out,'pairs',{value:pairs});";

const RENUM_91_OLD = "  const nd=nDecl(F),nc=nLink(F);const hd=[...new Set([...t.matchAll(/\\bD(\\d+)\\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\\bC(\\d+)\\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);";
const RENUM_91_NEW = "  const CL=clinks(F).map(x=>({k:x.n,text:x.text})),CB0=cblocks(F),CB=CB0.map(x=>({k:x.j,text:x.text}));const clMax=CL.length?Math.max(...CL.map(x=>x.k)):0;const Cref=CL.length?CL.concat(CB0.filter(x=>x.j>clMax).map(x=>({k:x.j,text:x.text}))):[];const nd=nDecl(F),nc=Math.max(nLink(F),clMax);const hd=[...new Set([...t.matchAll(/\\bD(\\d+)\\b/g)].map(m=>+m[1]))].filter(x=>nd&&x>nd);const hc=[...new Set([...t.matchAll(/\\bC(\\d+)\\b/g)].map(m=>+m[1]))].filter(x=>nc&&x>nc);";

const RENUM_92_OLD = "  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+' LINK blocks of [DR3]');";
const RENUM_92_NEW = "  if(hd.length)out.push('D'+hd.join(', D')+' above the '+nd+' declared links');if(hc.length)out.push('C'+hc.join(', C')+' above the '+nc+(CL.length&&nLink(F)<clMax?' declared [DR1] C links':' LINK blocks of [DR3]'));";

const RENUM_94_OLD = "   const CB=cblocks(F).map(x=>({k:x.j,text:x.text}));if(CB.length&&sd==='C')mismatch(closeLabels(t,'C'),CB,'C','[DR3] LINK block C').forEach(x=>out.push(x));}catch(e){}";
const RENUM_94_NEW = "   if(sd==='C'){const cL=closeLabels(t,'C');const mCB=CB.length?mismatch(cL,CB,'C','[DR3] LINK block C'):[];const mCL=Cref.length?mismatch(cL,Cref,'C','declared [DR1] C'):[];if(CB.length&&Cref.length){if(mCB.length&&mCL.length)mCB.forEach(x=>out.push(x));else if(mCB.length&&!mCL.length)Object.defineProperty(out,'dr1Map',{value:mCB.pairs.map(p=>'C'+p.from+' = '+(CL.some(x=>x.k===p.from)?'[DR1] C'+p.from+' = ':'')+'[DR3] LINK '+p.to)});}else if(CB.length){mCB.forEach(x=>out.push(x));}else if(Cref.length){mCL.forEach(x=>out.push(x));}}}catch(e){}";

// Group C: noteR (Build Synthesis, Build Independent Verdict, Panel Build, Format Markdown) & Build Save Body audit
const NOTER_OLD = " const noteR=(F,sd)=>{const r=renum(F,sd);return r.length?'\\n\\n[CLOSE-ROUND NUMBERING CHECK -- computed by the system, not by a model: ['+(sd==='D'?'CR4':'DR4')+'] does not keep the declared numbering (a TRIAL check): '+r.join('; ')+'. Grade by the D numbers of the DECLARED CHAIN in [CR1] and the C numbers of the [DR3] LINK blocks; the close round\\'s numbering does not govern.]':'';};";
const NOTER_NEW = " const noteR=(F,sd)=>{const r=renum(F,sd);const m=sd==='C'&&r&&r.dr1Map&&r.dr1Map.length?'[CLOSE-ROUND NUMBERING MAP -- computed by the system, not by a model: [DR4] numbers its C links by [DR1] DECLARED CHAIN rather than [DR3] LINK order ('+r.dr1Map.join('; ')+'). Grade C1..Cm by the [DR3] LINK blocks using this mapping; not a numbering violation.]':'';const v=r.length?'[CLOSE-ROUND NUMBERING CHECK -- computed by the system, not by a model: ['+(sd==='D'?'CR4':'DR4')+'] does not keep the declared numbering (a TRIAL check): '+r.join('; ')+'. Grade by the D numbers of the DECLARED CHAIN in [CR1] and the C numbers of the [DR3] LINK blocks (with [DR1] DECLARED CHAIN also accepted for [DR4] when declared); the close round\\'s numbering does not govern.]':'';return (m&&v)?'\\n\\n'+m+'\\n\\n'+v:(m||v)?'\\n\\n'+(m||v):'';};";

const BSB_AUDIT_OLD = "for(const sd of ['D','C']){let rn=[];try{rn=C4P.renum(d,sd);}catch(e){rn=[];}if(rn.length)FF.push('[AUDIT v25: CLOSE-ROUND NUMBERING CHECK ('+sd+'4) -- a TRIAL check: the '+(sd==='D'?'defender':'challenger')+'\\'s close round does not keep the declared numbering: '+rn.join('; ').replace(/[\\[\\]]/g,'')+'; the judges grade by the declared numbers. REVIEW THIS ROW.]');}";
const BSB_AUDIT_NEW = "for(const sd of ['D','C']){let rn=[];try{rn=C4P.renum(d,sd);}catch(e){rn=[];}if(sd==='C'&&rn&&rn.dr1Map&&rn.dr1Map.length)FF.push('[AUDIT v25: CLOSE-ROUND NUMBERING MAP (C4) -- informational: the challenger\\'s close round keeps DR1 DECLARED CHAIN numbers rather than DR3 LINK order ('+rn.dr1Map.join('; ').replace(/[\\[\\]]/g,'')+'); the judges grade by the DR3 LINK blocks using this mapping (not a violation).]');if(rn.length)FF.push('[AUDIT v25: CLOSE-ROUND NUMBERING CHECK ('+sd+'4) -- a TRIAL check: the '+(sd==='D'?'defender':'challenger')+'\\'s close round does not keep the declared numbering: '+rn.join('; ').replace(/[\\[\\]]/g,'')+'; the judges grade by the declared numbers. REVIEW THIS ROW.]');}";

function applyC4PCoreInline(code, label, opts = {}) {
  let s = code;
  s = replaceExactOnce(s, DECL_L0_OLD, DECL_L0_NEW, label + ':declared_l0');
  s = replaceExactOnce(s, DECL_L1_OLD, DECL_L1_NEW, label + ':declared_l1');
  s = replaceExactOnce(s, DECL_L2_OLD, DECL_L2_NEW, label + ':declared_l2');
  s = replaceExactOnce(s, DLINKS_OLD, DLINKS_NEW, label + ':dlinks');
  s = replaceExactOnce(s, NDECL_OLD, NDECL_NEW, label + ':nDecl');
  s = replaceExactOnce(s, MM_0_OLD, MM_0_NEW, label + ':mm_0');
  s = replaceExactOnce(s, MM_5_OLD + "\n  return out;};", MM_5_NEW + "\n  return out;};", label + ':mm_5');
  s = replaceExactOnce(s, RENUM_91_OLD, RENUM_91_NEW, label + ':renum_91');
  s = replaceExactOnce(s, RENUM_92_OLD, RENUM_92_NEW, label + ':renum_92');
  s = replaceExactOnce(s, RENUM_94_OLD, RENUM_94_NEW, label + ':renum_94');
  if (opts.hasNoteR) {
    s = replaceExactOnce(s, NOTER_OLD, NOTER_NEW, label + ':noteR');
  }
  s = replaceExactOnce(s, opts.retOld, opts.retNew, label + ':return');
  return s;
}

function buildSharedLibraryPatchJson(baseWf) {
  return {
    expect_base_versionId: baseWf.versionId,
    expect_lib_sha16: '80fd95616e55b350',
    ops: [
      { id: 'rev33_lib_decl0', target: 'lib', lib_index: 3763, find: DECL_L0_OLD, replace: DECL_L0_NEW },
      { id: 'rev33_lib_decl1', target: 'lib', lib_index: 3764, find: DECL_L1_OLD, replace: DECL_L1_NEW },
      { id: 'rev33_lib_decl2', target: 'lib', lib_index: 3765, find: DECL_L2_OLD, replace: DECL_L2_NEW },
      { id: 'rev33_lib_dlinks', target: 'lib', lib_index: 3767, find: DLINKS_OLD, replace: DLINKS_NEW },
      { id: 'rev33_lib_nDecl', target: 'lib', lib_index: 3770, find: NDECL_OLD, replace: NDECL_NEW },
      { id: 'rev33_lib_mm0', target: 'lib', lib_index: 3783, find: MM_0_OLD, replace: MM_0_NEW },
      { id: 'rev33_lib_mm5', target: 'lib', lib_index: 3788, find: MM_5_OLD, replace: MM_5_NEW },
      { id: 'rev33_lib_ren91', target: 'lib', lib_index: 3791, find: RENUM_91_OLD, replace: RENUM_91_NEW },
      { id: 'rev33_lib_ren92', target: 'lib', lib_index: 3792, find: RENUM_92_OLD, replace: RENUM_92_NEW },
      { id: 'rev33_lib_ren94', target: 'lib', lib_index: 3794, find: RENUM_94_OLD, replace: RENUM_94_NEW },
      {
        id: 'rev33_lib_ret_c4',
        target: 'lib',
        lib_index: 3809,
        find: ' return {refs,fresh,renum,declared,dlinks,cblocks,};})();',
        replace: ' return {refs,fresh,renum,dr1Map:F=>renum(F,\'C\').dr1Map||[],declared,dlinks,clinks,cblocks,};})();',
      },
      {
        id: 'rev33_lib_call_c4',
        target: 'lib',
        lib_index: 3820,
        find: "renumbered=C4P.renum({cr1:$('D1 Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw,dr4:raw},'C');",
        replace: "renumbered=C4P.renum({cr1:$('D1 Extract').first().json.raw,gr1:$('C1B Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw,dr4:raw},'C');",
      },
      {
        id: 'rev33_lib_ret_d4',
        target: 'lib',
        lib_index: 3842,
        find: ' return {refs,fresh,ofD,renum,declared,dlinks,cblocks,};})();',
        replace: ' return {refs,fresh,ofD,renum,dr1Map:F=>renum(F,\'C\').dr1Map||[],declared,dlinks,clinks,cblocks,};})();',
      },
    ],
  };
}

function patchBuildSynthesis(code) {
  let s = applyC4PCoreInline(code, 'Build Synthesis', {
    hasNoteR: true,
    retOld: ' return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,cblocks,press,noteL,all,};})();',
    retNew: ' return {refs,fresh,of,note,ofD,noteD,renum,dr1Map:F=>renum(F,\'C\').dr1Map||[],noteR,declared,dlinks,clinks,cblocks,press,noteL,all,};})();',
  });
  s = replaceExactOnce(
    s,
    "C4P.noteR({cr1,dr3,cr4},'D')",
    "C4P.noteR({cr1,gr1,dr3,cr4},'D')",
    'Build Synthesis:noteR_D'
  );
  s = replaceExactOnce(
    s,
    "C4P.noteR({cr1,dr3,dr4},'C')",
    "C4P.noteR({cr1,gr1,dr3,dr4},'C')",
    'Build Synthesis:noteR_C'
  );
  return s;
}

function patchBuildIndependentVerdict(code) {
  return applyC4PCoreInline(code, 'Build Independent Verdict', {
    hasNoteR: true,
    retOld: ' return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,cblocks,press,noteP,noteL,stored};})();',
    retNew: ' return {refs,fresh,of,note,ofD,noteD,renum,dr1Map:F=>renum(F,\'C\').dr1Map||[],noteR,declared,dlinks,clinks,cblocks,press,noteP,noteL,stored};})();',
  });
}

function patchPanelBuild(code) {
  return applyC4PCoreInline(code, 'Panel Build', {
    hasNoteR: true,
    retOld: ' return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,cblocks,press,noteP,noteL,stored};})();',
    retNew: ' return {refs,fresh,of,note,ofD,noteD,renum,dr1Map:F=>renum(F,\'C\').dr1Map||[],noteR,declared,dlinks,clinks,cblocks,press,noteP,noteL,stored};})();',
  });
}

function patchBuildSaveBody(code) {
  let s = applyC4PCoreInline(code, 'Build Save Body', {
    hasNoteR: false,
    retOld: ' return {refs,fresh,of,ofD,renum,declared,dlinks,cblocks,press,all,storeLine,stored};})();',
    retNew: ' return {refs,fresh,of,ofD,renum,dr1Map:F=>renum(F,\'C\').dr1Map||[],declared,dlinks,clinks,cblocks,press,all,storeLine,stored};})();',
  });
  s = replaceExactOnce(s, BSB_AUDIT_OLD, BSB_AUDIT_NEW, 'Build Save Body:audit_map');
  return s;
}

function patchFormatMarkdown(code) {
  let s = applyC4PCoreInline(code, 'Format Markdown', {
    hasNoteR: true,
    retOld: ' return {refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,cblocks,press,noteP,noteL,stored};})();',
    retNew: ' return {refs,fresh,of,note,ofD,noteD,renum,dr1Map:F=>renum(F,\'C\').dr1Map||[],noteR,declared,dlinks,clinks,cblocks,press,noteP,noteL,stored};})();',
  });
  s = replaceExactOnce(
    s,
    "C4P.noteR({cr1: r.claude_r1, dr3: r.challenger_r3, cr4: r.defender_r4},'D')",
    "C4P.noteR({cr1: r.claude_r1, gr1: r.engine_r1, dr3: r.challenger_r3, cr4: r.defender_r4},'D')",
    'Format Markdown:noteR_D'
  );
  s = replaceExactOnce(
    s,
    "C4P.noteR({cr1: r.claude_r1, dr3: r.challenger_r3, dr4: r.challenger_r4},'C')",
    "C4P.noteR({cr1: r.claude_r1, gr1: r.engine_r1, dr3: r.challenger_r3, dr4: r.challenger_r4},'C')",
    'Format Markdown:noteR_C'
  );
  return s;
}

function patchD4Extract(code) {
  return applyC4PCoreInline(code, 'D4 Extract', {
    hasNoteR: false,
    retOld: ' return {refs,fresh,ofD,renum,declared,dlinks,cblocks,};})();',
    retNew: ' return {refs,fresh,ofD,renum,dr1Map:F=>renum(F,\'C\').dr1Map||[],declared,dlinks,clinks,cblocks,};})();',
  });
}

function patchC4Extract(code) {
  let s = applyC4PCoreInline(code, 'C4 Extract', {
    hasNoteR: false,
    retOld: ' return {refs,fresh,renum,declared,dlinks,cblocks,};})();',
    retNew: ' return {refs,fresh,renum,dr1Map:F=>renum(F,\'C\').dr1Map||[],declared,dlinks,clinks,cblocks,};})();',
  });
  s = replaceExactOnce(
    s,
    "renumbered=C4P.renum({cr1:$('D1 Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw,dr4:raw},'C');",
    "renumbered=C4P.renum({cr1:$('D1 Extract').first().json.raw,gr1:$('C1B Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw,dr4:raw},'C');",
    'C4 Extract:renum_gr1'
  );
  return s;
}

function patchBuildSubsetC4P(code, label) {
  let s = code;
  s = replaceExactOnce(s, DECL_L0_OLD, DECL_L0_NEW, label + ':declared_l0');
  s = replaceExactOnce(s, DECL_L1_OLD, DECL_L1_NEW, label + ':declared_l1');
  s = replaceExactOnce(s, DECL_L2_OLD, DECL_L2_NEW, label + ':declared_l2');
  // D4 Build & C4 Build lack dlinks; insert right after declared return line on blank line before cblocks
  s = replaceExactOnce(
    s,
    "  return out.join('\\n').replace(/\\s+$/,'');};\n \n const cblocks=F=>",
    "  return out.join('\\n').replace(/\\s+$/,'');};\n" + DLINKS_NEW + "\n const cblocks=F=>",
    label + ':insert_dlinks_clinks'
  );
  s = replaceExactOnce(
    s,
    ' return {refs,declared,cblocks,};})();',
    ' return {refs,declared,dlinks,clinks,cblocks,};})();',
    label + ':return'
  );
  return s;
}

function patchD4Build(code) {
  let s = patchBuildSubsetC4P(code, 'D4 Build');
  s = replaceExactOnce(
    s,
    "const G1F={cr1:$('D1 Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw};",
    "const G1F={cr1:$('D1 Extract').first().json.raw,gr1:$('C1B Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw};",
    'D4 Build:G1F'
  );
  s = replaceExactOnce(
    s,
    "const G1CL=(()=>{try{const c=C4P.cblocks(G1F);return c.length?'THE C NUMBERS -- the LINK blocks of the challenger\\'s round 3 link round, in its order, read by the system; C<j> is the j-th block and no other:\\n'+c.map(x=>'C'+x.j+' = [DR3] '+x.head.slice(0,220)).join('\\n'):'';}catch(e){return '';}})();",
    "const G1CL=(()=>{try{const c=C4P.cblocks(G1F),cl=C4P.clinks(G1F);return c.length?'THE C NUMBERS -- the LINK blocks of the challenger\\'s round 3 link round, in its order, read by the system; C<j> is the j-th block and no other'+(cl.length?' (the challenger also declared C1..C'+cl.length+' in [DR1]; judges grade C1..Cm by [DR3] LINK blocks)':'')+':\\n'+c.map(x=>'C'+x.j+' = [DR3] '+x.head.slice(0,220)).join('\\n'):'';}catch(e){return '';}})();",
    'D4 Build:G1CL'
  );
  s = replaceExactOnce(
    s,
    "Keep the numbering: D1..Dn exactly as your round 1 DECLARED CHAIN numbers them, and C1..Cm as the challenger\\'s link round numbers its LINK blocks; do not renumber (the system flags a close round that does).",
    "Keep the numbering: D1..Dn exactly as your round 1 DECLARED CHAIN numbers them, and C1..Cm as the challenger\\'s link round numbers its [DR3] LINK blocks (with [DR1] DECLARED CHAIN C1..Cn also accepted in [DR4] when declared); do not renumber (the system flags a close round that does).",
    'D4 Build:prompt_numbering'
  );
  // N3 of WALL-13891 / WALL-13904 (Oracle-only ANSWER AT THE PRESSED VERSE block)
  s = replaceExactOnce(
    s,
    '[L1] another verse of its chapter, quoted with its reference; [L2] each word of that verse the challenger pressed, by its Strong\\\'s number from the [L2] SHEET, with its meaning; [L3] a verse of another passage, quoted with its reference;',
    '[L1] another verse of its chapter (from rounds 1 to 3), quoted with its reference; [L2] each word of that verse the challenger pressed, by its Strong\\\'s number from the [L2] SHEET, with its meaning; [L3] a verse of another passage (from rounds 1 to 3), quoted with its reference;',
    'D4 Build:N3_from_rounds_1_to_3'
  );
  return s;
}

function patchC4Build(code) {
  let s = patchBuildSubsetC4P(code, 'C4 Build');
  s = replaceExactOnce(
    s,
    "const G1F={cr1:$('D1 Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw};",
    "const G1F={cr1:$('D1 Extract').first().json.raw,gr1:$('C1B Extract').first().json.raw,dr3:$('C3B Extract').first().json.raw};",
    'C4 Build:G1F'
  );
  s = replaceExactOnce(
    s,
    "const G1CL=(()=>{try{const c=C4P.cblocks(G1F);return c.length?'YOUR C NUMBERS -- the LINK blocks of your round 3 link round, in its order, read by the system. Keep these numbers in this round: C<j> is the j-th block and no other; do not renumber or restate your links under new numbers:\\n'+c.map(x=>'C'+x.j+' = [DR3] '+x.head.slice(0,220)).join('\\n'):'';}catch(e){return '';}})();",
    "const G1CL=(()=>{try{const c=C4P.cblocks(G1F),cl=C4P.clinks(G1F);let s=c.length?'YOUR C NUMBERS -- the LINK blocks of your round 3 link round, in its order, read by the system. Keep these numbers in this round: C<j> is the j-th block and no other'+(cl.length?' (or keep your round 1 DECLARED CHAIN C1..C'+cl.length+' consistently; judges grade by [DR3] C1..Cm)':'')+'; do not renumber or restate your links under new numbers:\\n'+c.map(x=>'C'+x.j+' = [DR3] '+x.head.slice(0,220)).join('\\n'):'';if(cl.length)s+=(s?'\\n\\n':'')+'YOUR ROUND 1 DECLARED CHAIN C NUMBERS'+(c.length?' (also accepted in your close if kept consistently)':'')+':\\n'+cl.map(x=>'C'+x.n+' = [DR1] '+x.text.replace(/\\s+/g,' ').trim().slice(0,220)).join('\\n');return s;}catch(e){return '';}})();",
    'C4 Build:G1CL'
  );
  s = replaceExactOnce(
    s,
    "under the numbers your link round gave them (C1..Cm as its LINK blocks; D1..Dn as the defender\\'s round 1 DECLARED CHAIN): do not renumber (the system flags a close round that does);",
    "under the numbers your link round gave them (C1..Cm as its [DR3] LINK blocks, or your [DR1] DECLARED CHAIN C1..Cn if your round 1 declared one; D1..Dn as the defender\\'s round 1 DECLARED CHAIN): do not renumber (the system flags a close round that does);",
    'C4 Build:prompt_numbering'
  );
  return s;
}

const NODE_PATCHERS = [
  ['Build Synthesis', patchBuildSynthesis],
  ['Build Independent Verdict', patchBuildIndependentVerdict],
  ['Panel Build', patchPanelBuild],
  ['Build Save Body', patchBuildSaveBody],
  ['Format Markdown', patchFormatMarkdown],
  ['D4 Extract', patchD4Extract],
  ['C4 Extract', patchC4Extract],
  ['D4 Build', patchD4Build],
  ['C4 Build', patchC4Build],
];

function main() {
  const baseRaw = fs.readFileSync(BASE_PATH, 'utf8');
  const baseWf = JSON.parse(baseRaw);
  const childWf = JSON.parse(fs.readFileSync(CHILD_PATH, 'utf8'));
  const baseCanon = canonMd5(baseWf);

  if (!IS_STACKED) {
    assert.strictEqual(baseWf.versionId, '00895e8e-1098-4fbd-b83b-2dc9509fc0ea', 'Unexpected base versionId');
    assert.strictEqual(baseCanon.md5, '5983bdac0bcce4a0e1cb792102658440', 'Unexpected base canon_md5');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rev33_repack_'));
  let candWf;
  let ledger;
  try {
    // Stage 1: apply Shared Library LIB edits via tools/repack_lib.js
    const libPatchPath = path.join(tmpDir, 'rev33_lib_patch.json');
    const stage1Out = path.join(tmpDir, 'wf_stage1.json');
    fs.writeFileSync(libPatchPath, JSON.stringify(buildSharedLibraryPatchJson(baseWf), null, 2));
    ledger = repack(BASE_PATH, libPatchPath, stage1Out, CHILD_PATH, null);

    // Stage 2: patch the 9 inline C4P / N3 nodes cleanly
    candWf = JSON.parse(fs.readFileSync(stage1Out, 'utf8'));
    for (const [name, fn] of NODE_PATCHERS) {
      const node = candWf.nodes.find(n => n.name === name);
      assert(node && node.parameters && typeof node.parameters.jsCode === 'string', 'Missing Code node: ' + name);
      const before = node.parameters.jsCode;
      const after = fn(before);
      assert.notStrictEqual(after, before, 'No-op patch on ' + name);
      checkAddedGuardrails(before, after, name);
      node.parameters.jsCode = after;
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Check Shared Library added lines guardrails & LIB length invariance
  const baseSl = baseWf.nodes.find(n => n.name === 'Shared Library');
  const candSl = candWf.nodes.find(n => n.name === 'Shared Library');
  const baseSlParts = libcore.splitLib(baseSl.parameters.jsCode);
  const candSlParts = libcore.splitLib(candSl.parameters.jsCode);
  assert.strictEqual(candSlParts.lines.length, baseSlParts.lines.length, 'LIB line count changed!');
  assert.strictEqual(candSlParts.lines.length, 3953);
  for (let i = 0; i < candSlParts.lines.length; i++) {
    if (candSlParts.lines[i] !== baseSlParts.lines[i]) {
      checkAddedGuardrails(baseSlParts.lines[i], candSlParts.lines[i], 'Shared Library LIB[' + i + ']');
    }
  }

  const outWfPath = path.resolve(OUT_DIR, OUT_WF_NAME);
  fs.writeFileSync(outWfPath, JSON.stringify(candWf, null, 2) + '\n', 'utf8');

function runFullAstScopeAudit(mainWf, childWf) {
  const parts = libcore.splitLib(mainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const outOfScope = [], tdz = [], parseErrors = [];
  let parsed = 0;
  for (const k of Object.keys(parts.map)) {
    const src = libcore.rebuild(parts.lines, parts.map[k]);
    try {
      const res = analyzeScope(src, { params: ['$', '$input'] });
      parsed++;
      for (const f of res.findings) {
        if (f.kind === 'OUT_OF_SCOPE_LEXICAL') outOfScope.push({ source: 'MAP:' + k, ...f });
        else if (f.kind === 'SAME_BLOCK_TDZ') tdz.push({ source: 'MAP:' + k, ...f });
      }
    } catch (e) {
      parseErrors.push({ source: 'MAP:' + k, error: e.message });
    }
  }
  for (const [label, wf] of [['main', mainWf], ['child', childWf]]) {
    for (const n of wf.nodes) {
      if (n.name === 'Shared Library') continue;
      const code = n.parameters && typeof n.parameters.jsCode === 'string' ? n.parameters.jsCode : null;
      if (code === null || libcore.isStub(code)) continue;
      try {
        const res = analyzeScope(code, { params: ['$', '$input', '$json', '$execution', '$runIndex', 'items'] });
        parsed++;
        for (const f of res.findings) {
          if (f.kind === 'OUT_OF_SCOPE_LEXICAL') outOfScope.push({ source: label + ':' + n.name, ...f });
          else if (f.kind === 'SAME_BLOCK_TDZ') tdz.push({ source: label + ':' + n.name, ...f });
        }
      } catch (e) {
        parseErrors.push({ source: label + ':' + n.name, error: e.message });
      }
    }
  }
  return { parsed, outOfScope, tdz, parseErrors };
}

  // Verify unpack_lib + AST scope audit across ALL 254 sources (Main + Child)
  const unpackRes = unpack(outWfPath, null);
  assert.strictEqual(unpackRes.report.ok, true, 'unpack_lib Main failed: ' + JSON.stringify(unpackRes.report.failures));
  const unpackChild = unpack(CHILD_PATH, null, { libFrom: outWfPath });
  assert.strictEqual(unpackChild.report.ok, true, 'unpack_lib Child failed: ' + JSON.stringify(unpackChild.report.failures));
  const ast = runFullAstScopeAudit(candWf, childWf);
  assert.strictEqual(ast.parseErrors.length, 0, 'AST parseErrors: ' + JSON.stringify(ast.parseErrors));
  assert.strictEqual(ast.outOfScope.length, 0, 'AST outOfScope: ' + JSON.stringify(ast.outOfScope));
  assert.strictEqual(ast.tdz.length, 0, 'AST tdz: ' + JSON.stringify(ast.tdz));

  // Verify exact modified node set = 10 nodes (Shared Library + 9 inline nodes)
  const expectedNames = ['Shared Library', ...NODE_PATCHERS.map(x => x[0])].sort();
  const nodeHashes = {};
  const operations = [];
  const revertOperations = [];
  const diffLines = [
    '# Revision 33 (`REV33-CLOSE-ROUND-NUMBERING-AND-D4N3`) -- Verbatim Node & LIB Diff Summary',
    '',
    '- Base: `' + path.relative(ROOT, BASE_PATH).replace(/\\/g, '/') + '` (`versionId=' + baseWf.versionId + '`, `canon_md5=' + baseCanon.md5 + '`)',
  ];

  const changedNames = [];
  for (let i = 0; i < baseWf.nodes.length; i++) {
    const bn = baseWf.nodes[i];
    const cn = candWf.nodes[i];
    assert.strictEqual(bn.name, cn.name);
    assert.strictEqual(bn.id, cn.id);
    const bp = pyJsonDumps(bn.parameters || {});
    const cp = pyJsonDumps(cn.parameters || {});
    if (bp !== cp) {
      changedNames.push(cn.name);
      nodeHashes[cn.name] = {
        id: cn.id,
        before_sha256: sha256(bp),
        after_sha256: sha256(cp),
        before_js_sha256: sha256(bn.parameters.jsCode || ''),
        after_js_sha256: sha256(cn.parameters.jsCode || ''),
        before_js_len: (bn.parameters.jsCode || '').length,
        after_js_len: (cn.parameters.jsCode || '').length,
      };
      operations.push({
        type: 'updateNode',
        nodeId: cn.id,
        nodeName: cn.name,
        updates: { parameters: cn.parameters },
      });
      revertOperations.push({
        type: 'updateNode',
        nodeId: bn.id,
        nodeName: bn.name,
        updates: { parameters: bn.parameters },
      });
    }
  }
  assert.deepStrictEqual(changedNames.sort(), expectedNames, 'Unexpected modified node list: ' + JSON.stringify(changedNames));

  const candCanon = canonMd5(candWf);
  const manifest = {
    package: 'REV33-CLOSE-ROUND-NUMBERING-AND-D4N3',
    workflow_id: 'moMxiV4Irg1uRBZN',
    workflow_name: candWf.name,
    base_snapshot: path.relative(ROOT, BASE_PATH).replace(/\\/g, '/'),
    base_version_id: baseWf.versionId,
    base_canon_md5: baseCanon.md5,
    base_canon_bytes: baseCanon.bytes,
    base_lib_sha16: ledger.base_lib_sha16,
    candidate_file: path.relative(ROOT, outWfPath).replace(/\\/g, '/'),
    candidate_canon_md5: candCanon.md5,
    candidate_canon_bytes: candCanon.bytes,
    lib_sha16: ledger.new_lib_sha16,
    shared_library_changed: true,
    shared_library_lib_lines_changed: ledger.lib_lines_changed.map(x => ({ lib_index: x.lib_index, users: x.users })),
    shared_library_map_sources_changed: ledger.map_sources_changed.map(x => x.entry),
    child_changed: false,
    modified_node_count: changedNames.length,
    modified_nodes: expectedNames,
    ast_scope_audit: {
      parsed: ast.parsed,
      out_of_scope_lexical: ast.outOfScope.length,
      same_block_tdz: ast.tdz.length,
      parse_errors: ast.parseErrors.length,
    },
    node_hashes: nodeHashes,
  };
  fs.writeFileSync(path.resolve(OUT_DIR, OUT_MANIFEST_NAME), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  if (!IS_STACKED) {
    fs.writeFileSync(
      path.join(OUT_DIR, 'update_workflow_ops_rev33.json'),
      JSON.stringify({ package: manifest.package, workflowId: candWf.id, operations }, null, 2) + '\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(OUT_DIR, 'revert_rev33.json'),
      JSON.stringify({
        package: manifest.package + '-REVERT',
        workflowId: baseWf.id,
        target_versionId: baseWf.versionId,
        target_canon_md5: baseCanon.md5,
        operations: revertOperations,
      }, null, 2) + '\n',
      'utf8'
    );

    // Emit concise human-readable line-level diff ledger
    diffLines.push(
      '- Candidate: `' + manifest.candidate_file + '` (`canon_md5=' + candCanon.md5 + '`, `lib_sha16=' + ledger.new_lib_sha16 + '`, `' + changedNames.length + '/' + candWf.nodes.length + '` nodes modified, `child_changed=false`)',
      '',
      '## 1. `Shared Library` (`LIB[3763..3842]` + Rebuilt MAP Entries `' + ledger.map_sources_changed.map(x => x.entry).join('`, `') + '`)',
      ''
    );
    for (let i = 0; i < baseSlParts.lines.length; i++) {
      if (baseSlParts.lines[i] !== candSlParts.lines[i]) {
        diffLines.push(
          '- **`LIB[' + i + ']`** (`users=' + JSON.stringify(libcore.usersOfLine(candSlParts.map, i)) + '`):',
          '  - BEFORE: `' + baseSlParts.lines[i] + '`',
          '  - AFTER:  `' + candSlParts.lines[i] + '`'
        );
      }
    }
    diffLines.push('', '## 2. Modified Non-Stub Code Nodes (`9` nodes)', '');
    for (const [name] of NODE_PATCHERS) {
      const bl = (baseWf.nodes.find(n => n.name === name).parameters.jsCode || '').split('\n');
      const cl = (candWf.nodes.find(n => n.name === name).parameters.jsCode || '').split('\n');
      const h = nodeHashes[name];
      diffLines.push('### `' + name + '` (`' + h.id + '`, `jsCode ' + h.before_js_len + ' -> ' + h.after_js_len + '`)', '');
      for (let idx = 0; idx < Math.max(bl.length, cl.length); idx++) {
        if (bl[idx] !== cl[idx]) {
          diffLines.push('- **L' + (idx + 1) + '**:');
          diffLines.push('  - BEFORE: `' + String(bl[idx] || '') + '`');
          diffLines.push('  - AFTER:  `' + String(cl[idx] || '') + '`');
        }
      }
      diffLines.push('');
    }
    fs.writeFileSync(path.join(OUT_DIR, 's1_verbatim_diffs.md'), diffLines.join('\n'), 'utf8');
  }

  console.log(JSON.stringify({
    ok: true,
    package: manifest.package,
    base_canon_md5: manifest.base_canon_md5,
    candidate_canon_md5: manifest.candidate_canon_md5,
    base_lib_sha16: manifest.base_lib_sha16,
    lib_sha16: manifest.lib_sha16,
    modified_node_count: manifest.modified_node_count,
    modified_nodes: manifest.modified_nodes,
    map_sources_changed: manifest.shared_library_map_sources_changed,
    ast_scope_audit: manifest.ast_scope_audit,
  }, null, 2));
}

main();
