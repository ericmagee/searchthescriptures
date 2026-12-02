#!/usr/bin/env node
'use strict';
/**
 * Build & stage REV18-PPJ-CURE-GEMINI offline hotfix candidate:
 *   1. Panel Judge Call (Y1VIsNB6KBrs1znP) <- live_snapshots/wf_ppj_rev14_readback.json
 *      Prepare PPJ Request L312: `model: q.body.model,` -> `model: q.body.model || q.api_model,`
 *   2. Cure Call (c7366RPLb8vdMQg6) <- live_snapshots/wf_cure_rev14_readback.json
 *      Prepare Cure Request L309: `model: raw.body.model,` -> `model: raw.body.model || raw.api_model || raw.model || cureObj.api_model || cureObj.model || itemObj.api_model || itemObj.model,`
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

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = __dirname;

const BASE_PPJ = path.join(ROOT, 'live_snapshots/wf_ppj_rev14_readback.json');
const BASE_CURE = path.join(ROOT, 'live_snapshots/wf_cure_rev14_readback.json');
const CAND_PPJ = path.join(OUT_DIR, 'wf_ppj_candidate.json');
const CAND_CURE = path.join(OUT_DIR, 'wf_cure_candidate.json');
const REVERT_PATH = path.join(OUT_DIR, 'revert_ppj_cure.json');
const DIFF_MD_PATH = path.join(OUT_DIR, 's1_verbatim_diffs.md');
const MANIFEST_PATH = path.join(OUT_DIR, 'manifest_ppj_cure_gemini.json');

const sha256 = (s) => crypto.createHash('sha256').update(Buffer.from(String(s), 'utf8')).digest('hex');

function patchSingleLine(basePath, candPath, nodeName, expectedLine1Based, findLine, replaceLine) {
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

  // Verify nothing else in the workflow changed
  const strip = (w) => JSON.stringify({
    ...w,
    nodes: w.nodes.map((n) => (n.name === nodeName ? { ...n, parameters: { ...n.parameters, jsCode: '<patched>' } } : n))
  });
  assert.strictEqual(strip(baseWf), strip(wf), `Unexpected non-target change in ${nodeName}`);

  // Hygiene on replacement line
  assert(!/\r/.test(replaceLine) && !/\u2014/.test(replaceLine), `CR or em-dash in ${nodeName}`);
  assert(!/(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo|muse-spark)/i.test(replaceLine), `S3 model literal in ${nodeName}`);
  assert(!/\b(?:reasoning_effort|thinking_level|budget_tokens)\b/i.test(replaceLine), `04.0 key in ${nodeName}`);

  const outObj = loaded.wrapper ? { ...loaded.wrapper, workflow: wf } : wf;
  fs.writeFileSync(candPath, JSON.stringify(outObj, null, 0));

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

const ppjRes = patchSingleLine(
  BASE_PPJ,
  CAND_PPJ,
  'Prepare PPJ Request',
  312,
  '    model: q.body.model,',
  '    model: q.body.model || q.api_model,'
);

const cureRes = patchSingleLine(
  BASE_CURE,
  CAND_CURE,
  'Prepare Cure Request',
  309,
  '    model: raw.body.model,',
  '    model: raw.body.model || raw.api_model || raw.model || cureObj.api_model || cureObj.model || itemObj.api_model || itemObj.model,'
);

// Build combined revert file via tools/make_revert.js diffWf helper
const revertDoc = {
  package: 'rev18_ppj_cure_gemini_fix',
  note: 'Revert = write each base_jsCode back to its node by name and id in one write per workflow, then verify sha256 matches base_sha256.',
  ppj: diffWf(BASE_PPJ, CAND_PPJ),
  cure: diffWf(BASE_CURE, CAND_CURE)
};
fs.writeFileSync(REVERT_PATH, JSON.stringify(revertDoc, null, 1) + '\n');

// Verbatim diffs markdown (no em dashes, no CR)
const canonOut = execFileSync(
  'python',
  [path.join(ROOT, 'tools/verify_canon_md5.py'), BASE_PPJ, CAND_PPJ, BASE_CURE, CAND_CURE],
  { encoding: 'utf8' }
).trim().split(/\r?\n/);

const parseCanon = (line) => {
  const m = line.match(/canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)/);
  assert(m, `Could not parse verify_canon_md5 line: ${line}`);
  return { canon_md5: m[1], canon_bytes: Number(m[2]) };
};

const canon = {
  base_ppj: parseCanon(canonOut[0]),
  cand_ppj: parseCanon(canonOut[1]),
  base_cure: parseCanon(canonOut[2]),
  cand_cure: parseCanon(canonOut[3])
};

const diffMd = [
  '# Revision 18 Gemini PPJ & Cure Hotfix (`REV18-PPJ-CURE-GEMINI`) Verbatim Diffs',
  '',
  `- **Base PPJ:** \`live_snapshots/wf_ppj_rev14_readback.json\` (\`id=${ppjRes.wfId}\`, \`versionId=${ppjRes.versionId}\`, \`canon_md5=${canon.base_ppj.canon_md5}\`)`,
  `- **Candidate PPJ:** \`candidate/rev18_ppj_cure_gemini_fix/wf_ppj_candidate.json\` (\`canon_md5=${canon.cand_ppj.canon_md5}\`, \`canon_bytes=${canon.cand_ppj.canon_bytes}\`)`,
  `- **Base Cure:** \`live_snapshots/wf_cure_rev14_readback.json\` (\`id=${cureRes.wfId}\`, \`versionId=${cureRes.versionId}\`, \`canon_md5=${canon.base_cure.canon_md5}\`)`,
  `- **Candidate Cure:** \`candidate/rev18_ppj_cure_gemini_fix/wf_cure_candidate.json\` (\`canon_md5=${canon.cand_cure.canon_md5}\`, \`canon_bytes=${canon.cand_cure.canon_bytes}\`)`,
  '',
  '## 1. `Panel Judge Call` (`Y1VIsNB6KBrs1znP`) -> `Prepare PPJ Request` L312',
  '',
  '```diff',
  `- ${ppjRes.findLine}`,
  `+ ${ppjRes.replaceLine}`,
  '```',
  '',
  `- **jsCode sha256:** \`${ppjRes.base_jsCode_sha256}\` -> \`${ppjRes.cand_jsCode_sha256}\``,
  '',
  '## 2. `Cure Call` (`c7366RPLb8vdMQg6`) -> `Prepare Cure Request` L309',
  '',
  '```diff',
  `- ${cureRes.findLine}`,
  `+ ${cureRes.replaceLine}`,
  '```',
  '',
  `- **jsCode sha256:** \`${cureRes.base_jsCode_sha256}\` -> \`${cureRes.cand_jsCode_sha256}\``,
  '',
  '## Caller Audit Note (Main Rev 18 & Child Rev 14)',
  '',
  '- All 6 direct Cure callers (`Panel Cure Call 1..3 openrouter`, `Cure Call openrouter`, `Alternate Cure Call openrouter`, and Child `R2 Alternate Cure Call openrouter`) pass the model name inside `item.cure.model` (`cureObj.model`, populated from `jd.api_model`, `a.api_model`, or `B.judge_model`), NOT `raw.api_model` or `cureObj.api_model`. Including `cureObj.model` in the fallback chain fixes every Main and Child Cure caller for Gemini-form bodies (`{systemInstruction, contents, generationConfig}` with no `body.model`).',
  '- All 6 FUM callers (`FUM Call Panel 1..3`, `FUM Call Alternate`, `FUM Call Cure`, Child `FUM Call R2 Alternate`) pass `$json` as `item` (keeping `item.cure.model` accessible via `cureObj`), though `fumAsk2024` (`LIB[1965]`) itself omits `fum.model` and `fum.api_model` and `LIB[1953]` restricts FUM to `messages`-form requests only.'
].join('\n') + '\n';
fs.writeFileSync(DIFF_MD_PATH, diffMd);

const manifest = {
  package: 'REV18-PPJ-CURE-GEMINI',
  ppj: { ...ppjRes, ...canon.cand_ppj, base_canon_md5: canon.base_ppj.canon_md5 },
  cure: { ...cureRes, ...canon.cand_cure, base_canon_md5: canon.base_cure.canon_md5 },
  files: {
    ppj_candidate: 'candidate/rev18_ppj_cure_gemini_fix/wf_ppj_candidate.json',
    cure_candidate: 'candidate/rev18_ppj_cure_gemini_fix/wf_cure_candidate.json',
    revert: 'candidate/rev18_ppj_cure_gemini_fix/revert_ppj_cure.json',
    diffs: 'candidate/rev18_ppj_cure_gemini_fix/s1_verbatim_diffs.md'
  }
};
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(manifest, null, 2));
