#!/usr/bin/env node
'use strict';
// build_rev12.js -- Deterministic Revision 12 (REV12-43407) Candidate Package Builder
// Baseline Main: live_snapshots/wf_main_rev11_readback.json (moMxiV4Irg1uRBZN, aca1ef87)
// Baseline Child: live_snapshots/wf_child_rev7_readback.json (MqQHRl7mQQ0z8QdT, ff37b161; 0 edits needed per ASK 465/578)
// ZERO live writes, ZERO new nodes/IFs/connections, ZERO reasoning/effort fields, ZERO SQL edits, ZERO DG/corpus text.
const fs = require('fs');
const path = require('path');
const C = require('../tools/libcore');
const { repack } = require('../tools/repack_lib');
const { unpack } = require('../tools/unpack_lib');
const { diffWf } = require('../tools/make_revert');

const ROOT = path.resolve(__dirname, '..');
const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev11_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev7_readback.json');
const CAND_DIR = path.join(ROOT, 'candidate');
const PATCH_OUT = path.join(CAND_DIR, 'patch_rev12.json');
const CAND_MAIN_OUT = path.join(CAND_DIR, 'wf_main_rev12_candidate.json');
const REVERT_OUT = path.join(CAND_DIR, 'revert_rev12.json');

const sanitizeJsonText = s => s.replace(/\r/g, '').replace(/\u2014/g, '\\u2014');

