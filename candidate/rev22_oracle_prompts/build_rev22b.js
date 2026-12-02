'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const libcore = require(path.resolve(__dirname, '..', '..', 'tools', 'libcore.js'));

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;
const REPLAY_DIR = path.join(OUT_DIR, 'replay_data');
fs.mkdirSync(REPLAY_DIR, { recursive: true });

const BASE_MAIN_REL = 'candidate/rev21_44407_fixes/wf_main_rev21_candidate.json';
const BASE_CHILD_REL = 'live_snapshots/wf_child_rev19_readback.json';
const RUN_44407_DIR = path.join(ROOT, 'scratch', 'run_44407');

function sha256hex(strOrBuf) {
  return crypto.createHash('sha256').update(strOrBuf).digest('hex');
}

function pyJsonDumps(val) {
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean' || t === 'number' || t === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(pyJsonDumps).join(', ') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ': ' + pyJsonDumps(val[k])).join(', ') + '}';
}

function canonMd5(wfObj) {
  const wf = wfObj.workflow || wfObj;
  const nodes = (wf.nodes || []).map(n => [
    n.name,
    n.type !== undefined ? n.type : null,
    (n.parameters && n.parameters.jsCode !== undefined) ? n.parameters.jsCode : '',
  ]);
  nodes.sort((a, b) => {
    for (let i = 0; i < 3; i++) {
      if (a[i] < b[i]) return -1;
      if (a[i] > b[i]) return 1;
    }
    return 0;
  });
  const payload = pyJsonDumps({ connections: wf.connections || {}, nodes });
  return {
    md5: crypto.createHash('md5').update(payload, 'utf8').digest('hex'),
    bytes: Buffer.byteLength(payload, 'utf8'),
  };
}

function applyOp(src, op) {
  const idx = src.indexOf(op.target);
  if (idx < 0) throw new Error('Anchor not found for op ' + op.id + ' in node ' + op.node);
  if (src.indexOf(op.target, idx + 1) >= 0) {
    throw new Error('Duplicate anchor for op ' + op.id + ' in node ' + op.node);
  }
  return src.slice(0, idx) + op.replacement + src.slice(idx + op.target.length);
}

// 1. Load base Rev 21 Main workflow and live Rev 19 Child workflow
const baseMainPath = path.join(ROOT, BASE_MAIN_REL);
const baseChildPath = path.join(ROOT, BASE_CHILD_REL);
const baseMainRaw = fs.readFileSync(baseMainPath, 'utf8');
const baseMain = JSON.parse(baseMainRaw);
const baseMainCanon = canonMd5(baseMain);
const baseChild = JSON.parse(fs.readFileSync(baseChildPath, 'utf8'));
const baseChildCanon = canonMd5(baseChild);

const baseLibNode = baseMain.nodes.find(n => n.name === 'Shared Library');
const baseLibParsed = libcore.splitLib(baseLibNode.parameters.jsCode);
const baseLibSha16 = libcore.libSha16(baseLibParsed.lines);

// 2. Define exact, topic-neutral Revision 22B operations (P1b, P1c, P3, P5b, P6a, P6b)
const DEF_R22_CONST =
  'const __DEF_R22="\\n\\nINLINE [L4] FOOTING. Every load-bearing [L4] step, especially when answering a press on timing, sequence, or mechanism, must exhibit at least two prior-layer footing rows ([L1], [L2], or [L3]) inline in that same answer and trace the link from them. Never label a claim an inference without exhibiting those two prior-layer rows right there.\\n\\nGUARD-PROTECTED LEXICAL DISTINCTIONS. Never concede or adopt an opponent\'s lexical gloss that contradicts a served drift guard. Quote the served guard\'s exact lexical distinction and its underlying verses instead of yielding the word.\\n\\nSELF-CONTAINED LINK FOOTING. Foot every link\'s [L4] inference on its own quoted prior-layer rows ([L1], [L2], or [L3]). Never cite another link\'s conclusion or [L4] statement as the footing for a link.\\n\\nVERBATIM VERSE CARRY-FORWARD. Whenever you carry forward or re-quote a verse cited in an earlier round, copy its exact KJV wording word for word without altering, dropping, or paraphrasing any word; a misquoted verse is not counted.";';

