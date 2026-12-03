'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;

function argVal(flag, defVal) {
  const i = process.argv.indexOf(flag);
  return (i >= 0 && i + 1 < process.argv.length) ? process.argv[i + 1] : defVal;
}

const BASE_PATH = path.resolve(ROOT, argVal('--base', 'live_snapshots/wf_main_rev30_32_readback.json'));
const OUT_WF_NAME = argVal('--out-wf', 'wf_main_rev31_candidate.json');
const OUT_MANIFEST_NAME = argVal('--out-manifest', 'manifest.json');
const IS_STACKED = OUT_WF_NAME !== 'wf_main_rev31_candidate.json';

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function md5(str) {
  return crypto.createHash('md5').update(str, 'utf8').digest('hex');
}

// Exact Python json.dumps(obj, sort_keys=True, ensure_ascii=False) with (", ", ": ") separators
function pyJsonDumps(val) {
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean') return val ? 'true' : 'false';
  if (t === 'number') return Number.isFinite(val) ? String(val) : 'null';
  if (t === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) {
    return '[' + val.map(pyJsonDumps).join(', ') + ']';
  }
  if (t === 'object') {
    const keys = Object.keys(val).sort();
    return '{' + keys.map(k => JSON.stringify(k) + ': ' + pyJsonDumps(val[k])).join(', ') + '}';
  }
  return 'null';
}

function canonicalWorkflow(wf) {
  const nodes = wf.nodes
    .map(n => [n.name || '', n.type || '', (n.parameters && n.parameters.jsCode) || ''])
    .sort((a, b) => {
      for (let i = 0; i < 3; i++) {
        if (a[i] < b[i]) return -1;
        if (a[i] > b[i]) return 1;
      }
      return 0;
    });
  return pyJsonDumps({ connections: wf.connections || {}, nodes });
}

function replaceExactOnce(src, target, replacement, label) {
  const first = src.indexOf(target);
  if (first < 0) throw new Error('Anchor not found for ' + label);
  const second = src.indexOf(target, first + 1);
  if (second >= 0) throw new Error('Anchor matched multiple times for ' + label);
  return src.slice(0, first) + replacement + src.slice(first + target.length);
}

// Exact anchors and replacements (ASCII only, zero em dashes, zero CR)
const FIX1_TARGET =
  'REPEATED-PRESS FRESHNESS. When answering a press repeated from an earlier round, lay at least one served verse not yet laid in this run that bears on that press, or state in one line that the served rows for that press are exhausted.';

const FIX1_REPLACEMENT =
  'NO NEW VERSES IN CLOSE. Do not cite any verse in this close round that was not already named in rounds 1 to 3 by either side; any verse new in the close round is marked NEW IN CLOSE and NOT COUNTED by the judges. Answer every press using verses already introduced in rounds 1 to 3.';

// Fix 2: Build Save Body L224 AUDIT v23 (S-H) -- exclude opponent-quoted prose spans containing Matt 1:20
// while NEVER excluding pure/elided KJV Matt 1:20 quotes (Run 36791) or self-round / unattributed quotes (Run 43379).
const FIX2_TARGET =
  "const CUTG=new RegExp(CUT.source,'gi');const cutN=t=>{let n=0;for(const m of String(t||'').matchAll(CUTG))if(!HEAD.test(String(t).slice(Math.max(0,m.index-200),m.index)))n++;return n;};\n" +
  "   for(const [side,rs] of OR){const cut=rs.map((t,i)=>{const n=cutN(t);return n?RN[side][i]+(n>1?' ('+n+' times)':''):null;}).filter(Boolean);";