const patch = {
  package: 'REV12-43407',
  description: 'Revision 12 on top of live Rev 11 (aca1ef87 / ff37b161): 12.1 E-PRESS symmetric footing (markdown strip + press_vq/press_lex + [L2]/[L3] layer chain preservation + L2 Words/Lexicon grounding + TASK 2 [L4] boundary); 12.2 E-ASSUME clause-coherent symmetric code check (NAMES SCATTERED vs single-clause POSSIBLY STATED, keeping NO NAMES guarded); 12.3 6.4e-1 Pn, prefix + 6.4e-6 possessive APPLIED tail; 12.4 pkgRFL + 6.4e-3 duplicate FORCED dedup; 12.5 LIB[3877] OpenRouter zero/null cost fallback.',
  expect_base_versionId: 'aca1ef87-cb1d-4cf0-8fb7-05ce5d83e5ba',
  expect_lib_sha16: '4231a77b722d67f8',
  build_idx: true,
  ops: [
    // =========================================================================
    // 12.3a & 12.3b: BUG-43407-1 (6.4e-1 P<n>, prefix) & BUG-43407-2 (6.4e-6 possessive APPLIED tail)
    // =========================================================================
    {
      id: 'REV12-12.3a-LIB1477-64E1-PREFIX',
      target: 'lib',
      lib_index: 1477,
      find: 'const sm=__sbj.match(/^(D\\d+)\\s+vs\\.?\\s+(C\\d+)(?:\\s*\\([^)]*\\))?$/i);',
      replace: 'const sm=__sbj.match(/^(?:P\\d+(?:\\s*,\\s*|\\s+))?(D\\d+)\\s+vs\\.?\\s+(C\\d+)(?:\\s*\\([^)]*\\))?$/i);',
      count: 1,
    },
    {
      id: 'REV12-12.3b-LIB1477-64E6-POSSESSIVE',
      target: 'lib',
      lib_index: 1477,
      find: 'if(!map.has(__al)&&/^\\s*APPLIED\\s*:/i.test(nrm(__al))){const __nw=__al.replace(/;\\s*so\\s+(?:(?:(?:(?:Premise|Link)\\s+\\d+|[DC]\\d+|(?:the\\s+)?keystone)(?:\\s+(?:and|,)\\s+(?:the\\s+)?(?:keystone|(?:Premise|Link)\\s+\\d+|[DC]\\d+))*\\s+(?:is|are|was|were|remains?|stands?)\\s+))?(?:UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|BROKEN)\\b[^.,;]*([,;.].*)?$/i,(_,__tl)=>\'; so \'+__gt+(__tl||\'.\'));if(__nw!==__al)map.set(__al,{sid:__rz.sid,to:__nw,over:[],derived:true});break;}}',
      replace: 'if(!map.has(__al)&&/^\\s*APPLIED\\s*:/i.test(nrm(__al))){const __nw=__al.replace(/;\\s*so\\s+(?:(?:(?:(?:Premise|Link)\\s+\\d+|[DC]\\d+(?:[\'\\u2019]s(?:\\s+[^\\s.,;]+){1,5})?|(?:the\\s+)?keystone)(?:\\s+(?:and|,)\\s+(?:the\\s+)?(?:keystone|(?:Premise|Link)\\s+\\d+|[DC]\\d+(?:[\'\\u2019]s(?:\\s+[^\\s.,;]+){1,5})?))*\\s+(?:is|are|was|were|remains?|stands?)\\s+))?(?:UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|BROKEN)\\b[^.,;]*([,;.].*)?$/i,(_,__tl)=>\'; so \'+__gt+(__tl||\'.\'));if(__nw!==__al)map.set(__al,{sid:__rz.sid,to:__nw,over:[],derived:true});break;}}',
      count: 1,
    },

    // =========================================================================
    // 12.4a, 12.4b, 12.4c: BUG-43407-3 (pkgRFL + 6.4e-3 duplicate FORCED dedup)
    // =========================================================================
    {
      id: 'REV12-12.4a-LIB1458-PKGRFL',
      target: 'lib',
      lib_index: 1458,
      find: 'if(g9.some(g=>/LINK BROKEN$/.test(String(g||\'\')))){map.delete(o9);items.push',
      replace: 'if(g9.some(g=>/LINK BROKEN$/.test(String(g||\'\')))){const __fEx=[...map.entries()].some(([oo,cc])=>oo!==o9&&!cc.dropLine&&String(cc.to||\'\').split(\'\\n\').some(sl=>{const fm=nrm(sl).match(/^\\s*(?:[-\\u2022]|\\d+[.)])?\\s*FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*(D\\d+)\\s+VS\\.?\\s+(C\\d+)\\b/i);return fm&&(fm[1]+\' VS \'+fm[2]).toUpperCase()===c9.rfl;}));if(__fEx){map.set(o9,{...c9,to:\'\',dropLine:true});continue;}map.delete(o9);items.push',
      count: 1,
    },
    {
      id: 'REV12-12.4b-LIB1468-PKGRFL-FCW',
      target: 'lib',
      lib_index: 1468,
      find: 'if(g9.some(g=>/LINK BROKEN$/.test(String(g||\'\')))){map.delete(o9);items.push',
      replace: 'if(g9.some(g=>/LINK BROKEN$/.test(String(g||\'\')))){const __fEx=[...map.entries()].some(([oo,cc])=>oo!==o9&&!cc.dropLine&&String(cc.to||\'\').split(\'\\n\').some(sl=>{const fm=nrm(sl).match(/^\\s*(?:[-\\u2022]|\\d+[.)])?\\s*FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*(D\\d+)\\s+VS\\.?\\s+(C\\d+)\\b/i);return fm&&(fm[1]+\' VS \'+fm[2]).toUpperCase()===c9.rfl;}));if(__fEx){map.set(o9,{...c9,to:\'\',dropLine:true});continue;}map.delete(o9);items.push',
      count: 1,
    },
    {
      id: 'REV12-12.4c-LIB1477-64E3-MULTILINE-DEDUP',
      target: 'lib',
      lib_index: 1477,
      find: 'const __seenFP=new Set();for(let __i=0;__i<lines.length;__i++){const __l=lines[__i];const __cur=map.has(__l)?map.get(__l):null;if(__cur&&__cur.dropLine)continue;const __txt=__cur?__cur.to:__l;const __fp=__fPr2(__txt);if(!__fp)continue;',
      replace: 'const __addedFP=new Set();for(let __i=0;__i<lines.length;__i++){const __l=lines[__i];const __cur=map.has(__l)?map.get(__l):null;if(!__cur||__cur.dropLine||!(__cur.forced&&__cur.forced.length))continue;for(const __sl of String(__cur.to||\'\').split(\'\\n\')){const __fp=__fPr2(__sl);if(__fp)__addedFP.add(__fp);}}const __seenFP=new Set();for(let __i=0;__i<lines.length;__i++){const __l=lines[__i];const __cur=map.has(__l)?map.get(__l):null;if(__cur&&__cur.dropLine)continue;const __txt=__cur?__cur.to:__l;const __slF=String(__txt).split(\'\\n\').map(__fPr2).filter(Boolean);const __fp=__fPr2(__txt);if(!__fp&&!__slF.length)continue;if(__fp&&!(__cur&&__cur.forced&&__cur.forced.length)&&__addedFP.has(__fp)){__dropIdx.add(__i);continue;}if(!__fp){__slF.forEach(p=>__seenFP.add(p));continue;}',
      count: 1,
    },

    // =========================================================================
    // 12.5: BUG-43407-4 (LIB[3877] Panel Tokens + Salvage Tokens $0/null OpenRouter cost fallback)
    // =========================================================================
    {
      id: 'REV12-12.5-LIB3877-PANEL-TOKENS-BILLED',
      target: 'lib',
      lib_index: 3877,
      find: 'else{const d=u.prompt_tokens_details||{};e.f=u.cost!==undefined?\'openrouter\':\'other\';e.cr=__N(d.cached_tokens);e.w5=__N(d.cache_write_tokens);if((e.w5>0&&e.w5===e.cr)||__N(u.prompt_tokens)-e.cr-e.w5<0){e.ov=1;e.i=Math.max(0,__N(u.prompt_tokens)-e.cr);}else e.i=__N(u.prompt_tokens)-e.cr-e.w5; /* ASK 632: OpenRouter\'s cache write can repeat the read (gemini-3.8-flash); then uncached input is prompt minus read, and ov marks it */e.o=__N(u.completion_tokens);if(u.cost!==undefined)e.b=__N(u.cost)+(u.is_byok?__N(u.cost_details&&u.cost_details.upstream_inference_cost):0);}',
      replace: 'else{const d=u.prompt_tokens_details||{};const __bc=(u.cost!=null?__N(u.cost):0)+(u.is_byok?__N(u.cost_details&&u.cost_details.upstream_inference_cost):0);const __hasB=u.cost!=null&&(__bc>0||(__N(u.prompt_tokens)===0&&__N(u.completion_tokens)===0));e.f=__hasB?\'openrouter\':\'other\';e.cr=__N(d.cached_tokens);e.w5=__N(d.cache_write_tokens);if((e.w5>0&&e.w5===e.cr)||__N(u.prompt_tokens)-e.cr-e.w5<0){e.ov=1;e.i=Math.max(0,__N(u.prompt_tokens)-e.cr);}else e.i=__N(u.prompt_tokens)-e.cr-e.w5; /* ASK 632: OpenRouter\'s cache write can repeat the read (gemini-3.8-flash); then uncached input is prompt minus read, and ov marks it */e.o=__N(u.completion_tokens);if(__hasB)e.b=__bc;}',
      count: 1,
    },

    // =========================================================================
    // 12.1: E-PRESS Symmetric Footing (Assume Check Build + Assume Check Record)
    // =========================================================================
    {
      id: 'REV12-12.1a-ACB-VP524-MD',
      target: 'node',
      workflow: 'main',
      node: 'Assume Check Build',
      find: 'const vp524Verses=ts=>{const by=new Map();const put=(r,w)=>{if(!by.has(r))by.set(r,[]);by.get(r).push(w);};for(const t of ts)for(const m of String(t||\'\').matchAll(/((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\d+:\\d+(?:[-\\u2013]\\d+)?)(?: margin)?:?[ \\t]*["\\u201c]([^"\\u201d\\n]{2,})["\\u201d]/g))put(m[1],m[2]);for(const t of ts)for(const m of String(t||\'\').matchAll(/["\\u201c]([^"\\u201d\\n]{2,})["\\u201d][ \\t]*(?:\\[L[1-4]\\][ \\t]*)?\\([ \\t]*((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\d+:\\d+(?:[-\\u2013]\\d+)?)(?:[ \\t]*(?:[,;]|\\[L[1-4]\\])[^()\\n]*)?\\)/g))put(m[2],m[1]);',
      replace: 'const vp524Verses=ts=>{const by=new Map();const put=(r,w)=>{if(!by.has(r))by.set(r,[]);by.get(r).push(w);};for(const t0 of ts){const t=String(t0||\'\').replace(/[*_`]+/g,\'\');for(const m of t.matchAll(/((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\d+:\\d+(?:[-\\u2013]\\d+)?)(?: margin)?:?[ \\t]*["\\u201c]([^"\\u201d\\n]{2,})["\\u201d]/g))put(m[1],m[2]);for(const m of t.matchAll(/["\\u201c]([^"\\u201d\\n]{2,})["\\u201d][ \\t]*(?:\\[L[1-4]\\][ \\t]*)?\\([ \\t]*((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\d+:\\d+(?:[-\\u2013]\\d+)?)(?:[ \\t]*(?:[,;]|\\[L[1-4]\\])[^()\\n]*)?\\)/g))put(m[2],m[1]);}',
      count: 1,
    },
    {
      id: 'REV12-12.1b-ACB-PRESS-L2L3',
      target: 'node',
      workflow: 'main',
      node: 'Assume Check Build',
      find: '    const q=l.slice(rm[0].length).match(/^\\s*(?:margin\\s*)?:?\\s*["\u201c]([\\s\\S]*?)["\u201d]/);const mm=l.match(/(?:--|\u2014)\\s*MEANS\\s*:\\s*(.*?)(?:\\s+(?:--|\u2014)\\s+|\\s*\\|\\s*PROVEN\\b|$)/i);\n    presses.push({side,n:k+1,link,ref:rm[1].replace(/\\s+/g,\' \').trim(),words:q?q[1].replace(/\\s+/g,\' \').trim():\'\',means:mm?mm[1].trim():\'\',line:l.slice(0,1200)});',
      replace: '    const q=l.slice(rm[0].length).match(/^\\s*(?:margin\\s*)?:?\\s*["\\u201c]([\\s\\S]*?)["\\u201d]/);const mm=l.match(/(?:--|\\u2014)\\s*MEANS\\s*:\\s*(.*?)(?=\\s+(?:--|\\u2014)\\s*(?:\\[L[1-4]\\]|PROVEN\\b)|\\s*\\|\\s*(?:\\[L[1-4]\\]|PROVEN\\b)|\\s+(?:--|\\u2014)\\s+|$)/i);const __ra=mm?l.slice(mm.index+mm[0].length):\'\';const __l2m=__ra.match(/^\\s*(?:--|\\u2014|\\|)\\s*([\\s\\S]*?)(?=\\s*(?:--|\\u2014|\\|)\\s*PROVEN\\b|$)/i);let __l2l3=__l2m?__l2m[1].trim():\'\';if(/^PROVEN\\b/i.test(__l2l3))__l2l3=\'\';\n    presses.push({side,n:k+1,link,ref:rm[1].replace(/\\s+/g,\' \').trim(),words:q?q[1].replace(/\\s+/g,\' \').trim():\'\',means:mm?mm[1].trim():\'\',l2_l3:__l2l3,line:l.slice(0,1200)});',
      count: 1,
    },
    {
      id: 'REV12-12.1c-ACB-PRESSLEX-SCOPE',
      target: 'node',
      workflow: 'main',
      node: 'Assume Check Build',
      find: 'let user;if(!presses.length)',
      replace: 'let user,press_lex=[];if(!presses.length)',
      count: 1,
    },
    {
      id: 'REV12-12.1c-1d-ACB-TASK2-PROMPT-L2-GROUNDING',
      target: 'node',
      workflow: 'main',
      node: 'Assume Check Build',
      find: ' const PFT=PROMPT.replace(\'Your one task: \',\'You have two tasks. TASK 1, ASSUME-CHECK: \').replace(\'Reply with one line per fact and nothing else:\\n\',\'ASSUME-CHECK reply, one line per fact:\\n\')\n  +\'\\n\\nTASK 2, PRESS-CHECK. Each press below was listed under PRESSED WITH against a side: a verse, its words and the MEANS the lister gave it. A press must have a premise behind it; a verse pressed without one is not a witness. For each press: do the verse words quoted in the record, by either side in rounds 1 to 3 (both lists at the end, read together), state each fact the press\\\'s MEANS needs to reach the link? One verse or many read together; no count of verses decides it. Read only the words given to you. Bring no doctrine, no training knowledge and no verse that is not quoted. A side\\\'s own sentences are not scripture; only quoted verse words count.\\nFOOTED: quoted verse words state each fact the MEANS needs. Quote them word for word, with their reference.\\nNOT FOOTED: a fact the MEANS needs is stated by no quoted verse words. Name that fact.\\nPRESS-CHECK reply, one line per press:\\nPRESS-CHECK: <DEFENDER|CHALLENGER> PREMISE <n> -- <reference> -- FOOTED -- <reference> "<verse words>" [; <reference> "<verse words>"] -- <one sentence>\\nPRESS-CHECK: <DEFENDER|CHALLENGER> PREMISE <n> -- <reference> -- NOT FOOTED -- FACT "<the fact no quoted verse states>" -- <one sentence>\\n\\nReply with the ASSUME-CHECK lines first, then the PRESS-CHECK lines, and nothing else.\';\n user=PFT+\'\\n\\n\'+(prem.length?prem.map(p=>\'######## \'+p.side+\' PREMISE \'+p.n+\' (listed against the \'+p.side.toLowerCase()+\', LINK \'+p.link+\') ########\\nASSUMES: \'+p.assumes+\'\\nROWS GIVE (as the lister wrote them): \'+(p.rows_give||\'(none)\')+\'\\n\\nTHE ANSWERING BLOCK, [\'+p.answer_round+\'] LINK \'+p.link+\':\\n\'+(p.r2?\'(this premise stands in the defender\\\'s round 2 list only; no LINK block answers it: read it against the challenger\\\'s listed verses)\':(p.block||\'(no LINK \'+p.link+\' block found in [\'+p.answer_round+\'])\'))).join(\'\\n\\n\'):\'######## NO ASSUMES PREMISE IN THIS RUN: write no ASSUME-CHECK line ########\')\n  +\'\\n\\n######## THE PRESSES (TASK 2) ########\\n\'+presses.map(p=>\'PRESS: \'+p.side+\' PREMISE \'+p.n+(p.link!=null?\' (LINK \'+p.link+\')\':\'\')+\' -- \'+p.ref+(p.words?\' "\'+p.words+\'"\':\'\')+(p.means?\' -- MEANS: \'+p.means:\' -- AS LISTED: \'+p.line)).join(\'\\n\')\n  +[\'DEFENDER\',\'CHALLENGER\'].map(s=>\'\\n\\n######## EVERY VERSE THE \'+s+\' QUOTED IN ROUNDS 1 TO 3, read together ########\\n\'+(vp524Case[s].length?vp524Case[s].map(v=>v.ref+\': "\'+v.w+\'"\').join(\'\\n\'):\'(none found)\')).join(\'\');}\nconst body={model:ds.api_model,max_tokens:Math.max(Number(ds.max_tokens)||0,8000),temperature:0,messages:[{role:\'system\',content:\'You check whether quoted scripture states a fact. You bring nothing from outside the words given to you: no doctrine, no training knowledge, no reading of your own. You do not judge who is right.\'},{role:\'user\',content:user}]};\nreturn [{json:{acx_skip:false,body,prem,presses,press_error,press_vq:presses.length?vp524Case.DEFENDER.concat(vp524Case.CHALLENGER).map(v=>v.w):[],model:ds.api_model,run_token:S.run_token}}];',
      replace: ' let l2Block=\'\';try{if(presses.length&&typeof $===\'function\'){const __bkM={psalm:\'Psalms\',song:\'Song of Solomon\',\'song of songs\':\'Song of Solomon\',canticles:\'Song of Solomon\',revelations:\'Revelation\'};const __bkN=b=>{const k=String(b||\'\').replace(/\\s+/g,\' \').trim();return __bkM[k.toLowerCase()]||k;};const __num=s=>{const m=String(s||\'\').match(/^([GH])0*(\\d+)/i);return m?m[1].toUpperCase()+(+m[2]):null;};const __isFn=r=>{const m=String(r&&r.morph||\'\').trim();if(!m)return false;if(/^H/.test(m)){const sg=m.slice(1).split(/[\\/\\s]/).filter(x=>x&&!/^S/.test(x));const mn=sg[sg.length-1]||\'\';return /^[TCRPc]/.test(mn);}return /^(?:T|CONJ|COND|PREP|PRT|INJ|P|R|C|D|K|I|X|Q|F|S)$/.test(m.split(/[\\s-]/)[0]);};const __wV=new Set(),__exN=new Set();for(const p of presses){const src=String(p.ref||\'\')+\'\\n\'+String(p.l2_l3||\'\');for(const m of src.matchAll(/\\b((?:[123]\\s+)?(?:Song of Solomon|[A-Z][a-z]+))\\s+(\\d+):(\\d+)(?:[-\\u2013](\\d+))?\\b/g)){const bk=__bkN(m[1]),ch=+m[2],v1=+m[3],v2=m[4]?Math.min(+m[4],v1+20):v1;for(let v=v1;v<=v2;v++)__wV.add(bk+\' \'+ch+\':\'+v);}for(const m of (String(p.l2_l3||\'\')+\' \'+String(p.means||\'\')+\' \'+String(p.words||\'\')).matchAll(/\\b([GH])0*(\\d{1,5})\\b/gi))__exN.add(m[1].toUpperCase()+(+m[2]));}const ow=$(\'L2 Words\').isExecuted?$(\'L2 Words\').all().map(i=>i.json).filter(r=>r&&r.book):[];const lx=$(\'L2 Lexicon\').isExecuted?$(\'L2 Lexicon\').all().map(i=>i.json).filter(r=>r&&r.strongs_number):[];const lxM={},byN={},nums=[];for(const r of lx){const n=__num(r.strongs_number);if(n&&!lxM[n])lxM[n]=r;}for(const r of ow){const n=__num(r.strongs_number);if(n)(byN[n]=byN[n]||[]).push(r);}for(const r of ow){const k=__bkN(r.book)+\' \'+r.chapter+\':\'+r.verse;if(!__wV.has(k))continue;const n=__num(r.strongs_number);if(!n||nums.includes(n))continue;if(!__exN.has(n)&&byN[n]&&byN[n].every(__isFn))continue;nums.push(n);}for(const n of __exN)if(lxM[n]&&!nums.includes(n))nums.push(n);const lLines=[];for(const n of nums){const L=lxM[n];if(!L)continue;const ln=n+(L.original_script?\' \'+String(L.original_script).trim():\'\')+(L.transliteration?\' \'+String(L.transliteration).trim():\'\')+\': \'+String(L.anchor_gloss||\'\');lLines.push(ln);press_lex.push(ln);if(L.anchor_gloss)press_lex.push(String(L.anchor_gloss));if(L.transliteration)press_lex.push(String(L.transliteration));}if(lLines.length)l2Block=\'\\n\\n######## [L2] LEXICON ENTRIES FOR PRESSED VERSES (read with the verses above) ########\\n\'+lLines.join(\'\\n\');}}catch(__le){press_lex=[];l2Block=\'\';}\n const PFT=PROMPT.replace(\'Your one task: \',\'You have two tasks. TASK 1, ASSUME-CHECK: \').replace(\'Reply with one line per fact and nothing else:\\n\',\'ASSUME-CHECK reply, one line per fact:\\n\')\n  +\'\\n\\nTASK 2, PRESS-CHECK. Each press below was listed under PRESSED WITH against a side: a verse, its words, the MEANS the lister gave it, and any FOOTING GIVEN ([L2] lexicon words and [L3] companion verses) attached to that press. A press must have a premise behind it; a verse pressed without one is not a witness. Like [L4] inference in TASK 1, MEANS: draws the side\\\'s [L4] comparative argument, reading, or legal/textual conclusion from quoted [L1] verses, [L2] lexicon entries, and [L3] companion verses; the debater\\\'s [L4] conclusion or contrast phrasing ("rather than...", "excludes...", "closes...", "defines...", "establishes...") is weighed by the judges at collision and is NEVER required word-for-word inside a verse. For each press: do the verse words quoted in the record by either side in rounds 1 to 3 (both verse lists below plus any [L1]/[L3] verses on FOOTING GIVEN, read together) and the [L2] LEXICON ENTRIES FOR PRESSED VERSES below supply the underlying scriptural and lexical facts that MEANS: asserts? One verse or many read together, or verse + [L2] lexicon entry together; no count decides it. Read only the words given to you in the verse lists, FOOTING GIVEN, and [L2] LEXICON ENTRIES. Bring no doctrine, no training knowledge and no verse that is not quoted. A side\\\'s own prose sentences are not scripture; only quoted verse words and listed [L2] lexicon entries count.\\nFOOTED: quoted verse words and/or listed [L2] lexicon entries supply the underlying scriptural/lexical facts MEANS: asserts (excluding [L4] conclusion/contrast phrasing). Quote ONLY verbatim words from the verse lists or listed [L2] lexicon entries inside double quotes ("..."), with their reference.\\nNOT FOOTED: an underlying scriptural or lexical fact MEANS: asserts about a person, house, event, text statement, or lexical meaning is absent from every quoted verse and listed [L2] lexicon entry. Name that missing fact.\\nPRESS-CHECK reply, one line per press:\\nPRESS-CHECK: <DEFENDER|CHALLENGER> PREMISE <n> -- <reference> -- FOOTED -- <reference> "<verse words>" [; <reference> "<verse words or L2 gloss>"] -- <one sentence>\\nPRESS-CHECK: <DEFENDER|CHALLENGER> PREMISE <n> -- <reference> -- NOT FOOTED -- FACT "<the fact no quoted verse or lexicon entry states>" -- <one sentence>\\n\\nReply with the ASSUME-CHECK lines first, then the PRESS-CHECK lines, and nothing else.\';\n user=PFT+\'\\n\\n\'+(prem.length?prem.map(p=>\'######## \'+p.side+\' PREMISE \'+p.n+\' (listed against the \'+p.side.toLowerCase()+\', LINK \'+p.link+\') ########\\nASSUMES: \'+p.assumes+\'\\nROWS GIVE (as the lister wrote them): \'+(p.rows_give||\'(none)\')+\'\\n\\nTHE ANSWERING BLOCK, [\'+p.answer_round+\'] LINK \'+p.link+\':\\n\'+(p.r2?\'(this premise stands in the defender\\\'s round 2 list only; no LINK block answers it: read it against the challenger\\\'s listed verses)\':(p.block||\'(no LINK \'+p.link+\' block found in [\'+p.answer_round+\'])\'))).join(\'\\n\\n\'):\'######## NO ASSUMES PREMISE IN THIS RUN: write no ASSUME-CHECK line ########\')\n  +\'\\n\\n######## THE PRESSES (TASK 2) ########\\n\'+presses.map(p=>\'PRESS: \'+p.side+\' PREMISE \'+p.n+(p.link!=null?\' (LINK \'+p.link+\')\':\'\')+\' -- \'+p.ref+(p.words?\' "\'+p.words+\'"\':\'\')+(p.means?\' -- MEANS: \'+p.means+(p.l2_l3?\' -- FOOTING GIVEN: \'+p.l2_l3:\'\'):\' -- AS LISTED: \'+p.line)).join(\'\\n\')\n  +[\'DEFENDER\',\'CHALLENGER\'].map(s=>\'\\n\\n######## EVERY VERSE THE \'+s+\' QUOTED IN ROUNDS 1 TO 3, read together ########\\n\'+(vp524Case[s].length?vp524Case[s].map(v=>v.ref+\': "\'+v.w+\'"\').join(\'\\n\'):\'(none found)\')).join(\'\')+l2Block;}\nconst body={model:ds.api_model,max_tokens:Math.max(Number(ds.max_tokens)||0,8000),temperature:0,messages:[{role:\'system\',content:\'You check whether quoted scripture and listed [L2] lexicon entries state the underlying facts. You bring nothing from outside the words given to you: no doctrine, no training knowledge, no reading of your own. You do not judge who is right.\'},{role:\'user\',content:user}]};\nconst __pvq=presses.length?vp524Case.DEFENDER.concat(vp524Case.CHALLENGER).map(v=>v.w).concat(presses.map(p=>p.words),presses.flatMap(p=>p.l2_l3?vp524Verses([p.l2_l3]).map(v=>v.w):[]),prem.flatMap(p=>p.quotes)).filter(Boolean):[];\nreturn [{json:{acx_skip:false,body,prem,presses,press_error,press_vq:__pvq,press_lex,model:ds.api_model,run_token:S.run_token}}];',
      count: 1,
    },
    {
      id: 'REV12-12.1c-ACR-LQ-CHECK',
      target: 'node',
      workflow: 'main',
      node: 'Assume Check Record',
      find: ' const VQ=\' \'+VP4N((B.press_vq||[]).join(\' | \'))+\' \';\n const PL=/^[\\s>*_-]*PRESS-CHECK\\s*:\\s*\\**\\s*(DEFENDER|CHALLENGER)\\s+PREMISE\\s+(\\d+)\\s*\\**\\s*(?:--|\u2014)\\s*(.+?)\\s*(?:--|\u2014)\\s*(FOOTED|NOT FOOTED)\\b\\s*(?:(?:--|\u2014)\\s*([\\s\\S]*?))?[\\s*_]*$/i;\n const rd=[];for(const line of String(txt||\'\').split(\'\\n\')){const s=line.trim();const m=s.match(PL);if(m)rd.push({side:m[1].toUpperCase(),n:+m[2],ref:PN(m[3]),answer:m[4].toUpperCase(),rest:(m[5]||\'\').trim(),line:s.slice(0,1200)});}\n presses=B.presses.map(p=>{const nm=vp4Code(p.means,B.press_vq||[]);const name_test=nm.answer+(nm.missing.length?\' (not in the record\\\'s quoted verse words: \'+nm.missing.join(\', \')+\')\':\'\');const o={side:p.side,n:p.n,link:p.link,ref:p.ref,means:p.means,name_test};\n  if(err)return {...o,read:\'NO READ\',why:\'no reply: \'+err};if(cut)return {...o,read:\'NO READ\',why:\'the reply was cut short (finish_reason "length")\'};\n  const xs=rd.filter(z=>z.side===p.side&&z.n===p.n&&z.ref===PN(p.ref));if(!xs.length)return {...o,read:\'NO READ\',why:\'no PRESS-CHECK line for this press\'};\n  const ev=xs.map(x=>{if(x.answer===\'NOT FOOTED\')return {read:\'NOT FOOTED\',why:\'the enforcer: \'+x.rest.slice(0,600),line:x.line};\n   const qs=[...x.rest.matchAll(/["\u201c](.+?)["\u201d]/g)].map(z=>z[1]).filter(z=>VP4N(z).split(\' \').filter(Boolean).length>=2);\n   if(!qs.length)return {read:\'NOT FOOTED\',why:\'the enforcer says FOOTED but quotes no verse words of 2 or more words (W2 10790 C1)\',line:x.line};const bad=qs.find(z=>!VQ.includes(\' \'+VP4N(z)+\' \'));\n   if(bad)return {read:\'NOT FOOTED\',why:\'the enforcer says FOOTED, but the verse words "\'+bad.slice(0,200)+\'" are not among the record\\\'s quoted verses\',line:x.line};\n   return {read:\'FOOTED\',why:\'the enforcer: \'+x.rest.slice(0,600),quote:qs.join(\'; \').slice(0,600),line:x.line};});',
      replace: ' const VP4NQ=s=>VP4N(s).replace(/:/g,\' \').replace(/\\s+/g,\' \').trim();\n const VQ=\' \'+VP4NQ((B.press_vq||[]).join(\' | \'))+\' \';\n const LQ=\' \'+VP4NQ((B.press_lex||[]).join(\' | \'))+\' \';\n const PL=/^[\\s>*_-]*PRESS-CHECK\\s*:\\s*\\**\\s*(DEFENDER|CHALLENGER)\\s+PREMISE\\s+(\\d+)\\s*\\**\\s*(?:--|\\\\u2014)\\s*(.+?)\\s*(?:--|\\\\u2014)\\s*(FOOTED|NOT FOOTED)\\b\\s*(?:(?:--|\\\\u2014)\\s*([\\s\\S]*?))?[\\s*_]*$/i;\n const rd=[];for(const line of String(txt||\'\').split(\'\\n\')){const s=line.trim();const m=s.match(PL);if(m)rd.push({side:m[1].toUpperCase(),n:+m[2],ref:PN(m[3]),answer:m[4].toUpperCase(),rest:(m[5]||\'\').trim(),line:s.slice(0,1200)});}\n presses=B.presses.map(p=>{const nm=vp4Code(p.means,B.press_vq||[]);const name_test=nm.answer+(nm.missing.length?\' (not in the record\\\'s quoted verse words: \'+nm.missing.join(\', \')+\')\':\'\');const o={side:p.side,n:p.n,link:p.link,ref:p.ref,means:p.means,name_test};\n  if(err)return {...o,read:\'NO READ\',why:\'no reply: \'+err};if(cut)return {...o,read:\'NO READ\',why:\'the reply was cut short (finish_reason "length")\'};\n  const xs=rd.filter(z=>z.side===p.side&&z.n===p.n&&z.ref===PN(p.ref));if(!xs.length)return {...o,read:\'NO READ\',why:\'no PRESS-CHECK line for this press\'};\n  const ev=xs.map(x=>{if(x.answer===\'NOT FOOTED\')return {read:\'NOT FOOTED\',why:\'the enforcer: \'+x.rest.slice(0,600),line:x.line};\n   const qs=[...x.rest.matchAll(/["\\u201c](.+?)["\\u201d]/g)].map(z=>z[1]).filter(z=>VP4N(z).split(\' \').filter(Boolean).length>=2);\n   if(!qs.length)return {read:\'NOT FOOTED\',why:\'the enforcer says FOOTED but quotes no verse words of 2 or more words (W2 10790 C1)\',line:x.line};const vH=qs.filter(z=>VQ.includes(\' \'+VP4NQ(z)+\' \')),lH=qs.filter(z=>LQ.includes(\' \'+VP4NQ(z)+\' \'));const bad=qs.find(z=>!VQ.includes(\' \'+VP4NQ(z)+\' \')&&!LQ.includes(\' \'+VP4NQ(z)+\' \'));\n   if(bad)return {read:\'NOT FOOTED\',why:\'the enforcer says FOOTED, but the verse words "\'+bad.slice(0,200)+\'" are not among the record\\\'s quoted verses or listed [L2] lexicon entries\',line:x.line};\n   if(!vH.length&&!lH.length)return {read:\'NOT FOOTED\',why:\'the enforcer says FOOTED but quotes no verified verse words or [L2] lexicon entry\',line:x.line};\n   return {read:\'FOOTED\',why:\'the enforcer: \'+x.rest.slice(0,600),quote:qs.join(\'; \').slice(0,600),line:x.line};});',
      count: 1,
    },

    // =========================================================================
    // 12.2: E-ASSUME Clause-Coherent Symmetric Code Check (Assume Check Record)
    // =========================================================================
    {
      id: 'REV12-12.2-ACR-CLAUSE-COHERENT',
      target: 'node',
      workflow: 'main',
      node: 'Assume Check Record',
      find: 'const vp4Code=(fact,qs)=>{const nm=vp4Names(fact);const all=\' \'+VP4N(qs.join(\' | \'))+\' \';if(!nm.length)return {answer:\'NO NAMES\',names:[],missing:[]};\n const missing=nm.filter(w=>!all.includes(\' \'+w.toLowerCase()+\' \'));return {answer:missing.length?\'NOT STATED\':\'POSSIBLY STATED\',names:nm,missing};};',
      replace: 'const vp4Code=(fact,qs)=>{const nm=vp4Names(fact);const all=\' \'+VP4N((qs||[]).join(\' | \'))+\' \';if(!nm.length)return {answer:\'NO NAMES\',names:[],missing:[]};\n const missing=nm.filter(w=>!all.includes(\' \'+w.toLowerCase()+\' \'));if(missing.length)return {answer:\'NOT STATED\',names:nm,missing};\n if(nm.length>=2){const hit=(qs||[]).some(q=>String(q||\'\').split(/[;.!?]+/).some(cl=>{const c=\' \'+VP4N(cl)+\' \';return nm.every(w=>c.includes(\' \'+w.toLowerCase()+\' \'));}));\n  if(!hit)return {answer:\'NAMES SCATTERED\',names:nm,missing:[]};}\n return {answer:\'POSSIBLY STATED\',names:nm,missing:[]};};',
      count: 1,
    },
    {
      id: 'REV12-12.2-ACR-BOTH-GATE',
      target: 'node',
      workflow: 'main',
      node: 'Assume Check Record',
      find: ' for(const x of mine){const code=vp4Code(x.fact,p.quotes);const both=x.answer===\'NOT STATED\'&&code.answer===\'NOT STATED\';',
      replace: ' for(const x of mine){const code=vp4Code(x.fact,p.quotes);const both=x.answer===\'NOT STATED\'&&(code.answer===\'NOT STATED\'||code.answer===\'NAMES SCATTERED\');',
      count: 1,
    },
    {
      id: 'REV12-12.2-ACR-LOG-SCATTERED',
      target: 'node',
      workflow: 'main',
      node: 'Assume Check Record',
      find: '  cure_reason:\'ENFORCER: \'+f.deepseek+\' -- CODE: \'+f.code+(f.names.length?\' (names \'+f.names.join(\', \')+(f.missing.length?\'; not in the block\\\'s quoted verse words: \'+f.missing.join(\', \'):\'\')+\')\':\'\')+\' -- JUDGES: \'+gtxt(f.grades)+\' -- RECORD-ONLY TRIAL (VP4)\'}))',
      replace: '  cure_reason:\'ENFORCER: \'+f.deepseek+\' -- CODE: \'+f.code+(f.names.length?\' (names \'+f.names.join(\', \')+(f.missing.length?\'; not in the block\\\'s quoted verse words: \'+f.missing.join(\', \'):f.code===\'NAMES SCATTERED\'?\'; scattered across different clauses in the block\\\'s quoted verses\':\'\')+\')\':\'\')+\' -- JUDGES: \'+gtxt(f.grades)+\' -- RECORD-ONLY TRIAL (VP4)\'}))',
      count: 1,
    },
  ],
};