const P6A_TEXT =
  ' REPEATED-PRESS FRESHNESS. When answering a press repeated from an earlier round, lay at least one served verse not yet laid in this run that bears on that press, or state in one line that the served rows for that press are exhausted.';

const P6B_LINE =
  "let __P6B=null;try{const __R=[['R1',d.cr1],['R2',d.cr2],['R3',d.cr3],['R4',d.cr4]];const __S=new Set();const __P=[];const __BY={};let __tot=0;for(const [k,t] of __R){const ks=t?REFP.keys(String(t),{scoped:true,cap:12}).map(x=>x.key):[];const u=[...new Set(ks)];const nw=u.filter(v=>!__S.has(v));nw.forEach(v=>__S.add(v));__tot+=nw.length;__BY[k]={new_count:nw.length,total_count:u.length,new_verses:nw};__P.push(k+': '+nw.length+' new ('+u.length+' total)');}__P6B={rounds:__BY,unique_total:__tot};FF.push('[AUDIT: DEFENDER NEW VERSES (P6b, record-only) -- '+__P.join('; ')+'; UNIQUE: '+__tot+']');}catch(e){}";

const OPS = [
  {
    id: 'R22B-INIT-CONST',
    item: 'P1b+P1c+P3+P5b',
    node: 'Init with Guards',
    target:
      'const __OCB1="\\n\\nCONTRADICTION WATCH. This debate is held as a court room, and a contradiction is perjury. From your opponent\'s first round on, keep track of what your opponent states. If your opponent\'s closing round states something that cannot be true together with something your opponent stated in an earlier round, that is a contradiction. Once the enforcer confirms it, it breaks, by default, the chain link it belongs to. A withdrawal made after the contradiction does not undo it: your opponent is caught at that point. The same rule binds you: do not contradict in your closing round anything you stated earlier.";',
    replacement:
      'const __OCB1="\\n\\nCONTRADICTION WATCH. This debate is held as a court room, and a contradiction is perjury. From your opponent\'s first round on, keep track of what your opponent states. If your opponent\'s closing round states something that cannot be true together with something your opponent stated in an earlier round, that is a contradiction. Once the enforcer confirms it, it breaks, by default, the chain link it belongs to. A withdrawal made after the contradiction does not undo it: your opponent is caught at that point. The same rule binds you: do not contradict in your closing round anything you stated earlier.";\n' +
      DEF_R22_CONST,
  },
  {
    id: 'R22B-INIT-WIRE',
    item: 'P1b+P1c+P3+P5b',
    node: 'Init with Guards',
    target:
      '+TEXTPROOF+WINPANEL(role)+R.tt+__OCB1;',
    replacement:
      "+TEXTPROOF+WINPANEL(role)+R.tt+__OCB1+(role==='DEFENDER'?__DEF_R22:'');",
  },
  {
    id: 'R22B-D3-P6A',
    item: 'P6a',
    node: 'D3 Build',
    target:
      "No other moves are admissible -- re-seating and fresh chain-construction belonged to earlier rounds; here you exhibit the footing already built or you concede. After your LINK answers, close with a section titled exactly CHALLENGER\\'S UNSUPPORTED-L4 PREMISES",
    replacement:
      "No other moves are admissible -- re-seating and fresh chain-construction belonged to earlier rounds; here you exhibit the footing already built or you concede.'+((($('Init Seats').first().json.defender||{}).profile==='oracle')?'" +
      P6A_TEXT +
      "':'')+' After your LINK answers, close with a section titled exactly CHALLENGER\\'S UNSUPPORTED-L4 PREMISES",
  },
  {
    id: 'R22B-D4-P6A',
    item: 'P6a',
    node: 'D4 Build',
    target:
      '[L4] the inference from those layers that shows the fit with D<n>, naming the pressed word.\':\'\')',
    replacement:
      '[L4] the inference from those layers that shows the fit with D<n>, naming the pressed word.' +
      P6A_TEXT +
      "':'')",
  },
  {
    id: 'R22B-BSB-P6B',
    item: 'P6b',
    node: 'Build Save Body',
    target:
      "const RN=FF.length?FF.join(' '):null;",
    replacement:
      P6B_LINE + "\nconst RN=FF.length?FF.join(' '):null;",
  },
  {
    id: 'R22B-BSB-P6B-OUT',
    item: 'P6b',
    node: 'Build Save Body',
    target:
      'return [{json:{...d,premises_vs_defender:vsDef.n,premises_vs_challenger:vsCh.n,sj_values,saveBody:',
    replacement:
      'return [{json:{...d,premises_vs_defender:vsDef.n,premises_vs_challenger:vsCh.n,defender_new_verses:__P6B,sj_values,saveBody:',
  },
];

