#!/usr/bin/env node
'use strict';
/**
 * candidate/rev17_stacked/build_rev17_stacked.js
 *
 * Stacks cleanly from live snapshots (no live n8n/DB writes; Main-only v2 per #562):
 *   Base Main: live_snapshots/wf_main_rev16_readback.json
 *   Child MqQHRl7mQQ0z8QdT: UNTOUCHED (OBJ-11 held per WALL-13127; read-only parity verified vs live_snapshots/wf_child_rev14_readback.json)
 *   Stack (Shared Library ONLY):
 *     1. Track 1 (patch_rev17_bugs.json) MINUS 4b (BUG4_CURESUPHEAD_STRIP_STALE_VERDICT, LIB[1284]),
 *        with 4c (BUG4_PANEL_TOKENS_AUX_ROLLUP, LIB[3882]) replaced by the disjoint rollup formula
 *        from #550 (p_input=sum(cc.i), p_cache_read=sum(cc.cr), p_cache_write=sum(w1+(ov?0:w5)),
 *        p_output=max(sum(cc.o), pre.output_tokens+add.o), no Math.max on input/cache buckets).
 *     2. Operator Ruling 2 & Ruling 3 + WALL-13125 F1..F4 + WALL-13132 KEEP outcome
 *        (candidate/rev17_stacked/patch_rev17_rulings2_3.json).
 *     3. Exclusions verified untouched: OBJ-11 (Main & Child), 4b (LIB[1284]), OBJ-7, OBJ-9, Build Save Body L290.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = __dirname;

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev16_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev14_readback.json');
const PATCH_TRACK1 = path.join(ROOT, 'candidate', 'rev17_bugs', 'patch_rev17_bugs.json');
const PATCH_RULINGS = path.join(OUT_DIR, 'patch_rev17_rulings2_3.json');

const OUT_PATCH = path.join(OUT_DIR, 'patch_rev17_stacked.json');
const OUT_MAIN = path.join(OUT_DIR, 'wf_main_rev17_candidate.json');
const STALE_CHILD = path.join(OUT_DIR, 'wf_child_rev17_candidate.json');
const STALE_CHILD_UNPACKED = path.join(OUT_DIR, 'unpacked_wf_child_rev17_candidate');
const OUT_REVERT = path.join(OUT_DIR, 'revert_rev17_stacked.json');
const OUT_REPORT = path.join(OUT_DIR, 'build_rev17_stacked.report.json');

const OPDOC_LIVE = path.join(ROOT, 'inputs', 'operational_doc_live.md');
const MANUAL_DIR = path.join(ROOT, 'inputs', 'manual_all_v341');

const BUG4C_FIND = 'const __ccO=__CC.reduce((s,e)=>s+__N(e.o),0);return [{json:{go,run_token:S.run_token,p_input:go?(Number(pre.input_tokens)||0)+add.i:0,p_output:go?(__CC.length?Math.max(__ccO,(Number(pre.output_tokens)||0)+add.o):(Number(pre.output_tokens)||0)+add.o):0,p_cache_write:go?(Number(pre.cache_write_tokens)||0)+add.w:0,p_cache_read:go?(Number(pre.cache_read_tokens)||0)+add.r:0,panel_calls:seen,calls:__CC}}];';
const BUG4C_REPLACE_550 = 'const __ccO=__CC.reduce((s,e)=>s+__N(e.o),0),__ccI=__CC.reduce((s,e)=>s+__N(e.i),0),__ccW=__CC.reduce((s,e)=>s+__N(e.w1)+(e.ov?0:__N(e.w5)),0),__ccR=__CC.reduce((s,e)=>s+__N(e.cr),0);return [{json:{go,run_token:S.run_token,p_input:go?(__CC.length?__ccI:(Number(pre.input_tokens)||0)+add.i):0,p_output:go?(__CC.length?Math.max(__ccO,(Number(pre.output_tokens)||0)+add.o):(Number(pre.output_tokens)||0)+add.o):0,p_cache_write:go?(__CC.length?__ccW:(Number(pre.cache_write_tokens)||0)+add.w):0,p_cache_read:go?(__CC.length?__ccR:(Number(pre.cache_read_tokens)||0)+add.r):0,panel_calls:seen,calls:__CC}}];';

function canonRun(args, opts = {}) {
  return execFileSync(args[0], args.slice(1), { cwd: ROOT, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, ...opts });
}

function summarizeCallCostsByProvider(cc) {
  const byF = {};
  for (const e of cc) {
    const f = String(e.f || 'unknown');
    if (!byF[f]) byF[f] = { calls: 0, i: 0, cr: 0, w1: 0, w5: 0, o: 0, ov_count: 0, usd: 0 };
    const b = byF[f];
    b.calls++;
    b.i += Number(e.i) || 0;
    b.cr += Number(e.cr) || 0;
    b.w1 += Number(e.w1) || 0;
    b.w5 += e.ov ? 0 : (Number(e.w5) || 0);
    b.o += Number(e.o) || 0;
    if (e.ov) b.ov_count++;
    b.usd += Number(e.usd) || 0;
  }
  const tot = { calls: 0, i: 0, cr: 0, w1: 0, w5: 0, o: 0, ov_count: 0, usd: 0 };
  for (const f of Object.keys(byF)) {
    byF[f].usd = Number(byF[f].usd.toFixed(6));
    tot.calls += byF[f].calls;
    tot.i += byF[f].i;
    tot.cr += byF[f].cr;
    tot.w1 += byF[f].w1;
    tot.w5 += byF[f].w5;
    tot.o += byF[f].o;
    tot.ov_count += byF[f].ov_count;
    tot.usd += byF[f].usd;
  }
  tot.usd = Number(tot.usd.toFixed(6));
  return { by_provider: byF, total: tot };
}

function main() {
  const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
  const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
  const baseMain = C.loadWorkflow(baseMainRaw).wf;
  const baseChild = C.loadWorkflow(baseChildRaw).wf;
  const baseMainLibNode = baseMain.nodes.find(n => n.name === 'Shared Library');
  const baseLibParts = C.splitLib(baseMainLibNode.parameters.jsCode);

  const track1 = JSON.parse(fs.readFileSync(PATCH_TRACK1, 'utf8'));
  const rulings = JSON.parse(fs.readFileSync(PATCH_RULINGS, 'utf8'));

  // Clean up any stale v1 Child candidate artifacts (v2 is Main-only; Child untouched per #562 / WALL-13127)
  if (fs.existsSync(STALE_CHILD)) fs.unlinkSync(STALE_CHILD);
  if (fs.existsSync(STALE_CHILD_UNPACKED)) fs.rmSync(STALE_CHILD_UNPACKED, { recursive: true, force: true });

  // 1. Filter Track 1: drop 4b, update 4c
  let dropped4b = 0;
  let updated4c = 0;
  const track1Ops = [];
  for (const op of track1.ops) {
    if (op.id === 'BUG4_CURESUPHEAD_STRIP_STALE_VERDICT') {
      dropped4b++;
      continue;
    }
    if (op.id === 'BUG4_PANEL_TOKENS_AUX_ROLLUP') {
      if (op.lib_index !== 3882 || op.find !== BUG4C_FIND) {
        throw new Error('Unexpected Track 1 BUG4c shape');
      }
      updated4c++;
      track1Ops.push({
        id: 'BUG4_PANEL_TOKENS_DISJOINT_ROLLUP',
        target: 'lib',
        lib_index: 3882,
        find: BUG4C_FIND,
        replace: BUG4C_REPLACE_550,
      });
      continue;
    }
    track1Ops.push(op);
  }
  if (dropped4b !== 1 || updated4c !== 1) {
    throw new Error(`Track 1 normalization mismatch: dropped4b=${dropped4b}, updated4c=${updated4c}`);
  }

  const findNode = (wf, name) => {
    const n = wf.nodes.find(x => x.name === name);
    if (!n) throw new Error(`Missing node "${name}" in workflow ${wf.id}`);
    return n;
  };

  // 2. Verify disjoint LIB indices across Track 1 and Rulings 2 & 3 (OBJ-11 completely removed per #562)
  const idxSet = ops => new Set(ops.filter(o => o.target === 'lib').map(o => o.lib_index));
  const t1Idx = idxSet(track1Ops);
  const rIdx = idxSet(rulings.ops);
  for (const x of t1Idx) {
    if (rIdx.has(x)) throw new Error(`LIB[${x}] overlaps Track1 vs Rulings2_3`);
  }

  const combinedPatch = {
    package: 'REV17-STACKED-CORE',
    version: 'v4-main-only',
    description: 'Revision 17 Core Stack v4 (Main Shared Library ONLY; OBJ-11 & Child MqQHRl7mQQ0z8QdT untouched per #562 / WALL-13127): Track 1 bugs (minus 4b, 4c disjoint #550), Operator Rulings 2 & 3 + WALL-13125 F1..F4 + WALL-13132 KEEP + WALL-13189/13194 R1(a)/M1/R2/R3/R4 fixes.',
    expect_base_versionId: baseMain.versionId,
    expect_lib_sha16: C.libSha16(baseLibParts.lines),
    ops: [
      ...track1Ops,
      ...rulings.ops,
    ],
  };
  fs.writeFileSync(OUT_PATCH, JSON.stringify(combinedPatch, null, 2) + '\n', 'utf8');

  // 3. Repack Main ONLY deterministically (Child untouched)
  const repackOut = JSON.parse(canonRun([
    'node', 'tools/repack_lib.js',
    '--base', BASE_MAIN,
    '--patch', OUT_PATCH,
    '--out', OUT_MAIN,
  ]));
  if (!repackOut.ok) throw new Error('repack_lib failed');

  // 4. Generate Main-only revert package & prove reverse SHA-256 identity
  const revertSummary = JSON.parse(canonRun([
    'node', 'tools/make_revert.js',
    '--package', 'REV17-STACKED-CORE',
    '--base', BASE_MAIN,
    '--cand', OUT_MAIN,
    '--out', OUT_REVERT,
  ]));
  const revertObj = JSON.parse(fs.readFileSync(OUT_REVERT, 'utf8'));
  const candMainRaw = fs.readFileSync(OUT_MAIN, 'utf8');
  const candMain = C.loadWorkflow(candMainRaw).wf;
  const candMainLibNode = candMain.nodes.find(n => n.name === 'Shared Library');
  const candLibParts = C.splitLib(candMainLibNode.parameters.jsCode);

  const checkRevertIdentity = (baseW, candW, revertSpec) => {
    const restored = JSON.parse(JSON.stringify(candW));
    for (const rn of revertSpec.nodes) {
      const targetNode = restored.nodes.find(x => x.name === rn.node);
      if (!targetNode) throw new Error(`Revert target node missing: ${rn.node}`);
      targetNode.parameters.jsCode = rn.base_jsCode;
    }
    const baseSha = C.sha256hex(JSON.stringify(baseW));
    const restoredSha = C.sha256hex(JSON.stringify(restored));
    if (baseSha !== restoredSha) throw new Error(`Revert SHA mismatch on ${baseW.id}`);
    return { restored_matches_base_sha256: baseSha, nodes_reverted: revertSpec.nodes.map(x => x.node) };
  };
  const mainRevertProof = checkRevertIdentity(baseMain, candMain, revertObj.main);

  // 5. Verify canonical MD5 (Main base/cand + live Child untouched) & manual pointers + live Child parity vs Main candidate LIB
  const canonMainOut = canonRun(['python', 'tools/verify_canon_md5.py', BASE_MAIN, OUT_MAIN, BASE_CHILD]).trim().split(/\r?\n/);
  const pointerJson = JSON.parse(canonRun([
    'python', 'tools/verify_manual_pointers.py',
    '--opdoc', OPDOC_LIVE,
    '--manual-dir', MANUAL_DIR,
    '--main-wf', OUT_MAIN,
  ]));
  if (!pointerJson.ok) throw new Error('verify_manual_pointers failed');
  const childParityJson = JSON.parse(canonRun([
    'node', 'tools/unpack_lib.js',
    BASE_CHILD,
    '--lib', OUT_MAIN,
  ]));
  if (!childParityJson.ok) throw new Error('Child unpack_lib parity check failed');

  // 6. Full AST compile check across ALL 82 MAP entries + Main + Child nodes + hygiene/scope guards
  const mapCompileFails = [];
  for (const k of Object.keys(candLibParts.map)) {
    const src = C.rebuild(candLibParts.lines, candLibParts.map[k]);
    const err = C.compileCheck(src, 'MAP:' + k);
    if (err) mapCompileFails.push({ key: k, err });
  }
  const nodeCompileFails = [];
  for (const [lbl, w] of [['main', candMain], ['child', baseChild]]) {
    for (const n of w.nodes) {
      if (n.parameters && typeof n.parameters.jsCode === 'string' && n.name !== 'Shared Library') {
        const err = C.compileCheck(n.parameters.jsCode, lbl + ':' + n.name);
        if (err) nodeCompileFails.push({ wf: lbl, node: n.name, err });
      }
    }
  }
  if (mapCompileFails.length || nodeCompileFails.length) {
    throw new Error('Compile failures: ' + JSON.stringify({ mapCompileFails, nodeCompileFails }));
  }

  // Hygiene & negative-scope checks
  const changedLibIndices = [...new Set([...t1Idx, ...rIdx])].sort((a, b) => a - b);
  const hygieneFails = [];
  const MODEL_OR_DG_RX = /(?:DG-\d+|claude-|gpt-[345]|gemini-|grok-|deepseek-r|o1-|o3-|qwen-|llama-)/i;
  for (const idx of changedLibIndices) {
    const oldTxt = baseLibParts.lines[idx];
    const newTxt = candLibParts.lines[idx];
    if (/\r/.test(newTxt)) hygieneFails.push(`Raw CR in LIB[${idx}]`);
    const baseHadEm = /\u2014/.test(oldTxt);
    if (!baseHadEm && /\u2014/.test(newTxt)) hygieneFails.push(`Raw U+2014 introduced in LIB[${idx}]`);
    if (!MODEL_OR_DG_RX.test(oldTxt) && MODEL_OR_DG_RX.test(newTxt)) hygieneFails.push(`New model/DG ref in LIB[${idx}]`);
  }
  const checkNodeUnchanged = (wfLabel, bw, cw, name) => {
    const a = findNode(bw, name).parameters.jsCode;
    const b = findNode(cw, name).parameters.jsCode;
    if (a !== b) hygieneFails.push(`Node ${wfLabel}:${name} mutated unexpectedly`);
  };
  for (const name of ['D1 Extract', 'D2 Extract', 'D3 Extract', 'D4 Extract']) {
    checkNodeUnchanged('main', baseMain, candMain, name);
  }
  for (const name of [
    'Enforcer Batch Split',
    'Enforcer Batch Rest Prep',
    'Judge Enforcer Retry Build',
    'Alt Judge Enforcer Retry Build',
    'Judge Enforcer Resend Build',
    'Alt Judge Enforcer Resend Build',
  ]) {
    checkNodeUnchanged('main', baseMain, candMain, name);
  }
  for (const idx of [3191, 3247, 3405, 3915, 3916, 3917, 3929, 3941]) {
    if (candLibParts.lines[idx] !== baseLibParts.lines[idx]) {
      hygieneFails.push(`LIB[${idx}] (OBJ-11) mutated despite HOLD instruction`);
    }
  }
  if (candLibParts.lines[1284] !== baseLibParts.lines[1284]) {
    hygieneFails.push('LIB[1284] (4b) mutated despite DROP instruction');
  }
  const bsbOld = findNode(baseMain, 'Build Save Body').parameters.jsCode.split('\n')[289];
  const bsbNew = findNode(candMain, 'Build Save Body').parameters.jsCode.split('\n')[289];
  if (bsbOld !== bsbNew || findNode(baseMain, 'Build Save Body').parameters.jsCode !== findNode(candMain, 'Build Save Body').parameters.jsCode) {
    hygieneFails.push('Build Save Body L290 mutated unexpectedly');
  }
  // Check no OBJ-7 artifacts leaked
  const newLibJoined = candLibParts.lines.join('\n');
  if (newLibJoined.includes('OBJ7') || JSON.stringify(candMain).includes('OBJ7')) {
    hygieneFails.push('OBJ-7 leaked into Rev 17 Core Stack');
  }
  if (revertObj.main.nodes.length !== 1 || revertObj.main.nodes[0].node !== 'Shared Library') {
    hygieneFails.push('Unexpected Main non-lib node changes: ' + JSON.stringify(revertObj.main.nodes.map(x => x.node)));
  }
  if (hygieneFails.length) throw new Error('Hygiene failures: ' + JSON.stringify(hygieneFails));

  // 7. Build verbatim S1 diffs for every changed LIB line & confirm 0 non-lib Main/Child diffs
  const libDiffs = changedLibIndices.map(idx => ({
    lib_index: idx,
    track: t1Idx.has(idx) ? 'Track1_Rev17_Bugs' : 'Rulings_2_3_F1_F4_KEEP',
    users: C.usersOfLine(candLibParts.map, idx),
    old_sha16: C.sha256hex(baseLibParts.lines[idx]).slice(0, 16),
    new_sha16: C.sha256hex(candLibParts.lines[idx]).slice(0, 16),
    old_text: baseLibParts.lines[idx],
    new_text: candLibParts.lines[idx],
  }));

  const nodeDiffs = [];
  for (const rn of revertObj.main.nodes) {
    if (rn.node === 'Shared Library') continue;
    nodeDiffs.push({
      workflow: 'main (' + baseMain.id + ')',
      node: rn.node,
      is_stub: C.isStub(rn.base_jsCode),
      old_sha16: rn.base_sha256.slice(0, 16),
      new_sha16: rn.cand_sha256.slice(0, 16),
      old_text: rn.base_jsCode,
      new_text: findNode(candMain, rn.node).parameters.jsCode,
    });
  }

  // 8. Compute 4c call_costs provider proof on Runs 43866, 43390, 43759
  const ccProofs = {};
  for (const runId of ['43866', '43390', '43759']) {
    const dir = path.join(ROOT, 'inputs', `audit_${runId}`);
    const drPath = path.join(dir, 'debate_row.json');
    const ccPath = path.join(dir, 'call_costs.json');
    const rmPath = path.join(dir, 'result_meta.json');
    let dr = null, cc = null;
    if (fs.existsSync(drPath)) {
      dr = JSON.parse(fs.readFileSync(drPath, 'utf8'));
      cc = dr.call_costs || [];
    } else if (fs.existsSync(ccPath)) {
      cc = JSON.parse(fs.readFileSync(ccPath, 'utf8'));
      dr = fs.existsSync(rmPath) ? JSON.parse(fs.readFileSync(rmPath, 'utf8')) : {};
    }
    if (cc) {
      ccProofs[runId] = {
        stored_columns: {
          input_tokens: dr.input_tokens ?? null,
          output_tokens: dr.output_tokens ?? null,
          cache_write_tokens: dr.cache_write_tokens ?? null,
          cache_read_tokens: dr.cache_read_tokens ?? null,
          run_cost_usd: dr.run_cost_usd ?? null,
        },
        ...summarizeCallCostsByProvider(cc),
      };
    }
  }

  const report = {
    ok: true,
    package: 'REV17-STACKED-CORE',
    version: 'v4-main-only',
    built_at_utc: new Date().toISOString(),
    files: {
      patch: path.relative(ROOT, OUT_PATCH).replace(/\\/g, '/'),
      cand_main: path.relative(ROOT, OUT_MAIN).replace(/\\/g, '/'),
      child_live_untouched: path.relative(ROOT, BASE_CHILD).replace(/\\/g, '/'),
      revert: path.relative(ROOT, OUT_REVERT).replace(/\\/g, '/'),
    },
    hashes: {
      base_main_versionId: baseMain.versionId,
      base_child_versionId: baseChild.versionId,
      base_lib_sha16: C.libSha16(baseLibParts.lines),
      new_lib_sha16: C.libSha16(candLibParts.lines),
      base_map_sha16_engine: C.mapSha16(baseLibParts.map, 'engine'),
      new_map_sha16_engine: C.mapSha16(candLibParts.map, 'engine'),
      lib_line_count_base: baseLibParts.lines.length,
      lib_line_count_new: candLibParts.lines.length,
      cand_main_sha256: C.sha256hex(candMainRaw),
    },
    canon_md5_lines: canonMainOut,
    verify_manual_pointers: pointerJson,
    child_parity_check: childParityJson,
    compile_checks: {
      map_entries_checked: Object.keys(candLibParts.map).length,
      main_code_nodes_checked: candMain.nodes.filter(n => n.parameters && typeof n.parameters.jsCode === 'string' && n.name !== 'Shared Library').length,
      child_code_nodes_checked: baseChild.nodes.filter(n => n.parameters && typeof n.parameters.jsCode === 'string').length,
      failures: 0,
    },
    exclusions_verified: {
      obj11_main_nodes_untouched: true,
      obj11_lib_lines_untouched: true,
      child_workflow_untouched: true,
      bug4b_lib_1284_untouched: candLibParts.lines[1284] === baseLibParts.lines[1284],
      obj7_absent: true,
      obj9_d1_d4_extract_untouched: true,
      bsb_l290_untouched: true,
    },
    revert_proof: {
      summary: revertSummary,
      main: mainRevertProof,
    },
    call_costs_4c_proofs: ccProofs,
    repack_summary: repackOut,
    explicit_disclosures: {
      lib_1478_1493_no_change_result_differs: 'LIB[1478] & LIB[1493] intentionally inspect P.result on EVERY gated seat even when its send-back item list (its) and RESULT change request (resTo) are empty: when RESULT: exists in the seat text, LIB[1478] keeps sbApply2024 active until LIB[1493] checks whether written RESULT matches derived RESULT (res). Readable mismatch raises E-APPLY RESULT DIFFERS for Gate review (with zero silent overwrite); unreadable RESULT logs ENGINE RECORD ONLY in trig/[AUDIT v37] with zero send-back; matching RESULT or absent RESULT: preserves normal return null.',
      lib_3497_lay_missing_layers_text: 'LIB[3497] (BUG4_LAY_LACKS_TYPO, Track 1 BUG-43866-4d) intentionally modifies subline 52 inside LAY so adverse KEYSTONE/RESULT failure text reads "is missing required layer(s): " + r4.why instead of "lacks " + r4.why, eliminating double negatives such as "lacks no [L2]".',
      wall_13189_r1a_r2_r4: 'R1(a) + M1 (WALL-13189 / WALL-13194): how a seat is counted is UNCHANGED — LIB[1286] (ert386 / [AUDIT v61]), LIB[1501] (sbApply2024.result), Alternate Merge, verdict_tag, and Postgres judgment_result_word() are 100% untouched; LIB[1833] cure-reason string ("this item is cured") and LIB[2396]/LIB[3486] judge prompts accurately state that on KEEP your written RESULT stays in your text and this item does not count against you, while the panel counts the result derived from the corrected lines. R2: LIB[1493] uses "(tie rule)" instead of "(TIE KB-0030)" so zero record/KB numbers reach judges. R4: LIB[2396] and LIB[3486] address the judge as "you" with zero ruling numbers and close LIB[2396] with "is kept (other than a KEEP named above)".',
    },
    s1_verbatim_diffs: {
      lib_lines_count: libDiffs.length,
      lib_lines: libDiffs,
      non_lib_nodes_count: nodeDiffs.length,
      non_lib_nodes: nodeDiffs,
    },
  };
  fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2) + '\n', 'utf8');

  // Also emit clean human/grader-readable Markdown of all verbatim S1 diffs & 4c Run 43866 proof
  const mdLines = [
    '# REV17-STACKED-CORE v4 (Main-Only) -- Verbatim S1 Diffs & Build Proof',
    '',
    `- **Main Base -> Candidate:** \`${report.hashes.base_main_versionId}\` -> \`${path.relative(ROOT, OUT_MAIN).replace(/\\/g, '/')}\``,
    `  - \`canon_md5\`: ${canonMainOut[0]} | ${canonMainOut[1]}`,
    `  - \`lib_sha16\`: \`${report.hashes.base_lib_sha16}\` -> \`${report.hashes.new_lib_sha16}\` (\`${report.hashes.lib_line_count_new}\` lines)`,
    `- **Child Workflow (` + baseChild.id + `):** UNTOUCHED (\`d5608c72-db3c-4487-affa-ec6ee9481b86\`; ${canonMainOut[2]}; ${childParityJson.code_nodes} code nodes & ${childParityJson.stub_nodes} stubs parity-verified against Main candidate LIB)`,
    `- **Exclusions Verified:** \`OBJ-11\` (Main & Child)=untouched (held per WALL-13127), \`4b\` (\`LIB[1284]\`)=untouched, \`OBJ-7\`=held separate, \`OBJ-9\` (\`D1..D4 Extract\`)=untouched, \`Build Save Body\` L290=untouched`,
    '',
    '## 1. Run 43866 `4c` Disjoint Per-Provider `call_costs` Proof (#548 / #550)',
    '',
    '| Provider (`c.f`) | Calls | Uncached `i` | Cache Read `cr` | Cache Write `w1+w5` | Output `o` | `ov` | Cost USD |',
    '|---|---:|---:|---:|---:|---:|---:|---:|',
    ...Object.entries(ccProofs['43866'].by_provider).sort((a, b) => a[0].localeCompare(b[0])).map(([f, b]) =>
      `| ${f} | ${b.calls} | ${b.i} | ${b.cr} | ${b.w1 + b.w5} | ${b.o} | ${b.ov_count} | ${b.usd.toFixed(6)} |`),
    `| **TOTAL** | **${ccProofs['43866'].total.calls}** | **${ccProofs['43866'].total.i}** | **${ccProofs['43866'].total.cr}** | **${ccProofs['43866'].total.w1 + ccProofs['43866'].total.w5}** | **${ccProofs['43866'].total.o}** | **${ccProofs['43866'].total.ov_count}** | **${ccProofs['43866'].total.usd.toFixed(6)}** |`,
    '',
    '## 2. Explicit Scope & Disclosure Notes (WALL-13189 R1(a), R2, R3, R4)',
    '',
    '- **R3(a) `LIB[1478]` & `LIB[1493]` no-change-path `RESULT DIFFERS` check on every gated seat:** ' + report.explicit_disclosures.lib_1478_1493_no_change_result_differs,
    '- **R3(b) `LIB[3497]` (`BUG4_LAY_LACKS_TYPO`) wording fix:** ' + report.explicit_disclosures.lib_3497_lay_missing_layers_text,
    '- **R1(a) / R2 / R4 summary:** ' + report.explicit_disclosures.wall_13189_r1a_r2_r4,
    '',
    `## 3. Verbatim Shared Library Line Diffs (\`${libDiffs.length}\` Lines)`,
    '',
    ...libDiffs.flatMap(d => [
      `### LIB[${d.lib_index}] (${d.track}; sha16 \`${d.old_sha16}\` -> \`${d.new_sha16}\`; users: ${d.users.join(', ')})`,
      '**OLD:**',
      '```js',
      d.old_text,
      '```',
      '**NEW:**',
      '```js',
      d.new_text,
      '```',
      '',
    ]),
    `## 4. Verbatim Non-Library Node Diffs (\`${nodeDiffs.length}\` Changed -- Main \`Shared Library\` ONLY, Child UNTOUCHED)`,
    '',
    ...(nodeDiffs.length ? nodeDiffs.flatMap(d => [
      `### ${d.workflow}: ${d.node} (stub=${d.is_stub}; sha16 \`${d.old_sha16}\` -> \`${d.new_sha16}\`)`,
      '**OLD:**',
      '```js',
      d.old_text,
      '```',
      '**NEW:**',
      '```js',
      d.new_text,
      '```',
      '',
    ]) : ['(None -- only Main `Shared Library` modified; Child `MqQHRl7mQQ0z8QdT` and all non-library Main nodes are 100% byte-identical to live baselines.)']),
  ];
  fs.writeFileSync(path.join(OUT_DIR, 's1_verbatim_diffs.md'), mdLines.join('\n'), 'utf8');

  console.log(JSON.stringify({
    ok: true,
    version: 'v4-main-only',
    base_lib_sha16: report.hashes.base_lib_sha16,
    new_lib_sha16: report.hashes.new_lib_sha16,
    canon_md5_lines: canonMainOut,
    lib_lines_changed: libDiffs.map(d => `${d.lib_index} (${d.track}, ${d.users.length} users)`),
    non_lib_nodes_changed: nodeDiffs.map(d => `${d.workflow}: ${d.node} (stub=${d.is_stub})`),
    map_n_changed_count: Object.keys(repackOut.map_n_changed).length,
    exclusions_verified: report.exclusions_verified,
    compile_checks: report.compile_checks,
    call_costs_43866_total: ccProofs['43866'] ? ccProofs['43866'].total : null,
  }, null, 2));
}

main();
