#!/usr/bin/env node
'use strict';
// diff_candidate.js — writes candidate/DIFF.md: the exact change per node (main + child), from the patch file and
// the repack ledger, plus SHA-256 of every package file. Reads only local files.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require('./libcore');
const rep = JSON.parse(fs.readFileSync(path.join(ROOT, 'candidate', 'wf_main_candidate.report.json'), 'utf8'));
const patch = JSON.parse(fs.readFileSync(rep.patch, 'utf8'));
const fence = s => '```js\n' + s + '\n```\n';
let o = '# Phase 2 candidate: exact diff per node\n\n';
o += 'Base: `inputs/wf_main_moMxiV4Irg1uRBZN.json` versionId `' + rep.base_versionId + '`, Shared Library sha `' + rep.base_lib_sha16 + '` (3910 lines), engine MAP sha `' + rep.base_map_sha16_engine + '`.\n';
o += 'Candidate: `candidate/wf_main_candidate.json`, Shared Library sha `' + rep.new_lib_sha16 + '` (3910 lines; header line updated, ASK 661), engine MAP sha `' + rep.new_map_sha16_engine + '`.\n\n';
o += '## Child workflow MqQHRl7mQQ0z8QdT (Alternate Pass Call)\n\nNo node changes (`candidate/wf_child_candidate.json` is the live child, re-serialised; changed: ' + rep.child_changed + '). The child has no Shared Library node: its 14 R2 stubs rebuild from `pass.lib`, the engine Shared Library text passed by `Alternate Pass Call` (ASK 578), and its `Library Check (ASK 422a)` compares that text\'s lib/map sha with `__lib422`/`__map422` computed by the engine\'s `Library Sha (ASK 422a)` at run time. So the R2 Alt Send Back Build/Record copies take every library change with the engine, and the candidate keeps main and child in sync. Verified: all 14 child stubs rebuild to their MAP n from the candidate library (`verify_child` in the repack report).\n\n';
o += '## Shared Library (main): LIB lines changed (0-based /*LIB*/ index)\n\n';
for (const l of rep.lib_lines_changed) o += '- LIB[' + l.lib_index + ']: ' + l.old_len + ' -> ' + l.new_len + ' chars; users (' + l.users.length + '): ' + l.users.join(', ') + '\n';
o += '\nMAP entries whose length n changed (stub nodes unchanged; each stub checks its rebuilt length against MAP n):\n\n' + Object.entries(rep.map_n_changed).map(([k, v]) => '- ' + k + ': ' + v.old + ' -> ' + v.new).join('\n') + '\n\nAll MAP entries whose rebuilt source text changed: ' + rep.map_sources_changed.map(x => x.entry).join(', ') + '\n\n';
o += '## Engine nodes changed\n\n' + rep.nodes_changed.map(x => '- ' + x.node + ' (' + (x.old_len != null ? x.old_len + ' -> ' + x.new_len + ' chars, ' : '') + 'sha256 ' + x.old_sha256.slice(0, 16) + ' -> ' + x.new_sha256.slice(0, 16) + ')').join('\n') + '\n\n';
o += '## Every edit (exact find -> replace; each matched exactly the stated number of times)\n\n';
for (const op of patch.ops) {
  const tgt = op.target === 'lib' ? 'Shared Library LIB[' + op.lib_index + ']' : (op.workflow || 'main') + ' node "' + op.node + '"';
  o += '### ' + op.id + '\n\nTarget: ' + tgt + ' — occurrences: ' + (op.count == null ? 1 : op.count) + '\n\nOLD:\n' + fence(op.find) + 'NEW:\n' + fence(op.replace) + '\n';
}
o += '## Verification (from the repack ledger)\n\n' + fence(JSON.stringify({ verify_main: rep.verify_main, verify_child: rep.verify_child, verify_rest_of_json_identical: rep.verify_rest_of_json_identical, verify_no_new_computed_dollar: rep.verify_no_new_computed_dollar, ok: rep.ok }, null, 1));
const files = ['candidate/build_patch.js', 'candidate/patch_phase2.json', 'candidate/wf_main_candidate.json', 'candidate/wf_child_candidate.json', 'candidate/wf_main_candidate.report.json', 'tools/libcore.js', 'tools/unpack_lib.js', 'tools/repack_lib.js', 'tools/replay_phase2.js', 'tools/diff_candidate.js', 'replay/phase2_replay_report.json', 'replay/phase2_replay_report.md', 'live_snapshots/main_moMxiV4Irg1uRBZN.raw.json', 'live_snapshots/child_MqQHRl7mQQ0z8QdT.json', 'inputs/wf_main_moMxiV4Irg1uRBZN.json', 'inputs/wf_child_MqQHRl7mQQ0z8QdT.json'];
o += '\n## File hashes (SHA-256)\n\n| file | sha256 |\n|---|---|\n' + files.map(f => { try { return '| ' + f + ' | ' + C.sha256hex(fs.readFileSync(path.join(ROOT, f))) + ' |'; } catch (e) { return '| ' + f + ' | (missing) |'; } }).join('\n') + '\n';
fs.writeFileSync(path.join(ROOT, 'candidate', 'DIFF.md'), o);
console.log('wrote candidate/DIFF.md');