// 3. Apply ops to deep clone of baseMain
const candMain = JSON.parse(baseMainRaw);
const touchedNodes = ['Init with Guards', 'D3 Build', 'D4 Build', 'Build Save Body'];
const beforeCode = {};
const afterCode = {};

for (const name of touchedNodes) {
  const n = candMain.nodes.find(x => x.name === name);
  if (!n) throw new Error('Missing node: ' + name);
  beforeCode[name] = n.parameters.jsCode;
}

for (const op of OPS) {
  const n = candMain.nodes.find(x => x.name === op.node);
  n.parameters.jsCode = applyOp(n.parameters.jsCode, op);
}

for (const name of touchedNodes) {
  const n = candMain.nodes.find(x => x.name === name);
  afterCode[name] = n.parameters.jsCode;
  // Syntax compile check for every modified node
  new vm.Script('(async function(){\n' + afterCode[name] + '\n})');
}

// Guardrail scan on added text across all ops
const addedText = OPS.map(op => op.replacement.replace(op.target, '')).join('\n');
const guardChecks = {
  emDash: (addedText.match(/\u2014/g) || []).length,
  cr: (addedText.match(/\r/g) || []).length,
  r040: (addedText.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort)\b/gi) || []).length,
  s3: (addedText.match(/\b(claude-|gpt-|gemini-|grok-|deepseek-|qwen|xiaomi\/|anthropic\/|openai\/|google\/)\b/gi) || []).length,
  bibleVerses: (addedText.match(/\b(?:Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation)\s+\d+:\d+/gi) || []).length,
  strongs: (addedText.match(/\b[GH]\d{2,5}\b/g) || []).length,
};
for (const [k, v] of Object.entries(guardChecks)) {
  if (v !== 0) throw new Error('Guardrail violation on added text: ' + k + '=' + v);
}

// Verify Shared Library byte-identical
const candLibNode = candMain.nodes.find(n => n.name === 'Shared Library');
if (candLibNode.parameters.jsCode !== baseLibNode.parameters.jsCode) {
  throw new Error('Shared Library unexpectedly modified');
}

// 4. Write candidate workflow, patch, revert, s1_verbatim_diffs, replay fixture, manifest
const candMainPath = path.join(OUT_DIR, 'wf_main_rev22b_candidate.json');
const candMainJson = JSON.stringify(candMain, null, 2);
fs.writeFileSync(candMainPath, candMainJson, 'utf8');
const candMainCanon = canonMd5(candMain);

const patchObj = {
  package: 'REVISION 22B (REV22B-ORACLE-PROMPTS)',
  base_main: {
    path: BASE_MAIN_REL,
    id: baseMain.id || 'moMxiV4Irg1uRBZN',
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
    lib_sha16: baseLibSha16,
  },
  target_main: {
    canon_md5: candMainCanon.md5,
    canon_bytes: candMainCanon.bytes,
    lib_sha16: baseLibSha16,
  },
  ops: OPS,
};
const patchPath = path.join(OUT_DIR, 'patch_rev22b_main.json');
fs.writeFileSync(patchPath, JSON.stringify(patchObj, null, 2), 'utf8');