// Note carefully: inside PL regex in REV12-12.1c-ACR-LQ-CHECK, make sure replacement keeps literal `\u2014` in jsCode source!
// Check our replace string: `(?:--|\\\\u2014)` -> inside patch JSON string that's `(?:--|\\\\u2014)` -> JS jsCode gets `(?:--|\\\\u2014)`?!
// Fix that: in build_rev12.js JS source string literal, `(?:--|\\u2014)` puts literal `\u2014` inside jsCode (valid JS regex escape!)
const lqOp = patch.ops.find(o => o.id === 'REV12-12.1c-ACR-LQ-CHECK');
lqOp.replace = lqOp.replace.replace(/\\\\u2014/g, '\\u2014');

fs.writeFileSync(PATCH_OUT, sanitizeJsonText(JSON.stringify(patch, null, 2)), 'utf8');

// Write temp clean patch for repack, then sanitize candidate JSON + generate revert
const ledger = repack(BASE_MAIN, PATCH_OUT, CAND_MAIN_OUT);
const candMainSan = sanitizeJsonText(fs.readFileSync(CAND_MAIN_OUT, 'utf8'));
fs.writeFileSync(CAND_MAIN_OUT, candMainSan, 'utf8');

// Verify unpack_lib V1..V5 on BOTH Main Rev 12 & live Child Rev 7 (--lib Main Rev 12)
const uMain = unpack(CAND_MAIN_OUT, path.join(CAND_DIR, 'unpacked_wf_main_rev12_candidate'));
const uChild = unpack(BASE_CHILD, path.join(CAND_DIR, 'unpacked_wf_child_rev12_check'), { libFrom: CAND_MAIN_OUT });

