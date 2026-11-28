#!/usr/bin/env node
'use strict';
// export_lib.js <workflow.json> <out.js> — writes the Shared Library node's jsCode, byte for byte, to a file
// (for reading and hashing; the workflow JSON stays the source of truth).
const fs = require('fs');
const C = require('./libcore');
const [wfp, out] = process.argv.slice(2);
if (!wfp || !out) { console.error('usage: node export_lib.js <workflow.json> <out.js>'); process.exit(2); }
const w = C.loadWorkflow(fs.readFileSync(wfp, 'utf8')).wf;
const code = w.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
fs.writeFileSync(out, code);
const p = C.splitLib(code);
console.log(JSON.stringify({ out, bytes: Buffer.byteLength(code, 'utf8'), sha256: C.sha256hex(code), lib_sha16: C.libSha16(p.lines), lines: p.lines.length }));
