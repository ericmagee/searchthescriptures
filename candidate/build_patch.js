#!/usr/bin/env node
'use strict';
// build_patch.js — writes candidate/patch_phase2.json from the live base (inputs/wf_main_moMxiV4Irg1uRBZN.json).
// Every op is an exact find/replace on one named target; repack_lib.js refuses an op whose find text is not
// present exactly `count` times. Library targets use the 0-based /*LIB*/ array index (LIB[i]).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));
const base = C.loadWorkflow(fs.readFileSync(path.join(ROOT, 'inputs', 'wf_main_moMxiV4Irg1uRBZN.json'), 'utf8')).wf;
const lib = C.splitLib(base.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const node = n => base.nodes.find(x => x.name === n).parameters.jsCode;
const ops = [];
const must = (hay, find, label) => { if (!hay.includes(find)) throw new Error('find text not in ' + label); };

// ---------------------------------------------------------------------------------------------
// FIX 1 (Assume Check Build, line 30): vp524Verses also reads the reverse order  "quote" (Reference)
// used by meta/muse-spark-1.3, besides  Reference "quote" / Reference: "quote" / Reference margin "quote".
// The live forward matches of every text are taken first, in the live order, and only then the reverse-order
// matches, so texts whose reverse-order quotes add nothing new yield exactly the live list (same entries, same order). The
// reverse form needs the parenthesis to open right after the closing quote (an [Ln] tag may stand between) and
// to begin with a Book c:v[-v] reference (", ..." or "; ..." may follow it inside), so "claim" (Commitment 7),
// "claim" (DR2), "claim" (G1080) and "claim" (see Luke 1:27) never match; no match crosses a newline.
// ---------------------------------------------------------------------------------------------
const REF = String.raw`(?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d+:\d+(?:[-\u2013]\d+)?`;
const F1_FIND = 'const vp524Verses=ts=>{const by=new Map();for(const t of ts)for(const m of String(t||\'\').matchAll(/((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\d+:\\d+(?:[-\\u2013]\\d+)?)(?: margin)?:?[ \\t]*["\\u201c]([^"\\u201d\\n]{2,})["\\u201d]/g)){if(!by.has(m[1]))by.set(m[1],[]);by.get(m[1]).push(m[2]);}';
const F1_REPL = 'const vp524Verses=ts=>{const by=new Map();const put=(r,w)=>{if(!by.has(r))by.set(r,[]);by.get(r).push(w);};for(const t of ts)for(const m of String(t||\'\').matchAll(/(' + REF + ')(?: margin)?:?[ \\t]*["\\u201c]([^"\\u201d\\n]{2,})["\\u201d]/g))put(m[1],m[2]);for(const t of ts)for(const m of String(t||\'\').matchAll(/["\\u201c]([^"\\u201d\\n]{2,})["\\u201d][ \\t]*(?:\\[L[1-4]\\][ \\t]*)?\\([ \\t]*(' + REF + ')(?:[ \\t]*(?:[,;]|\\[L[1-4]\\])[^()\\n]*)?\\)/g))put(m[2],m[1]);';
must(node('Assume Check Build'), F1_FIND, 'Assume Check Build');
ops.push({ id: 'FIX1-vp524Verses-reverse-order', target: 'node', workflow: 'main', node: 'Assume Check Build', find: F1_FIND, replace: F1_REPL, count: 1 });

// ---------------------------------------------------------------------------------------------
// FIX 3 (LIB[2773], the ASK 527 RESPONSE block; users: Send Back Record, Alt Send Back Record,
// R2 Alt Send Back Record): pkgSBC reads the colon form
//     SENDBACK S<n>: KEEP|KEPT|CHANGE|CHANGED [AS TO THE COUNT] [--|:] <why>
// for an item that no SENDBACK || line, dash line (pkgGDS) or RESPONSE line answered (those still win).
// Needs the word SENDBACK, the item number, a colon and the answer word right after it, so prose
// ("as noted in S4", "SENDBACK S3 was reviewed", "SENDBACK S3: reviewed") is never read. "CHANGE TO"
// (the || form's words) is left to the || readers. KEEP/KEPT -> KEEP. CHANGE/CHANGED -> CHANGE, whose TO is:
// the WHY itself when it begins RETRACTED or WITHDRAWN (the send-back prompt's retraction form); else the
// line of the reply whose head matches the flagged line's head by ASK 527's own __hk rule (first later line,
// else the nearest earlier line, never another SENDBACK line). With no TO the item stays WRITTEN, NOT READ.
// ---------------------------------------------------------------------------------------------
const L2773 = lib.lines[2773];
const F3_FIND = "if(hit)A[id]={ans:'CHANGE',to:hit,why,line:l};}});}";
if (C.usersOfLine(lib.map, 2773).join('|') !== 'Alt Send Back Record|R2 Alt Send Back Record|Send Back Record') throw new Error('LIB[2773] users changed');
must(L2773, F3_FIND, 'LIB[2773]');
const F3_REPL = "if(hit)A[id]={ans:'CHANGE',to:hit,why,line:l};}});\n" +
  " /* pkgSBC (Phase 2 Fix 3): a \"SENDBACK Sn: KEEP|KEPT|CHANGE|CHANGED [AS TO THE COUNT] -- why\" line (no double bar) answers item Sn when no line above answered it. KEEP and KEPT read KEEP. For CHANGE and CHANGED, TO is the reply line whose head matches the flagged line's head by the ASK 527 rule (later lines first, then earlier lines nearest first, never a SENDBACK line; an ANSWER CHECK item may match the same verse under another round bracket; among several, the one sharing most MEANS words with the flagged line); else the WHY when it begins RETRACTED or WITHDRAWN; with neither the item stays WRITTEN, NOT READ. In a JSON reply the WHY and the TO lose a trailing quote, comma and closing brackets. */\n" +
  " const __sbc=/^SENDBACK\\s*:?\\s*(?:ITEM\\s*)?#?\\s*S\\s*(\\d+)\\s*:\\s*(KEEP|KEPT|CHANGED|CHANGE(?!\\s+TO\\b))\\b(?:\\s+AS\\s+TO\\s+THE\\s+COUNT\\b)?\\s*(?:--|\\u2014|\\u2013|:)?\\s*(.*)$/i;\n" +
  " const __mw=s=>{const m=String(s==null?'':s).match(/MEANS\\s*(?:\\[[^\\]]*\\])?\\s*:\\s*[\"\\u201c]([^\"\\u201d]*)/i);return new Set((m?m[1]:'').toLowerCase().replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w.length>2));};const __ack=s=>{const g=__hk(s);return g&&/^ANSWER CHECK /.test(g.k)?g.k.replace(/\\s*\\[[^\\]]*\\]$/,''):null;};\n" +
  "  __rl.forEach((l,i)=>{if(/\\|\\|/.test(l))return;const m=l.match(__sbc);if(!m)return;const id='S'+(+m[1]);if(A[id])return;const it=(b.items||[]).find(y=>String(y.sid).toUpperCase()===id);if(!it)return;const ans=/^(?:KEEP|KEPT)$/i.test(m[2])?'KEEP':'CHANGE';const why=(J?String(m[3]||'').replace(/\"\\s*,?\\s*[}\\]]*\\s*$/,''):String(m[3]||'')).trim();\n" +
  "   if(ans==='KEEP'){A[id]={ans:'KEEP',to:'',why,line:l};return;}const h=__hk(it.line);const pool=__rl.slice(i+1).concat(__rl.slice(0,i).reverse()).filter(x=>!__sbc.test(x));\n" +
  "   let c=h?pool.filter(x=>{const g=__hk(x);return !!g&&g.k===h.k&&g.f===h.f;}):[];if(!c.length&&h&&/^ANSWER CHECK /.test(h.k)){const k0=__ack(it.line);c=pool.filter(x=>__ack(x)===k0);}\n" +
  "   let hit=c.length?c[0]:null;if(c.length>1){const w0=__mw(it.line);let best=-1;for(const x of c){let s=0;for(const y of __mw(x))if(w0.has(y))s++;if(s>best){best=s;hit=x;}}}if(!hit&&/^(?:RETRACTED|WITHDRAWN)\\b/i.test(why))hit=why;if(hit&&J)hit=String(hit).replace(/\"\\s*,?\\s*[}\\]]*\\s*$/,'').trim();if(hit)A[id]={ans:'CHANGE',to:hit,why,line:l};});}";
ops.push({ id: 'FIX3-sendback-colon-form-pkgSBC', target: 'lib', lib_index: 2773, find: F3_FIND, replace: F3_REPL, count: 1 });

// ---------------------------------------------------------------------------------------------
// FIX 2 (ASK 525 vs ASK 531): a round 2 charge not carried into the round 3 list (r2:true, numbered 91 and up
// by vp525R2, Assume Check Build L24-27) is RECORD-ONLY, as ASK 525 states. Its fact rows stay in acx.facts and
// in the E-ASSUME log with every judge's grade (unchanged), but it never becomes an E-ASSUME item:
//   (a) LIB[3563] acx531Items (23 MAP users; Send Back Build / Alt / R2 Alt build their E-ASSUME send-backs from it)
//   (b) Assume Check Record L79 (the ITEM (ENFORCED) log rows) and its local acx531Items copy L19 (kept identical
//       to the library text; not called in the node).
// Round 3 premises (r2:false, 1..6) keep every ASK 531 path: items, KEEP verse test, CHANGE count test, pkgPS.
// ---------------------------------------------------------------------------------------------
const F2_LIB_FIND = 'for(const f of acx.facts){if(!f||!f.both_not_stated)continue;';
const F2_LIB_REPL = 'for(const f of acx.facts){if(!f||!f.both_not_stated||f.r2)continue;';
must(lib.lines[3563], F2_LIB_FIND, 'LIB[3563]');
ops.push({ id: 'FIX2a-acx531Items-r2-record-only', target: 'lib', lib_index: 3563, find: F2_LIB_FIND, replace: F2_LIB_REPL, count: 1 });
must(node('Assume Check Record'), F2_LIB_FIND, 'Assume Check Record');
ops.push({ id: 'FIX2b-AssumeCheckRecord-local-acx531Items-r2', target: 'node', workflow: 'main', node: 'Assume Check Record', find: F2_LIB_FIND, replace: F2_LIB_REPL, count: 1 });
const F2_REC_FIND = "if(both)for(const j of spared)if(j.grade==='SPARED')items.push(";
must(node('Assume Check Record'), F2_REC_FIND, 'Assume Check Record');
ops.push({ id: 'FIX2c-AssumeCheckRecord-no-r2-items', target: 'node', workflow: 'main', node: 'Assume Check Record', find: F2_REC_FIND, replace: "if(both&&!p.r2)for(const j of spared)if(j.grade==='SPARED')items.push(", count: 1 });

// ---------------------------------------------------------------------------------------------
// FIX 4 (Question Round): (a) QR Final L60 and QR Follow Final L83 give each answer call max_tokens 16000
// (was 4000, both routes), so a reasoning model does not spend the whole budget before writing (43103 Q5:
// finish "length", empty answer). (b) qrQA in QR Follow Build, QR Follow Final and QR Merge (identical L45)
// reads an empty or blank reply as no answer (null), so qfCheck refuses a follow-up on it and QR Merge does not
// count it; (c) qrLine (L47, same three nodes) prints why there is no answer when the reply was cut at its limit.
// ---------------------------------------------------------------------------------------------
for (const n of ['QR Final', 'QR Follow Final']) { const t = node(n); if (countOcc(t, 'max_tokens:4000') !== 2) throw new Error(n + ' max_tokens:4000 count'); ops.push({ id: 'FIX4a-' + n.replace(/ /g, '') + '-max_tokens', target: 'node', workflow: 'main', node: n, find: 'max_tokens:4000', replace: 'max_tokens:16000', count: 2 }); }
const F4B_FIND = 'const a=raw?qrText(raw):null;';
const F4B_REPL = "const a0=raw?qrText(raw):null;const a=a0!=null&&String(a0).trim()!==''?a0:null;";
const F4C_FIND = "(x.answer==null?'(no answer)':qrSafe(x.answer))";
const F4C_REPL = "(x.answer==null?(/^(?:length|max_tokens)$/.test(String(x.finish||''))?'(no answer: the reply was cut off at its token limit)':'(no answer)'):qrSafe(x.answer))";
for (const n of ['QR Follow Build', 'QR Follow Final', 'QR Merge']) {
  must(node(n), F4B_FIND, n); must(node(n), F4C_FIND, n);
  ops.push({ id: 'FIX4b-' + n.replace(/ /g, '') + '-qrQA-empty-is-null', target: 'node', workflow: 'main', node: n, find: F4B_FIND, replace: F4B_REPL, count: 1 });
  ops.push({ id: 'FIX4c-' + n.replace(/ /g, '') + '-qrLine-cut-note', target: 'node', workflow: 'main', node: n, find: F4C_FIND, replace: F4C_REPL, count: 1 });
}
function countOcc(h, s) { let c = 0, i = -1; while ((i = h.indexOf(s, i + 1)) >= 0) c++; return c; }

const patch = {
  id: 'PHASE2-CANDIDATE', note: 'Phase 2 candidate patch, generated by candidate/build_patch.js from the live base. Library index = 0-based /*LIB*/ array index.',
  expect_base_versionId: base.versionId, expect_lib_sha16: C.libSha16(lib.lines), ops,
};
const extra = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : null; // optional further ops (Fix 2 / Fix 4) once specified
if (extra) patch.ops.push(...extra.ops);
fs.writeFileSync(path.join(ROOT, 'candidate', 'patch_phase2.json'), JSON.stringify(patch, null, 1));
console.log('wrote candidate/patch_phase2.json with ' + patch.ops.length + ' ops: ' + patch.ops.map(o => o.id).join(', '));