const revertObj = {
  package: 'REVISION 22B (REV22B-ORACLE-PROMPTS)',
  reverts_to: {
    path: BASE_MAIN_REL,
    id: baseMain.id || 'moMxiV4Irg1uRBZN',
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
  },
  nodes: touchedNodes.map(name => ({
    name,
    before_sha256: sha256hex(beforeCode[name]),
    after_sha256: sha256hex(afterCode[name]),
    jsCode: beforeCode[name],
  })),
};
const revertPath = path.join(OUT_DIR, 'revert_main_rev22b.json');
fs.writeFileSync(revertPath, JSON.stringify(revertObj, null, 2), 'utf8');

// Verify revert exact round-trip
const reverted = JSON.parse(candMainJson);
for (const rn of revertObj.nodes) {
  const n = reverted.nodes.find(x => x.name === rn.name);
  n.parameters.jsCode = rn.jsCode;
}
const revCanon = canonMd5(reverted);
if (revCanon.md5 !== baseMainCanon.md5 || revCanon.bytes !== baseMainCanon.bytes) {
  throw new Error('Revert round-trip mismatch');
}

// Stage self-contained Run 44407 defender rounds fixture (zero scratch/ dependency at verify time)
const fixturePath = path.join(REPLAY_DIR, 'rev22b_44407_fixture.json');
let fixtureObj;
if (fs.existsSync(path.join(RUN_44407_DIR, 'claude_r1.txt'))) {
  fixtureObj = {
    run_id: 44407,
    run_token: 'ODV1-44407-hcahj4wp',
    note: 'Uncrossed defender rounds per operational_doc section 27: R1=claude_r1, R2=claude_r2, R3=engine_r3, R4=defender_r4.',
    rounds: {
      R1: fs.readFileSync(path.join(RUN_44407_DIR, 'claude_r1.txt'), 'utf8'),
      R2: fs.readFileSync(path.join(RUN_44407_DIR, 'claude_r2.txt'), 'utf8'),
      R3: fs.readFileSync(path.join(RUN_44407_DIR, 'engine_r3.txt'), 'utf8'),
      R4: fs.readFileSync(path.join(RUN_44407_DIR, 'defender_r4.txt'), 'utf8'),
    },
  };
  fs.writeFileSync(fixturePath, JSON.stringify(fixtureObj, null, 2), 'utf8');
} else if (fs.existsSync(fixturePath)) {
  fixtureObj = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
} else {
  throw new Error('Missing both scratch/run_44407/ and replay_data/rev22b_44407_fixture.json');
}

// Generate s1_verbatim_diffs.md
const diffLines = [
  '# Revision 22B (`REV22B-ORACLE-PROMPTS`) Verbatim Node Diffs',
  '',
  '- Base Main: `' + BASE_MAIN_REL + '` (`canon_md5=' + baseMainCanon.md5 + '`, `canon_bytes=' + baseMainCanon.bytes + '`, `lib_sha16=' + baseLibSha16 + '`)',
  '- Candidate Main: `candidate/rev22_oracle_prompts/wf_main_rev22b_candidate.json` (`canon_md5=' + candMainCanon.md5 + '`, `canon_bytes=' + candMainCanon.bytes + '`, `lib_sha16=' + baseLibSha16 + '`)',
  '- Live Child: `' + BASE_CHILD_REL + '` (`versionId=' + (baseChild.versionId || 'd070fc9a-5fa1-428f-bfe3-259c2ec5beb7') + '`, `canon_md5=' + baseChildCanon.md5 + '`, `child_changed=false`)',
  '- Shared Library modified: `false`',
  '- Guardrail scan on added lines: `' + JSON.stringify(guardChecks) + '`',
  '',
];