const FIX2_REPLACEMENT =
  "const CUTG=new RegExp(CUT.source,'gi'),M120=QF('But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. conceived: Gr. begotten');" +
  "const oppQ=(t,idx,opp,side)=>{if(!opp)return false;const s=String(t||''),ls=s.lastIndexOf('\\n',idx)+1,le=s.indexOf('\\n',idx),ln=s.slice(ls,le<0?s.length:le),rel=idx-ls;" +
  "const selfR=side==='defender'?/\\bCR[1-4]\\b|\\bmy\\s+(?:own\\s+)?(?:round|R[1-4]|claim|link|words)\\b/i:/\\bDR[1-4]\\b|\\bmy\\s+(?:own\\s+)?(?:round|R[1-4]|claim|link|words)\\b/i;" +
  "const oppR=side==='defender'?/\\bDR[1-4]\\b|\\b(?:challenger(?:['’]s)?|opponent(?:['’]s)?|(?:their|its)\\s+(?:claim|premise|words|round|link))\\b/i:/\\bCR[1-4]\\b|\\b(?:defender(?:['’]s)?|oracle(?:['’]s)?|opponent(?:['’]s)?|(?:their|its)\\s+(?:claim|premise|words|round|link))\\b/i;" +
  "const oppL=side==='defender'?/^\\s*(?:\\d+[.)]\\s*)?\\*{0,2}C\\d+\\b/i:/^\\s*(?:\\d+[.)]\\s*)?\\*{0,2}D\\d+\\b/i;" +
  "for(const qm of ln.matchAll(/[\"“]([^\"”\\n]+)[\"”]/g)){if(rel>=qm.index&&rel<qm.index+qm[0].length){const q=qm[1],segs=q.split(/\\.{2,}|…/).map(QF).filter(Boolean);" +
  "if(!segs.length||segs.every(x=>M120.includes(x)))return false;" +
  "const pre=ln.slice(Math.max(0,qm.index-160),qm.index);if(selfR.test(pre)||!(oppR.test(pre)||oppL.test(ln.slice(0,qm.index))))return false;" +
  "const nq=QF(q);if(nq&&!M120.includes(nq)&&opp.includes(nq))return true;" +
  "for(const seg of q.split(/\\.{2,}|…/)){if(CUT.test(seg)){const ns=QF(seg);if(ns&&!M120.includes(ns)&&opp.includes(ns))return true;}}return false;}}return false;};" +
  "const cutN=(t,opp,side)=>{let n=0;for(const m of String(t||'').matchAll(CUTG))if(!HEAD.test(String(t).slice(Math.max(0,m.index-200),m.index))&&!oppQ(t,m.index,opp,side))n++;return n;};\n" +
  "   for(const [side,rs] of OR){const opp=side==='defender'?CHA:DEF;const cut=rs.map((t,i)=>{const n=cutN(t,opp,side);return n?RN[side][i]+(n>1?' ('+n+' times)':''):null;}).filter(Boolean);";

// Fix 3: Build Save Body L207 AUDIT v23 (S-E) -- exclude direct post-verb negation (e.g. "concedes no defender link", "conceded nothing", "concedes none", "concedes 0") and contracted pre-verb negation ("hasn't conceded"), while keeping "conceded not only D1, but D2"
const FIX3_TARGET =
  "if(/\\b(?:no|not|never|nothing|neither|nor)\\b/i.test((m[2]||'')+' '+s.slice(Math.max(0,m.index-40),m.index)))continue;";

const FIX3_REPLACEMENT =
  "if(/\\b(?:no|not|never|nothing|neither|nor|\\w+n['’]t)\\b/i.test((m[2]||'')+' '+s.slice(Math.max(0,m.index-40),m.index))||/^\\s+(?:no|not(?!\\s+only\\b)|none|nothing|neither|zero|0)\\b/i.test(s.slice(m.index+m[0].length,m.index+m[0].length+25)))continue;";

