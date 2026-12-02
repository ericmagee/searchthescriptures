#!/usr/bin/env node
'use strict';
/**
 * Build Revision 20 (REV20-PANEL-DIVERSITY-ENFORCER) from live Revision 19 snapshot:
 *   Base Main : live_snapshots/wf_main_rev19_readback.json (id: moMxiV4Irg1uRBZN)
 *   Child     : live_snapshots/wf_child_rev14_readback.json (id: MqQHRl7mQQ0z8QdT, unchanged)
 *
 * Scope:
 *   1. Accept Build (stub_upgrade): normalize model_config_jfl.family, resolve active enforcer
 *      chain ['luna','grok','neon'] excluding active enforcer from pre-ask pool, apply
 *      2-pass distinct-family selection over __ord before taking up to 3 seats.
 *   2. Init Seats (node): replace hard-coded FAM_PANEL with dynamic Accept Models .family
 *      lookup (resolving debaters via mc_seat), exclude active enforcer from panel/reserve/
 *      alternates/single_judge, select panel_order via 2-pass distinct-family + fallback,
 *      replace pfree.slice(3) with rem = pfree.filter(s => panel_order.indexOf(s) < 0),
 *      prefer distinct-family reserve from rem with eligible fallback.
 *   3. Resolve Seats (node): replace glm backup enforcer with ['luna','grok','neon'] chain
 *      (never glm, never debater family/model, fail-closed if seated as judge).
 *
 * Strictly offline local staging only. Zero git/n8n/Supabase writes.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore');
const { repack } = require('../../tools/repack_lib');
const { unpack } = require('../../tools/unpack_lib');

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = __dirname;
const SCRATCH_DIR = path.join(ROOT, 'scratch', 'rev20_panel_diversity_unpack');

const BASE_MAIN = path.join(ROOT, 'live_snapshots/wf_main_rev19_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots/wf_child_rev14_readback.json');

const sha256 = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');

const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
const baseMainLoaded = C.loadWorkflow(baseMainRaw);
const baseMainWf = baseMainLoaded.wf;
const baseLib = C.splitLib(baseMainWf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode);
const baseLibSha16 = C.libSha16(baseLib.lines);

const ops = [
  // 1. Accept Build (stub node loading POSTURE Accept Build from Shared Library -> target: 'stub_upgrade')
  {
    id: 'R20-AB-1',
    target: 'stub_upgrade',
    workflow: 'main',
    node: 'Accept Build',
    find: "const __DS637={claude:'claude_synthesis',deepseek:'deepseek_debate'};const __MN637=m=>String(m||'').trim().toLowerCase().replace(/^anthropic\\//,'').replace(/\\./g,'-');const __DR637=deb.map(e=>M[__DS637[e]||e]).filter(Boolean);const __DF637=__DR637.map(x=>x.family).filter(Boolean);const __DM637=__DR637.map(x=>x.api_model).filter(Boolean).map(__MN637);const __BA637=__DF637.length===2&&__DF637.every(f=>f==='anthropic');const __BAR637=s=>{const x=M[s];if(!x)return false;if(x.family&&__DF637.indexOf(x.family)>=0&&!(x.family==='anthropic'&&__BA637))return true;return !!(x.api_model&&__DM637.indexOf(__MN637(x.api_model))>=0);};const seats=ORDER.filter(s=>deb.indexOf(s)<0&&s!=='qwen'&&!__BAR637(s));",
    replace: "const __DS637={claude:'claude_synthesis',deepseek:'deepseek_debate'};const __MN637=m=>String(m||'').trim().toLowerCase().replace(/^anthropic\\//,'').replace(/\\./g,'-');const __FAM637=s=>{const x=M[s];return (x&&x.family)?String(x.family).trim().toLowerCase():null;};const __DR637=deb.map(e=>M[__DS637[e]||e]).filter(Boolean);const __DF637=deb.map(e=>__FAM637(__DS637[e]||e)||__FAM637(e)).filter(Boolean);const __DM637=__DR637.map(x=>x.api_model).filter(Boolean).map(__MN637);const __BA637=__DF637.length===2&&__DF637.every(f=>f==='anthropic');const __SM637=s=>{const x=M[s];return !!(x&&x.api_model&&__DM637.indexOf(__MN637(x.api_model))>=0);};const __ENF637=(['luna','grok','neon'].find(k=>{const x=M[k],f=__FAM637(k);return x&&x.api_model&&(Number(x.max_tokens)||0)>0&&f&&__DF637.indexOf(f)<0&&!__SM637(k);})||null);const __BAR637=s=>{if(s===__ENF637)return true;const f=__FAM637(s);if(f&&__DF637.indexOf(f)>=0&&!(f==='anthropic'&&__BA637))return true;return __SM637(s);};const seats=ORDER.filter(s=>deb.indexOf(s)<0&&s!=='qwen'&&s!=='deepseek'&&s!=='mimo'&&!__BAR637(s));"
  },
  {
    id: 'R20-AB-2',
    target: 'stub_upgrade',
    workflow: 'main',
    node: 'Accept Build',
    find: ' ask=__ord.slice(0,3);',
    replace: " const __ask=[],__seen=new Set();for(const o of __ord){if(__ask.length>=3)break;const f=__FAM637(o.json.acc.seat);if(f!=='anthropic'&&(!f||!__seen.has(f))){__ask.push(o);if(f)__seen.add(f);}}if(__ask.length<3){for(const o of __ord){if(__ask.length>=3)break;const f=__FAM637(o.json.acc.seat);if(f!=='anthropic'&&__ask.indexOf(o)<0)__ask.push(o);}}if(__ask.length<3){for(const o of __ord){if(__ask.length>=3)break;if(__ask.indexOf(o)<0)__ask.push(o);}}ask=__ask;"
  },

  // 2. Init Seats (non-stub Code node -> target: 'node')
  {
    id: 'R20-IS-1',
    target: 'node',
    workflow: 'main',
    node: 'Init Seats',
    find: "const NOT_PANEL=['deepseek','qwen'];const FAM_PANEL={chatgpt:'openai',sol:'openai',sol62:'openai',luna:'openai',grok:'xai',gemini:'google',hydrogen:'google',neon:'google'/* ASK 623 */,argon:'google',spark:'meta',ember:'meta',ernie:'baidu',sonnet:'anthropic',claude:'anthropic',opus:'anthropic',glm:'zhipu',qwen:'qwen',qwen4max:'qwen',glm_legal:'zhipu',hy4:'tencent',hy4_flash:'tencent'};  const dfam=[FAM_PANEL[D.engine],FAM_PANEL[C.engine]].filter(Boolean);const __BOTHC=FAM_PANEL[D.engine]==='anthropic'&&FAM_PANEL[C.engine]==='anthropic';  ",
    replace: "const NOT_PANEL=['deepseek','qwen','mimo'];const __M=(()=>{const R={};try{$('Accept Models').all().forEach(i=>{const x=i.json;if(x&&x.seat)R[x.seat]=x;});}catch(e){}return R;})();const __FAM=k=>{const x=__M[k];return (x&&x.family)?String(x.family).trim().toLowerCase():null;};const __df1=__FAM(D.mc_seat)||__FAM(D.engine),__df2=__FAM(C.mc_seat)||__FAM(C.engine);const dfam=[__df1,__df2].filter(Boolean);const __BOTHC=__df1==='anthropic'&&__df2==='anthropic';"
  },
  {
    id: 'R20-IS-2',
    target: 'node',
    workflow: 'main',
    node: 'Init Seats',
    find: "const pfree0=free.filter(s=>(NOT_PANEL.indexOf(s)<0||__d(s,'not a panel seat'))&&(!(FAM_PANEL[s]&&dfam.indexOf(FAM_PANEL[s])>=0&&!(FAM_PANEL[s]==='anthropic'&&__BOTHC))||__d(s,'family '+FAM_PANEL[s]+' debates in this debate'))&&(!__SAMEM(s)||__d(s,'runs the same model as a debater ('+__SAMEM(s)+')')));const __ALT=__JO.alternate.slice(); /* ASK 591 */          const pfree=pfree0.filter(s=>!JFL_MOVED.has(s)&&__ALT.indexOf(s)<0).concat(pfree0.filter(s=>JFL_MOVED.has(s)&&__ALT.indexOf(s)<0)).concat(pfree0.filter(s=>__ALT.indexOf(s)>=0));    const panel_order=pfree.slice(0,3);",
    replace: "const __ENF=(['luna','grok','neon'].find(k=>{const x=__M[k],f=__FAM(k);return x&&x.api_model&&(Number(x.max_tokens)||0)>0&&f&&dfam.indexOf(f)<0&&!__SAMEM(k);})||null);const pfree0=free.filter(s=>{const f=__FAM(s);return (NOT_PANEL.indexOf(s)<0||__d(s,'not a panel seat'))&&(s!==__ENF||__d(s,'is the enforcer seat'))&&(!(f&&dfam.indexOf(f)>=0&&!(f==='anthropic'&&__BOTHC))||__d(s,'family '+f+' debates in this debate'))&&(!__SAMEM(s)||__d(s,'runs the same model as a debater ('+__SAMEM(s)+')'));});const __ALT=__JO.alternate.slice(); /* ASK 591 */const pfree=pfree0.filter(s=>!JFL_MOVED.has(s)&&__ALT.indexOf(s)<0).concat(pfree0.filter(s=>JFL_MOVED.has(s)&&__ALT.indexOf(s)<0)).concat(pfree0.filter(s=>__ALT.indexOf(s)>=0));const panel_order=[];const __seenFam=new Set();for(const s of pfree){if(panel_order.length>=3)break;const f=__FAM(s);if(f!=='anthropic'&&(!f||!__seenFam.has(f))){panel_order.push(s);if(f)__seenFam.add(f);}}if(panel_order.length<3){for(const s of pfree){if(panel_order.length>=3)break;const f=__FAM(s);if(f!=='anthropic'&&panel_order.indexOf(s)<0)panel_order.push(s);}}if(panel_order.length<3){for(const s of pfree){if(panel_order.length>=3)break;if(panel_order.indexOf(s)<0)panel_order.push(s);}}"
  },
  {
    id: 'R20-IS-3',
    target: 'node',
    workflow: 'main',
    node: 'Init Seats',
    find: 'const panel_reserve=pfree.slice(3).find(s=>JUDGE_TIME_REMOVED.indexOf(s)<0&&!JFL_MOVED.has(s))||null; /* ASK 629: the reserve is the first seat after the panel that is neither time-removed nor JFL-moved */',
    replace: "const rem=pfree.filter(s=>panel_order.indexOf(s)<0);const __panFam=new Set(panel_order.map(__FAM).filter(Boolean));const __resOk=s=>JUDGE_TIME_REMOVED.indexOf(s)<0&&!JFL_MOVED.has(s);const panel_reserve=rem.find(s=>__resOk(s)&&__FAM(s)!=='anthropic'&&(!__FAM(s)||!__panFam.has(__FAM(s))))||rem.find(s=>__resOk(s)&&__FAM(s)!=='anthropic')||rem.find(__resOk)||null; /* ASK 629: the reserve is the first eligible seat after the panel, preferring a cheaper non-anthropic seat (unseen family first, then any cheaper capable seat), falling back to anthropic only if no cheaper seat remains */"
  },
  {
    id: 'R20-IS-4',
    target: 'node',
    workflow: 'main',
    node: 'Init Seats',
    find: 'const ALT_ORDER=pfree.slice(3).filter(        s=>',
    replace: 'const ALT_ORDER=rem.filter(s=>'
  },
  {
    id: 'R20-IS-5',
    target: 'node',
    workflow: 'main',
    node: 'Init Seats',
    find: 'family:FAM_PANEL[s]||null',
    replace: 'family:__FAM(s)||null'
  },
  {
    id: 'R20-IS-6',
    target: 'node',
    workflow: 'main',
    node: 'Init Seats',
    find: "single_judge:(free.filter(s=>s!=='sonnet'&&JUDGE_TIME_REMOVED.indexOf(s)<0&&!(FAM_PANEL[s]&&dfam.indexOf(FAM_PANEL[s])>=0))[0]||null)",
    replace: "single_judge:(free.filter(s=>s!=='sonnet'&&NOT_PANEL.indexOf(s)<0&&s!==__ENF&&JUDGE_TIME_REMOVED.indexOf(s)<0&&!(__FAM(s)&&dfam.indexOf(__FAM(s))>=0)&&!__SAMEM(s))[0]||null)"
  },

  // 3. Resolve Seats (non-stub Code node -> target: 'node')
  {
    id: 'R20-RS-1',
    target: 'node',
    workflow: 'main',
    node: 'Resolve Seats',
    find: "const enf=need('luna');const __synRow=M['deepseek_debate']",
    replace: "const __synRow=M['deepseek_debate']"
  },
  {
    id: 'R20-RS-2',
    target: 'node',
    workflow: 'main',
    node: 'Resolve Seats',
    find: "const __EF608=(()=>{const fo=k=>{const x=M[k];return x&&x.family?String(x.family).trim().toLowerCase():'';};if(debFam.indexOf(fo('luna'))<0)return {seat:'luna',fam:__dbFam(enf.provider),x:enf};const k='glm';const x=M[k];const why='luna is of family '+fo('luna')+', which debates in this debate';if(!x||!x.api_model||!(Number(x.max_tokens)>0))fail('ENFORCER: '+why+', and the backup enforcer seat \"'+k+'" + '"' + " has no active model_config row with api_model and max_tokens (ASK 608).');if(!fo(k)||debFam.indexOf(fo(k))>=0)fail('ENFORCER: '+why+', and the backup enforcer seat \"'+k+'" + '"' + " is of family '+(fo(k)||'(none)')+', which may not enforce here (ASK 608).');if([...(S.panel_order||[]),S.panel_reserve,S.single_judge].indexOf(k)>=0)fail('ENFORCER: '+why+', and the backup enforcer seat \"'+k+'" + '"' + " is seated as a judge in this run (ASK 608).');return {seat:k,fam:__dbFam(x.provider),x,barred:why};})(); /* ASK 608: ruling 537, the enforcer is never of a debater's family; luna stays unless barred, else the operator's backup seat */",
    replace: "const __EF608=(()=>{const fo=k=>{const x=M[k];return x&&x.family?String(x.family).trim().toLowerCase():'';};const __reasons=[];for(const k of ['luna','grok','neon']){const x=M[k];if(!x||!x.api_model||!(Number(x.max_tokens)>0)){__reasons.push(k+': no active model_config row with api_model and max_tokens');continue;}const fk=fo(k);if(!fk||debFam.indexOf(fk)>=0){__reasons.push(k+': is of family '+(fk||'(none)')+', which debates in this debate');continue;}if(__SM601(x.api_model)){__reasons.push(k+': runs '+x.api_model+', the same model as a debater (ASK 601)');continue;}if([...(S.panel_order||[]),S.panel_reserve,S.single_judge].indexOf(k)>=0)fail('ENFORCER: candidate enforcer seat \"'+k+'" + '"' + " is seated as a judge in this run (ASK 608).');return {seat:k,fam:__dbFam(x.provider),x,...(__reasons.length?{barred:__reasons.join('; ')}:{})};}fail('ENFORCER: no active non-debating enforcer seat in [luna, grok, neon] ('+__reasons.join('; ')+') (ASK 608).');})(); /* ASK 608: ruling 537, the enforcer chain is luna -> grok -> neon; never glm or a debater family/model or a seated judge */"
  }
];