for (const name of touchedNodes) {
  diffLines.push('## Node: `' + name + '`');
  diffLines.push('- Before: `' + beforeCode[name].length + '` chars (`sha256_16=' + sha256hex(beforeCode[name]).slice(0, 16) + '`)');
  diffLines.push('- After: `' + afterCode[name].length + '` chars (`sha256_16=' + sha256hex(afterCode[name]).slice(0, 16) + '`)');
  diffLines.push('');
  for (const op of OPS.filter(o => o.node === name)) {
    diffLines.push('### Op `' + op.id + '` (' + op.item + ')');
    diffLines.push('Before:');
    diffLines.push('```js');
    diffLines.push(op.target);
    diffLines.push('```');
    diffLines.push('After:');
    diffLines.push('```js');
    diffLines.push(op.replacement);
    diffLines.push('```');
    diffLines.push('');
  }
}

const diffsPath = path.join(OUT_DIR, 's1_verbatim_diffs.md');
fs.writeFileSync(diffsPath, diffLines.join('\n'), 'utf8');

// Write manifest
const nodeSummaries = {};
for (const name of touchedNodes) {
  nodeSummaries[name] = {
    before_len: beforeCode[name].length,
    after_len: afterCode[name].length,
    before_sha256: sha256hex(beforeCode[name]),
    after_sha256: sha256hex(afterCode[name]),
  };
}

const manifest = {
  package: 'REVISION 22B (REV22B-ORACLE-PROMPTS)',
  items: ['P1b', 'P1c', 'P3', 'P5b', 'P6a', 'P6b'],
  base_main: {
    path: BASE_MAIN_REL,
    id: baseMain.id || 'moMxiV4Irg1uRBZN',
    lib_sha16: baseLibSha16,
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
  },
  base_child: {
    path: BASE_CHILD_REL,
    id: baseChild.id || 'MqQHRl7mQQ0z8QdT',
    versionId: baseChild.versionId || 'd070fc9a-5fa1-428f-bfe3-259c2ec5beb7',
    canon_md5: baseChildCanon.md5,
    canon_bytes: baseChildCanon.bytes,
  },
  child_changed: false,
  shared_library_changed: false,
  main: {
    ops_count: OPS.length,
    nodes_modified: touchedNodes,
    node_hashes: nodeSummaries,
    lib_sha16: baseLibSha16,
    canon_md5: candMainCanon.md5,
    canon_bytes: candMainCanon.bytes,
    revert_exact_match: true,
    guardrails: guardChecks,
  },
  files: {
    'wf_main_rev22b_candidate.json': {
      bytes: fs.statSync(candMainPath).size,
      sha256_16: sha256hex(fs.readFileSync(candMainPath)).slice(0, 16),
    },
    'patch_rev22b_main.json': {
      bytes: fs.statSync(patchPath).size,
      sha256_16: sha256hex(fs.readFileSync(patchPath)).slice(0, 16),
    },
    'revert_main_rev22b.json': {
      bytes: fs.statSync(revertPath).size,
      sha256_16: sha256hex(fs.readFileSync(revertPath)).slice(0, 16),
    },
    's1_verbatim_diffs.md': {
      bytes: fs.statSync(diffsPath).size,
      sha256_16: sha256hex(fs.readFileSync(diffsPath)).slice(0, 16),
    },
    'replay_data/rev22b_44407_fixture.json': {
      bytes: fs.statSync(fixturePath).size,
      sha256_16: sha256hex(fs.readFileSync(fixturePath)).slice(0, 16),
    },
  },
};

const manifestPath = path.join(OUT_DIR, 'manifest_rev22b_oracle_prompts.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

console.log(JSON.stringify({
  ok: true,
  package: manifest.package,
  base_canon_md5: baseMainCanon.md5,
  cand_canon_md5: candMainCanon.md5,
  cand_canon_bytes: candMainCanon.bytes,
  lib_sha16: baseLibSha16,
  revert_exact_match: true,
  guardrails: guardChecks,
  nodes_modified: touchedNodes,
}, null, 2));
