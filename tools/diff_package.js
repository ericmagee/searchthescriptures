#!/usr/bin/env node
'use strict';
// diff_package.js --title <t> --report <repack report.json> --revert <revert.json> --out <DIFF.md> [--files f1,f2,...]
// Writes the exact OLD/NEW of every patch op, the nodes changed in main and child, LIB lines and MAP n changes, the
// repack verification, and SHA-256 of the named files. Reads only local files.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require('./libcore');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const rep = JSON.parse(fs.readFileSync(path.resolve(ROOT, arg('--report')), 'utf8'));
const rev = JSON.parse(fs.readFileSync(path.resolve(ROOT, arg('--revert')), 'utf8'));
const patch = JSON.parse(fs.readFileSync(rep.patch, 'utf8'));
const fence = s => '```js\n' + s + '\n```\n';
let o = '# ' + arg('--title', 'Package diff') + '\n\n';
o += 'Base: `' + path.relative(ROOT, rep.base) + '` (Shared Library sha `' + rep.base_lib_sha16 + '`, engine MAP sha `' + rep.base_map_sha16_engine + '`). Candidate: `' + path.relative(ROOT, rep.out) + '` (Shared Library sha `' + rep.new_lib_sha16 + '`, engine MAP sha `' + rep.new_map_sha16_engine + '`).\n\n';
o += '## Nodes changed\n\n' + ['main', 'child'].filter(k => rev[k]).map(k => '**' + k + ' ' + rev[k].workflow + ' (' + rev[k].name + ')**: ' + (rev[k].nodes.length ? rev[k].nodes.map(n => n.node + ' (' + n.base_len + ' -> ' + n.cand_len + ' chars, sha256 ' + n.base_sha256.slice(0, 16) + ' -> ' + n.cand_sha256.slice(0, 16) + ')').join('; ') : 'none') + ((rev[k].connections && rev[k].connections.length) ? ' | connections: ' + rev[k].connections.map(x => x.from_node).join(', ') : '')).join('\n\n') + '\n\n';
o += '## Shared Library\n\nLIB lines changed: ' + (rep.lib_lines_changed.length ? rep.lib_lines_changed.map(l => 'LIB[' + l.lib_index + '] (users: ' + l.users.join(', ') + ')').join('; ') : 'none (the Shared Library is byte-identical to the base)') + '. MAP n changed: ' + (Object.keys(rep.map_n_changed).length ? JSON.stringify(rep.map_n_changed) : 'none') + '.\n\n';
o += '## Every edit (exact find -> replace; each matched exactly the stated number of times)\n\n';
for (const op of patch.ops) {
  if (op.target === 'connection') { o += '### ' + op.id + '\n\nTarget: ' + (op.workflow || 'main') + ' connection `' + op.from_node + '` main[' + op.branch + ']: `' + op.expect_to + '` -> `' + op.new_to + '`\n\n'; continue; }
  if (op.target === 'map_move') { o += '### ' + op.id + '\n\nTarget: Shared Library MAP[' + op.key + ']\n\nMove entry `' + JSON.stringify(op.entry) + '` from `p[' + op.from_index + ']` to right after `' + JSON.stringify(op.after_entry) + '`\n\n'; continue; }
  const tgt = op.target === 'lib' ? 'Shared Library LIB[' + op.lib_index + ']' : op.target === 'map_edit' ? 'Shared Library MAP[' + op.key + '].p[' + op.p_index + ']' : op.target === 'lib_append' ? 'Shared Library LIB[' + op.expect_index + '..]' : op.target === 'map_add' ? 'Shared Library MAP[' + op.key + ']' : (op.workflow || 'main') + ' node "' + op.node + '"';
  o += '### ' + op.id + '\n\nTarget: ' + tgt + ' — occurrences: ' + (op.count == null ? 1 : op.count) + '\n\nOLD:\n' + fence(op.find || '(append)') + 'NEW:\n' + fence(op.replace || '') + '\n';
}
o += '## Repack verification\n\n' + fence(JSON.stringify({ verify_main: rep.verify_main, verify_child: rep.verify_child, verify_rest_of_json_identical: rep.verify_rest_of_json_identical, verify_no_new_computed_dollar: rep.verify_no_new_computed_dollar, child_changed: rep.child_changed, ok: rep.ok }, null, 1));
const files = String(arg('--files', '')).split(',').filter(Boolean);
o += '\n## File hashes (SHA-256)\n\n| file | sha256 |\n|---|---|\n' + files.map(f => { try { return '| ' + f + ' | ' + C.sha256hex(fs.readFileSync(path.join(ROOT, f))) + ' |'; } catch (e) { return '| ' + f + ' | (missing) |'; } }).join('\n') + '\n';
fs.writeFileSync(path.resolve(ROOT, arg('--out')), o);
console.log('wrote ' + arg('--out'));