const patchDoc = {
  package: 'rev20_panel_diversity',
  base: path.relative(ROOT, BASE_MAIN).replace(/\\/g, '/'),
  ops
};

const patchPath = path.join(OUT_DIR, 'patch_rev20_panel_diversity.json');
const outMain = path.join(OUT_DIR, 'wf_main_rev20_panel_diversity_candidate.json');
const outRevert = path.join(OUT_DIR, 'revert_rev20_panel_diversity.json');
const outDiffMd = path.join(OUT_DIR, 's1_verbatim_diffs.md');
const outManifest = path.join(OUT_DIR, 'manifest_rev20_panel_diversity.json');

fs.writeFileSync(patchPath, JSON.stringify(patchDoc, null, 2) + '\n');

// Repack Main workflow cleanly via tools/repack_lib.js
const ledger = repack(BASE_MAIN, patchPath, outMain);

// Verify unpack_lib on Main candidate + Child unchanged base
const vm = unpack(outMain, path.join(SCRATCH_DIR, 'main'));
assert(vm.report.ok, 'Main unpack failed: ' + JSON.stringify(vm.report));

const candMainWf = C.loadWorkflow(fs.readFileSync(outMain, 'utf8')).wf;

// Hygiene checks (S3, 04.0, CR, U+2014)
function checkHygiene() {
  const issues = [];
  const cnt = (s, re) => (String(s || '').match(re) || []).length;
  const allAdded = ops.map((o) => o.replace).join('\n');
  if (/\u2014/.test(allAdded)) issues.push('U+2014 in replacement strings');
  if (/\r/.test(allAdded)) issues.push('CR in replacement strings');
  if (/(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo-|muse-spark)/i.test(allAdded)) {
    issues.push('S3 model literal in replacement strings');
  }
  if (/\b(?:reasoning_effort|thinking_level|budget_tokens|thinkingBudget|thinkingConfig)\b/i.test(allAdded)) {
    issues.push('04.0 reasoning key in replacement strings');
  }
  if (/\bFAM_PANEL\b/.test(allAdded)) issues.push('FAM_PANEL reintroduced in replacement strings');
  for (const cn of candMainWf.nodes) {
    const bn = baseMainWf.nodes.find((x) => x.name === cn.name);
    const cj = (cn.parameters && cn.parameters.jsCode) || '';
    const bj = (bn.parameters && bn.parameters.jsCode) || '';
    if (cj !== bj) {
      if (/\r/.test(cj)) issues.push(`CR in main:${cn.name}`);
      if (cnt(cj, /\u2014/g) > cnt(bj, /\u2014/g)) issues.push(`U+2014 added in main:${cn.name}`);
    }
  }
  // Confirm zero non-target nodes modified
  const allowed = new Set(['Accept Build', 'Init Seats', 'Resolve Seats']);
  for (const ch of ledger.nodes_changed) {
    if (!allowed.has(ch.node)) issues.push(`Unexpected changed node: ${ch.node}`);
  }
  if (issues.length) throw new Error('Hygiene failed: ' + issues.join('; '));
}
checkHygiene();

