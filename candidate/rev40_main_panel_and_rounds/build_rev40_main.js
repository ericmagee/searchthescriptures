'use strict';
/**
 * Build Revision 40 Main Package A (REV40-MAIN-PANEL-AND-ROUNDS) strictly OFFLINE
 * on live_snapshots/wf_main_rev38_39_readback.json (500 -> 504 nodes, Shared Library unchanged).
 * Zero live n8n, Supabase, or git writes.
 *
 * Usage:
 *   node candidate/rev40_main_panel_and_rounds/build_rev40_main.js [--base <path>] [--out-dir <path>]
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_BASE = path.join(ROOT, 'live_snapshots', 'wf_main_rev38_39_readback.json');
const DEFAULT_OUT = __dirname;
const PATCH_FILE = path.join(__dirname, 'patch_rev40_main.json');
const REPACK_SCRIPT = path.join(ROOT, 'tools', 'repack_lib.js');
const UNPACK_SCRIPT = path.join(ROOT, 'tools', 'unpack_lib.js');
const PACKAGE_NAME = 'REV40-MAIN-PANEL-AND-ROUNDS';

function parseArgs(argv) {
  const args = { base: DEFAULT_BASE, outDir: DEFAULT_OUT };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--base' && argv[i + 1]) args.base = path.resolve(argv[++i]);
    else if (argv[i] === '--out-dir' && argv[i + 1]) args.outDir = path.resolve(argv[++i]);
  }
  return args;
}

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
const md5 = (s) => crypto.createHash('md5').update(s, 'utf8').digest('hex');

function countOcc(h, n) {
  let c = 0, i = -1;
  while ((i = h.indexOf(n, i + 1)) >= 0) c++;
  return c;
}

function getByDotPath(obj, dotPath) {
  return dotPath.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);
}

function setByDotPath(obj, dotPath, val) {
  const parts = dotPath.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (cur[parts[i]] == null || typeof cur[parts[i]] !== 'object') {
      throw new Error('Missing object at path segment ' + parts[i]);
    }
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = val;
}

// Build the Partial Judgments Collect node jsCode cleanly without duplicating Shared Library parser logic.
function buildPartialJudgmentsCollectCode() {
  return [
    "const __L={",
    "  'Init Seats':()=>$('Init Seats'),",
    "  'Check Save':()=>$('Check Save'),",
    "  'Panel Build':()=>$('Panel Build'),",
    "  'QR Merge':()=>$('QR Merge'),",
    "  'Panel Check':()=>$('Panel Check'),",
    "  'Reserve Build':()=>$('Reserve Build'),",
    "  'Panel Judge 1 openrouter':()=>$('Panel Judge 1 openrouter'),",
    "  'Panel Judge 2 openrouter':()=>$('Panel Judge 2 openrouter'),",
    "  'Panel Judge 3 openrouter':()=>$('Panel Judge 3 openrouter'),",
    "  'Panel Reserve openrouter':()=>$('Panel Reserve openrouter'),",
    "  'Panel Reserve direct':()=>$('Panel Reserve direct'),",
    "  'Panel Payloads':()=>$('Panel Payloads'),",
    "  'Panel Cure Check':()=>$('Panel Cure Check'),",
    "  'Alternate Merge':()=>$('Alternate Merge'),",
    "  'Write Judgment 1':()=>$('Write Judgment 1'),",
    "  'Write Judgment 2':()=>$('Write Judgment 2'),",
    "  'Write Judgment 3':()=>$('Write Judgment 3')",
    "};",
    "const safeJson=(name)=>{try{const n=__L[name]();return (n&&n.isExecuted)?n.first().json:null;}catch(e){return null;}};",
    "const safeAll=(name)=>{try{const n=__L[name]();return (n&&n.isExecuted)?n.all().map(i=>i&&i.json):[];}catch(e){return [];}};",
    "const S=safeJson('Init Seats')||{};",
    "const RT=' run_token='+(S.run_token||'');",
    "if(S.dry===true)return [{json:{has_valid:false,count:0,bodies:[],seats:[],skipped_written:[],source:'dry_skip',debate_id:null}}];",
    "",
    "// Skip any slot whose normal Write Judgment k already succeeded without error.",
    "const writtenSlots=new Set();",
    "for(let k=0;k<3;k++){",
    "  const wj=safeJson('Write Judgment '+(k+1));",
    "  if(wj&&!wj.error)writtenSlots.add(k);",
    "}",
    "",
    "const AM=safeJson('Alternate Merge');",
    "const PCC=safeJson('Panel Cure Check');",
    "const PP=safeJson('Panel Payloads');",
    "const PB=safeJson('Panel Build');",
    "const CS=safeJson('Check Save');",
    "const debate_id=(PB&&PB.debate_id)||(AM&&AM.debate_id)||(PCC&&PCC.debate_id)||(PP&&PP.debate_id)||(CS&&CS.debate_id)||null;",
    "if(!debate_id)return [{json:{has_valid:false,count:0,bodies:[],seats:[],skipped_written:[],source:'no_debate_id',debate_id:null}}];",
    "",
    "const writtenSeats=new Set();",
    "if(AM&&Array.isArray(AM.bodies)){",
    "  for(const idx of writtenSlots){",
    "    try{const p=JSON.parse(AM.bodies[idx]).payload;if(p&&p.judge_seat)writtenSeats.add(p.judge_seat);}catch(e){}",
    "  }",
    "}",
    "",
    "const filterBodies=(rawList,srcName)=>{",
    "  const out=[],seats=[];const seen=new Set(writtenSeats);",
    "  (rawList||[]).forEach((item,idx)=>{",
    "    if(writtenSlots.has(idx))return;",
    "    try{",
    "      const obj=typeof item==='string'?JSON.parse(item):JSON.parse(JSON.stringify(item));",
    "      const p=obj&&obj.payload;",
    "      if(!p||!p.judge_seat||!p.verdict_tag||seen.has(p.judge_seat))return;",
    "      seen.add(p.judge_seat);",
    "      p.debate_id=p.debate_id||debate_id;",
    "      out.push(JSON.stringify({payload:p}));",
    "      seats.push(p.judge_seat);",
    "    }catch(e){}",
    "  });",
    "  return {has_valid:out.length>0,count:out.length,bodies:out,seats,skipped_written:[...writtenSeats],source:srcName,debate_id};",
    "};",
    "",
    "// Priority 1-3: reuse already-built final bodies if a later node failed (e.g. Write Judgment 2 or Derive Outcome).",
    "if(AM&&Array.isArray(AM.bodies)&&AM.bodies.length)return [{json:filterBodies(AM.bodies,'Alternate Merge')}];",
    "if(PCC&&Array.isArray(PCC.bodies)&&PCC.bodies.length)return [{json:filterBodies(PCC.bodies,'Panel Cure Check')}];",
    "if(PP&&Array.isArray(PP.bodies)&&PP.bodies.length)return [{json:filterBodies(PP.bodies,'Panel Payloads')}];",
    "",
    "// Priority 4: panel failed inside Panel Check, Reserve, or Panel Payloads before bodies[] completed.",
    "if(!PB||!Array.isArray(PB.judges)||!PB.judges.length)return [{json:{has_valid:false,count:0,bodies:[],seats:[],skipped_written:[...writtenSeats],source:'no_panel_build',debate_id}}];",
    "",
    "// Reuse Shared Library parser (TAGS, STAND, envelope, verdict, intOrFail) and CLR/__CSP via MAP rebuild.",
    "const parsers=(()=>{",
    "  const T=$('Shared Library').params.jsCode;",
    "  const a=T.indexOf('\\n/*LIB*/')+8,b=T.lastIndexOf('\\n/*MAP*/'),c=T.lastIndexOf('\\n/*END*/');",
    "  const L=JSON.parse(T.slice(a,b));",
    "  const rb=M=>M.p.map(e=>typeof e==='number'?L[e]:typeof e[0]==='string'?e[0]:L.slice(e[0],e[1]+1).join('\\n')).join('\\n');",
    "  const sPP=rb(JSON.parse(T.slice(b+8,T.lastIndexOf('\\n/*END*/')))['Panel Payloads']);",
    "  const sAM=rb(JSON.parse(T.slice(b+8,T.lastIndexOf('\\n/*END*/')))['Alternate Merge 1']);",
    "  const pp0=sPP.indexOf('const TAGS=[');",
    "  const ppInt=sPP.indexOf('function intOrFail(');",
    "  const pp1=ppInt>=0?sPP.indexOf('\\n',ppInt):-1;",
    "  if(pp0<0||pp1<pp0)throw new Error('Partial Judgments Collect: parser slice missing in Panel Payloads');",
    "  const baseSrc='const RT='+JSON.stringify(RT)+';\\n'+sPP.slice(pp0,pp1)+'\\nreturn {TAGS,STAND,envelope,verdict,intOrFail};';",
    "  const base=new Function(baseSrc)();",
    "  const am0=sAM.indexOf('const CLR=(()=>{');",
    "  const amClrEnd=am0>=0?sAM.indexOf('return {read,block,entries};})();',am0)+33:-1;",
    "  const amCsp0=sAM.indexOf('const __CSP=(()=>{');",
    "  const amCspRet=amCsp0>=0?sAM.indexOf('return (t,dc,cc)=>',amCsp0):-1;",
    "  const amCspEnd=amCspRet>=0?sAM.indexOf('})();',amCspRet)+5:-1;",
    "  if(am0<0||amClrEnd<=am0||amCsp0<0||amCspEnd<=amCsp0)throw new Error('Partial Judgments Collect: CLR/__CSP slice missing in Alternate Merge 1');",
    "  const cspFn=new Function(sAM.slice(am0,amClrEnd)+'\\n'+sAM.slice(amCsp0,amCspEnd)+'\\nreturn __CSP;')();",
    "  return {...base,__CSP:cspFn};",
    "})();",
    "",
    "const PC=safeJson('Panel Check');",
    "const sub=(PC&&!PC.error&&PC.sub&&typeof PC.sub.slot==='number')?PC.sub:null;",
    "const RB=(sub&&safeJson('Reserve Build'))||null;",
    "const bodies=[],seats=[];const seen=new Set(writtenSeats);",
    "const RESERVE_NODES=['Panel Reserve direct','Panel Reserve openrouter'];",
    "",
    "PB.judges.forEach((jd0,i)=>{",
    "  if(writtenSlots.has(i))return;",
    "  const isSub=!!(sub&&sub.slot===i&&RB&&RB.seat);",
    "  const jd=isSub?RB:jd0;",
    "  if(!jd||!jd.seat||seen.has(jd.seat))return;",
    "  const candNodes=isSub?RESERVE_NODES:['Panel Judge '+(i+1)+' openrouter'];",
    "  let raw=null;",
    "  for(const nm of candNodes){const arr=safeAll(nm);if(arr.length===1&&arr[0]&&typeof arr[0]==='object'){raw=arr[0];break;}}",
    "  if(!raw)return;",
    "  if(raw.judges&&raw.transcript_chars)return;",
    "  if(raw.error||(Array.isArray(raw.choices)&&raw.choices[0]&&raw.choices[0].error))return;",
    "  try{",
    "    const env=parsers.envelope(jd.seat,raw);",
    "    const v=parsers.verdict(jd.seat,env.text);",
    "    if(parsers.TAGS.indexOf(v.verdict_tag)===-1)return;",
    "    if(parsers.STAND.indexOf(v.defense_standing)===-1)return;",
    "    if(parsers.STAND.indexOf(v.challenge_standing)===-1)return;",
    "    const cl=parsers.intOrFail(jd.seat,'conceded_links',v.conceded_links);",
    "    const ccl=parsers.intOrFail(jd.seat,'challenger_conceded_links',v.challenger_conceded_links);",
    "    const csp=parsers.__CSP?parsers.__CSP(env.text,cl,ccl):null;",
    "    const p={debate_id,judge_seat:jd.seat,judge_api_model:jd.api_model||null,verdict_raw:env.text,verdict_tag:v.verdict_tag,defense_standing:v.defense_standing,challenge_standing:v.challenge_standing,conceded_links:cl,challenger_conceded_links:ccl,finish_reason:env.finish,drv_uncured:null,...(csp?{conceded_split:csp}:{})};",
    "    seen.add(jd.seat);",
    "    bodies.push(JSON.stringify({payload:p}));",
    "    seats.push(jd.seat);",
    "  }catch(e){}",
    "});",
    "",
    "return [{json:{has_valid:bodies.length>0,count:bodies.length,bodies,seats,skipped_written:[...writtenSeats],source:'panel_slots',debate_id}}];"
  ].join('\n');
}

