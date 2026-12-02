#!/usr/bin/env node
'use strict';
/**
 * Build Revision 21 (REV21-44407-FIXES: FIX 1 CONTINUATION -> length + BUG-44407-3 L2C.tags LIB[159..160]):
 *   1. Panel Judge Call (Y1VIsNB6KBrs1znP) <- live_snapshots/wf_ppj_rev19_readback.json
 *      Wrap L16: map finishReason CONTINUATION -> 'length' alongside MAX_TOKENS
 *   2. Direct LLM Call (4mskYC013vUJARaE) <- live_snapshots/wf_direct_llm_call_rev14_readback.json
 *      Normalize Direct Response L16: map finishReason CONTINUATION -> 'length' alongside MAX_TOKENS
 *   3. ORACLE_DEBATE_V1 Main (moMxiV4Irg1uRBZN) <- live_snapshots/wf_main_rev20_readback.json
 *      Shared Library LIB[159..160] (L2C.tags): replace rigid 500-char cap with token-boundary-safe
 *      4000-char cap (extending past any trailing Strong's/word token) across single-line and continuation [L2] segments;
 *      rebuild MAP lengths, library sha16, and index tables cleanly via tools/repack_lib.js.
 *      Child (MqQHRl7mQQ0z8QdT) has no Shared Library and is unchanged (child_changed: false).
 *
 * Strictly offline local staging only. Zero git/n8n/Supabase writes.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore');
const { diffWf } = require('../../tools/make_revert');
const { repack } = require('../../tools/repack_lib');
const { unpack } = require('../../tools/unpack_lib');

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = __dirname;
const SCRATCH_DIR = path.join(ROOT, 'scratch', 'rev21_44407_unpack');

const BASE_MAIN = path.join(ROOT, 'live_snapshots/wf_main_rev20_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots/wf_child_rev14_readback.json');
const BASE_PPJ = path.join(ROOT, 'live_snapshots/wf_ppj_rev19_readback.json');
const BASE_DIRECT = path.join(ROOT, 'live_snapshots/wf_direct_llm_call_rev14_readback.json');

const CAND_MAIN = path.join(OUT_DIR, 'wf_main_rev21_candidate.json');
const CAND_PPJ = path.join(OUT_DIR, 'wf_ppj_rev21_candidate.json');
const CAND_DIRECT = path.join(OUT_DIR, 'wf_direct_rev21_candidate.json');

const PATCH_MAIN_PATH = path.join(OUT_DIR, 'patch_rev21_main.json');
const REVERT_MAIN = path.join(OUT_DIR, 'revert_main_rev21.json');
const REVERT_PPJ = path.join(OUT_DIR, 'revert_ppj_rev21.json');
const REVERT_DIRECT = path.join(OUT_DIR, 'revert_direct_rev21.json');
const DIFF_MD_PATH = path.join(OUT_DIR, 's1_verbatim_diffs.md');
const MANIFEST_PATH = path.join(OUT_DIR, 'manifest_rev21_44407_fixes.json');

const sha256 = (s) => crypto.createHash('sha256').update(Buffer.from(String(s), 'utf8')).digest('hex');

function patchSingleLine(basePath, candPath, revertPath, nodeName, expectedLine1Based, findLine, replaceLine) {
  const raw = fs.readFileSync(basePath, 'utf8');
  const loaded = C.loadWorkflow(raw);
  const baseWf = JSON.parse(JSON.stringify(loaded.wf));
  const wf = loaded.wf;
  const node = wf.nodes.find((n) => n.name === nodeName);
  assert(node && node.parameters && typeof node.parameters.jsCode === 'string', `Missing Code node ${nodeName}`);

  const origCode = node.parameters.jsCode;
  const lines = origCode.split('\n');
  const idx = expectedLine1Based - 1;
  assert.strictEqual(lines[idx], findLine, `${nodeName} line ${expectedLine1Based} mismatch: got ${JSON.stringify(lines[idx])}`);
  const exactHits = lines.filter((l) => l === findLine).length;
  assert.strictEqual(exactHits, 1, `${nodeName}: expected 1 line matching ${findLine}, got ${exactHits}`);

  lines[idx] = replaceLine;
  const newCode = lines.join('\n');
  const ce = C.compileCheck(newCode, nodeName);
  assert.strictEqual(ce, null, `${nodeName} compile failed: ${ce}`);
  node.parameters.jsCode = newCode;

  const strip = (w) => JSON.stringify({
    ...w,
    nodes: w.nodes.map((n) => (n.name === nodeName ? { ...n, parameters: { ...n.parameters, jsCode: '<patched>' } } : n))
  });
  assert.strictEqual(strip(baseWf), strip(wf), `Unexpected non-target change in ${nodeName}`);
  assert(!/\r/.test(replaceLine) && !/\u2014/.test(replaceLine), `CR or em-dash in ${nodeName}`);
  assert(!/(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo-|muse-spark)/i.test(replaceLine), `S3 model literal in ${nodeName}`);
  assert(!/\b(?:reasoning_effort|thinking_level|budget_tokens|thinkingBudget|thinkingConfig)\b/i.test(replaceLine), `04.0 key in ${nodeName}`);

  const outObj = loaded.wrapper ? { ...loaded.wrapper, workflow: wf } : wf;
  fs.writeFileSync(candPath, JSON.stringify(outObj, null, 0));

  const diffObj = diffWf(basePath, candPath);
  const revertDoc = {
    package: 'rev21_44407_fixes',
    note: 'Revert = write each node base_jsCode back by name and id, then verify sha256 matches base_sha256.',
    ...diffObj,
    base_file: path.relative(ROOT, basePath).replace(/\\/g, '/'),
    base_file_sha256: sha256(raw),
    cand_file: path.relative(ROOT, candPath).replace(/\\/g, '/'),
    cand_file_sha256: sha256(fs.readFileSync(candPath, 'utf8'))
  };
  fs.writeFileSync(revertPath, JSON.stringify(revertDoc, null, 1) + '\n');

  return {
    wfId: wf.id,
    wfName: wf.name,
    versionId: wf.versionId,
    node: nodeName,
    line: expectedLine1Based,
    findLine,
    replaceLine,
    base_jsCode_sha256: sha256(origCode),
    cand_jsCode_sha256: sha256(newCode)
  };
}

// 1 & 2. Sub-workflow FIX 1 patches (CONTINUATION -> length)
const FIND_FR = "      const fr = frRaw === 'STOP' ? 'stop' : (frRaw === 'MAX_TOKENS' ? 'length' : frRaw.toLowerCase());";
const REPL_FR = "      const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());";

const ppjRes = patchSingleLine(BASE_PPJ, CAND_PPJ, REVERT_PPJ, 'Wrap', 16, FIND_FR, REPL_FR);
const directRes = patchSingleLine(BASE_DIRECT, CAND_DIRECT, REVERT_DIRECT, 'Normalize Direct Response', 16, FIND_FR, REPL_FR);

// 3. Main Shared Library BUG-44407-3 patch (LIB[159..160] L2C.tags cap + token boundary safety)
const mainOps = [
  {
    id: 'R21-LIB-159',
    target: 'lib',
    lib_index: 159,
    find: '  for(const m of t.matchAll(/\\[L2\\]/g)){const i=m.index;let e=t.length;const nx=t.slice(i+4).search(/\\[L[1-4]\\]|\\n/);if(nx>=0)e=i+4+nx;let seg=t.slice(i+4,Math.min(e,i+4+500));',
    replace: '  for(const m of t.matchAll(/\\[L2\\]/g)){const i=m.index;let e=t.length;const nx=t.slice(i+4).search(/\\[L[1-4]\\]|\\n/);if(nx>=0)e=i+4+nx;const __cap=(a,b)=>{let z=Math.min(b,a+4000);if(z<b)while(z<b&&z-a<4120&&/[A-Za-z0-9\\u00c0-\\u024f\\u1e00-\\u1eff\\u0370-\\u03ff\\u1f00-\\u1fff\\u0590-\\u05ff]/.test(t[z]))z++;return z;};let seg=t.slice(i+4,__cap(i+4,e));'
  },
  {
    id: 'R21-LIB-160',
    target: 'lib',
    lib_index: 160,
    find: "   if(!seg.replace(/[*_\\s:.\\-]+/g,'').length){const nl=t.indexOf('\\n',e+1);seg=t.slice(e,nl<0?t.length:Math.min(nl,e+500));}",
    replace: "   if(!seg.replace(/[*_\\s:.\\-]+/g,'').length){const nl=t.indexOf('\\n',e+1);seg=t.slice(e,__cap(e,nl<0?t.length:nl));}"
  }
];

const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
const baseMainWf = C.loadWorkflow(baseMainRaw).wf;
const baseLib = C.splitLib(baseMainWf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode);
const baseLibSha16 = C.libSha16(baseLib.lines);

const patchMainDoc = {
  package: 'rev21_44407_fixes_main',
  base: path.relative(ROOT, BASE_MAIN).replace(/\\/g, '/'),
  ops: mainOps
};
fs.writeFileSync(PATCH_MAIN_PATH, JSON.stringify(patchMainDoc, null, 2) + '\n');

const ledger = repack(BASE_MAIN, PATCH_MAIN_PATH, CAND_MAIN);
const vm = unpack(CAND_MAIN, path.join(SCRATCH_DIR, 'main'));
assert(vm.report.ok, 'Main unpack failed: ' + JSON.stringify(vm.report));

// Verify every MAP entry using 159 also includes 160 cleanly
const candMainWf = C.loadWorkflow(fs.readFileSync(CAND_MAIN, 'utf8')).wf;
const candLib = C.splitLib(candMainWf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode);
for (const [k, v] of Object.entries(candLib.map)) {
  const has = (idx) => v.p.some((e) => e === idx || (Array.isArray(e) && typeof e[0] === 'number' && e[0] <= idx && idx <= e[1]));
  if (has(159) || has(160)) {
    assert(has(159) && has(160), `MAP[${k}] splits LIB[159..160]`);
  }
}

// Hygiene on Main ops
for (const op of mainOps) {
  assert(!/\r/.test(op.replace) && !/\u2014/.test(op.replace), `CR/em-dash in ${op.id}`);
  assert(!/(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo-|muse-spark)/i.test(op.replace), `S3 literal in ${op.id}`);
  assert(!/\b(?:reasoning_effort|thinking_level|budget_tokens|thinkingBudget|thinkingConfig)\b/i.test(op.replace), `04.0 key in ${op.id}`);
}
assert.strictEqual(ledger.nodes_changed.length, 1, 'Expected only Shared Library changed on Main');
assert.strictEqual(ledger.nodes_changed[0].node, 'Shared Library');

const slBase = baseMainWf.nodes.find((n) => n.name === 'Shared Library');
const slCand = candMainWf.nodes.find((n) => n.name === 'Shared Library');
const revertMainDoc = {
  package: 'rev21_44407_fixes',
  note: 'Revert = write Shared Library base_jsCode back by name and id in one write to main workflow, then verify sha256 matches base_sha256.',
  workflow: baseMainWf.id,
  name: baseMainWf.name,
  versionId: baseMainWf.versionId,
  base_file: path.relative(ROOT, BASE_MAIN).replace(/\\/g, '/'),
  base_file_sha256: sha256(baseMainRaw),
  cand_file: path.relative(ROOT, CAND_MAIN).replace(/\\/g, '/'),
  cand_file_sha256: sha256(fs.readFileSync(CAND_MAIN, 'utf8')),
  nodes: [{
    node: slBase.name,
    id: slBase.id,
    base_sha256: sha256(slBase.parameters.jsCode || ''),
    cand_sha256: sha256(slCand.parameters.jsCode || ''),
    base_len: (slBase.parameters.jsCode || '').length,
    cand_len: (slCand.parameters.jsCode || '').length,
    base_jsCode: slBase.parameters.jsCode
  }]
};
fs.writeFileSync(REVERT_MAIN, JSON.stringify(revertMainDoc, null, 1) + '\n');

// Canonical MD5s via tools/verify_canon_md5.py
const canonOut = execFileSync(
  'python',
  [path.join(ROOT, 'tools/verify_canon_md5.py'), BASE_MAIN, CAND_MAIN, BASE_PPJ, CAND_PPJ, BASE_DIRECT, CAND_DIRECT, BASE_CHILD],
  { encoding: 'utf8' }
).trim().split(/\r?\n/);

const parseCanon = (line) => {
  const m = line.match(/canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)/);
  assert(m, `Could not parse verify_canon_md5 line: ${line}`);
  return { canon_md5: m[1], canon_bytes: Number(m[2]) };
};

const canon = {
  base_main: parseCanon(canonOut[0]),
  cand_main: parseCanon(canonOut[1]),
  base_ppj: parseCanon(canonOut[2]),
  cand_ppj: parseCanon(canonOut[3]),
  base_direct: parseCanon(canonOut[4]),
  cand_direct: parseCanon(canonOut[5]),
  base_child: parseCanon(canonOut[6])
};

const diffMd = [
  '# Revision 21 (`REV21-44407-FIXES`) Verbatim Diffs (`s1_verbatim_diffs`)',
  '',
  `- **Base Main:** \`live_snapshots/wf_main_rev20_readback.json\` (\`id=${baseMainWf.id}\`, \`versionId=${baseMainWf.versionId}\`, \`lib_sha16=${baseLibSha16}\`, \`canon_md5=${canon.base_main.canon_md5}\`)`,
  `- **Candidate Main:** \`candidate/rev21_44407_fixes/wf_main_rev21_candidate.json\` (\`lib_sha16=${ledger.new_lib_sha16}\`, \`canon_md5=${canon.cand_main.canon_md5}\`, \`child_changed=false\`)`,
  `- **Base PPJ:** \`live_snapshots/wf_ppj_rev19_readback.json\` (\`id=${ppjRes.wfId}\`, \`versionId=${ppjRes.versionId}\`, \`canon_md5=${canon.base_ppj.canon_md5}\`)`,
  `- **Candidate PPJ:** \`candidate/rev21_44407_fixes/wf_ppj_rev21_candidate.json\` (\`canon_md5=${canon.cand_ppj.canon_md5}\`)`,
  `- **Base Direct LLM Call:** \`live_snapshots/wf_direct_llm_call_rev14_readback.json\` (\`id=${directRes.wfId}\`, \`versionId=${directRes.versionId}\`, \`canon_md5=${canon.base_direct.canon_md5}\`)`,
  `- **Candidate Direct LLM Call:** \`candidate/rev21_44407_fixes/wf_direct_rev21_candidate.json\` (\`canon_md5=${canon.cand_direct.canon_md5}\`)`,
  '',
  '## 1. FIX 1 (`CONTINUATION -> length`) -- `Panel Judge Call::Wrap` L16',
  '',
  '```diff',
  `- ${ppjRes.findLine}`,
  `+ ${ppjRes.replaceLine}`,
  '```',
  '',
  `- **jsCode sha256:** \`${ppjRes.base_jsCode_sha256}\` -> \`${ppjRes.cand_jsCode_sha256}\``,
  '',
  '## 2. FIX 1 (`CONTINUATION -> length`) -- `Direct LLM Call::Normalize Direct Response` L16',
  '',
  '```diff',
  `- ${directRes.findLine}`,
  `+ ${directRes.replaceLine}`,
  '```',
  '',
  `- **jsCode sha256:** \`${directRes.base_jsCode_sha256}\` -> \`${directRes.cand_jsCode_sha256}\``,
  '',
  '## 3. BUG-44407-3 (`L2C.tags` `LIB[159..160]`) -- `Main::Shared Library`',
  '',
  ...mainOps.flatMap((op) => [
    `### \`${op.id}\` (\`LIB[${op.lib_index}]\`)`,
    '```diff',
    `- ${op.find}`,
    `+ ${op.replace}`,
    '```',
    ''
  ]),
  `- **Shared Library sha256:** \`${revertMainDoc.nodes[0].base_sha256}\` -> \`${revertMainDoc.nodes[0].cand_sha256}\``,
  `- **MAP entries rebuilt automatically:** \`${Object.keys(ledger.map_n_changed).length}\` entries (${Object.keys(ledger.map_n_changed).join(', ')})`
].join('\n') + '\n';
fs.writeFileSync(DIFF_MD_PATH, diffMd);

const manifest = {
  package: 'REVISION 21 (REV21-44407-FIXES)',
  base_main: { path: 'live_snapshots/wf_main_rev20_readback.json', id: baseMainWf.id, versionId: baseMainWf.versionId, lib_sha16: baseLibSha16, ...canon.base_main },
  base_ppj: { path: 'live_snapshots/wf_ppj_rev19_readback.json', id: ppjRes.wfId, versionId: ppjRes.versionId, ...canon.base_ppj },
  base_direct: { path: 'live_snapshots/wf_direct_llm_call_rev14_readback.json', id: directRes.wfId, versionId: directRes.versionId, ...canon.base_direct },
  base_child: { path: 'live_snapshots/wf_child_rev14_readback.json', id: 'MqQHRl7mQQ0z8QdT', ...canon.base_child },
  child_changed: false,
  main: {
    ops_count: mainOps.length,
    lib_lines_changed: ledger.lib_lines_changed.length,
    lib_indices_changed: ledger.lib_lines_changed.map((x) => x.lib_index),
    lib_sha16: ledger.new_lib_sha16,
    map_n_changed: Object.keys(ledger.map_n_changed),
    node: 'Shared Library',
    old_sha256: revertMainDoc.nodes[0].base_sha256,
    new_sha256: revertMainDoc.nodes[0].cand_sha256,
    unpack_ok: vm.report.ok,
    code_nodes: vm.report.code_nodes,
    stub_nodes: vm.report.stub_nodes,
    map_entries: vm.report.map_entries,
    ...canon.cand_main
  },
  ppj: {
    node: 'Wrap',
    line: ppjRes.line,
    old_sha256: ppjRes.base_jsCode_sha256,
    new_sha256: ppjRes.cand_jsCode_sha256,
    ...canon.cand_ppj
  },
  direct: {
    node: 'Normalize Direct Response',
    line: directRes.line,
    old_sha256: directRes.base_jsCode_sha256,
    new_sha256: directRes.cand_jsCode_sha256,
    ...canon.cand_direct
  },
  files: {
    main_candidate: 'candidate/rev21_44407_fixes/wf_main_rev21_candidate.json',
    ppj_candidate: 'candidate/rev21_44407_fixes/wf_ppj_rev21_candidate.json',
    direct_candidate: 'candidate/rev21_44407_fixes/wf_direct_rev21_candidate.json',
    patch_main: 'candidate/rev21_44407_fixes/patch_rev21_main.json',
    revert_main: 'candidate/rev21_44407_fixes/revert_main_rev21.json',
    revert_ppj: 'candidate/rev21_44407_fixes/revert_ppj_rev21.json',
    revert_direct: 'candidate/rev21_44407_fixes/revert_direct_rev21.json',
    diffs: 'candidate/rev21_44407_fixes/s1_verbatim_diffs.md',
    fixture: 'candidate/rev21_44407_fixes/replay_data/rev21_44407_fixture.json',
    verifier: 'candidate/rev21_44407_fixes/verify_rev21.js'
  }
};
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(manifest, null, 2));