// Generate ASK 445 revert file (Main + Child; Child has 0 node diffs)
const revObj = {
  package: 'REV12-43407',
  note: 'Revert = write each base_jsCode back to its node by name and id in one write per workflow, then fetch back and compare sha256 to base_sha256. Child MqQHRl7mQQ0z8QdT has 0 edits.',
  main: diffWf(BASE_MAIN, CAND_MAIN_OUT),
  child: diffWf(BASE_CHILD, BASE_CHILD),
};
fs.writeFileSync(REVERT_OUT, sanitizeJsonText(JSON.stringify(revObj, null, 1)), 'utf8');

console.log(JSON.stringify({
  package: patch.package,
  base_lib_sha16: ledger.base_lib_sha16,
  new_lib_sha16: ledger.new_lib_sha16,
  base_map_sha16_engine: ledger.base_map_sha16_engine,
  new_map_sha16_engine: ledger.new_map_sha16_engine,
  lib_lines_changed: ledger.lib_lines_changed.map(x => `${x.lib_index} (${x.users.length} users)`),
  nodes_changed: ledger.nodes_changed.map(x => `${x.workflow}:${x.node} (${x.old_len}->${x.new_len})`),
  main_unpack_ok: uMain.report.ok,
  child_unpack_ok: uChild.report.ok,
  main_failures: uMain.report.failures,
  child_failures: uChild.report.failures,
  revert_main_nodes: revObj.main.nodes.map(n => n.node),
  revert_child_nodes: revObj.child.nodes.map(n => n.node),
}, null, 2));
if (!uMain.report.ok || !uChild.report.ok) process.exit(1);
