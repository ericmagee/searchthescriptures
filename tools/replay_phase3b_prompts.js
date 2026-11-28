#!/usr/bin/env node
'use strict';
// replay_phase3b_prompts.js — offline replay & verification of Package B (PHASE3B-PROMPTS: 1A + 1B + bidirectional 1C),
// stacked on Package A (candidate/wf_main_phase4_eff_candidate.json + candidate/wf_child_phase4_eff_candidate.json).
// Honors --base, --cand, --base-child, --cand-child, --revert, --patch, --out. Zero live n8n or DB writes.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const C = require('./libcore');
const { unpack } = require('./unpack_lib');

const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const P = {
  base: path.resolve(ROOT, arg('--base', 'candidate/wf_main_phase4_eff_candidate.json')),
  cand: path.resolve(ROOT, arg('--cand', 'candidate/wf_main_phase4_3b_candidate.json')),
  baseChild: path.resolve(ROOT, arg('--base-child', 'candidate/wf_child_phase4_eff_candidate.json')),
  candChild: path.resolve(ROOT, arg('--cand-child', 'candidate/wf_child_phase4_3b_candidate.json')),
  revert: path.resolve(ROOT, arg('--revert', 'candidate/revert_phase3b_prompts.json')),
  patch: path.resolve(ROOT, arg('--patch', 'candidate/patch_phase3b_prompts.json')),
  out: path.resolve(ROOT, arg('--out', 'replay/phase3b_prompts_replay_report')),
};

const IN = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', p), 'utf8'));
const RUNS = ['ODV1-43103-gkg7el4e', 'ODV1-42528-dqwbcshc', 'ODV1-42373-tg0w4edj', 'ODV1-42071-uclot7fi', 'ODV1-41822-nnfywk74'];
const ROUNDS = IN('runs_5_rounds.json'), JUDG = IN('runs_5_judgments.json'), ELOG = IN('runs_5_enforcer_log.json');

const W = {
  base: C.loadWorkflow(fs.readFileSync(P.base, 'utf8')).wf,
  cand: C.loadWorkflow(fs.readFileSync(P.cand, 'utf8')).wf,
  baseChild: C.loadWorkflow(fs.readFileSync(P.baseChild, 'utf8')).wf,
  candChild: C.loadWorkflow(fs.readFileSync(P.candChild, 'utf8')).wf,
};
const LIB = {
  base: C.splitLib(W.base.nodes.find(n => n.name === 'Shared Library').parameters.jsCode),
  cand: C.splitLib(W.cand.nodes.find(n => n.name === 'Shared Library').parameters.jsCode),
};
const rawLibText = v => W[v].nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const code = (v, n) => { const x = W[v].nodes.find(y => y.name === n); if (!x) throw new Error(v + ' lacks node ' + n); return x.parameters.jsCode; };
const R = { files: {}, sections: {}, gates: [], controls: [] };
for (const k of ['base', 'cand', 'baseChild', 'candChild']) R.files[k] = { path: P[k], sha256: C.sha256hex(fs.readFileSync(P[k], 'utf8')) };
const gate = (name, ok, detail) => R.gates.push({ name, ok: !!ok, detail });
const control = (fix, name, ok, detail) => R.controls.push({ fix, name, ok: !!ok, detail });

function mkDollar(map, paramsMap = {}) {
  return name => {
    const p = paramsMap[name] || {};
    if (!(name in map)) {
      const nx = () => { throw new Error("Node '" + name + "' hasn't been executed"); };
      return { isExecuted: false, first: nx, all: nx, params: p };
    }
    const v = map[name]; const items = Array.isArray(v) ? v : [v];
    return { isExecuted: true, first: () => ({ json: items[0] }), all: () => items.map(j => ({ json: j })), params: p };
  };
}
async function runNode(src, map, inputs, paramsMap = {}) {
  const $ = mkDollar(map, paramsMap);
  const inArr = Array.isArray(inputs) ? inputs : [inputs];
  const $input = { first: () => ({ json: inArr[0] }), all: () => inArr.map(j => ({ json: j })) };
  return await new Function('$', '$input', '$execution', 'return (async()=>{\n' + src + '\n})();')(
    $, $input, { id: 'replay', customData: { set() {}, get() { return null; } } }
  );
}
const stripAt = r => { const o = { ...r }; delete o.at; return o; };
const dbStatus = r => r ? (r.cure_status === 'UNCURED' && /RECORD-ONLY/.test(String(r.cure_reason)) ? 'RECORD-ONLY' : r.cure_status) : null;
const romeF = r => ({ gr1: r.challenger_r1, gr2: r.challenger_r2, cr1: r.defender_r1, cr2: r.defender_r2, cr3: r.defender_r3, dr3: r.challenger_r3, cr4: r.defender_r4, dr4: r.challenger_r4 });
const md5Str = s => require('crypto').createHash('md5').update(s, 'utf8').digest('hex');

