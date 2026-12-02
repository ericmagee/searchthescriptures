#!/usr/bin/env node
'use strict';
/**
 * Build Revision 22 Build Save Parity (`candidate/rev22_ask701_build_save_parity/`)
 * strictly offline on top of Revision 22B v2 Main:
 *   candidate/rev22_oracle_prompts/wf_main_rev22b_candidate.json
 *   (canon_md5 = 48adb97d74a9153edc4659b765c61a87)
 *
 * Modifies ONLY Main :: Build Save Body (__normU + pre-panel __U / __R tcw summation)
 * to apply Panel Tokens's __oaDir guard and OpenRouter cache overlap suppression (ov).
 * Shared Library unchanged, all other nodes & connections unchanged, child_changed = false.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = __dirname;

const BASE_MAIN = path.join(ROOT, 'candidate/rev22_oracle_prompts/wf_main_rev22b_candidate.json');
const DR_44407 = path.join(ROOT, 'scratch/run_44407/debate_result_44407.json');

const CAND_MAIN = path.join(OUT_DIR, 'wf_main_rev22_bsb_candidate.json');
const REVERT_MAIN = path.join(OUT_DIR, 'revert_main_rev22_bsb.json');
const PATCH_MAIN = path.join(OUT_DIR, 'patch_rev22_bsb_main.json');
const DIFF_MD = path.join(OUT_DIR, 's1_verbatim_diffs.md');
const MANIFEST_PATH = path.join(OUT_DIR, 'manifest_rev22_build_save_parity.json');
const FIXTURE_PATH = path.join(OUT_DIR, 'replay_data/rev22c_bsb_44407_fixture.json');

const sha256 = (s) => crypto.createHash('sha256').update(Buffer.from(String(s), 'utf8')).digest('hex');

const raw = fs.readFileSync(BASE_MAIN, 'utf8');
const loaded = C.loadWorkflow(raw);
const wf = loaded.wf;
const bsbNode = wf.nodes.find((n) => n.name === 'Build Save Body');
assert(bsbNode, 'Missing Build Save Body node');

const oldCode = bsbNode.parameters.jsCode;
const lines = oldCode.split('\n');

const OLD_LINE_156 = "const __normU=(j,_n)=>{if(!j||typeof j!=='object')return {input_tokens:0,output_tokens:0,cache_creation_input_tokens:0,cache_read_input_tokens:0};if(j.usageMetadata){const m=j.usageMetadata;return {input_tokens:Number(m.promptTokenCount)||0,output_tokens:(Number(m.candidatesTokenCount)||0)+(Number(m.thoughtsTokenCount)||0),cache_creation_input_tokens:0,cache_read_input_tokens:Number(m.cachedContentTokenCount)||0};}const u=j.usage||{};if(u.input_tokens!==undefined&&u.prompt_tokens===undefined&&u.prompt_cache_hit_tokens===undefined){const xw=Number(u.cache_creation_input_tokens)||0,xr=Number(u.cache_read_input_tokens)||0;return {input_tokens:(Number(u.input_tokens)||0)+xw+xr,output_tokens:Number(u.output_tokens)||0,cache_creation_input_tokens:xw,cache_read_input_tokens:xr};}if(u.prompt_cache_hit_tokens!==undefined){const cr=Number(u.prompt_cache_hit_tokens)||0,mi=Number(u.prompt_cache_miss_tokens)||0;return {input_tokens:mi+cr,output_tokens:Number(u.completion_tokens)||0,cache_creation_input_tokens:0,cache_read_input_tokens:cr};}const __bc=(u.cost!=null?Number(u.cost)||0:0)+(u.is_byok?Number(u.cost_details&&u.cost_details.upstream_inference_cost)||0:0);const __hb=u.cost!=null&&(__bc>0||((Number(u.prompt_tokens)||0)===0&&(Number(u.completion_tokens)||0)===0));const __xr=!__hb&&!(_n&&/ Normalizer$/.test(_n)&&!j.model&&!j.id)?Math.max(0,(Number(u.total_tokens)||0)-(Number(u.prompt_tokens)||0)-(Number(u.completion_tokens)||0)):0;return {input_tokens:Number(u.prompt_tokens)||0,output_tokens:(Number(u.completion_tokens)||0)+__xr,cache_creation_input_tokens:Number(u.prompt_tokens_details&&u.prompt_tokens_details.cache_write_tokens)||0,cache_read_input_tokens:Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens!=null?u.prompt_tokens_details.cached_tokens:u.cached_tokens)||0)||0};};";
const OLD_LINE_157 = "const __U=(n)=>{try{return __L[n]().first().json.usage||{};}catch(e){return {};}};const __R=['D1','C1','D2','C2','D3','C3','D4','C4'].map(r=>__U(r+' Extract'));  const __J=['Synthesis Normalizer','Verdict Normalizer','Diagnostic Normalizer','Lazy Accept SJ Call','Lazy Accept SJ Return Call'].map(n=>{try{if(!__L[n]().isExecuted)return null;return __normU(__L[n]().first().json,n);}catch(e){return null;}}).filter(Boolean);";

assert.strictEqual(lines[155], OLD_LINE_156, 'Build Save Body line 156 mismatch');
assert.strictEqual(lines[156], OLD_LINE_157, 'Build Save Body line 157 mismatch');

const NEW_BLOCK_156_157 = [
  "const __OA_DIR_RE=/^(?:openai\\/)?(?:gpt-|o[134](?:-|$)|chatgpt-)/i;",
  "const __normU=(j,_n)=>{if(!j||typeof j!=='object')return {input_tokens:0,output_tokens:0,cache_creation_input_tokens:0,cache_read_input_tokens:0};if(j.usageMetadata){const m=j.usageMetadata;return {input_tokens:Number(m.promptTokenCount)||0,output_tokens:(Number(m.candidatesTokenCount)||0)+(Number(m.thoughtsTokenCount)||0),cache_creation_input_tokens:0,cache_read_input_tokens:Number(m.cachedContentTokenCount)||0};}const u=j.usage||{};if(u.input_tokens!==undefined&&u.prompt_tokens===undefined&&u.prompt_cache_hit_tokens===undefined){const xw=Number(u.cache_creation_input_tokens)||0,xr=Number(u.cache_read_input_tokens)||0;return {input_tokens:(Number(u.input_tokens)||0)+xw+xr,output_tokens:Number(u.output_tokens)||0,cache_creation_input_tokens:xw,cache_read_input_tokens:xr};}if(u.prompt_cache_hit_tokens!==undefined){const cr=Number(u.prompt_cache_hit_tokens)||0,mi=Number(u.prompt_cache_miss_tokens)||0;return {input_tokens:mi+cr,output_tokens:Number(u.completion_tokens)||0,cache_creation_input_tokens:0,cache_read_input_tokens:cr};}const __bc=(u.cost!=null?Number(u.cost)||0:0)+(u.is_byok?Number(u.cost_details&&u.cost_details.upstream_inference_cost)||0:0);const __hb=u.cost!=null&&(__bc>0||((Number(u.prompt_tokens)||0)===0&&(Number(u.completion_tokens)||0)===0));const __xr=!__hb&&!(_n&&/ Normalizer$/.test(_n)&&!j.model&&!j.id)?Math.max(0,(Number(u.total_tokens)||0)-(Number(u.prompt_tokens)||0)-(Number(u.completion_tokens)||0)):0;const __oaDir=!__hb&&__OA_DIR_RE.test(String(j.model||j.modelVersion||''));const __pt=Number(u.prompt_tokens)||0;const __cr=Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens!=null?u.prompt_tokens_details.cached_tokens:u.cached_tokens)||0)||0;const __rw=Number(u.prompt_tokens_details&&u.prompt_tokens_details.cache_write_tokens)||0;const __ov=!__oaDir&&((__rw>0&&__rw===__cr)||(__pt-__cr-__rw<0));return {input_tokens:__pt,output_tokens:(Number(u.completion_tokens)||0)+__xr,cache_creation_input_tokens:(__oaDir||__ov)?0:__rw,cache_read_input_tokens:__cr};};",
  "const __U=(n)=>{try{const x=__L[n]().first().json||{};const u=x.usage;if(!u||typeof u!=='object')return {};if(x.fam==='anthropic'||u.input_uncached_tokens!==undefined)return u;const cw=Number(u.cache_creation_input_tokens)||0,cr=Number(u.cache_read_input_tokens)||0,pt=Number(u.input_tokens)||0;const f=String(x.fam||''),m=String(x.model||'');const oaDir=(f==='openai')||(!/^openrouter$/i.test(f)&&__OA_DIR_RE.test(m));const ov=!oaDir&&((cw>0&&cw===cr)||(pt-cr-cw<0));return (oaDir||ov)?Object.assign({},u,{cache_creation_input_tokens:0}):u;}catch(e){return {};}};const __R=['D1','C1','D2','C2','D3','C3','D4','C4'].map(r=>__U(r+' Extract'));  const __J=['Synthesis Normalizer','Verdict Normalizer','Diagnostic Normalizer','Lazy Accept SJ Call','Lazy Accept SJ Return Call'].map(n=>{try{if(!__L[n]().isExecuted)return null;return __normU(__L[n]().first().json,n);}catch(e){return null;}}).filter(Boolean);"
].join('\n');

const OLD_PAIR = `${OLD_LINE_156}\n${OLD_LINE_157}`;
assert.strictEqual(oldCode.indexOf(OLD_PAIR), oldCode.lastIndexOf(OLD_PAIR), 'Non-unique OLD_PAIR');
const newCode = oldCode.replace(OLD_PAIR, NEW_BLOCK_156_157);
assert.strictEqual(C.compileCheck(newCode, 'Build Save Body'), null, 'Build Save Body failed compileCheck');
assert(!/\r/.test(newCode.replace(/\r/g, '')), 'CR check');
assert(!/\u2014/.test(NEW_BLOCK_156_157), 'Em dash in added block');
assert(!/\r/.test(NEW_BLOCK_156_157), 'CR in added block');
assert(!/\b(?:reasoning_effort|thinking_level|budget_tokens|thinkingBudget|thinkingConfig)\b/i.test(NEW_BLOCK_156_157), '04.0 key in added block');

bsbNode.parameters.jsCode = newCode;
const outObj = loaded.wrapper ? { ...loaded.wrapper, workflow: wf } : wf;
const candText = JSON.stringify(outObj, null, 0);
fs.writeFileSync(CAND_MAIN, candText);

// Extract immutable Run 44407 call_costs[10..17, 19] fixture from scratch/ (build time only!)
const drRaw = JSON.parse(fs.readFileSync(DR_44407, 'utf8'));
const dr = Array.isArray(drRaw) ? drRaw[0] : drRaw;
const prePanelIndices = [10, 11, 12, 13, 14, 15, 16, 17, 19];
const prePanelCalls = prePanelIndices.map((idx) => ({
  index: idx,
  ...dr.call_costs[idx]
}));
const fixtureObj = {
  description: 'Run 44407 pre-panel token parity fixture extracted from debate_result_44407.json call_costs[10..17, 19].',
  run_token: dr.run_token,
  stored_pre_panel: {
    input_tokens: dr.input_tokens,
    output_tokens: dr.output_tokens,
    cache_write_tokens: dr.cache_write_tokens,
    cache_read_tokens: dr.cache_read_tokens
  },
  pre_panel_calls: prePanelCalls
};
fs.mkdirSync(path.dirname(FIXTURE_PATH), { recursive: true });
fs.writeFileSync(FIXTURE_PATH, JSON.stringify(fixtureObj, null, 2) + '\n');

const canonOut = execFileSync(
  'python',
  [path.join(ROOT, 'tools/verify_canon_md5.py'), BASE_MAIN, CAND_MAIN],
  { encoding: 'utf8' }
).trim().split(/\r?\n/);

const parseCanon = (line) => {
  const m = line.match(/canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)/);
  assert(m, `Failed parsing canon line: ${line}`);
  return { canon_md5: m[1], canon_bytes: Number(m[2]) };
};

const baseCanon = parseCanon(canonOut[0]);
const candCanon = parseCanon(canonOut[1]);

const revertDoc = {
  package: 'rev22_ask701_build_save_parity',
  note: 'Revert = restore exact Rev 22B v2 Main Build Save Body jsCode.',
  workflow: wf.id,
  name: wf.name,
  versionId: wf.versionId,
  base_file: 'candidate/rev22_oracle_prompts/wf_main_rev22b_candidate.json',
  base_canon_md5: baseCanon.canon_md5,
  base_canon_bytes: baseCanon.canon_bytes,
  cand_file: 'candidate/rev22_ask701_build_save_parity/wf_main_rev22_bsb_candidate.json',
  cand_canon_md5: candCanon.canon_md5,
  cand_canon_bytes: candCanon.canon_bytes,
  base_file_sha256: sha256(raw),
  cand_file_sha256: sha256(candText),
  modified_nodes: [
    {
      node: 'Build Save Body',
      id: bsbNode.id,
      base_sha256: sha256(oldCode),
      cand_sha256: sha256(newCode),
      base_chars: oldCode.length,
      cand_chars: newCode.length,
      base_jsCode: oldCode
    }
  ]
};
fs.writeFileSync(REVERT_MAIN, JSON.stringify(revertDoc, null, 1) + '\n');

const patchDoc = {
  package: 'rev22_ask701_build_save_parity',
  base_canon_md5: baseCanon.canon_md5,
  cand_canon_md5: candCanon.canon_md5,
  ops: [
    {
      node: 'Build Save Body',
      id: bsbNode.id,
      old_sha256: sha256(oldCode),
      new_sha256: sha256(newCode),
      search: OLD_PAIR,
      replace: NEW_BLOCK_156_157
    }
  ]
};
fs.writeFileSync(PATCH_MAIN, JSON.stringify(patchDoc, null, 2) + '\n');

const diffMd = [
  '# Revision 22 Build Save Parity (`REV22-ASK701-BUILD-SAVE-PARITY`) Verbatim Diff (`s1_verbatim_diffs`)',
  '',
  `- **Base Main (Rev 22B v2):** \`candidate/rev22_oracle_prompts/wf_main_rev22b_candidate.json\` (\`id=${wf.id}\`, \`canon_md5=${baseCanon.canon_md5}\`, \`canon_bytes=${baseCanon.canon_bytes}\`)`,
  `- **Candidate Main:** \`candidate/rev22_ask701_build_save_parity/wf_main_rev22_bsb_candidate.json\` (\`canon_md5=${candCanon.canon_md5}\`, \`canon_bytes=${candCanon.canon_bytes}\`)`,
  '- **Scope:** ONLY `Build Save Body` modified (`__normU` + pre-panel `__U` / `__R` `tcw` summation). `Shared Library` unchanged, all other Main nodes & connections unchanged, `child_changed=false`.',
  `- **\`Build Save Body\` jsCode sha256:** \`${sha256(oldCode)}\` (\`${oldCode.length}\` chars) -> \`${sha256(newCode)}\` (\`${newCode.length}\` chars)`,
  '',
  '## Verbatim Diff (`Build Save Body` lines 156-157 -> 156-158)',
  '',
  '```diff',
  `-${OLD_LINE_156}`,
  `-${OLD_LINE_157}`,
  `+${NEW_BLOCK_156_157.split('\n').join('\n+')}`,
  '```'
].join('\n') + '\n';
fs.writeFileSync(DIFF_MD, diffMd);

const libCode = wf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode;
const manifest = {
  package: 'REVISION 22 BUILD SAVE PARITY (ASK 701 / WALL-13747b / WALL-13749)',
  strictly_offline: true,
  child_changed: false,
  lib_sha256_16: sha256(libCode).slice(0, 16),
  base_main: {
    path: 'candidate/rev22_oracle_prompts/wf_main_rev22b_candidate.json',
    canon_md5: baseCanon.canon_md5,
    canon_bytes: baseCanon.canon_bytes,
    sha256_16: sha256(raw).slice(0, 16)
  },
  cand_main: {
    path: 'candidate/rev22_ask701_build_save_parity/wf_main_rev22_bsb_candidate.json',
    canon_md5: candCanon.canon_md5,
    canon_bytes: candCanon.canon_bytes,
    sha256_16: sha256(candText).slice(0, 16)
  },
  modified_nodes: [
    {
      node: 'Build Save Body',
      old_sha256: sha256(oldCode),
      new_sha256: sha256(newCode),
      old_chars: oldCode.length,
      new_chars: newCode.length
    }
  ],
  files: {
    cand_main: 'candidate/rev22_ask701_build_save_parity/wf_main_rev22_bsb_candidate.json',
    revert_main: 'candidate/rev22_ask701_build_save_parity/revert_main_rev22_bsb.json',
    patch_main: 'candidate/rev22_ask701_build_save_parity/patch_rev22_bsb_main.json',
    diffs: 'candidate/rev22_ask701_build_save_parity/s1_verbatim_diffs.md',
    fixture: 'candidate/rev22_ask701_build_save_parity/replay_data/rev22c_bsb_44407_fixture.json',
    verifier: 'candidate/rev22_ask701_build_save_parity/verify_rev22_build_save_parity.js'
  }
};
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ ok: true, base_canon: baseCanon, cand_canon: candCanon, lib_sha16: manifest.lib_sha256_16 }, null, 2));