function buildN2Nodes(writeJudgment1Node) {
  const collectNode = {
    id: 'a40n2001-4001-4001-8001-000000000001',
    name: 'Partial Judgments Collect',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    onError: 'continueRegularOutput',
    position: [12848, 656],
    parameters: {
      jsCode: buildPartialJudgmentsCollectCode(),
    },
  };

  const anyNode = {
    id: 'a40n2002-4002-4002-8002-000000000002',
    name: 'Partial Judgments Any?',
    type: 'n8n-nodes-base.if',
    typeVersion: 2.2,
    position: [13024, 656],
    parameters: {
      conditions: {
        combinator: 'and',
        conditions: [
          {
            id: 'partial-judgments-any-flag',
            leftValue: '={{ $json.has_valid === true }}',
            operator: {
              operation: 'true',
              singleValue: true,
              type: 'boolean',
            },
            rightValue: '',
          },
        ],
        options: {
          caseSensitive: true,
          leftValue: '',
          typeValidation: 'loose',
          version: 1,
        },
      },
      options: {},
    },
  };

  const splitNode = {
    id: 'a40n2003-4003-4003-8003-000000000003',
    name: 'Split Partial Judgments',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [13200, 592],
    parameters: {
      jsCode: "const b=($input.first().json&&$input.first().json.bodies)||[];return b.map((body,idx)=>({json:{slot_item:idx,body}}));",
    },
  };

  const writeNode = {
    id: 'a40n2004-4004-4004-8004-000000000004',
    name: 'Write Partial Judgments',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.3,
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 3000,
    onError: 'continueRegularOutput',
    position: [13376, 592],
    parameters: {
      method: 'POST',
      url: 'https://bhffmkginddovmdcpnty.supabase.co/rest/v1/rpc/record_debate_judgment',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'supabaseApi',
      sendBody: true,
      specifyBody: 'json',
      jsonBody: '={{ $json.body }}',
      options: {},
    },
    credentials: JSON.parse(JSON.stringify(writeJudgment1Node.credentials)),
  };

  return [collectNode, anyNode, splitNode, writeNode];
}