// Build self-contained revert_rev20_panel_diversity.json
const revertNodes = ledger.nodes_changed.map((ch) => {
  const bn = baseMainWf.nodes.find((x) => x.name === ch.node);
  const cn = candMainWf.nodes.find((x) => x.name === ch.node);
  return {
    node: bn.name,
    id: bn.id,
    base_sha256: sha256(bn.parameters.jsCode || ''),
    cand_sha256: sha256(cn.parameters.jsCode || ''),
    base_len: (bn.parameters.jsCode || '').length,
    cand_len: (cn.parameters.jsCode || '').length,
    base_jsCode: bn.parameters.jsCode
  };
});

const revertDoc = {
  package: 'rev20_panel_diversity',
  note: 'Revert = restore every node base_jsCode by node name and id in one write to main workflow, then verify sha256 matches base_sha256.',
  main: {
    workflow: baseMainWf.id,
    name: baseMainWf.name,
    versionId: baseMainWf.versionId,
    base_file: path.relative(ROOT, BASE_MAIN).replace(/\\/g, '/'),
    base_file_sha256: sha256(baseMainRaw),
    cand_file: path.relative(ROOT, outMain).replace(/\\/g, '/'),
    cand_file_sha256: sha256(fs.readFileSync(outMain, 'utf8')),
    nodes: revertNodes
  }
};
fs.writeFileSync(outRevert, JSON.stringify(revertDoc, null, 1) + '\n');