(async () => {
  const candRawLib = rawLibText('cand');
  const mainParams = { 'Shared Library': { jsCode: candRawLib } };
  const baseParams = { 'Shared Library': { jsCode: rawLibText('base') } };
  const connTarget = (wf, from, br) => {
    const a = wf.connections && wf.connections[from] && wf.connections[from].main && wf.connections[from].main[br];
    return Array.isArray(a) ? a.map(x => x.node) : [];
  };
  const extractRx516b = wf => {
    const n = wf.nodes.find(x => /Judge Enforcer Resend Call openrouter$/.test(x.name));
    return n && n.parameters && n.parameters.jsonBody ? String(n.parameters.jsonBody) : '';
  };
  const RX_516B = /\[THE ROUNDS IN FULL: (\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\]\n\n/;

  // =================================================================================================
  // SECTION 1: Baseline Stack (ASK 445), Unpack/Repack, Revert (jsCode + connections), Rulings 382/383
  // =================================================================================================
  const upMain = unpack(P.cand, null);
  const upChild = unpack(P.candChild, null, { libFrom: P.cand });
  gate('1. Candidate stacked cleanly on Package A (PHASE4-EFFICIENCY: /*MIDX*//*LIDX*/ + 2B stubs) and unpacks V1..V5/V1b ok:true on main & child',
    C.hasIdx(LIB.base.tail) && C.hasIdx(LIB.cand.tail) && upMain.report.ok && upMain.report.checks.V1b_idx_matches_exact_offsets === true && upChild.report.ok && upMain.report.lib_sha16 === upChild.report.lib_from_sha16,
    JSON.stringify({ main: upMain.report.checks, child: upChild.report.checks, main_sha: upMain.report.lib_sha16, child_sha: upChild.report.lib_from_sha16 }));

  const changedNodesMain = W.base.nodes.filter(b => { const c = W.cand.nodes.find(x => x.name === b.name); return !c || JSON.stringify(b) !== JSON.stringify(c); }).map(b => b.name);
  const changedNodesChild = W.baseChild.nodes.filter(b => { const c = W.candChild.nodes.find(x => x.name === b.name); return !c || JSON.stringify(b) !== JSON.stringify(c); }).map(b => b.name);
  const wantNodesMain = ['Shared Library', 'Judge Enforcer Resend Build', 'Alt Judge Enforcer Resend Build'];
  const wantNodesChild = ['R2 Alt Judge Enforcer Resend Build'];
  gate('1. Only target nodes changed (main: Shared Library + 2 Resend Builds; child: R2 Alt Resend Build) and zero new nodes added',
    W.base.nodes.length === W.cand.nodes.length && W.baseChild.nodes.length === W.candChild.nodes.length &&
    changedNodesMain.length === wantNodesMain.length && wantNodesMain.every(n => changedNodesMain.includes(n)) &&
    changedNodesChild.length === wantNodesChild.length && wantNodesChild.every(n => changedNodesChild.includes(n)),
    'mainChanged=' + JSON.stringify(changedNodesMain) + ' childChanged=' + JSON.stringify(changedNodesChild));

  // ASK 445 Byte-for-Byte Revert Check (nodes jsCode + connections!)
  const rev = JSON.parse(fs.readFileSync(P.revert, 'utf8'));
  const applyRev = (wfOrig, revSec, wfBase) => {
    try {
      const w = JSON.parse(JSON.stringify(wfOrig));
      for (const r of (revSec.nodes || [])) {
        const n = w.nodes.find(x => x.name === r.node);
        if (!n || C.sha256hex(n.parameters.jsCode) !== r.cand_sha256) return { ok: false, why: 'cand sha mismatch on ' + r.node };
        n.parameters.jsCode = r.base_jsCode;
      }
      for (const rc of (revSec.connections || [])) {
        const c = w.connections && w.connections[rc.from_node];
        if (!c || C.sha256hex(JSON.stringify(c)) !== rc.cand_sha256) return { ok: false, why: 'conn cand sha mismatch on ' + rc.from_node };
        w.connections[rc.from_node] = JSON.parse(JSON.stringify(rc.base_connection));
      }
      return { ok: JSON.stringify(w) === JSON.stringify(wfBase), nodes: (revSec.nodes || []).length, conns: (revSec.connections || []).length };
    } catch (e) { return { ok: false, why: e.message }; }
  };
  const revM = applyRev(W.cand, rev.main, W.base);
  const revC = applyRev(W.candChild, rev.child, W.baseChild);
  gate('1. ASK 445 revert restores 100% byte-identical workflow objects (jsCode AND connections) for BOTH main and child back to Package A',
    revM.ok && revC.ok, JSON.stringify({ main: revM, child: revC }));

  // Header parameters + zero reasoning edits + Rulings 382/383
  const hdrCount = w => w.nodes.filter(n => n.parameters && n.parameters.headerParameters).length;
  const hdrSame = (w1, w2) => JSON.stringify(w1.nodes.map(n => n.parameters && n.parameters.headerParameters)) === JSON.stringify(w2.nodes.map(n => n.parameters && n.parameters.headerParameters));
  const patchObj = JSON.parse(fs.readFileSync(P.patch, 'utf8'));
  const badGuardText = patchObj.ops.filter(o => /\bDG-?\d|drift guard|drift_guard|Conclusion #|Sight \d|corpus/i.test(String(o.replace || '')));
  const reasoningDiff = W.base.nodes.concat(W.baseChild.nodes).some((b, i) => {
    const c = (i < W.base.nodes.length ? W.cand.nodes : W.candChild.nodes).find(x => x.name === b.name);
    return b.name !== 'Shared Library' && !wantNodesMain.includes(b.name) && !wantNodesChild.includes(b.name) && JSON.stringify(b.parameters) !== JSON.stringify(c && c.parameters);
  });
  gate('1. headerParameters preserved (61/61 main, child unchanged), zero reasoning/param edits, zero DG/corpus/doctrine (Rulings 382/383)',
    hdrCount(W.cand) === 61 && hdrSame(W.base, W.cand) && hdrSame(W.baseChild, W.candChild) && badGuardText.length === 0 && !reasoningDiff,
    'mainHdr=' + hdrCount(W.cand) + ' guardHits=' + badGuardText.length + ' otherParamDiff=' + reasoningDiff);

  const lshaRes = await runNode(code('cand', 'Library Sha (ASK 422a)'), { 'Shared Library': {} }, [{ test: 1 }], mainParams);
  const clcRes = await runNode(code('candChild', 'Library Check (ASK 422a)'), {}, [{ pass: { lib: candRawLib, lib_sha: lshaRes[0].json.__lib422, map_sha: lshaRes[0].json.__map422 } }]);
  gate('1. Child Library Check (ASK 422a) reports same:true against candidate Shared Library SHAs',
    !!(clcRes[0].json.lib422 && clcRes[0].json.lib422.same === true), JSON.stringify(clcRes[0].json.lib422));

  // =================================================================================================
  // SECTION 2: 1A — Symmetric RULE E-ANS Commitment 8 Fact Test + ESR_BASE=9292 (3-way)
  // =================================================================================================
  const A_SENT = "By Commitment 8 (Isaiah 28:10), an answer whose fit rests on a fact that the quoted rows, read together, do not give does not meet the press (one verse read alone does not give a contested fact): when a judge grades an answer MISSES and names a fact the quoted rows do not give, DISAGREE with RIGHT: MEETS only if you quote in your reason the rows in the item that state or give that fact; if the quoted rows do not give that fact, AGREE with RIGHT: MISSES. ";
  {
    const baseSrcs = ['Judge Enforcer Build', 'Alt Judge Enforcer Build', 'R2 Alt Judge Enforcer Build'].map(k => C.rebuild(LIB.base.lines, LIB.base.map[k]));
    const candSrcs = ['Judge Enforcer Build', 'Alt Judge Enforcer Build', 'R2 Alt Judge Enforcer Build'].map(k => C.rebuild(LIB.cand.lines, LIB.cand.map[k]));
    const symOk = !/\b(defender|challenger)\b/i.test(A_SENT);
    const presentAll = candSrcs.every((s, idx) => s.includes(A_SENT) && s.includes('ESR_BASE=9292,') && s.length === baseSrcs[idx].length + 458 && C.compileStubSource(s, '1A:' + idx) == null);
    control('1A', 'P RULE E-ANS Commitment 8 sentence (+458 chars) & ESR_BASE=9292 present identically in all 3 Enforcer Build MAP entries, symmetric across Defender/Challenger, exact +458 delta',
      symOk && presentAll, candSrcs.map((s, i) => (s.length - baseSrcs[i].length) + 'B').join(', '));
  }

  // Runtime test of Judge Enforcer Build, Alt Judge Enforcer Build, R2 Alt Judge Enforcer Build on synthetic + stored 42373
  {
    const r42373 = ROUNDS.find(r => r.run_token === 'ODV1-42373-tg0w4edj');
    const j42373 = JUDG.filter(j => j.run_token === 'ODV1-42373-tg0w4edj');
    const mkJebEnv = (prefix, isChild, r, judges) => {
      const nRes = prefix ? (isChild ? 'R2 Alternate Cure Normalize' : 'Alternate Cure Normalize') : null;
      const mSeat = isChild ? 'R2 Alternate Merge Seat' : 'Alternate Merge Seat';
      const seatKey = isChild ? 'R2 Alt Seated' : 'Alt Seated';
      const baseBody = { model: 'm', messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== [CR1] Matthew 1:19 "not willing to make her a publick example" ===' }] };
      const pb = { run_token: r.run_token, judges: judges.map(j => ({ seat: j.seat, api_model: j.judge_model || 'm', body: baseBody })) };
      const bodies = judges.map(j => ({ payload: { judge_seat: j.seat, verdict_raw: j.verdict_raw } }));
      const pcMap = { bodies, rounds: { CR1: r.defender_r1 || '', DR1: r.challenger_r1 || '', CR2: r.defender_r2 || '', DR2: r.challenger_r2 || '', CR3: r.defender_r3 || '', DR3: r.challenger_r3 || '', CR4: r.defender_r4 || '', DR4: r.challenger_r4 || '' } };
      const m = {
        'Init Seats': { run_token: r.run_token },
        'Resolve Seats': { enforcer: { api_model: 'deepseek/deepseek-v3.2', max_tokens: 16000 } },
        'Panel Build': pb,
        'Panel Cure Check': pcMap,
        'Panel Payloads': pcMap,
        'Panel Cure Normalize 1': pcMap,
        'Panel Cure Normalize 2': pcMap,
        'Panel Cure Normalize 3': pcMap,
      };
      if (prefix) {
        m[seatKey] = { ...pb, bodies };
        m[mSeat] = { enforcer_log: [] };
        m[nRes] = { cure: pcMap };
      }
      if (isChild) m['Alternate Pass In'] = { pass: { lib: candRawLib, run_token: r.run_token } };
      return m;
    };
    const envMain = mkJebEnv('', false, r42373, j42373.slice(0, 3));
    const ob = await runNode(code('base', 'Judge Enforcer Build'), envMain, {}, baseParams);
    const oc = await runNode(code('cand', 'Judge Enforcer Build'), envMain, {}, mainParams);
    const oa = await runNode(code('cand', 'Alt Judge Enforcer Build'), mkJebEnv('Alt ', false, r42373, j42373.slice(0, 1)), {}, mainParams);
    const or2 = await runNode(code('candChild', 'R2 Alt Judge Enforcer Build'), mkJebEnv('R2 Alt ', true, r42373, j42373.slice(0, 1)), {}, {});
    const skipOut = await runNode(code('cand', 'Judge Enforcer Build'), mkJebEnv('', false, r42373, []), {}, mainParams);
    const deltaOk = !oc[0].json.je_skip && oc.length === ob.length && oc.every((x, i) => {
      const bu = ob[i].json.body.messages[1].content, cu = x.json.body.messages[1].content;
      return JSON.stringify(x.json.ids) === JSON.stringify(ob[i].json.ids) &&
        x.json.rounds516 === ob[i].json.rounds516 &&
        (i === 0 ? cu.length - bu.length === 458 || cu.includes(A_SENT) : true) &&
        cu.replace(A_SENT, '') === bu;
    });
    control('1A', 'P Runtime 42373 parity + Alt/R2 Alt execution + empty skip: +458 chars RULE E-ANS only, identical batching/ids/rounds516, empty->je_skip:true',
      deltaOk && !oa[0].json.je_skip && oa[0].json.body.messages[1].content.includes(A_SENT) &&
      !or2[0].json.je_skip && or2[0].json.body.messages[1].content.includes(A_SENT) &&
      skipOut[0].json.je_skip === true,
      'panelCalls=' + oc.length + ' altLen=' + (oa[0].json.body.messages[1].content.length) + ' r2Len=' + (or2[0].json.body.messages[1].content.length));
  }

  // =================================================================================================
  // SECTION 3: 1B — Reread Build Prompt Hygiene (3-way: Reread Build, Alt, child R2 Alt)
  // =================================================================================================
  {
    const mkRereadVariant = async (label, wfKey, nodeName, sbRecNode, jebNode, isChild) => {
      const roundsTxt = "THE ROUNDS IN FULL (pkgREC, ASK 516; taken by the system from the debate record, not from any judge's text; every row here counts as given to you for every item in this call):\n[CR1]\nMatthew 1:19 \"not willing to make her a publick example\"\n\n";
      const ph = '[THE ROUNDS IN FULL: ' + roundsTxt.length + ' characters, md5 ' + md5Str(roundsTxt).slice(0, 8) + '; the same in every call of this run]\n\n';
      const pad = 'X '.repeat(14500);
      const pts0 = "THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\n" +
        "- for B1.1, C1.1 (D1 vs C1, the judge's own P7): DEFENDER: \"just man\" ([L1]) vs CHALLENGER: \"example\" ([L1]) AT ISSUE: \"P7 claim\"\n" +
        "- for K9.1 (D9 vs C9, the judge's own P2): DEFENDER: \"stale\" ([L1]) vs CHALLENGER: \"noise\" ([L1]) AT ISSUE: \"P2 noise from call 0\"\n\n";
      const pts1 = "THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\n" +
        "- for C2.1 (D2 vs C2, the judge's own P9): DEFENDER: \"law\" ([L1]) vs CHALLENGER: \"grace\" ([L1]) AT ISSUE: \"P9 claim from call 1\"\n\n";
      const sys = 'SYS';
      const rules = 'RULES E-ANS\n\n' + ph;
      const jb = [
        {
          je_skip: false, run_token: 'SYN-1B',
          ids: [
            { id: 'B1.1', seat: 'sonnet', rule: 'E-ANS', item: 'ANS Mt 1:19 [CR1]', flagged_line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS' },
            { id: 'C1.1', seat: 'gemini', rule: 'E-HOLD', item: 'COL D1 vs C1', flagged_line: 'D1 vs C1 (Mt 1:19): STANDS' },
          ],
          body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: sys }, { role: 'user', content: rules + pts0 + 'ITEM B1 (E-ANS)\nBODY: ' + pad + '\nREPLY LINE DUE: B1.1\n\nITEM C1 (E-HOLD)\nBODY: one line\nREPLY LINES DUE FOR THIS ITEM: C1.1, C1.2 (ignore)' }] }
        },
        {
          je_skip: false, run_token: 'SYN-1B',
          ids: [{ id: 'C2.1', seat: 'sonnet', rule: 'E-HOLD', item: 'COL D2 vs C2', flagged_line: 'D2 vs C2 (Mt 1:20): STANDS' }],
          body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: sys }, { role: 'user', content: rules + pts1 + 'ITEM C2 (E-HOLD)\nBODY: ' + pad + '\nREPLY LINE DUE: C2.1' }] }
        }
      ];
      // Case A: Split calls — C2.1 in call 1 (needs P9 only, NOT P7 or P2), B1.1 in call 2 (needs P7 only, NOT P2 or P9)
      const sbSplit = {
        run_token: 'SYN-1B',
        sb_items: [
          { seat: 'sonnet', sid: 'S1', rule: 'E-HOLD', item: 'COL D2 vs C2', line: 'D2 vs C2 (Mt 1:20): STANDS', ans: 'CHANGE', to: 'D2 vs C2 (Mt 1:20): BROKEN -- new', reason: '(right: BROKEN): first reading defect on P9' },
          { seat: 'sonnet', sid: 'S2', rule: 'E-ANS', item: 'ANS Mt 1:19 [CR1]', line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS', ans: 'CHANGE', to: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MISSES', reason: '(right: MISSES): first reading defect on B1' },
        ]
      };
      const env = { [sbRecNode]: sbSplit, [jebNode]: jb };
      if (isChild) env['Alternate Pass In'] = { pass: { lib: candRawLib } };
      const splitRes = await runNode(code(wfKey, nodeName), env, {}, isChild ? {} : mainParams);
      const u1 = splitRes.length === 2 ? splitRes[0].json.body.messages[1].content : '';
      const u2 = splitRes.length === 2 ? splitRes[1].json.body.messages[1].content : '';
      const call1Ok = splitRes.length === 2 &&
        u1.includes('checking whether the replaced line cures the defect named in the first reading') &&
        u1.includes("THE FIRST READING OF C2.1 (sent to the judge at the send-back):\n(right: BROKEN): first reading defect on P9") &&
        u1.includes('THE JUDGES\' OWN POINTS AT ISSUE ENTRIES') &&
        u1.includes('the judge\'s own P9') && !u1.includes('P7') && !u1.includes('P2') &&
        !u1.includes('REPLY LINES DUE FOR THIS ITEM:') &&
        RX_516B.test(u1) && u1.match(RX_516B)[2] === md5Str(roundsTxt).slice(0, 8);
      const call2Ok = splitRes.length === 2 &&
        u2.includes('THE JUDGES\' OWN POINTS AT ISSUE ENTRIES') &&
        u2.includes('- for B1.1 (D1 vs C1, the judge\'s own P7):') && !u2.includes('P9') && !u2.includes('P2') && !u2.includes('C1.1') &&
        u2.includes("THE FIRST READING OF B1.1 (sent to the judge at the send-back):\n(right: MISSES): first reading defect on B1") &&
        RX_516B.test(u2);

      // Case B: Combined dedup + null/empty x.reason + zero POINTS AT ISSUE in JB
      const jbDedup = [{
        je_skip: false, run_token: 'SYN-DEDUP',
        ids: [
          { id: 'B1.1', seat: 'sonnet', rule: 'E-HOLD', item: 'COL1', flagged_line: 'D1 vs C1 (a)' },
          { id: 'C1.1', seat: 'gemini', rule: 'E-HOLD', item: 'COL2', flagged_line: 'D1 vs C1 (b)' },
        ],
        body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: sys }, { role: 'user', content: rules + pts0.replace(/- for K9\.1[\s\S]*?\n\n/, '\n\n') + 'ITEM B1 (E-HOLD)\nX\nREPLY LINE DUE: B1.1\n\nITEM C1 (E-HOLD)\nY\nREPLY LINE DUE: C1.1' }] }
      }];
      const sbDedup = {
        run_token: 'SYN-DEDUP',
        sb_items: [
          { seat: 'sonnet', sid: 'S1', rule: 'E-HOLD', item: 'COL1', line: 'D1 vs C1 (a)', ans: 'CHANGE', to: 'D1 vs C1: BROKEN', reason: '(right: BROKEN): r1' },
          { seat: 'gemini', sid: 'S2', rule: 'E-HOLD', item: 'COL2', line: 'D1 vs C1 (b)', ans: 'CHANGE', to: 'D1 vs C1: UNDERDETERMINED', reason: '(right: BROKEN): r2' },
        ]
      };
      const envD = { [sbRecNode]: sbDedup, [jebNode]: jbDedup };
      if (isChild) envD['Alternate Pass In'] = { pass: { lib: candRawLib } };
      const dedupRes = await runNode(code(wfKey, nodeName), envD, {}, isChild ? {} : mainParams);
      const uD = dedupRes[0] ? dedupRes[0].json.body.messages[1].content : '';
      const dedupOk = dedupRes.length === 1 &&
        (uD.match(/- for B1\.1, C1\.1 \(D1 vs C1, the judge's own P7\):/g) || []).length === 1 &&
        uD.includes('THE FIRST READING OF B1.1 (sent to the judge at the send-back):\n(right: BROKEN): r1') &&
        uD.includes('THE FIRST READING OF C1.1 (sent to the judge at the send-back):\n(right: BROKEN): r2') &&
        RX_516B.test(uD);

      // Case C: Zero POINTS AT ISSUE in JB + NULL/empty x.reason guard on LIB[3923] -> PS === '' and RX_516B still holds cleanly
      const jbNoPi = [{
        je_skip: false, run_token: 'SYN-NOPI',
        ids: [{ id: 'B1.1', seat: 'sonnet', rule: 'E-ANS', item: 'ANS Mt 1:19', flagged_line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS' }],
        body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: sys }, { role: 'user', content: rules + 'ITEM B1 (E-ANS)\nBODY\nREPLY LINE DUE: B1.1' }] }
      }];
      const sbNoPi = { run_token: 'SYN-NOPI', sb_items: [{ seat: 'sonnet', sid: 'S1', rule: 'E-ANS', item: 'ANS Mt 1:19', line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS', ans: 'CHANGE', to: 'NEW', reason: '(right: MISSES)' }] };
      const envN = { [sbRecNode]: sbNoPi, [jebNode]: jbNoPi };
      if (isChild) envN['Alternate Pass In'] = { pass: { lib: candRawLib } };
      const noPiRes = await runNode(code(wfKey, nodeName), envN, {}, isChild ? {} : mainParams);
      const uN = noPiRes[0] ? noPiRes[0].json.body.messages[1].content : '';
      const l3923 = LIB.cand.lines[3923] || '';
      const nullReasonSafe = l3923.includes("String(x.reason==null?'':x.reason).trim()") &&
        ['', null, undefined, '   '].every(v => {
          const fn = new Function('x', 'y', 'blk', l3923 + '\nreturn text;');
          return !fn({ reason: v, to: 'NEW' }, { id: 'B1.1' }, 'ITEM B1\nBODY').includes('THE FIRST READING');
        });
      const noPiOk = noPiRes.length === 1 && !uN.includes('POINTS AT ISSUE') && RX_516B.test(uN) && uN.includes(ph + 'SECOND READING.') && nullReasonSafe;

      return { ok: call1Ok && call2Ok && dedupOk && noPiOk, detail: label + ':split(' + call1Ok + ',' + call2Ok + '),dedup(' + dedupOk + '),noPi(' + noPiOk + ')' };
    };

    const r1 = await mkRereadVariant('Panel', 'cand', 'Reread Build', 'Send Back Record', 'Judge Enforcer Build', false);
    const r2 = await mkRereadVariant('Alt', 'cand', 'Alt Reread Build', 'Alt Send Back Record', 'Alt Judge Enforcer Build', false);
    const r3 = await mkRereadVariant('R2Alt', 'candChild', 'R2 Alt Reread Build', 'R2 Alt Send Back Record', 'R2 Alt Judge Enforcer Build', true);
    control('1B', 'P Reread Build prompt hygiene across ALL 3 paths (strip JB[0] POINTS, attach per-call matched deduped POINTS, show THE FIRST READING, HEAD cure wording, null/zero-POINTS safe, ASK 516b intact)',
      r1.ok && r2.ok && r3.ok, [r1.detail, r2.detail, r3.detail].join(' | '));
  }

  // =================================================================================================
  // SECTION 4: 1C — Bidirectional Two-Sample Check on E-ANS MISSES <-> MEETS (pkgES2)
  // =================================================================================================
  // 4.1 Connections, ASK 456 Read-Line Gate, ASK 516b Regex & Payload Gate across all 3 paths
  {
    const cMain0 = connTarget(W.cand, 'Judge Enforcer Retry Needed?', 1);
    const cAlt0 = connTarget(W.cand, 'Alt Judge Enforcer Retry Needed?', 1);
    const cR20 = connTarget(W.candChild, 'R2 Alt Judge Enforcer Retry Needed?', 1);
    const ask456Names = [
      ['cand', 'Judge Enforcer Resend Build', ['Judge Enforcer Build', 'Judge Enforcer Call openrouter', 'Judge Enforcer Retry Build', 'Judge Enforcer Retry Call openrouter']],
      ['cand', 'Alt Judge Enforcer Resend Build', ['Alt Judge Enforcer Build', 'Alt Judge Enforcer Call openrouter', 'Alt Judge Enforcer Retry Build', 'Alt Judge Enforcer Retry Call openrouter']],
      ['candChild', 'R2 Alt Judge Enforcer Resend Build', ['R2 Alt Judge Enforcer Build', 'R2 Alt Judge Enforcer Call openrouter', 'R2 Alt Judge Enforcer Retry Build', 'R2 Alt Judge Enforcer Retry Call openrouter']],
    ];
    let a456 = true;
    for (const [vk, nn, reqs] of ask456Names) {
      const l0 = code(vk, nn).split('\n')[0];
      const dec = new Set([...l0.matchAll(/\$\("([^"]+)"\)/g)].map(m => m[1]));
      const used = new Set([...code(vk, nn).matchAll(/\$\(['"]([^'"]+)['"]\)/g)].map(m => m[1]));
      if ([...used].some(u => !dec.has(u)) || !reqs.every(r => dec.has(r))) a456 = false;
    }
    const rxBodiesOk = extractRx516b(W.cand).includes("Judge Enforcer Build').first().json.rounds516") &&
      extractRx516b(W.candChild).includes("R2 Alt Judge Enforcer Build').first().json.rounds516");
    gate('1C. Wiring (Retry Needed?[1] -> Resend Build), ASK 456 Read-Line Gate, & ASK 516b Resend Call jsonBody valid across panel, Alt, and child R2 Alt',
      cMain0[0] === 'Judge Enforcer Resend Build' && cAlt0[0] === 'Alt Judge Enforcer Resend Build' && cR20[0] === 'R2 Alt Judge Enforcer Resend Build' && a456 && rxBodiesOk,
      JSON.stringify({ main: cMain0, alt: cAlt0, r2: cR20, ask456: a456, rx516b: rxBodiesOk }));
  }

  // 4.2 Quantified 5-run bidirectional E-ANS audit (101 DISAGREE lines: 51 MEETS->MISSES + 50 MISSES/FAILS->MEETS)
  {
    const audit5 = [];
    let totDis = 0, totTrig = 0, totMM = 0, totFM = 0, totCalls = 0, totBlocks = 0, totChars = 0;
    const roundsTxt = "THE ROUNDS IN FULL (pkgREC, ASK 516; taken by the system from the debate record, not from any judge's text; every row here counts as given to you for every item in this call):\n[CR1]\nMt 1:19\n\n";
    const ph = '[THE ROUNDS IN FULL: ' + roundsTxt.length + ' characters, md5 ' + md5Str(roundsTxt).slice(0, 8) + '; the same in every call of this run]\n\n';
    for (const run of RUNS) {
      const eansAll = ELOG.filter(x => x.run_token === run && x.kind === 'enforcer_check' && x.rule === 'E-ANS');
      const eansDis = eansAll.filter(x => /^ENFORCER DISAGREE\b/.test(String(x.cure_reason || '')));
      const nonEans = ELOG.filter(x => x.run_token === run && x.kind === 'enforcer_check' && (x.rule === 'E-COL' || x.rule === 'E-HOLD')).slice(0, 3);
      // Group E-ANS rows by item/verse to mimic multi-judge ITEM B<n> blocks + throw in E-ANS AGREE, same-dir DISAGREE, and non-E-ANS decoys
      const byVerse = new Map();
      eansAll.forEach((x, idx) => {
        const vk = String(x.item || idx).split(' [')[0];
        if (!byVerse.has(vk)) byVerse.set(vk, []);
        byVerse.get(vk).push(x);
      });
      const ids = []; const blkTxts = []; const replyLines = [];
      let bn = 0;
      for (const [vk, arr] of byVerse) {
        bn++; const bKey = 'B' + bn;
        const subIds = arr.map((r, j) => {
          const id = bKey + '.' + (j + 1);
          const gm = String(r.flagged_line || '').match(/--\s*(MEETS|MISSES|FAILS)\b/i);
          const grade = gm ? gm[1].toUpperCase() : 'MEETS';
          const rm = String(r.cure_reason || '').match(/^ENFORCER (AGREE|DISAGREE)(?: \(right: (MEETS|MISSES)\))?: ([\s\S]*)/);
          if (rm) {
            const v = rm[1].toUpperCase(), right = rm[2] ? rm[2].toUpperCase() : grade;
            replyLines.push('ENFORCER: ' + id + ' (' + r.seat + ') -- ' + v + (right ? ' -- RIGHT: ' + right : '') + ' -- stored reason');
          } else {
            replyLines.push('ENFORCER: ' + id + ' -- AGREE -- stored');
          }
          return { id, rule: 'E-ANS', seat: r.seat, grade, item: r.item, flagged_line: r.flagged_line, response_line: r.response_line };
        });
        ids.push(...subIds);
        blkTxts.push('ITEM ' + bKey + ' (E-ANS, ' + vk + ')\nTHE ANSWER IN FULL:\nMt 1:19\n' +
          subIds.map(y => y.id + ' (' + y.seat + '): ' + y.flagged_line).join('\n') +
          (subIds.length > 1 ? '\nREPLY LINES DUE FOR THIS ITEM: ' + subIds.map(y => y.id).join(', ') + ' (one ENFORCER line for each; the ITEM id alone is not a label)' : '\nREPLY LINE DUE FOR THIS ITEM: ' + subIds[0].id));
      }
      // Inject explicit decoys: non-E-ANS DISAGREE (H1.1) and same-direction E-ANS DISAGREE (B999.1: MEETS->RIGHT:MEETS, B998.1: MISSES->RIGHT:MISSES)
      ids.push({ id: 'H1.1', rule: 'E-HOLD', seat: 'sonnet', grade: 'STANDS', item: 'D1 vs C1', flagged_line: 'D1 vs C1: STANDS' });
      replyLines.push('ENFORCER: H1.1 -- DISAGREE -- RIGHT: BROKEN -- decoy H1');
      blkTxts.push('ITEM H1 (E-HOLD)\nD1 vs C1\nREPLY LINE DUE: H1.1');
      ids.push({ id: 'B998.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MISSES', item: 'DECOY1', flagged_line: 'DECOY1 -- MISSES' });
      replyLines.push('ENFORCER: B998.1 -- DISAGREE -- RIGHT: MISSES -- same-dir decoy');
      blkTxts.push('ITEM B998 (E-ANS)\nDECOY1\nREPLY LINE DUE: B998.1');
      ids.push({ id: 'B999.1', rule: 'E-ANS', seat: 'gemini', grade: 'MEETS', item: 'DECOY2', flagged_line: 'DECOY2 -- MEETS' });
      replyLines.push('ENFORCER: B999.1 -- DISAGREE -- RIGHT: MEETS -- same-dir decoy');
      blkTxts.push('ITEM B999 (E-ANS)\nDECOY2\nREPLY LINE DUE: B999.1');
      for (const nx of nonEans) {
        const kid = nx.rule === 'E-COL' ? 'K901.1' : 'H901.1';
        ids.push({ id: kid, rule: nx.rule, seat: nx.seat, grade: 'STANDS', item: nx.item, flagged_line: nx.flagged_line });
        replyLines.push('ENFORCER: ' + kid + ' -- DISAGREE -- RIGHT: BROKEN -- non-EANS');
        blkTxts.push('ITEM ' + kid.split('.')[0] + ' (' + nx.rule + ')\nX\nREPLY LINE DUE: ' + kid);
      }

      const hdrPts = "\n\nTHE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515): - for H1.1 (D1 vs C1, the judge's own P1): test";
      const jeb = [{ je_skip: false, run_token: run, model: 'deepseek/deepseek-v3.2', ids, body: { model: 'deepseek/deepseek-v3.2', max_tokens: 16000, messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'RULES\n\n' + ph + hdrPts + '\n\n' + blkTxts.join('\n\n') }] } }];
      const jec = [{ choices: [{ message: { content: replyLines.join('\n') } }] }];
      const env = { 'Judge Enforcer Build': jeb, 'Judge Enforcer Call openrouter': jec, 'Judge Enforcer Retry Build': [{ esr_retry: false }] };
      const out = await runNode(code('cand', 'Judge Enforcer Resend Build'), env, {});
      const s2Calls = out.filter(o => o.json && o.json.ers_s2 === true);
      const s2Ids = s2Calls.flatMap(o => o.json.ids || []);
      const mm = s2Ids.filter(x => String(x.grade).toUpperCase() === 'MEETS').length;
      const fm = s2Ids.filter(x => /MISSES|FAILS/i.test(String(x.grade))).length;
      const blks = new Set(s2Ids.map(x => String(x.id).split('.')[0])).size;
      const chars = s2Calls.reduce((a, o) => a + String(o.json.body.messages[1].content || '').length, 0);
      const noDecoys = s2Ids.every(x => x.rule === 'E-ANS' && !/^B99[89]/.test(x.id)) && s2Calls.every(o => !o.json.body.messages[1].content.includes('POINTS AT ISSUE') && RX_516B.test(o.json.body.messages[1].content));
      totDis += eansDis.length; totTrig += s2Ids.length; totMM += mm; totFM += fm; totCalls += s2Calls.length; totBlocks += blks; totChars += chars;
      audit5.push({ run, eans_disagree_db: eansDis.length, s2_triggered: s2Ids.length, meets_to_misses: mm, misses_fails_to_meets: fm, unique_blocks: blks, s2_calls: s2Calls.length, s2_chars: chars, no_decoys_and_516b: noDecoys });
    }
    R.sections.audit_1C_5runs = { runs: audit5, totals: { eans_disagree_db: totDis, s2_triggered: totTrig, meets_to_misses: totMM, misses_fails_to_meets: totFM, unique_blocks: totBlocks, s2_calls: totCalls, s2_chars: totChars } };
    control('1C', 'P 5-run bidirectional E-ANS audit matches #44 exactly (101 DISAGREEs = 51 MEETS->MISSES + 50 MISSES/FAILS->MEETS; 0 decoys/non-E-ANS triggered; ASK 516b valid)',
      totDis === 101 && totTrig === 101 && totMM === 51 && totFM === 50 && audit5.every(a => a.no_decoys_and_516b && a.eans_disagree_db === a.s2_triggered),
      JSON.stringify(R.sections.audit_1C_5runs.totals));
  }

  // 4.3 Full 3-way State Machine Controls (panel, Alt, child R2 Alt): Skip, Bidirectional Confirm, Bidirectional Hold, Retry Coexistence, Failures/Fail-Safe
  {
    const paths = [
      { key: 'panel', wfKey: 'cand', prefix: '', seatedNode: 'Enforcer Record', sbBuild: 'Send Back Build', isChild: false },
      { key: 'alt', wfKey: 'cand', prefix: 'Alt ', seatedNode: 'Alt Seated', sbBuild: 'Alt Send Back Build', isChild: false },
      { key: 'r2', wfKey: 'candChild', prefix: 'R2 Alt ', seatedNode: 'R2 Alt Seated', sbBuild: 'R2 Alt Send Back Build', isChild: true },
    ];
    let allPathsOk = true;
    const pathDetails = [];

    for (const p of paths) {
      const jeBuildNode = p.prefix + 'Judge Enforcer Build';
      const jeCallNode = p.prefix + 'Judge Enforcer Call openrouter';
      const rtBuildNode = p.prefix + 'Judge Enforcer Retry Build';
      const rtCallNode = p.prefix + 'Judge Enforcer Retry Call openrouter';
      const rsBuildNode = p.prefix + 'Judge Enforcer Resend Build';
      const rsCallNode = p.prefix + 'Judge Enforcer Resend Call openrouter';
      const jeRecNode = p.prefix + 'Judge Enforcer Record';
      const seatRole = p.prefix ? 'alternate' : 'panel';
      const params = p.isChild ? {} : mainParams;

      const roundsTxt = "THE ROUNDS IN FULL (pkgREC, ASK 516; taken by the system from the debate record, not from any judge's text; every row here counts as given to you for every item in this call):\n[CR1]\nMt 1:19\n\n";
      const ph = '[THE ROUNDS IN FULL: ' + roundsTxt.length + ' characters, md5 ' + md5Str(roundsTxt).slice(0, 8) + '; the same in every call of this run]\n\n';
      const mkSeated = (ids) => {
        const judges = [...new Set(ids.map(x => x.seat))].map(seat => ({
          seat, fam: 'openrouter', api_model: 'm',
          body: { model: 'm', messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== [CR1] Mt 1:19 ===' }] }
        }));
        const bodies = judges.map(j => ({
          payload: { judge_seat: j.seat, verdict_raw: 'CONTRADICTIONS: NONE FOUND.' }
        }));
        return {
          [p.seatedNode]: { run_token: 'SYN-1C', judges, bodies, enf421_rows: [], ...(p.isChild ? {} : { alt_seats: judges }) },
          ...(p.prefix ? {} : {
            'Panel Build': { run_token: 'SYN-1C', judges },
            'Panel Cure Check': { bodies },
            'Enforcer Record': { run_token: 'SYN-1C', enf421_rows: [] },
          }),
          ...(p.isChild ? { 'Alternate Pass In': { pass: { lib: candRawLib, run_token: 'SYN-1C' } } } : {}),
        };
      };

      const runPipe = async ({ B, R0, RB = [{ esr_retry: false }], RR = null, S2R = null, runRetry = false }) => {
        const envResend = {
          [jeBuildNode]: B, [jeCallNode]: R0, [rtBuildNode]: RB,
          ...(runRetry && RR ? { [rtCallNode]: RR } : {}),
        };
        const rsOut = await runNode(code(p.wfKey, rsBuildNode), envResend, {});
        const rsJsons = rsOut.map(x => x.json);
        const s2Items = rsJsons.filter(x => x.ers_resend === true);
        const envRec = {
          ...mkSeated(B.flatMap(b => b.ids || [])),
          [jeBuildNode]: B, [jeCallNode]: R0, [rtBuildNode]: RB,
          ...(runRetry && RR ? { [rtCallNode]: RR } : {}),
          [rsBuildNode]: rsJsons,
          ...(s2Items.length && S2R ? { [rsCallNode]: S2R } : {}),
        };
        const recOut = (await runNode(code(p.wfKey, jeRecNode), envRec, R0, params))[0].json;
        const sbOut = await runNode(code(p.wfKey, p.sbBuild), envRec, recOut, params);
        return { rsJsons, recOut, sbOut: sbOut.map(x => x.json) };
      };

      // Subtest (a): Skip path (AGREE on E-ANS, retry not executed)
      const mkB = (items, extraIds = []) => [{
        je_skip: false, run_token: 'SYN-1C', model: 'deepseek/deepseek-v3.2',
        ids: items.concat(extraIds),
        body: {
          model: 'deepseek/deepseek-v3.2', max_tokens: 16000,
          messages: [{ role: 'system', content: 'SYS' }, {
            role: 'user',
            content: 'RULES\n\n' + ph + items.map((x, idx) => 'ITEM B' + (idx + 1) + ' (E-ANS)\nMt 1:19\nREPLY LINE DUE: ' + x.id).join('\n\n')
          }]
        }
      }];
      const itemMM1 = { id: 'B1.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MEETS', item: 'ANSWER CHECK Mt 1:19 [CR1]', flagged_line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS -- w', response_line: 'MEETS -- w' };
      const itemFM2 = { id: 'B2.1', rule: 'E-ANS', seat: 'gemini', grade: 'FAILS', item: 'ANSWER CHECK Mt 1:20 [DR1]', flagged_line: 'ANSWER CHECK: Mt 1:20 -- [DR1] -- FAILS -- w', response_line: 'FAILS -- w' };

      const skipRes = await runPipe({
        B: mkB([itemMM1]),
        R0: [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- AGREE -- RIGHT: MEETS -- fits' } }] }]
      });
      const skipEs2 = skipRes.recOut.enf428 && skipRes.recOut.enf428.es2;
      const okSkip = skipRes.rsJsons.length === 1 && skipRes.rsJsons[0].ers_resend === false && !!(skipEs2 && skipEs2.calls === 0);

      // Subtest (b): Bidirectional Confirmation (MEETS->MISSES confirmed AND FAILS->MEETS confirmed) + shared-block grouping
      const shared1 = { id: 'B1.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MEETS', item: 'ANSWER CHECK Mt 1:19 [CR1]', flagged_line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS -- one', response_line: 'MEETS -- one' };
      const shared2 = { id: 'B1.2', rule: 'E-ANS', seat: 'gemini', grade: 'FAILS', item: 'ANSWER CHECK Mt 1:19 [CR1]', flagged_line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- FAILS -- two', response_line: 'FAILS -- two' };
      const Bshared = [{
        je_skip: false, run_token: 'SYN-1C', model: 'm', ids: [shared1, shared2],
        body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'RULES\n\n' + ph + 'ITEM B1 (E-ANS)\nTHE ANSWER IN FULL\nREPLY LINES DUE FOR THIS ITEM: B1.1, B1.2 (ignore)' }] }
      }];
      const confRes = await runPipe({
        B: Bshared,
        R0: [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- sample1 misses\nENFORCER: B1.2 -- DISAGREE -- RIGHT: MEETS -- sample1 meets' } }] }],
        S2R: [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- sample2 confirms misses\nENFORCER: B1.2 -- DISAGREE -- RIGHT: MEETS -- sample2 confirms meets' } }] }]
      });
      const rB11 = confRes.recOut.enf428_rows.find(r => r.seat === 'sonnet');
      const rB12 = confRes.recOut.enf428_rows.find(r => r.seat === 'gemini');
      const cEs2 = confRes.recOut.enf428 && confRes.recOut.enf428.es2;
      const okConf = !!(confRes.rsJsons.filter(x => x.ers_s2).length === 1 &&
        confRes.rsJsons[0].body.messages[1].content.includes('REPLY LINES DUE FOR THIS ITEM: B1.1, B1.2') &&
        RX_516B.test(confRes.rsJsons[0].body.messages[1].content) &&
        cEs2 && cEs2.asked === 2 && cEs2.confirmed === 2 && cEs2.held === 0 &&
        rB11 && /^ENFORCER DISAGREE \(right: MISSES\)/.test(rB11.cure_reason) && /pkgES2 second sample confirmed DISAGREE \(right: MISSES\)/.test(rB11.cure_reason) &&
        rB12 && /^ENFORCER DISAGREE \(right: MEETS\)/.test(rB12.cure_reason) && /pkgES2 second sample confirmed DISAGREE \(right: MEETS\)/.test(rB12.cure_reason) &&
        confRes.sbOut.filter(s => !s.sb_skip).reduce((a, s) => a + s.items.length, 0) === 2 &&
        rB11.seat_role === seatRole);

      // Subtest (c): Bidirectional Flip-to-Hold (MEETS->MISSES vs AGREE/MEETS, MISSES/FAILS->MEETS vs AGREE/MISSES -> 0 send-backs, RECORD-ONLY)
      const h1 = { id: 'B1.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MEETS', item: 'I1', flagged_line: 'L1 -- MEETS', response_line: 'MEETS' };
      const h2 = { id: 'B2.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MEETS', item: 'I2', flagged_line: 'L2 -- MEETS', response_line: 'MEETS' };
      const h3 = { id: 'B3.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MISSES', item: 'I3', flagged_line: 'L3 -- MISSES', response_line: 'MISSES' };
      const h4 = { id: 'B4.1', rule: 'E-ANS', seat: 'sonnet', grade: 'FAILS', item: 'I4', flagged_line: 'L4 -- FAILS', response_line: 'FAILS' };
      const holdRes = await runPipe({
        B: mkB([h1, h2, h3, h4]),
        R0: [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- s1\nENFORCER: B2.1 -- DISAGREE -- RIGHT: MISSES -- s1\nENFORCER: B3.1 -- DISAGREE -- RIGHT: MEETS -- s1\nENFORCER: B4.1 -- DISAGREE -- RIGHT: MEETS -- s1' } }] }],
        S2R: [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- AGREE -- RIGHT: MEETS -- s2 flipped\nENFORCER: B2.1 -- DISAGREE -- RIGHT: MEETS -- s2 flipped\nENFORCER: B3.1 -- AGREE -- RIGHT: MISSES -- s2 flipped\nENFORCER: B4.1 -- DISAGREE -- RIGHT: MISSES -- s2 flipped' } }] }]
      });
      const hEs2 = holdRes.recOut.enf428 && holdRes.recOut.enf428.es2;
      const okHold = !!(hEs2 && hEs2.asked === 4 && hEs2.held === 4 && hEs2.confirmed === 0 &&
        holdRes.recOut.enf428_rows.every(r => r.cure_status === null && /^ENFORCER HELD \(pkgES2, RECORD-ONLY, not sent: second sample read /.test(r.cure_reason)) &&
        holdRes.sbOut.length === 1 && holdRes.sbOut[0].sb_skip === true);

      // Subtest (d): Retry Branch Coexistence (half 0 failed + retry-resent alongside ers_s2 on half 1)
      const half0 = { id: 'B1.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MEETS', item: 'I1', flagged_line: 'L1 -- MEETS', response_line: 'MEETS' };
      const half1 = { id: 'B2.1', rule: 'E-ANS', seat: 'gemini', grade: 'MISSES', item: 'I2', flagged_line: 'L2 -- MISSES', response_line: 'MISSES' };
      const b0 = mkB([half0])[0];
      const b1 = { ...mkB([half1])[0], body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'RULES\n\n' + ph + 'ITEM B2 (E-ANS)\nMt 1:20\nREPLY LINE DUE: B2.1' }] } };
      const retryCo = await runPipe({
        B: [{ je_skip: false, run_token: 'SYN-1C', model: 'm', ids: [half0, half1], body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'RULES\n\n' + ph + 'ITEM B1 (E-ANS)\nMt 1:19\nREPLY LINE DUE: B1.1\n\nITEM B2 (E-ANS)\nMt 1:20\nREPLY LINE DUE: B2.1' }] } }],
        R0: [{ choices: [{ finish_reason: 'length', message: { content: '' } }] }],
        RB: [
          { esr_retry: true, esr_of: 0, esr_half: 1, ids: [half0], body: b0.body, model: 'm', run_token: 'SYN-1C' },
          { esr_retry: true, esr_of: 0, esr_half: 2, ids: [half1], body: b1.body, model: 'm', run_token: 'SYN-1C' },
        ],
        RR: [
          { choices: [{ finish_reason: 'length', message: { content: '' } }] }, // half 0 fails retry -> triggers ers_k=0 resend!
          { choices: [{ message: { content: 'ENFORCER: B2.1 -- DISAGREE -- RIGHT: MEETS -- half 1 S1' } }] }, // half 1 triggers ers_s2!
        ],
        runRetry: true,
        S2R: [
          { choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- retry resent reply' } }] }, // SR[0] -> RR[0]!
          { choices: [{ message: { content: 'ENFORCER: B2.1 -- AGREE -- RIGHT: MISSES -- S2 overrides half 1!' } }] }, // SR[1] -> __s2R[0]!
        ]
      });
      const rHalf0 = retryCo.recOut.enf428_rows.find(r => r.seat === 'sonnet');
      const rHalf1 = retryCo.recOut.enf428_rows.find(r => r.seat === 'gemini');
      const rCoEs2 = retryCo.recOut.enf428 && retryCo.recOut.enf428.es2;
      const okRetryCo = !!(retryCo.recOut.enf428.esr.resent === 1 && rCoEs2 && rCoEs2.asked === 1 && rCoEs2.held === 1 &&
        rHalf0 && /^ENFORCER DISAGREE \(right: MISSES\): retry resent reply/.test(rHalf0.cure_reason) &&
        rHalf1 && /^ENFORCER HELD \(pkgES2, RECORD-ONLY/.test(rHalf1.cure_reason));

      // Subtest (e): Fail-safe on Sample 2 HTTP error, empty finish:length, null message, and missing ENFORCER line
      const failInputs = [
        ['error429', { error: { message: '429 rate limit' } }],
        ['emptyLength', { choices: [{ finish_reason: 'length', message: { content: '' } }] }],
        ['nullMsg', { choices: [{ message: { content: null } }] }],
        ['noVerdict', { choices: [{ message: { content: 'No valid line output' } }] }],
      ];
      let okFail = true;
      for (const [, mockS2] of failInputs) {
        const fRes = await runPipe({
          B: mkB([itemMM1]),
          R0: [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- sample 1 valid' } }] }],
          S2R: [mockS2]
        });
        const r0 = fRes.recOut.enf428_rows[0];
        const fEs2 = fRes.recOut.enf428 && fRes.recOut.enf428.es2;
        if (!(fEs2 && fEs2.fallback === 1 && fEs2.held === 0 &&
          r0 && /^ENFORCER DISAGREE \(right: MISSES\)/.test(r0.cure_reason) &&
          /\[pkgES2 second sample unavailable: .*?; sample 1 stands\]/.test(r0.cure_reason) &&
          fRes.sbOut.filter(s => !s.sb_skip).reduce((a, s) => a + s.items.length, 0) === 1)) {
          okFail = false;
        }
      }

      const pathOk = okSkip && okConf && okHold && okRetryCo && okFail;
      if (!pathOk) allPathsOk = false;
      pathDetails.push(p.key + '(skip=' + okSkip + ',conf=' + okConf + ',hold=' + okHold + ',retryCo=' + okRetryCo + ',failSafe=' + okFail + ')');
    }

    control('1C', 'P 3-way end-to-end bidirectional pkgES2 state machine (skip, confirm MEETS<->MISSES, hold MEETS<->MISSES -> 0 send-backs/RECORD-ONLY, retry-coexistence, 4 fail-safes) across panel, Alt, R2 Alt',
      allPathsOk, pathDetails.join(' | '));
  }

  // 4.4 Stored-row compatibility controls: earlier pkgEAW hold NOT overwritten by pkgES2 + Reread Record __rv compatible with pkgES2 confirm tag
  {
    const eawItem = {
      id: 'B1.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MEETS',
      item: 'ANSWER CHECK Matthew 1:19 [CR1]',
      flagged_line: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS',
      response_line: 'MEETS',
      eaw_blk: 'I grant that point. [L1] Mt 1:19 "not willing to make her a publick example" [L2] paradeigmatizo [L3] Dt 24:1 shows the rule clearly in many more than twelve words of fit.'
    };
    const roundH = "THE ROUNDS IN FULL (pkgREC, ASK 516):\n[CR1]\nMt 1:19\n\n";
    const phH = '[THE ROUNDS IN FULL: ' + roundH.length + ' characters, md5 ' + md5Str(roundH).slice(0, 8) + '; the same in every call of this run]\n\n';
    const B = [{ je_skip: false, run_token: 'EAW-COMPAT', model: 'm', ids: [eawItem], body: { model: 'm', max_tokens: 16000, messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'RULES\n\n' + phH + 'ITEM B1\nX\nREPLY LINE DUE: B1.1' }] } }];
    const R0 = [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- the answer only says "I grant that point" without fit' } }] }];
    const rsOut = await runNode(code('cand', 'Judge Enforcer Resend Build'), { 'Judge Enforcer Build': B, 'Judge Enforcer Call openrouter': R0, 'Judge Enforcer Retry Build': [{ esr_retry: false }] }, {});
    const s2 = rsOut.map(x => x.json);
    const rec = (await runNode(code('cand', 'Judge Enforcer Record'), {
      'Judge Enforcer Build': B, 'Judge Enforcer Call openrouter': R0, 'Judge Enforcer Retry Build': [{ esr_retry: false }],
      'Judge Enforcer Resend Build': s2, 'Judge Enforcer Resend Call openrouter': [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- AGREE -- RIGHT: MEETS' } }] }],
      'Enforcer Record': { run_token: 'EAW-COMPAT' }
    }, R0, mainParams))[0].json;
    const eawPreserved = !!(rec.enf428 && rec.enf428.es2 && rec.enf428.es2.held === 0 && /^ENFORCER HELD \(pkgEAW,/.test(rec.enf428_rows[0].cure_reason));

    const rrNodeRes = await runNode(code('cand', 'Reread Record'), {
      'Send Back Build': [],
      'Reread Build': [{
        rr_skip: false, run_token: 'RR-COMPAT', not_checked: [],
        ids: [{ id: 'B1.1', seat: 'sonnet', sid: 'S1', rule: 'E-ANS', item: 'ANS Mt 1:19', to: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MISSES', from: 'ANSWER CHECK: Mt 1:19 -- [CR1] -- MEETS', reason: '(right: MISSES): s1 [pkgES2 second sample confirmed DISAGREE (right: MISSES): s2]' }],
        body: { model: 'm', messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }] }
      }]
    }, [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MEETS -- test' } }] }], mainParams);
    const t1Caught = /NOT COUNTED \(T1: FIRST READING NOT CONFIRMED\)/.test(rrNodeRes[0].json.rr_rows[0].cure_reason);
    control('1C', 'P pkgEAW early hold respected without double-hold AND Reread Record T1 reads (right: ...) cleanly through pkgES2 confirm tag',
      eawPreserved && t1Caught, JSON.stringify({ eawPreserved, t1Caught }));

    // 4.5 Multi-batch (s2_calls=3 with batch-1 timeout fallback, batch-2 bare fanout __eplOK, & batch-3 seat-order __sk parse)
    const padS2 = 'P '.repeat(19000);
    const mb1 = { id: 'B1.1', rule: 'E-ANS', seat: 'sonnet', grade: 'MEETS', item: 'I1', flagged_line: 'L1 -- MEETS', response_line: 'MEETS' };
    const mb2a = { id: 'B2.1', rule: 'E-ANS', seat: 'gemini', grade: 'MISSES', item: 'I2', flagged_line: 'L2 -- MISSES same', response_line: 'MISSES' };
    const mb2b = { id: 'B2.2', rule: 'E-ANS', seat: 'gpt54', grade: 'MISSES', item: 'I2', flagged_line: 'L2 -- MISSES same', response_line: 'MISSES' };
    const mb3 = { id: 'B3.1', rule: 'E-ANS', seat: 'grok', grade: 'MEETS', item: 'I3', flagged_line: 'L3 -- MEETS', response_line: 'MEETS' };
    const mbB = [{
      je_skip: false, run_token: 'MB-1C', model: 'm', ids: [mb1, mb2a, mb2b, mb3],
      body: {
        model: 'm', max_tokens: 16000,
        messages: [{ role: 'system', content: 'S' }, {
          role: 'user',
          content: 'RULES\n\n' + phH +
            'ITEM B1 (E-ANS)\n' + padS2 + '\nREPLY LINE DUE: B1.1\n\n' +
            'ITEM B2 (E-ANS)\n' + padS2 + '\nREPLY LINES DUE FOR THIS ITEM: B2.1, B2.2 (ignore)\n\n' +
            'ITEM B3 (E-ANS)\n' + padS2 + '\nREPLY LINE DUE: B3.1'
        }]
      }
    }];
    const mbR0 = [{ choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- s1a\nENFORCER: B2.1 -- DISAGREE -- RIGHT: MEETS -- s1b\nENFORCER: B2.2 -- DISAGREE -- RIGHT: MEETS -- s1c\nENFORCER: B3.1 -- DISAGREE -- RIGHT: MISSES -- s1d' } }] }];
    const mbRs = (await runNode(code('cand', 'Judge Enforcer Resend Build'), { 'Judge Enforcer Build': mbB, 'Judge Enforcer Call openrouter': mbR0, 'Judge Enforcer Retry Build': [{ esr_retry: false }] }, {})).map(x => x.json);
    const mbS2R = [
      { error: { message: 'timeout on s2 batch 1' } }, // batch 1 fails -> B1.1 falls back to sample 1
      { choices: [{ message: { content: 'ENFORCER: B2 -- DISAGREE -- RIGHT: MEETS -- bare fanout' } }] }, // batch 2: B2 bare fanout confirms B2.1+B2.2
      { choices: [{ message: { content: 'ENFORCER: grok -- AGREE -- RIGHT: MEETS -- seat order flip' } }] }, // batch 3: grok seat-order holds B3.1
    ];
    const mbRec = (await runNode(code('cand', 'Judge Enforcer Record'), {
      'Judge Enforcer Build': mbB, 'Judge Enforcer Call openrouter': mbR0, 'Judge Enforcer Retry Build': [{ esr_retry: false }],
      'Judge Enforcer Resend Build': mbRs, 'Judge Enforcer Resend Call openrouter': mbS2R,
      'Enforcer Record': { run_token: 'MB-1C' }
    }, mbR0, mainParams))[0].json;
    const mbEs2 = mbRec.enf428 && mbRec.enf428.es2;
    control('1C', 'P multi-batch s2_calls>=3 (partial batch-1 timeout fallback + batch-2 bare fanout __eplOK + batch-3 seat-order __sk parse)',
      !!(mbRs.length === 3 && mbEs2 && mbEs2.calls === 3 && mbEs2.fallback === 1 && mbEs2.confirmed === 2 && mbEs2.held === 1 &&
        /\[pkgES2 second sample unavailable: .*?; sample 1 stands\]/.test(mbRec.enf428_rows[0].cure_reason) &&
        /\[pkgES2 second sample confirmed DISAGREE \(right: MEETS\)/.test(mbRec.enf428_rows[1].cure_reason) &&
        /\[pkgES2 second sample confirmed DISAGREE \(right: MEETS\)/.test(mbRec.enf428_rows[2].cure_reason) &&
        /^ENFORCER HELD \(pkgES2, RECORD-ONLY/.test(mbRec.enf428_rows[3].cure_reason)),
      JSON.stringify({ rsCalls: mbRs.length, es2: mbEs2 }));
  }

  // =================================================================================================
  // SECTION 5: Non-Regression (replay_phase2.js, Assume Check Build 5-run, Reread Record 101-row, 2A Index)
  // =================================================================================================
  fs.mkdirSync(path.dirname(P.out), { recursive: true });
  const p2Out = P.out + '_phase2';
  const hasReport = fs.existsSync(P.cand.replace(/\.json$/, '') + '.report.json');
  const p2 = hasReport ? spawnSync(process.execPath, [path.join(ROOT, 'tools', 'replay_phase2.js'), '--base', 'inputs/wf_main_moMxiV4Irg1uRBZN.json', '--cand', P.cand, '--out', p2Out], { cwd: ROOT, encoding: 'utf8' }) : { status: 1, stderr: 'missing .report.json' };
  const p2rep = (hasReport && fs.existsSync(p2Out + '.json')) ? JSON.parse(fs.readFileSync(p2Out + '.json', 'utf8')) : null;
  const p2own = JSON.parse(fs.readFileSync(path.join(ROOT, 'replay', 'phase2_replay_report.json'), 'utf8'));
  const p2Same = !!(p2rep && Object.keys(p2own.sections).every(k => JSON.stringify(p2rep.sections[k]) === JSON.stringify(p2own.sections[k])));
  gate('5. Phase 2 replay exits 0 with 61/61 controls, 29/29 gates, identical sections to graded PHASE2-CANDIDATE rev 2',
    !!(p2.status === 0 && p2rep && p2rep.summary.controls_passed === 61 && p2rep.summary.controls === 61 && p2rep.summary.gates_passed === 29 && p2rep.summary.gates === 29 && p2Same),
    JSON.stringify({ exit: p2.status, summary: p2rep ? p2rep.summary : null, p2Same }));

  // Assume Check Build 5-run parity (base Package A vs cand Package B)
  {
    let acbEq = true;
    for (const run of RUNS) {
      const r = ROUNDS.find(x => x.run_token === run);
      const map = { 'Init Seats': { run_token: run }, 'Resolve Seats': { enforcer: { api_model: 'm', max_tokens: 8000 } }, 'Final Output': romeF(r) };
      const ob = await runNode(code('base', 'Assume Check Build'), map, {});
      const oc = await runNode(code('cand', 'Assume Check Build'), map, {});
      if (JSON.stringify(ob) !== JSON.stringify(oc)) acbEq = false;
    }
    control('2C-NR', 'P Assume Check Build zero-diff across all 5 stored runs (base Package A == cand Package B)', acbEq, 'runs=' + RUNS.length);
  }

  // Reread Record 101-row stored parity (base Package A == cand Package B across Panel, Alt, R2 Alt)
  {
    const sbRows = ELOG.filter(e => e.kind === 'send_back' && !['E-REREAD', 'E-GATE', 'E-APPLY'].includes(e.rule) && /^SEND-BACK /.test(e.cure_reason || '') && !/^SEND-BACK NOT SENT/.test(e.cure_reason || '')).sort((a, b) => a.id - b.id);
    const passes = []; { let cur = null, prev = null; for (const e of sbRows) { const cont = prev && prev.run_token === e.run_token && prev.seat === e.seat && prev.seat_role === e.seat_role && ELOG.filter(x => x.id > prev.id && x.id < e.id && x.run_token === e.run_token && x.kind === 'send_back' && x.seat !== e.seat && !['E-REREAD', 'E-GATE', 'E-APPLY'].includes(x.rule)).length === 0; if (!cont || e.full_reply != null) { cur = { run: e.run_token, seat: e.seat, role: e.seat_role, rows: [] }; passes.push(cur); } cur.rows.push(e); prev = e; } }
    const fromOf = (run, seat, role, sid) => { const p = passes.find(p => p.run === run && p.seat === seat && p.role === role); if (!p) return null; const k = +String(sid).slice(1) - 1; return p.rows[k] ? String(p.rows[k].flagged_line) : null; };
    const rr = ELOG.filter(e => e.rule === 'E-REREAD').sort((a, b) => a.id - b.id);
    const ex = []; { let cur = null, prev = null; for (const e of rr) { const cont = prev && prev.run_token === e.run_token && prev.seat_role === e.seat_role; if (!cont) { cur = { run: e.run_token, role: e.seat_role, rows: [] }; ex.push(cur); } cur.rows.push(e); prev = e; } }
    const NODES = { panel: { R: 'Reread Record', B: 'Reread Build', S: 'Send Back Build' }, alternate: { R: 'Alt Reread Record', B: 'Alt Reread Build', S: 'Alt Send Back Build' }, r2: { R: 'R2 Alt Reread Record', B: 'R2 Alt Reread Build', S: 'R2 Alt Send Back Build' } };
    let rrCount = 0, rrEq = true;
    for (const x of ex) {
      const made = x.rows.filter(e => /^SECOND READING of/.test(e.cure_reason || '')), nm = x.rows.filter(e => /^SECOND READING NOT MADE/.test(e.cure_reason || ''));
      const calls = []; for (const e of made) { if (e.full_reply != null || !calls.length) calls.push({ rows: [], txt: e.full_reply, err: e.reply_error }); calls[calls.length - 1].rows.push(e); }
      const B = calls.map(c => ({ rr_skip: false, run_token: x.run, not_checked: [], ids: c.rows.map(e => { const m = String(e.item).match(/^(S\d+)\s+(E-[A-Z0-9]+)(?:\s+([\s\S]*))?$/); const fr = String(e.cure_reason).match(/ \| FIRST READING \(([^)]+)\): ([\s\S]*)$/); const o = { id: fr ? fr[1] : '?', seat: e.seat, sid: m ? m[1] : '?', rule: m ? m[2] : '?', item: m ? (m[3] || null) : null, to: String(e.flagged_line), reason: fr ? fr[2] : '' }; o.from = fromOf(x.run, e.seat, x.role, o.sid); return o; }) }));
      if (B.length) B[0].not_checked = nm.map(e => { const mm = String(e.cure_reason).match(/^SECOND READING NOT MADE \(pkgVP1; RECORD-ONLY\): ([\s\S]*)$/); const it = String(e.item).split(' '); return e.seat + ' ' + it[0] + ' (' + it.slice(1).join(' ') + '): ' + (mm ? mm[1] : ''); });
      const Rr = calls.map(c => c.err ? { error: { message: c.err } } : { choices: [{ message: { content: c.txt || '' } }] });
      const models = [...new Set(x.rows.map(e => e.seat))].map(s => ({ seat: s, api_model: (x.rows.find(e => e.seat === s) || {}).judge_model }));
      const nd = NODES[x.role === 'panel' ? 'panel' : x.role] || NODES.panel;
      const baseCode = x.role === 'panel' || x.role === 'alternate' ? code('base', nd.R) : code('baseChild', 'R2 Alt Reread Record');
      const candCode = x.role === 'panel' || x.role === 'alternate' ? code('cand', nd.R) : code('candChild', 'R2 Alt Reread Record');
      const mapB = { 'Shared Library': {}, [nd.B]: B, [nd.S]: models }; if (x.role !== 'panel' && x.role !== 'alternate') mapB['Alternate Pass In'] = { pass: { lib: rawLibText('base') } };
      const mapC = { 'Shared Library': {}, [nd.B]: B, [nd.S]: models }; if (x.role !== 'panel' && x.role !== 'alternate') mapC['Alternate Pass In'] = { pass: { lib: candRawLib } };
      const ob = (await runNode(baseCode, mapB, Rr, baseParams))[0].json;
      const oc = (await runNode(candCode, mapC, Rr, mainParams))[0].json;
      rrCount += x.rows.length;
      if (JSON.stringify({ ...ob, rr_rows: ob.rr_rows.map(stripAt) }) !== JSON.stringify({ ...oc, rr_rows: oc.rr_rows.map(stripAt) })) rrEq = false;
      if (x.role === 'alternate') {
        const obR2 = (await runNode(code('baseChild', 'R2 Alt Reread Record'), { 'R2 Alt Reread Build': B, 'R2 Alt Send Back Build': models, 'Alternate Pass In': { pass: { lib: rawLibText('base') } } }, Rr, {}))[0].json;
        const ocR2 = (await runNode(code('candChild', 'R2 Alt Reread Record'), { 'R2 Alt Reread Build': B, 'R2 Alt Send Back Build': models, 'Alternate Pass In': { pass: { lib: candRawLib } } }, Rr, {}))[0].json;
        if (JSON.stringify({ ...obR2, rr_rows: obR2.rr_rows.map(stripAt) }) !== JSON.stringify({ ...ocR2, rr_rows: ocR2.rr_rows.map(stripAt) })) rrEq = false;
      }
    }
    control('2B-NR', 'P Reread Record across all 101 stored E-REREAD rows produces byte-identical T1/T2/T3/cure output (Package A == Package B)', rrEq && rrCount === 101, 'rows=' + rrCount);
  }

  R.summary = { controls: R.controls.length, controls_passed: R.controls.filter(c => c.ok).length, gates: R.gates.length, gates_passed: R.gates.filter(g => g.ok).length };
  R.ok = R.controls.every(c => c.ok) && R.gates.every(g => g.ok);
  fs.writeFileSync(P.out + '.json', JSON.stringify(R, null, 1));
  fs.writeFileSync(P.out + '.md', toMarkdown(R));
  console.log(JSON.stringify({ ok: R.ok, summary: R.summary, audit_1C_5runs_totals: (R.sections.audit_1C_5runs || {}).totals, failed_gates: R.gates.filter(g => !g.ok).map(g => g.name), failed_controls: R.controls.filter(c => !c.ok).map(c => c.name) }, null, 1));
  process.exit(R.ok ? 0 : 1);
})().catch(e => { console.error('HARNESS ERROR', e && e.stack || e); process.exit(2); });

function toMarkdown(R) {
  const esc = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const T = (h, rows) => '| ' + h.join(' | ') + ' |\n|' + h.map(() => '---').join('|') + '|\n' + rows.map(r => '| ' + r.map(esc).join(' | ') + ' |').join('\n') + '\n';
  let o = '# Package B (PHASE3B-PROMPTS: 1A + 1B + Bidirectional 1C) Offline Replay Report\n\n';
  o += '> [!IMPORTANT]\n> Model-facing prompt and second-sample edits: **REQUIRES §27 DRY REGRADE BEFORE LIVE DEPLOYMENT** and marked **LIVE AND UNEXERCISED**.\n\n';
  o += '**Controls: ' + R.summary.controls_passed + '/' + R.summary.controls + ' passed; Gates: ' + R.summary.gates_passed + '/' + R.summary.gates + ' held.**\n\n';
  o += 'Base: `' + path.basename(R.files.base.path) + '` (`' + R.files.base.sha256.slice(0, 16) + '`), child `' + path.basename(R.files.baseChild.path) + '` (`' + R.files.baseChild.sha256.slice(0, 16) + '`).\n';
  o += 'Candidate: `' + path.basename(R.files.cand.path) + '` (`' + R.files.cand.sha256.slice(0, 16) + '`), child `' + path.basename(R.files.candChild.path) + '` (`' + R.files.candChild.sha256.slice(0, 16) + '`).\n\n';
  o += '## 1. Gates\n\n' + T(['gate', 'held', 'detail'], R.gates.map(g => [g.name, g.ok ? 'YES' : 'NO', String(g.detail).slice(0, 300)]));
  const a = R.sections.audit_1C_5runs || {};
  if (a.runs) {
    o += '\n## 2. Bidirectional `1C` (`pkgES2`) Stored 5-Run Audit (`' + a.totals.eans_disagree_db + '` `E-ANS` `DISAGREE`s)\n\n';
    o += T(['run', 'db_disagree', 's2_triggered', 'MEETS->MISSES', 'MISSES/FAILS->MEETS', 'unique_blocks', 's2_calls', 's2_chars', 'clean'],
      a.runs.map(x => [x.run, x.eans_disagree_db, x.s2_triggered, x.meets_to_misses, x.misses_fails_to_meets, x.unique_blocks, x.s2_calls, x.s2_chars, x.no_decoys_and_516b]));
  }
  o += '\n## 3. Controls\n\n' + T(['item', 'control', 'pass', 'detail'], R.controls.map(c => [c.fix, c.name, c.ok ? 'PASS' : 'FAIL', String(c.detail).slice(0, 260)]));
  return o;
}