function main() {
  const args = parseArgs(process.argv);
  fs.mkdirSync(args.outDir, { recursive: true });

  const patch = JSON.parse(fs.readFileSync(PATCH_FILE, 'utf8'));
  const codeOps = patch.ops.filter(o => o.target === 'node' || o.target === 'stub_upgrade');
  const paramOps = patch.ops.filter(o => o.target === 'node_param' || o.target === 'node_param_num');

  const tmpCodePatch = path.join(args.outDir, '_tmp_patch_rev40_code.json');
  const tmpRepacked = path.join(args.outDir, '_tmp_repacked_rev40.json');
  const candPath = path.join(args.outDir, 'wf_main_rev40.json');

  fs.writeFileSync(tmpCodePatch, JSON.stringify({
    name: patch.name,
    ...(patch.expect_base_versionId ? { expect_base_versionId: patch.expect_base_versionId } : {}),
    ...(patch.expect_lib_sha16 ? { expect_lib_sha16: patch.expect_lib_sha16 } : {}),
    ops: codeOps,
  }, null, 2) + '\n', 'utf8');

  try {
    console.log('[rev40] Running repack_lib.js on base:', args.base);
    const repackOut = execFileSync(process.execPath, [
      REPACK_SCRIPT,
      '--base', args.base,
      '--patch', tmpCodePatch,
      '--out', tmpRepacked,
    ], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    process.stdout.write(repackOut);
    const summary = JSON.parse(repackOut);
    assert.strictEqual(summary.ok, true, 'repack_lib failed');
    assert.strictEqual(summary.base_lib_sha16, summary.new_lib_sha16, 'Shared Library sha must remain unchanged');
    assert.strictEqual(summary.base_map_sha16_engine, summary.new_map_sha16_engine, 'Shared Library map sha must remain unchanged');

    const tmpReport = JSON.parse(fs.readFileSync(tmpRepacked.replace(/\.json$/, '.report.json'), 'utf8'));
    const baseRaw = fs.readFileSync(args.base, 'utf8');
    const repackedRaw = fs.readFileSync(tmpRepacked, 'utf8');
    const { wf: baseWf } = C.loadWorkflow(baseRaw);
    const { wrapper, wf: candWf } = C.loadWorkflow(repackedRaw);

    // Ensure Shared Library jsCode byte identity
    const baseSl = baseWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
    const candSl = candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
    assert.strictEqual(candSl, baseSl, 'Shared Library jsCode must remain byte-identical to live');

    const paramOpsLedger = [];
    const paramNodesChanged = [];
    for (const op of paramOps) {
      const node = candWf.nodes.find(x => x.name === op.node);
      assert(node, 'Missing target node: ' + op.node);
      const oldJson = JSON.stringify(node.parameters);
      const curVal = getByDotPath(node.parameters, op.param_path);
      if (op.target === 'node_param') {
        assert.strictEqual(typeof curVal, 'string', op.id + ': expected string at ' + op.param_path);
        const want = op.count == null ? 1 : op.count;
        const got = countOcc(curVal, op.find);
        assert.strictEqual(got, want, op.id + ': find count ' + got + ' != ' + want);
        const nextVal = curVal.split(op.find).join(op.replace);
        setByDotPath(node.parameters, op.param_path, nextVal);
        paramOpsLedger.push({
          id: op.id,
          occurrences: got,
          delta_chars: nextVal.length - curVal.length,
          target: op.node + '.' + op.param_path,
          old_sha256: sha256(oldJson),
          new_sha256: sha256(JSON.stringify(node.parameters)),
        });
      } else {
        assert.strictEqual(curVal, op.expect_old, op.id + ': expected ' + op.expect_old + ', got ' + curVal);
        setByDotPath(node.parameters, op.param_path, op.replace);
        paramOpsLedger.push({
          id: op.id,
          old_val: op.expect_old,
          new_val: op.replace,
          target: op.node + '.' + op.param_path,
          old_sha256: sha256(oldJson),
          new_sha256: sha256(JSON.stringify(node.parameters)),
        });
      }
      paramNodesChanged.push(op.node);
    }

    // Add 4 N2 nodes and rewire Dry Failed? main[1] -> N2 chain -> Panel Tokens
    const wj1 = baseWf.nodes.find(x => x.name === 'Write Judgment 1');
    assert(wj1 && wj1.credentials && wj1.credentials.supabaseApi, 'Missing Write Judgment 1 supabaseApi credentials');
    const n2Nodes = buildN2Nodes(wj1);
    for (const nd of n2Nodes) {
      assert(!candWf.nodes.some(x => x.name === nd.name || x.id === nd.id), 'Duplicate N2 node: ' + nd.name);
      candWf.nodes.push(nd);
    }

    const dfConn = candWf.connections['Dry Failed?'];
    assert(dfConn && Array.isArray(dfConn.main) && dfConn.main.length === 2, 'Expected 2 outputs on Dry Failed?');
    assert.deepStrictEqual(dfConn.main[1], [{ node: 'Panel Tokens', type: 'main', index: 0 }], 'Expected Dry Failed? main[1] -> Panel Tokens');
    dfConn.main[1] = [{ node: 'Partial Judgments Collect', type: 'main', index: 0 }];
    candWf.connections['Partial Judgments Collect'] = { main: [[{ node: 'Partial Judgments Any?', type: 'main', index: 0 }]] };
    candWf.connections['Partial Judgments Any?'] = {
      main: [
        [{ node: 'Split Partial Judgments', type: 'main', index: 0 }],
        [{ node: 'Panel Tokens', type: 'main', index: 0 }],
      ],
    };
    candWf.connections['Split Partial Judgments'] = { main: [[{ node: 'Write Partial Judgments', type: 'main', index: 0 }]] };
    candWf.connections['Write Partial Judgments'] = { main: [[{ node: 'Panel Tokens', type: 'main', index: 0 }]] };

    // Write candidate JSON cleanly (same envelope shape as base)
    const candOutObj = wrapper ? { ...wrapper, workflow: candWf } : candWf;
    const candText = JSON.stringify(candOutObj, null, 0);
    fs.writeFileSync(candPath, candText, 'utf8');

    // Run unpack_lib verification on final candidate
    const unpackDir = path.join(args.outDir, '_tmp_unpacked_rev40');
    const unpackOut = execFileSync(process.execPath, [
      UNPACK_SCRIPT,
      candPath,
      unpackDir,
    ], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    process.stdout.write(unpackOut);
    const unpackSummary = JSON.parse(unpackOut);
    assert.strictEqual(unpackSummary.ok, true, 'Final candidate failed unpack_lib V1-V5 checks');

    const finalReport = {
      ...tmpReport,
      package: PACKAGE_NAME,
      base_sha256: sha256(baseRaw),
      param_ops: paramOpsLedger,
      n2_nodes_added: n2Nodes.map(n => n.name),
      n2_connections_added: [
        'Dry Failed?[1] -> Partial Judgments Collect',
        'Partial Judgments Collect[0] -> Partial Judgments Any?',
        'Partial Judgments Any?[0] -> Split Partial Judgments',
        'Partial Judgments Any?[1] -> Panel Tokens',
        'Split Partial Judgments[0] -> Write Partial Judgments',
        'Write Partial Judgments[0] -> Panel Tokens',
      ],
      final_out: path.resolve(candPath),
      final_out_sha256: sha256(candText),
      final_out_md5: md5(candText),
      final_verify_main: unpackSummary,
    };
    const finalReportPath = path.join(args.outDir, 'wf_main_rev40.json.report.json');
    fs.writeFileSync(finalReportPath, JSON.stringify(finalReport, null, 2) + '\n', 'utf8');

    // Exact n8n update_workflow ops & byte-exact revert ops
    const updatedNodeNames = ['Init with Guards', 'C2B Extract', 'Build Save Body', ...paramNodesChanged];
    const uniqueUpdated = [...new Set(updatedNodeNames)];
    const updateOps = [];
    const revertOps = [];

    for (const nm of uniqueUpdated) {
      const bNode = baseWf.nodes.find(x => x.name === nm);
      const cNode = candWf.nodes.find(x => x.name === nm);
      assert(bNode && cNode, 'Node missing for ops: ' + nm);
      const uP = JSON.parse(JSON.stringify(cNode.parameters));
      const rP = JSON.parse(JSON.stringify(bNode.parameters));
      updateOps.push({ type: 'updateNode', nodeId: cNode.id, nodeName: nm, updates: { parameters: uP } });
      revertOps.push({ type: 'updateNode', nodeId: bNode.id, nodeName: nm, updates: { parameters: rP } });
    }

    for (const nd of n2Nodes) {
      updateOps.push({ type: 'addNode', node: nd });
    }
    updateOps.push(
      { type: 'removeConnection', source: 'Dry Failed?', target: 'Panel Tokens', sourceOutput: 'main', sourceIndex: 1, targetInput: 'main', targetIndex: 0 },
      { type: 'addConnection', source: 'Dry Failed?', target: 'Partial Judgments Collect', sourceOutput: 'main', sourceIndex: 1, targetInput: 'main', targetIndex: 0 },
      { type: 'addConnection', source: 'Partial Judgments Collect', target: 'Partial Judgments Any?', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 },
      { type: 'addConnection', source: 'Partial Judgments Any?', target: 'Split Partial Judgments', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 },
      { type: 'addConnection', source: 'Partial Judgments Any?', target: 'Panel Tokens', sourceOutput: 'main', sourceIndex: 1, targetInput: 'main', targetIndex: 0 },
      { type: 'addConnection', source: 'Split Partial Judgments', target: 'Write Partial Judgments', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 },
      { type: 'addConnection', source: 'Write Partial Judgments', target: 'Panel Tokens', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 },
    );

    revertOps.push(
      { type: 'removeConnection', source: 'Write Partial Judgments', target: 'Panel Tokens', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 },
      { type: 'removeConnection', source: 'Split Partial Judgments', target: 'Write Partial Judgments', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 },
      { type: 'removeConnection', source: 'Partial Judgments Any?', target: 'Panel Tokens', sourceOutput: 'main', sourceIndex: 1, targetInput: 'main', targetIndex: 0 },
      { type: 'removeConnection', source: 'Partial Judgments Any?', target: 'Split Partial Judgments', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 },
      { type: 'removeConnection', source: 'Partial Judgments Collect', target: 'Partial Judgments Any?', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 },
      { type: 'removeConnection', source: 'Dry Failed?', target: 'Partial Judgments Collect', sourceOutput: 'main', sourceIndex: 1, targetInput: 'main', targetIndex: 0 },
      { type: 'addConnection', source: 'Dry Failed?', target: 'Panel Tokens', sourceOutput: 'main', sourceIndex: 1, targetInput: 'main', targetIndex: 0 },
    );
    for (const nd of [...n2Nodes].reverse()) {
      revertOps.push({ type: 'removeNode', nodeId: nd.id, nodeName: nd.name });
    }

    const opsPayload = {
      workflowId: candWf.id,
      package: PACKAGE_NAME,
      base_version_id: baseWf.versionId,
      operations: updateOps,
    };
    const revertPayload = {
      workflowId: baseWf.id,
      package: PACKAGE_NAME + ' (REVERT TO ' + baseWf.versionId + ')',
      target_version_id: baseWf.versionId,
      operations: revertOps,
    };
    const opsPath = path.join(args.outDir, 'ops_rev40_main.json');
    const revertPath = path.join(args.outDir, 'revert_rev40_main.json');
    const opsText = JSON.stringify(opsPayload, null, 2) + '\n';
    const revertText = JSON.stringify(revertPayload, null, 2) + '\n';
    fs.writeFileSync(opsPath, opsText, 'utf8');
    fs.writeFileSync(revertPath, revertText, 'utf8');

    const manifest = {
      package: PACKAGE_NAME,
      strictly_offline: true,
      base: {
        path: path.relative(ROOT, args.base).replace(/\\/g, '/'),
        workflow_id: baseWf.id,
        versionId: baseWf.versionId,
        nodes_count: baseWf.nodes.length,
        lib_sha16: C.libSha16(C.splitLib(baseSl).lines),
        map_sha16_engine: C.mapSha16(C.splitLib(baseSl).map, 'engine'),
        bytes: Buffer.byteLength(baseRaw, 'utf8'),
        sha256: sha256(baseRaw),
        md5: md5(baseRaw),
      },
      candidate: {
        path: path.relative(ROOT, candPath).replace(/\\/g, '/'),
        nodes_count: candWf.nodes.length,
        lib_sha16: unpackSummary.lib_sha16,
        map_sha16_engine: unpackSummary.map_sha16_engine,
        bytes: Buffer.byteLength(candText, 'utf8'),
        sha256: sha256(candText),
        md5: md5(candText),
        operations_count: updateOps.length,
      },
      artifacts: {
        patch: { path: path.relative(ROOT, PATCH_FILE).replace(/\\/g, '/'), sha256: sha256(fs.readFileSync(PATCH_FILE, 'utf8')) },
        ops: { path: path.relative(ROOT, opsPath).replace(/\\/g, '/'), bytes: Buffer.byteLength(opsText, 'utf8'), sha256: sha256(opsText), md5: md5(opsText) },
        revert: { path: path.relative(ROOT, revertPath).replace(/\\/g, '/'), bytes: Buffer.byteLength(revertText, 'utf8'), sha256: sha256(revertText), md5: md5(revertText) },
        report: { path: path.relative(ROOT, finalReportPath).replace(/\\/g, '/'), sha256: sha256(fs.readFileSync(finalReportPath, 'utf8')) },
      },
    };
    fs.writeFileSync(path.join(args.outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

    console.log('\n=== REV40 MAIN PACKAGE A BUILT CLEANLY ===');
    console.log(JSON.stringify(manifest, null, 2));
  } finally {
    const rmDir = (p) => { if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true }); };
    [tmpCodePatch, tmpRepacked, tmpRepacked.replace(/\.json$/, '.report.json')].forEach(f => {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    });
    rmDir(path.join(args.outDir, '_tmp_unpacked_rev40'));
    rmDir(path.join(args.outDir, 'unpacked__tmp_repacked_rev40'));
  }
}

main();