// Verbatim diffs markdown
const diffLines = [
  '# Revision 20 (REV20-PANEL-DIVERSITY-ENFORCER) Verbatim Diffs (`s1_verbatim_diffs`)',
  '',
  `- **Base Main:** \`${path.relative(ROOT, BASE_MAIN).replace(/\\/g, '/')}\` (\`versionId=${baseMainWf.versionId}\`, \`lib_sha16=${baseLibSha16}\`)`,
  `- **Candidate Main:** \`${path.relative(ROOT, outMain).replace(/\\/g, '/')}\` (\`lib_sha16=${ledger.new_lib_sha16}\`, \`child_changed=false\`)`,
  '',
  `## Code Node Ops (${ops.length})`,
  ''
];
for (const op of ops) {
  diffLines.push(`### \`${op.id}\` (\`${op.target} main:${op.node}\`)`);
  diffLines.push('```diff');
  diffLines.push('- ' + op.find.split('\n').join('\n- '));
  diffLines.push('+ ' + op.replace.split('\n').join('\n+ '));
  diffLines.push('```');
  diffLines.push('');
}
diffLines.push(`## Changed Nodes (${ledger.nodes_changed.length} Code nodes; Child unchanged)`);
diffLines.push('');
for (const nc of ledger.nodes_changed) {
  diffLines.push(`- \`main:${nc.node}\` (Code \`sha256\` \`${nc.old_sha256.slice(0, 16)}\` -> \`${nc.new_sha256.slice(0, 16)}\`, len \`${nc.old_len}\` -> \`${nc.new_len}\`)`);
}
fs.writeFileSync(outDiffMd, diffLines.join('\n') + '\n');