function main() {
  const baseRaw = fs.readFileSync(BASE_PATH, 'utf8');
  const baseWf = JSON.parse(baseRaw);
  const candWf = JSON.parse(baseRaw);

  const baseCanonStr = canonicalWorkflow(baseWf);
  const baseCanonMd5 = md5(baseCanonStr);
  const baseCanonBytes = Buffer.byteLength(baseCanonStr, 'utf8');

  const d4Base = baseWf.nodes.find(n => n.name === 'D4 Build');
  const bsbBase = baseWf.nodes.find(n => n.name === 'Build Save Body');
  const d3Base = baseWf.nodes.find(n => n.name === 'D3 Build');
  const libBase = baseWf.nodes.find(n => n.name === 'Shared Library');
  if (!d4Base || !bsbBase || !d3Base || !libBase) {
    throw new Error('Required nodes missing from base snapshot');
  }

  // Verify D3 Build keeps REPEATED-PRESS FRESHNESS untouched
  if (!d3Base.parameters.jsCode.includes(FIX1_TARGET)) {
    throw new Error('Expected REPEATED-PRESS FRESHNESS in D3 Build');
  }

  const d4Cand = candWf.nodes.find(n => n.name === 'D4 Build');
  const bsbCand = candWf.nodes.find(n => n.name === 'Build Save Body');

  // Apply Fix 1 to D4 Build
  d4Cand.parameters.jsCode = replaceExactOnce(
    d4Cand.parameters.jsCode,
    FIX1_TARGET,
    FIX1_REPLACEMENT,
    'Fix 1 (D4 Build NO NEW VERSES IN CLOSE)'
  );

  // Apply Fix 2 & Fix 3 to Build Save Body
  let bsbCode = bsbCand.parameters.jsCode;
  bsbCode = replaceExactOnce(bsbCode, FIX2_TARGET, FIX2_REPLACEMENT, 'Fix 2 (Build Save Body S-H)');
  bsbCode = replaceExactOnce(bsbCode, FIX3_TARGET, FIX3_REPLACEMENT, 'Fix 3 (Build Save Body S-E)');
  bsbCand.parameters.jsCode = bsbCode;

  // Syntax-check both patched nodes with new Function
  new Function(d4Cand.parameters.jsCode);
  new Function(bsbCand.parameters.jsCode);

  // Hygiene checks on added replacement strings
  for (const [lbl, txt] of [['FIX1', FIX1_REPLACEMENT], ['FIX2', FIX2_REPLACEMENT], ['FIX3', FIX3_REPLACEMENT]]) {
    if (txt.includes('\u2014')) throw new Error('Em dash found in ' + lbl);
    if (txt.includes('\r')) throw new Error('CR found in ' + lbl);
  }

  // Confirm ONLY 2 nodes changed
  const changedNodes = [];
  for (let i = 0; i < baseWf.nodes.length; i++) {
    const a = pyJsonDumps(baseWf.nodes[i].parameters || {});
    const b = pyJsonDumps(candWf.nodes[i].parameters || {});
    if (a !== b) {
      changedNodes.push({
        name: candWf.nodes[i].name,
        id: candWf.nodes[i].id,
        before_sha256: sha256(a),
        after_sha256: sha256(b),
        before_js_len: (baseWf.nodes[i].parameters.jsCode || '').length,
        after_js_len: (candWf.nodes[i].parameters.jsCode || '').length
      });
    }
  }
  if (changedNodes.length !== 2) {
    throw new Error('Expected exactly 2 changed nodes, got ' + changedNodes.length);
  }

  const candCanonStr = canonicalWorkflow(candWf);
  const candCanonMd5 = md5(candCanonStr);
  const candCanonBytes = Buffer.byteLength(candCanonStr, 'utf8');
  const libHdr = libBase.parameters.jsCode.match(/^\/\/ library sha ([0-9a-f]{16}),/m);
  const libSha16 = libHdr ? libHdr[1] : sha256(libBase.parameters.jsCode).slice(0, 16);

  // Write candidate workflow
  const candPath = path.join(OUT_DIR, OUT_WF_NAME);
  fs.writeFileSync(candPath, JSON.stringify(candWf, null, 2) + '\n', 'utf8');

  // Write standalone ops/revert only when building standalone (keep standalone files intact on stacked runs)
  if (!IS_STACKED) {
    const ops = changedNodes.map(cn => {
      const n = candWf.nodes.find(x => x.id === cn.id);
      return {
        type: 'updateNode',
        nodeName: n.name,
        nodeId: n.id,
        updates: { parameters: n.parameters }
      };
    });
    fs.writeFileSync(
      path.join(OUT_DIR, 'update_workflow_ops_rev31.json'),
      JSON.stringify({ workflowId: candWf.id, baseVersionId: baseWf.versionId, operations: ops }, null, 2) + '\n',
      'utf8'
    );

    const revertOps = changedNodes.map(cn => {
      const n = baseWf.nodes.find(x => x.id === cn.id);
      return {
        type: 'updateNode',
        nodeName: n.name,
        nodeId: n.id,
        updates: { parameters: n.parameters }
      };
    });
    fs.writeFileSync(
      path.join(OUT_DIR, 'revert_rev31.json'),
      JSON.stringify({ workflowId: baseWf.id, restoreVersionId: baseWf.versionId, operations: revertOps }, null, 2) + '\n',
      'utf8'
    );
  }

  // Write manifest with canonical UTF-8 node_hashes
  const nodeHashes = {};
  for (const cn of changedNodes) {
    nodeHashes[cn.name] = {
      id: cn.id,
      before_sha256: cn.before_sha256,
      after_sha256: cn.after_sha256,
      before_js_len: cn.before_js_len,
      after_js_len: cn.after_js_len
    };
  }
  const manifest = {
    package: IS_STACKED ? 'REV30-31-STACKED' : 'REV31-D4CLOSE-AND-AUDIT-FP',
    workflow_id: candWf.id,
    workflow_name: candWf.name,
    base_snapshot: path.relative(ROOT, BASE_PATH).replace(/\\/g, '/'),
    base_version_id: baseWf.versionId,
    base_canon_md5: baseCanonMd5,
    base_canon_bytes: baseCanonBytes,
    candidate_file: path.relative(ROOT, candPath).replace(/\\/g, '/'),
    candidate_canon_md5: candCanonMd5,
    candidate_canon_bytes: candCanonBytes,
    lib_sha16: libSha16,
    shared_library_changed: false,
    child_changed: false,
    modified_node_count: changedNodes.length,
    modified_nodes: changedNodes.map(x => x.name),
    node_hashes: nodeHashes
  };
  fs.writeFileSync(
    path.join(OUT_DIR, OUT_MANIFEST_NAME),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8'
  );

  console.log(JSON.stringify(manifest, null, 2));
}

main();
