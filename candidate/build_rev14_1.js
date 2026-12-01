#!/usr/bin/env node
'use strict';
// candidate/build_rev14_1.js
// Builds PACKAGE: REV14.1-ENFLIVE-FIX off live Rev 14 baseline (dcc93cb5-7576-4bc2-8c84-531ebda2eff4).
// LOCAL STAGING ONLY -- ZERO LIVE N8N OR SUPABASE WRITES.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const C = require('../tools/libcore');

const ROOT = path.resolve(__dirname, '..');
const SNAP = path.join(ROOT, 'live_snapshots');
const CAND = path.join(ROOT, 'candidate');

const BASE_PATH = path.join(SNAP, 'wf_main_rev14_readback.json');
const PATCH_PATH = path.join(CAND, 'patch_rev14_1.json');
const OUT_PATH = path.join(CAND, 'wf_main_rev14_1_candidate.json');
const REVERT_PATH = path.join(CAND, 'revert_main_rev14_1.json');

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function main() {
  const baseRaw = fs.readFileSync(BASE_PATH, 'utf8');
  const { wf: baseWf } = C.loadWorkflow(baseRaw);

  if (baseWf.versionId !== 'dcc93cb5-7576-4bc2-8c84-531ebda2eff4') {
    throw new Error(`Unexpected baseline versionId: ${baseWf.versionId}`);
  }

  // Apply declarative MAP patch via tools/repack_lib.js
  execFileSync('node', [
    path.join(ROOT, 'tools', 'repack_lib.js'),
    '--base', BASE_PATH,
    '--patch', PATCH_PATH,
    '--out', OUT_PATH
  ], { stdio: 'inherit' });

  let candRaw = fs.readFileSync(OUT_PATH, 'utf8');
  if (candRaw.includes('\u2014') || candRaw.includes('\r')) {
    candRaw = candRaw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\u2014/g, '\\u2014');
    fs.writeFileSync(OUT_PATH, candRaw, 'utf8');
  }
  if (candRaw.includes('\r')) throw new Error('wf_main_rev14_1_candidate.json contains CR');
  if (candRaw.includes('\u2014')) throw new Error('wf_main_rev14_1_candidate.json contains raw em-dash');

  const { wf: candWf } = C.loadWorkflow(candRaw);
  const report = JSON.parse(fs.readFileSync(OUT_PATH.replace(/\.json$/, '.report.json'), 'utf8'));

  const changedNames = [];
  for (const n of candWf.nodes) {
    const o = baseWf.nodes.find(x => x.name === n.name);
    if (!o || JSON.stringify(o) !== JSON.stringify(n)) changedNames.push(n.name);
  }
  if (changedNames.length !== 1 || changedNames[0] !== 'Shared Library') {
    throw new Error(`Expected ONLY Shared Library changed, got: ${changedNames.join(', ')}`);
  }

  const origSharedLib = baseWf.nodes.find(n => n.name === 'Shared Library');
  const revertObj = {
    package: 'REV14.1-ENFLIVE-FIX',
    workflow: baseWf.id,
    name: baseWf.name,
    versionId: baseWf.versionId,
    base_file: 'live_snapshots/wf_main_rev14_readback.json',
    base_file_sha256: sha256(baseRaw),
    cand_file: 'candidate/wf_main_rev14_1_candidate.json',
    cand_file_sha256: sha256(candRaw),
    added_nodes: [],
    modified_nodes: ['Shared Library'],
    lib_lines_changed: report.lib_lines_changed,
    map_edits: report.map_n_changed,
    repack_nodes_changed: report.nodes_changed,
    base_snapshot_nodes: [origSharedLib],
    base_snapshot_connections: baseWf.connections,
    note: 'Exact surgical revert restoring Shared Library from live Rev 14 baseline (dcc93cb5-7576-4bc2-8c84-531ebda2eff4). ZERO live writes performed.'
  };

  const revRaw = (JSON.stringify(revertObj, null, 1) + '\n').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\u2014/g, '\\u2014');
  if (revRaw.includes('\r')) throw new Error('revert_main_rev14_1.json contains CR');
  if (revRaw.includes('\u2014')) throw new Error('revert_main_rev14_1.json contains raw em-dash');
  fs.writeFileSync(REVERT_PATH, revRaw, 'utf8');

  console.log('Built REV14.1-ENFLIVE-FIX cleanly:', {
    out: 'candidate/wf_main_rev14_1_candidate.json',
    revert: 'candidate/revert_main_rev14_1.json',
    changed_nodes: changedNames,
    map_n_changed: report.map_n_changed
  });
}

main();