const parseCanon = (line) => {
  const m = line.match(/canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)/);
  return m ? { canon_md5: m[1], canon_bytes: Number(m[2]) } : null;
};
const baseCanon = parseCanon(execFileSync('python', [path.join(ROOT, 'tools/verify_canon_md5.py'), BASE_MAIN], { encoding: 'utf8' }).trim());
const candCanon = parseCanon(execFileSync('python', [path.join(ROOT, 'tools/verify_canon_md5.py'), outMain], { encoding: 'utf8' }).trim());
const childCanon = parseCanon(execFileSync('python', [path.join(ROOT, 'tools/verify_canon_md5.py'), BASE_CHILD], { encoding: 'utf8' }).trim());

const manifest = {
  package: 'REVISION 20 (REV20-PANEL-DIVERSITY-ENFORCER)',
  base_main: {
    path: 'live_snapshots/wf_main_rev19_readback.json',
    id: baseMainWf.id,
    versionId: baseMainWf.versionId,
    lib_sha16: baseLibSha16,
    canon_md5: baseCanon.canon_md5,
    canon_bytes: baseCanon.canon_bytes
  },
  base_child: {
    path: 'live_snapshots/wf_child_rev14_readback.json',
    id: 'MqQHRl7mQQ0z8QdT',
    canon_md5: childCanon.canon_md5,
    canon_bytes: childCanon.canon_bytes
  },
  ops_count: ops.length,
  lib_lines_changed: ledger.lib_lines_changed.length,
  lib_sha16: ledger.new_lib_sha16,
  child_changed: false,
  nodes_changed: ledger.nodes_changed.map((ch) => ({
    node: ch.node,
    old_sha256: ch.old_sha256,
    new_sha256: ch.new_sha256,
    old_len: ch.old_len,
    new_len: ch.new_len
  })),
  main_canon_md5: candCanon.canon_md5,
  main_canon_bytes: candCanon.canon_bytes,
  main_unpack_ok: vm.report.ok,
  main_code_nodes: vm.report.code_nodes,
  main_stub_nodes: vm.report.stub_nodes,
  files: {
    patch: path.relative(ROOT, patchPath).replace(/\\/g, '/'),
    main: path.relative(ROOT, outMain).replace(/\\/g, '/'),
    revert: path.relative(ROOT, outRevert).replace(/\\/g, '/'),
    diffs: path.relative(ROOT, outDiffMd).replace(/\\/g, '/'),
    sql: 'candidate/rev20_panel_diversity/dash_judge_lineup_rev20.sql',
    verifier: 'candidate/rev20_panel_diversity/verify_rev20_panel_diversity.js',
    fixture: 'candidate/rev20_panel_diversity/replay_data/rev20_models_fixture.json'
  }
};
fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(manifest, null, 2));
