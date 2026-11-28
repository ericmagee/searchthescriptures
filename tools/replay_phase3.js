#!/usr/bin/env node
'use strict';
// replay_phase3.js — offline replay of PHASE3-CANDIDATE (3A, deterministic code) stacked on PHASE2-CANDIDATE rev 2.
//   node tools/replay_phase3.js [--base candidate/wf_main_candidate.json] [--cand candidate/wf_main_phase2_3_candidate.json]
//                               [--base-child candidate/wf_child_candidate.json] [--cand-child candidate/wf_child_phase2_3_candidate.json]
// (a) Phase 2 non-regression: runs tools/replay_phase2.js on the stacked candidate (live base -> stacked) and requires
//     its own exit 0 (61/61 controls, 29/29 gates) and the same candidate-side results as on Phase 2 rev 2 alone.
// (b) Base fidelity: the Phase 2 rev 2 code (= live code for every Phase 3 node) reproduces the 101 stored E-REREAD rows.
// (c) Candidate vs base on the 101 rows, the send-back passes (pkgPTR), and Panel Check; main/child parity.
// (d) Positive, negative, NULL and multi-call controls for every Phase 3A change; prompt byte-identity.
// Exit 0 only when every control and every gate holds. Writes replay/phase3_replay_report.{json,md}. No network/n8n/DB.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const C = require('./libcore');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const P = { base: path.resolve(ROOT, arg('--base', 'candidate/wf_main_candidate.json')), cand: path.resolve(ROOT, arg('--cand', 'candidate/wf_main_phase2_3_candidate.json')), baseChild: path.resolve(ROOT, arg('--base-child', 'candidate/wf_child_candidate.json')), candChild: path.resolve(ROOT, arg('--cand-child', 'candidate/wf_child_phase2_3_candidate.json')) };
const IN = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', p), 'utf8'));
const ELOG = IN('runs_5_enforcer_log.json');
const W = { base: C.loadWorkflow(fs.readFileSync(P.base, 'utf8')).wf, cand: C.loadWorkflow(fs.readFileSync(P.cand, 'utf8')).wf, baseChild: C.loadWorkflow(fs.readFileSync(P.baseChild, 'utf8')).wf, candChild: C.loadWorkflow(fs.readFileSync(P.candChild, 'utf8')).wf };
const LIB = { base: C.splitLib(W.base.nodes.find(n => n.name === 'Shared Library').parameters.jsCode), cand: C.splitLib(W.cand.nodes.find(n => n.name === 'Shared Library').parameters.jsCode) };
const code = (v, n) => { const w = W[v]; const x = w.nodes.find(y => y.name === n); if (!x) throw new Error(v + ' lacks node ' + n); return x.parameters.jsCode; };
const R = { files: {}, sections: {}, gates: [], controls: [] };
for (const [k, f] of Object.entries(P)) R.files[k] = { path: f, sha256: C.sha256hex(fs.readFileSync(f, 'utf8')) };
const gate = (name, ok, detail) => R.gates.push({ name, ok: !!ok, detail });
const control = (fix, name, ok, detail) => R.controls.push({ fix, name, ok: !!ok, detail });
function mkDollar(map) { return name => { if (!(name in map)) { const nx = () => { throw new Error("Node '" + name + "' hasn't been executed"); }; return { isExecuted: false, first: nx, all: nx }; } const v = map[name]; const items = Array.isArray(v) ? v : [v]; return { isExecuted: true, first: () => ({ json: items[0] }), all: () => items.map(j => ({ json: j })) }; }; }
async function runNode(src, map, inputs) { const $ = mkDollar(map); const $input = { first: () => ({ json: inputs[0] }), all: () => inputs.map(j => ({ json: j })) }; return await new Function('$', '$input', '$execution', 'return (async()=>{\n' + src + '\n})();')($, $input, { id: 'replay', customData: { set() {}, get() { return null; } } }); }
function liftDecl(lines, start, max) { let acc = ''; for (let i = start; i < Math.min(lines.length, start + (max || 40)); i++) { acc += (acc ? '\n' : '') + lines[i]; try { new vm.Script('(function(){' + acc + '\n})'); return acc; } catch (e) { } } throw new Error('declaration at ' + start + ' does not close'); }
const stripAt = r => { const o = { ...r }; delete o.at; return o; };
const dbStatus = r => r ? (r.cure_status === 'UNCURED' && /RECORD-ONLY/.test(String(r.cure_reason)) ? 'RECORD-ONLY' : r.cure_status) : null; // ASK 541/546 record_enforcer_log label rule

(async () => {
  // =====================================================================================
  // (a) Phase 2 non-regression on the stack
  // =====================================================================================
  const p2 = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'replay_phase2.js'), '--cand', P.cand, '--out', 'replay/phase2_on_phase3_stack'], { cwd: ROOT, encoding: 'utf8' });
  const p2rep = JSON.parse(fs.readFileSync(path.join(ROOT, 'replay', 'phase2_on_phase3_stack.json'), 'utf8'));
  const p2own = JSON.parse(fs.readFileSync(path.join(ROOT, 'replay', 'phase2_replay_report.json'), 'utf8'));
  const sameCand = k => JSON.stringify(p2rep.sections[k]) === JSON.stringify(p2own.sections[k]);
  R.sections.phase2_on_stack = { exit: p2.status, summary: p2rep.summary, sections_identical_to_phase2_rev2: Object.fromEntries(Object.keys(p2own.sections).map(k => [k, sameCand(k)])) };
  gate('(a) Phase 2 replay on the stacked candidate exits 0 with 61/61 controls and 29/29 gates', p2.status === 0 && p2rep.summary.controls_passed === 61 && p2rep.summary.controls === 61 && p2rep.summary.gates_passed === 29 && p2rep.summary.gates === 29, JSON.stringify(p2rep.summary));
  gate('(a) every Phase 2 replay section (Assume Check, E-ASSUME, send-back reader, QR, verse lists) gives the same result on the stack as on Phase 2 rev 2 alone', Object.keys(p2own.sections).every(sameCand), JSON.stringify(R.sections.phase2_on_stack.sections_identical_to_phase2_rev2));

  // =====================================================================================
  // send-back passes (same reconstruction as replay_phase2 section D) — used for `from` (A1/T3) and pkgPTR (A3)
  // =====================================================================================
  const sbRows = ELOG.filter(e => e.kind === 'send_back' && !['E-REREAD', 'E-GATE', 'E-APPLY'].includes(e.rule) && /^SEND-BACK /.test(e.cure_reason || '') && !/^SEND-BACK NOT SENT/.test(e.cure_reason || '')).sort((a, b) => a.id - b.id);
  const passes = []; { let cur = null, prev = null; for (const e of sbRows) { const contiguous = prev && prev.run_token === e.run_token && prev.seat === e.seat && prev.seat_role === e.seat_role && ELOG.filter(x => x.id > prev.id && x.id < e.id && x.run_token === e.run_token && x.kind === 'send_back' && x.seat !== e.seat && !['E-REREAD', 'E-GATE', 'E-APPLY'].includes(x.rule)).length === 0; if (!contiguous || e.full_reply != null) { cur = { run: e.run_token, seat: e.seat, role: e.seat_role, txt: e.full_reply, err: e.reply_error, rows: [] }; passes.push(cur); } cur.rows.push(e); prev = e; } }
  const fromOf = (run, seat, role, sid) => { const p = passes.find(p => p.run === run && p.seat === seat && p.role === role); if (!p) return null; const k = +String(sid).slice(1) - 1; return p.rows[k] ? String(p.rows[k].flagged_line) : null; };

  // =====================================================================================
  // (b)+(c) the 101 E-REREAD rows: base fidelity, then candidate
  // =====================================================================================
  const rr = ELOG.filter(e => e.rule === 'E-REREAD').sort((a, b) => a.id - b.id);
  const ex = []; { let cur = null, prev = null; for (const e of rr) { const cont = prev && prev.run_token === e.run_token && prev.seat_role === e.seat_role; if (!cont) { cur = { run: e.run_token, role: e.seat_role, rows: [] }; ex.push(cur); } cur.rows.push(e); prev = e; } }
  const NODES = { panel: { R: 'Reread Record', B: 'Reread Build', S: 'Send Back Build' }, alternate: { R: 'Alt Reread Record', B: 'Alt Reread Build', S: 'Alt Send Back Build' }, r2: { R: 'R2 Alt Reread Record', B: 'R2 Alt Reread Build', S: 'R2 Alt Send Back Build' } };
  const rebuild = (x, withFrom) => {
    const made = x.rows.filter(e => /^SECOND READING of/.test(e.cure_reason || '')), nm = x.rows.filter(e => /^SECOND READING NOT MADE/.test(e.cure_reason || ''));
    const calls = []; for (const e of made) { if (e.full_reply != null || !calls.length) calls.push({ rows: [], txt: e.full_reply, err: e.reply_error }); calls[calls.length - 1].rows.push(e); }
    const B = calls.map(c => ({ rr_skip: false, run_token: x.run, not_checked: [], ids: c.rows.map(e => { const m = String(e.item).match(/^(S\d+)\s+(E-[A-Z0-9]+)(?:\s+([\s\S]*))?$/); const fr = String(e.cure_reason).match(/ \| FIRST READING \(([^)]+)\): ([\s\S]*)$/); const o = { id: fr ? fr[1] : '?', seat: e.seat, sid: m ? m[1] : '?', rule: m ? m[2] : '?', item: m ? (m[3] || null) : null, to: String(e.flagged_line), reason: fr ? fr[2] : '' }; if (withFrom) o.from = fromOf(x.run, e.seat, x.role, o.sid); return o; }) }));
    if (B.length) B[0].not_checked = nm.map(e => { const mm = String(e.cure_reason).match(/^SECOND READING NOT MADE \(pkgVP1; RECORD-ONLY\): ([\s\S]*)$/); const it = String(e.item).split(' '); return e.seat + ' ' + it[0] + ' (' + it.slice(1).join(' ') + '): ' + (mm ? mm[1] : ''); });
    const Rr = calls.map(c => c.err ? { error: { message: c.err } } : { choices: [{ message: { content: c.txt || '' } }] });
    const models = [...new Set(x.rows.map(e => e.seat))].map(s => ({ seat: s, api_model: (x.rows.find(e => e.seat === s) || {}).judge_model }));
    return { B, Rr, models };
  };
  const runRecord = async (wfKey, which, x, withFrom) => { const nn = NODES[which]; const { B, Rr, models } = rebuild(x, withFrom); return (await runNode(code(wfKey, nn.R), { [nn.B]: B.length ? B : [{ rr_skip: true, rr_why: '', not_checked: [] }], [nn.S]: models }, Rr.length ? Rr : [{}]))[0].json; };
  const RRrows = []; let fid = 0; const fidMis = []; let parityOK = true; const parityBad = [];
  for (const x of ex) {
    const which = x.role === 'panel' ? 'panel' : 'alternate';
    const ob = await runRecord('base', which, x, false), oc = await runRecord('cand', which, x, true);
    if (which === 'alternate') { const oc2 = await runRecord('candChild', 'r2', x, true); const a = JSON.stringify((oc.rr_rows || []).map(stripAt)) + JSON.stringify(oc.rr_dlu), b = JSON.stringify((oc2.rr_rows || []).map(stripAt)) + JSON.stringify(oc2.rr_dlu); if (a !== b) { parityOK = false; parityBad.push(x.run + ' ' + x.role); } }
    const dB = new Set((ob.rr_dlu || []).map(d => d.seat + '|' + d.sid)), dC = new Set((oc.rr_dlu || []).map(d => d.seat + '|' + d.sid));
    x.rows.forEach((e, i) => {
      const find = o => (o.rr_rows || []).find(r => r.seat === e.seat && r.item === e.item && String(r.flagged_line) === String(e.flagged_line)) || (o.rr_rows || [])[i];
      const rb = find(ob), rc = find(oc); const sid = String(e.item).split(' ')[0];
      const sD = /pkgDLU/.test(e.cure_reason), bD = dB.has(e.seat + '|' + sid), cD = dC.has(e.seat + '|' + sid);
      const okB = rb && String(dbStatus(rb)) === String(e.cure_status) && String(rb.cure_reason).slice(0, 300) === String(e.cure_reason).slice(0, 300) && sD === bD;
      if (okB) fid++; else fidMis.push({ id: e.id, run: e.run_token, seat: e.seat, item: e.item, stored: [e.cure_status, sD], base: [dbStatus(rb), bD], base_reason: rb ? String(rb.cure_reason).slice(0, 220) : null });
      const tag = rc ? ((String(rc.cure_reason).match(/NOT COUNTED \((T[123]: [A-Z ]+|C2: [^)]*)\)/) || [])[1] || '') : '';
      const v = rc && rc.response_line ? 'made' : 'none';
      RRrows.push({ id: e.id, run: e.run_token, role: x.role, seat: e.seat, item: e.item, verdict: (String(e.cure_reason).match(/ENFORCER (AGREE|DISAGREE|NO ANSWER|NO VERDICT)/) || [])[1] || (/NOT MADE/.test(e.cure_reason) ? 'NOT MADE' : '?'), stored_status: e.cure_status, base_status: dbStatus(rb), cand_status: dbStatus(rc), base_counted: bD, cand_counted: cD, cand_tag: tag, cand_says_counted: rc ? /counted in drv_uncured/.test(String(rc.cure_reason)) && !/NOT COUNTED/.test(String(rc.cure_reason)) : false, from_found: (rebuild(x, true).B.flatMap(b => b.ids).find(o => o.seat === e.seat && o.sid === sid) || {}).from != null, label_changed: !!(rb && rc && rb.cure_reason !== rc.cure_reason), v });
    });
  }
  const only53360 = fidMis.length === 1 && fidMis[0].id === 53360 && /RECORD-ONLY/.test(fidMis[0].base_reason || '');
  gate('(b) base Reread Record / Alt Reread Record reproduce every stored E-REREAD row except 53360 (cure_status with the ASK 541 label rule, cure_reason, pkgDLU marker)', fid === 100 && only53360, fid + '/101; mismatches: ' + fidMis.map(m => m.id).join(', '));
  gate('(b) 53360 is VERSION-LIMITED: the live code skips it by C2 (__fr: the changed keystone word STANDS equals the first reading\'s right STANDS); run 42071 was made before C2', only53360, fidMis.length ? fidMis[0].base_reason : '');
  const DIS = RRrows.filter(r => r.verdict === 'DISAGREE');
  const cnt = t => DIS.filter(r => r.cand_tag.startsWith(t)).map(r => r.id);
  const sum = { rows: RRrows.length, agree: RRrows.filter(r => r.verdict === 'AGREE').length, disagree: DIS.length, not_made: RRrows.filter(r => r.verdict === 'NOT MADE').length, T1: cnt('T1'), T2: cnt('T2'), T3: cnt('T3'), C2: cnt('C2'), genuine: DIS.filter(r => !r.cand_tag).map(r => r.id), base_counted: RRrows.filter(r => r.base_counted).map(r => r.id), cand_counted: RRrows.filter(r => r.cand_counted).map(r => r.id), stored_counted: RRrows.filter(r => /pkgDLU/.test((rr.find(e => e.id === r.id) || {}).cure_reason || '')).map(r => r.id), status_changed: RRrows.filter(r => r.base_status !== r.cand_status).map(r => r.id), labels_changed: RRrows.filter(r => r.label_changed).map(r => r.id), from_missing: RRrows.filter(r => r.verdict === 'DISAGREE' && !r.from_found).map(r => r.id) };
  const M26 = { T1: 20, T2: [55133, 53184, 53192, 53197, 53198, 53199, 52574, 52722], T3: [54557], genuine: [54713, 54055, 52577, 52578, 52579, 53356, 53358, 53359, 52847, 52848, 54563, 54564, 52720] };
  sum.matches_forensics_judges_26 = { T1_count: sum.T1.length === M26.T1, T2_rows: JSON.stringify([...sum.T2].sort()) === JSON.stringify([...M26.T2].sort()), T3_rows: JSON.stringify(sum.T3) === JSON.stringify(M26.T3), genuine_rows: JSON.stringify([...sum.genuine].sort()) === JSON.stringify([...M26.genuine].sort()), genuine_diff: { extra: sum.genuine.filter(i => !M26.genuine.includes(i)), missing: M26.genuine.filter(i => !sum.genuine.includes(i)) } };
  R.sections.ereread = { summary: sum, rows: RRrows, base_mismatches: fidMis };
  gate('(c) candidate counts in drv_uncured exactly the rows it labels "counted in drv_uncured" (log matches count) on all 101 rows', RRrows.every(r => r.cand_counted === r.cand_says_counted), RRrows.filter(r => r.cand_counted !== r.cand_says_counted).map(r => r.id).join(', ') || 'all consistent');
  gate('(c) the only stored cure_status the candidate changes is a row it stops counting (UNCURED -> RECORD-ONLY under the ASK 541 label rule)', sum.status_changed.every(id => { const r = RRrows.find(x => x.id === id); return r.base_counted && !r.cand_counted && r.base_status === 'UNCURED' && r.cand_status === 'RECORD-ONLY'; }), sum.status_changed.join(', ') || 'none');
  control('A2', 'N 54557 (42528 qwen4max S12 E-RES; same right grade, objection quotes "gives no house", which is only in the replaced line) is counted by the live code and NOT counted by the candidate (T3)', sum.base_counted.includes(54557) && !sum.cand_counted.includes(54557) && sum.T3.includes(54557), 'base counted: ' + sum.base_counted.join(',') + ' | cand counted: ' + (sum.cand_counted.join(',') || 'none'));
  control('A2', 'N 53360 (42071 argon S19 E-KEY) is not counted, live and candidate; the candidate names why (T1: the second reading BROKEN contradicts the first reading STANDS)', !sum.base_counted.includes(53360) && !sum.cand_counted.includes(53360) && (sum.T1.includes(53360) || sum.C2.includes(53360)), 'cand tag: ' + (RRrows.find(r => r.id === 53360) || {}).cand_tag);
  control('A2', 'matrix agreement with @forensics-judges #26 (T1 = 20 rows, T2 = 8 named rows, T3 = 54557, 13 genuine)', Object.values(sum.matches_forensics_judges_26).slice(0, 4).every(Boolean), JSON.stringify(sum.matches_forensics_judges_26) + ' | T1 ' + sum.T1.length + ' T2 ' + sum.T2.join(',') + ' T3 ' + sum.T3.join(',') + ' genuine ' + sum.genuine.join(','));
  control('A2', 'main/child parity: child R2 Alt Reread Record gives the same rows and rr_dlu as main Alt Reread Record on every stored alternate execution', parityOK, parityBad.join('; ') || 'identical');
  control('A1', 'every DISAGREE row finds its first-read line (`from`) in the stored send-back pass', sum.from_missing.length === 0, sum.from_missing.join(', ') || 'all found');

  // ---- synthetic Reread Record controls (positive, NULL, multi-call) ----
  const rec = async (wfKey, which, ids, replies, extra) => { const nn = NODES[which]; const calls = Array.isArray(ids[0]) ? ids : [ids]; const B = calls.map((c, i) => ({ rr_skip: false, run_token: 'SYN', not_checked: [], ids: c, body: { messages: [{}, { content: '' }] } })); return (await runNode(code(wfKey, nn.R), { [nn.B]: B, [nn.S]: [] }, replies.map(t => ({ choices: [{ message: { content: t } }] }))))[0].json; };
  const keyFrom = 'KEYSTONE: D5 -- BROKEN -- the chain "is BROKEN at D2 vs C5" and D5 relies on it';
  const SYN_POS_KEY = { id: 'Z1.1', seat: 'argon', sid: 'S19', rule: 'E-KEY', item: 'KEYSTONE D5', to: 'KEYSTONE: D5 -- BROKEN -- the chain "is BROKEN at D2 vs C5" and D5 relies on it, as the line says', from: keyFrom, reason: '(right: STANDS): E-KEY requires the keystone to be BROKEN only when a collision line of this judge breaks D5 (judge wrote BROKEN)' };
  const SYN_POS_RES = { id: 'R1.1', seat: 'qwen4max', sid: 'S12', rule: 'E-RES', item: 'RESULT REASON', to: 'RESULT: UNDERDETERMINED -- D6 vs C1 "names the child\'s source before the union" and no row is joined', from: 'RESULT: UNDERDETERMINED -- D6 vs C1 "names the child\'s source before the union"', reason: '(right: DOES NOT FOLLOW): the reason supplies no joined scriptural evidence (judge wrote UNDERDETERMINED)' };
  for (const [nm, it, rep] of [['E-KEY (from row 53360 with r1 = r2 = STANDS and the replaced keystone still BROKEN)', SYN_POS_KEY, 'ENFORCER: Z1.1 -- DISAGREE -- RIGHT: STANDS -- the line still says "is BROKEN at D2 vs C5" though no collision line of this judge breaks D5'], ['E-RES (same right grade; the objection quotes text that stood in the line first read)', SYN_POS_RES, 'ENFORCER: R1.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- "names the child\'s source before the union" is asserted with no joined row']]) {
    const b = await rec('base', 'panel', [it], [rep]), c = await rec('cand', 'panel', [it], [rep]), c2 = await rec('candChild', 'r2', [it], [rep]);
    control('A2', 'P genuine uncured deciding line still counts: ' + nm, (b.rr_dlu || []).length === 1 && (c.rr_dlu || []).length === 1 && (c2.rr_dlu || []).length === 1 && /counted in drv_uncured/.test(c.rr_rows[0].cure_reason) && !/NOT COUNTED/.test(c.rr_rows[0].cure_reason), 'base dlu ' + (b.rr_dlu || []).length + ', cand ' + (c.rr_dlu || []).length + ', child ' + (c2.rr_dlu || []).length + ' | ' + c.rr_rows[0].cure_reason.slice(0, 120));
  }
  { // T2 synthetic on a counting rule cannot exist (T2 excludes E-RES; E-KEY T2 = word already the right grade, i.e. C2): show T2 on E-HOLD is label-only
    const it = { id: 'H1.1', seat: 's', sid: 'S5', rule: 'E-HOLD', item: 'COLLISION D3 vs C4', to: 'D3 vs C4 (Matthew 1:25): DEFENDER LINK BROKEN -- x -- GROUND: [L1] y', from: 'D3 vs C4 (Matthew 1:25): UNDERDETERMINED -- x', reason: '(right: BROKEN): the line leaves it open (judge wrote UNDERDETERMINED)' };
    const c = await rec('cand', 'panel', [it], ['ENFORCER: H1.1 -- DISAGREE -- RIGHT: BROKEN -- the new ground "y" does not carry it']);
    control('A2', 'T2 on a record-only rule (E-HOLD changed to BROKEN, second reading still says right BROKEN on a new ground): labelled NOT COUNTED (T2), nothing counted, status unchanged', /NOT COUNTED \(T2: GROUND CHANGED BY THE REPLACEMENT\)/.test(c.rr_rows[0].cure_reason) && !(c.rr_dlu || []).length && c.rr_rows[0].cure_status === 'UNCURED', c.rr_rows[0].cure_reason.slice(0, 200));
  }
  { // NULL / empty inputs never throw; with nothing to compare, the live behaviour is kept
    const its = [{ id: 'N1.1', seat: 's', sid: 'S1', rule: 'E-RES', item: null, to: '', from: undefined, reason: '' }, { id: 'N1.2', seat: 's', sid: 'S2', rule: null, item: null, to: null, from: null, reason: null }, { id: 'N1.3', seat: 's', sid: 'S3', rule: 'E-KEY', item: 'KEYSTONE D1', to: 'KEYSTONE: D1 -- BROKEN', from: '', reason: '(right: )' }];
    const rep = 'ENFORCER: N1.1 -- DISAGREE -- \nENFORCER: N1.2 -- DISAGREE -- RIGHT: STANDS -- x\nENFORCER: N1.3 -- DISAGREE';
    let b, c, err = null; try { b = await rec('base', 'panel', its, [rep]); c = await rec('cand', 'panel', its, [rep]); } catch (e) { err = e.message; }
    control('A2', 'NULL: empty or null reason, to, from, right, rule and a missing ENFORCER line do not throw, and the count equals the live count (nothing to compare: live behaviour kept)', !err && JSON.stringify((b.rr_dlu || []).map(d => d.sid)) === JSON.stringify((c.rr_dlu || []).map(d => d.sid)), err || ('base ' + JSON.stringify((b.rr_dlu || []).map(d => d.sid)) + ' | cand ' + JSON.stringify((c.rr_dlu || []).map(d => d.sid))));
    const rows0 = (await rec('cand', 'panel', [{ id: 'N2.1', seat: 's', sid: 'S1', rule: 'E-RES', item: null, to: 'RESULT: X', from: 'RESULT: Y', reason: '(right: FOLLOWS)' }], ['no enforcer line at all'])).rr_rows;
    control('A2', 'NULL: no second-reading line (NO VERDICT) is not counted and carries no NOT COUNTED tag', rows0[0].cure_status === null && !/NOT COUNTED/.test(rows0[0].cure_reason), rows0[0].cure_reason.slice(0, 160));
  }
  { // multi-call: the same items split over 2 calls give the same rows (except which row carries prompt/reply) and the same count
    const its = [SYN_POS_KEY, SYN_POS_RES, { ...SYN_POS_RES, id: 'R1.2', sid: 'S13', to: 'RESULT: UNDERDETERMINED -- "gives no house" is new here', from: 'RESULT: UNDERDETERMINED -- old', reason: '(right: DOES NOT FOLLOW): old reason' }];
    const reps = ['ENFORCER: Z1.1 -- DISAGREE -- RIGHT: STANDS -- "is BROKEN at D2 vs C5"', 'ENFORCER: R1.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- "names the child\'s source before the union"', 'ENFORCER: R1.2 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- "gives no house" is not a reason'];
    const one = await rec('cand', 'panel', its, [reps.join('\n')]), two = await rec('cand', 'panel', [[its[0]], [its[1], its[2]]], [reps[0], reps[1] + '\n' + reps[2]]);
    const norm = o => JSON.stringify({ rows: o.rr_rows.map(r => ({ item: r.item, s: r.cure_status, c: r.cure_reason })), dlu: o.rr_dlu });
    control('A2', 'multi-call (JB/B length > 1): splitting the same items over two calls changes no row and no count (R1.2 T3, Z1.1 and R1.1 counted)', norm(one) === norm(two) && (two.rr_dlu || []).map(d => d.sid).join() === 'S19,S12', 'dlu one-call ' + (one.rr_dlu || []).map(d => d.sid).join() + ' | two-call ' + (two.rr_dlu || []).map(d => d.sid).join());
  }
  control('A2', 'dlu523RR (LIB[3562]: the gate-time count and its rr_dlu_skipped double-count dedup) is byte-identical, base and candidate', LIB.base.lines[3562] === LIB.cand.lines[3562], 'text compare');

  // =====================================================================================
  // A1: Reread Build — prompt byte-identity and `from`, with synthetic inputs (main + child copies)
  // =====================================================================================
  {
    const sys = 'SYS PROMPT'; const mkU = (hdr, items) => 'RULES TEXT\n\n[THE ROUNDS IN FULL: 10 characters, md5 abcdef01; the same in every call of this run]\n\n' + hdr + '\n\n' + items.map(i => 'ITEM ' + i.id.split('.')[0] + ' (seat ' + i.seat + ')\nflagged: ' + i.fl + '\nREPLY LINES DUE FOR THIS ITEM: ' + i.id).join('\n\n');
    const it1 = { id: 'C1.1', seat: 'sol', fl: 'D6 vs C4 (Matthew 1:20): DEFENDER LINK BROKEN -- old' }, it2 = { id: 'C2.1', seat: 'sol', fl: 'RESULT: CHALLENGER WINS -- old' };
    const JB = [{ body: { model: 'm', max_tokens: 8000, messages: [{ content: sys }, { content: mkU("THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL: P7 call one", [it1]) }] }, ids: [{ id: 'C1.1', seat: 'sol', rule: 'E-COL', item: 'COLLISION D6 vs C4', flagged_line: it1.fl }], run_token: 'SYN' }, { body: { model: 'm', max_tokens: 8000, messages: [{ content: sys }, { content: mkU("THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL: P9 call two", [it2]) }] }, ids: [{ id: 'C2.1', seat: 'sol', rule: 'E-RES', item: 'RESULT REASON', flagged_line: it2.fl }], run_token: 'SYN' }];
    const PASS = { run_token: 'SYN', sb_items: [{ seat: 'sol', sid: 'S4', rule: 'E-COL', item: 'COLLISION D6 vs C4', ans: 'CHANGE', to: 'D6 vs C4 (Matthew 1:20): UNDERDETERMINED -- new -- GROUND: x', line: it1.fl, reason: '(right: STANDS): unweighed' }, { seat: 'sol', sid: 'S17', rule: 'E-RES', item: 'RESULT REASON', ans: 'CHANGE', to: 'RESULT: UNDERDETERMINED -- new', line: it2.fl, reason: '(right: DOES NOT FOLLOW): no row' }] };
    const runB = async (k, nn) => (await runNode(code(k, nn.B), { [nn === NODES.panel ? 'Send Back Record' : nn === NODES.alternate ? 'Alt Send Back Record' : 'R2 Alt Send Back Record']: PASS, [nn === NODES.panel ? 'Judge Enforcer Build' : nn === NODES.alternate ? 'Alt Judge Enforcer Build' : 'R2 Alt Judge Enforcer Build']: JB }, [{}])).map(i => i.json);
    const res = {}; for (const [k, nn] of [['base', NODES.panel], ['cand', NODES.panel], ['baseA', NODES.alternate], ['candA', NODES.alternate]]) res[k] = await runB(k.startsWith('base') ? 'base' : 'cand', nn);
    res.baseR2 = await runB('baseChild', NODES.r2); res.candR2 = await runB('candChild', NODES.r2);
    const bodies = o => JSON.stringify(o.map(i => i.body)); const froms = o => o.flatMap(i => (i.ids || []).map(x => x.from));
    control('A1', 'Reread Build, Alt Reread Build, R2 Alt Reread Build: the request body (system and user prompt, model, max_tokens) is byte-identical live vs candidate', bodies(res.base) === bodies(res.cand) && bodies(res.baseA) === bodies(res.candA) && bodies(res.baseR2) === bodies(res.candR2), 'calls ' + res.cand.length);
    control('A1', 'the candidate ids carry from = the first-read flagged line (live ids carry none), in all three copies', JSON.stringify(froms(res.cand)) === JSON.stringify([it1.fl, it2.fl]) && JSON.stringify(froms(res.candA)) === JSON.stringify(froms(res.cand)) && JSON.stringify(froms(res.candR2)) === JSON.stringify(froms(res.cand)) && froms(res.base).every(f => f === undefined), JSON.stringify(froms(res.cand)));
    control('A1', 'multi-JB (two first calls with different POINTS AT ISSUE headers): the candidate prompt is the live prompt byte for byte (call 1\'s header still opens every reread call: that is the Phase 3B prompt item, not built here)', bodies(res.base) === bodies(res.cand) && /P7 call one/.test(res.cand[0].body.messages[1].content), 'live and candidate both carry: ' + (/P7 call one/.test(res.base[0].body.messages[1].content) ? 'call 1 header' : '?'));
  }

  // =====================================================================================
  // A3: pkgPTR over every stored send-back pass (the reader's answers from the stacked library)
  // =====================================================================================
  {
    const L = LIB.cand.lines; const Sr = C.rebuild(L, LIB.cand.map['Send Back Record']);
    const seg = L.slice(2768, 2774).concat([L[1761], L[2774]]).join('\n'); if (!Sr.includes(seg)) throw new Error('segment');
    const RL = new Function(C.rebuild(L, LIB.cand.map['__RL']) + '\nreturn __RL;')(); const sbx = new Function('__RL', L[2639] + '\nreturn __sbxRL;')(RL); const gds = new Function(L.slice(1754, 1757).join('\n') + '\nreturn gdsDash2024;')(); const note = new Function(L[1533] + '\nreturn GDS_NOTE;')();
    const reader = new Function('txt', 'b', 'gdsDash2024', '__sbxRL', 'GDS_NOTE', seg + '\nreturn A;');
    // pkgPTR was specified (#27) but DECLINED after this replay: the predicate below is the specified one, kept here only to
    // show on the stored passes what it would have done. The package does not change LIB[2775] or LIB[2788].
    const ptrOK = to => { const t = String(to == null ? '' : to).replace(/\\+/g, '').replace(/[*_`]+/g, '').trim(); return /^(?:RETRACTED|WITHDRAWN)\b/i.test(t) || /^(?:RESTATED\s*:\s*)?D\d+\s+vs\.?\s+C\d+\b(?:\s*\([^)\n]*\))?[^:\n(]*:\s*(?:DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b[\s\S]*\bGROUND\s*:/i.test(t) || /^FORCED\s*(?:\(\s*[^)]*\))?\s*:\s*D\d+\s+vs\.?\s+C\d+\b[\s\S]*\bMEANS\b[\s\S]*\bANSWER\b[\s\S]*\bFAILS\b/i.test(t); };
    control('A3', 'pkgPTR is not in the package: LIB[2775] and LIB[2788] are byte-identical, base and candidate', LIB.base.lines[2775] === L[2775] && LIB.base.lines[2788] === L[2788], 'text compare');
    const fires = [], kept = []; let checked = 0;
    for (const p of passes) { if (p.err || p.txt == null) continue; const items = p.rows.map((e, k) => ({ sid: 'S' + (k + 1), line: String(e.flagged_line), rule: e.rule })); const A = reader(String(p.txt), { items }, gds, sbx, note);
      p.rows.forEach((e, k) => { const it = items[k]; const a = A[it.sid]; if (!a || a.ans !== 'CHANGE' || !(it.rule === 'E-COL' || it.rule === 'E-HOLD')) return; checked++; const ok = ptrOK(a.to); (ok ? kept : fires).push({ id: e.id, run: e.run_token.slice(5, 10), seat: e.seat, role: e.seat_role, sid: it.sid, rule: it.rule, stored: e.cure_status, to: String(a.to).slice(0, 160), to_full: String(a.to), has_pair_grade: /^\s*(?:RESTATED\s*:\s*)?D\d+\s+vs\.?\s+C\d+\b(?:\s*\([^)\n]*\))?[^:\n(]*:\s*(?:DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\b/i.test(String(a.to)) }); }); }
    const rereadGone = ELOG.filter(e => e.rule === 'E-REREAD' && fires.some(f => ('ODV1-' + f.run) === e.run_token.slice(0, 10) && f.seat === e.seat && e.item.startsWith(f.sid + ' '))).map(e => e.id);
    R.sections.pkgPTR_declined = { note: 'what the specified pkgPTR would have done on the stored passes; not applied', e_col_e_hold_change_answers_checked: checked, fires, kept_count: kept.length, ereread_rows_it_would_drop: rereadGone, regressions: fires.filter(f => f.stored === 'CURED' || f.run === '42373').map(f => f.id) };
    control('A3', 'evidence for declining pkgPTR: the specified test fires on a pointer the live cure reading CURED (52557, 41822 sol S9) and on a LINK STATE line in the clean run (54047, 42373 chatgpt S9), so applying it would regress', fires.some(f => f.id === 52557) && fires.some(f => f.id === 54047), fires.length + ' fire(s) of ' + checked + ': ' + fires.map(f => f.id + ' ' + f.run + ' ' + f.seat + ' ' + f.sid + ' (' + f.stored + ')').join(', '));
    const syn = [['RETRACTED: D1 vs C6', true], ['D3 vs C4 (Matthew 1:25): UNDERDETERMINED -- x -- GROUND: [L1] y', true], ['FORCED: D3 vs C4 -- MEANS [DR2]: "a" -- ANSWER [CR3]: "b" -- FAILS: "c"', true], ['D3 vs C4 remains DEFENDER LINK BROKEN in the corrected P3 collision line above', false], ['D6: STANDS -- GROUND: [L1] Romans 1:3 "x"', false]];
    control('A3', 'the specified test, on synthetic lines, also rejects the LINK STATE form "D6: STANDS -- GROUND" (the form of 54047), which the engine\'s own reader (__RL) accepts', syn.every(([t, w]) => ptrOK(t) === w) && RL.readLine('D6: STANDS -- GROUND: [L1] Romans 1:3 "x"').form === 'LINK STATE', syn.map(([t, w]) => JSON.stringify(String(t).slice(0, 26)) + '=' + ptrOK(t)).join(', ') + ' | __RL form: ' + RL.readLine('D6: STANDS -- GROUND: [L1] Romans 1:3 "x"').form);
  }

  // =====================================================================================
  // B1: Panel Check classify + http_status (lifted verbatim from base and candidate)
  // =====================================================================================
  {
    const pcFns = k => { const lines = code(k, 'Panel Check').split('\n'); const i = lines.findIndex(l => l.startsWith('function classify(')); const cls = liftDecl(lines, i, 15); const stLine = lines.find(l => /^\s*const st=/.test(l)); return { classify: new Function('RT', 'envelope', 'verdict', 'TAGS', 'STAND', 'intOrFail', cls + '\nreturn classify;')(' run_token=SYN', () => { throw new Error('no envelope'); }, null, [], [], null), st: new Function('j', stLine.trim() + '\nreturn st;') }; };
    const F = { base: pcFns('base'), cand: pcFns('cand') };
    const cases = [['P OpenRouter 403 in error.code', { error: { code: 403, message: 'Forbidden' } }, { kind: 'refused', http: 403 }, { kind: 'error', http: null }], ['P string code ETIMEDOUT is a timeout and no HTTP status', { error: { code: 'ETIMEDOUT', message: 'socket hang up' } }, { kind: 'timeout', http: null }, { kind: 'error', http: null }], ['N httpCode 429 unchanged', { error: { httpCode: 429, message: 'rate limited' } }, { kind: 'error', http: 429 }, { kind: 'error', http: 429 }], ['N status 401 unchanged (refused)', { error: { status: 401, message: 'no auth' } }, { kind: 'refused', http: 401 }, { kind: 'refused', http: 401 }], ['N message-only timeout unchanged', { error: { message: 'Request timed out' } }, { kind: 'timeout', http: null }, { kind: 'timeout', http: null }], ['N string error unchanged', { error: 'boom' }, { kind: 'error', http: null }, { kind: 'error', http: null }], ['N code 0 is not an HTTP status', { error: { code: 0, message: 'x' } }, { kind: 'error', http: null }, { kind: 'error', http: null }]];
    for (const [nm, raw, wc, wb] of cases) { const cb = F.base.classify('s', raw), cc = F.cand.classify('s', raw); const hb = F.base.st(raw), hc = F.cand.st(raw); control('B1', nm + ': live ' + wb.kind + '/' + wb.http + ', candidate ' + wc.kind + '/' + wc.http, cb.kind === wb.kind && hb === wb.http && cc.kind === wc.kind && hc === wc.http, 'live ' + cb.kind + '/' + hb + ' | cand ' + cc.kind + '/' + hc + ' | cand detail: ' + cc.detail); }
    const noErr = [{}, { choices: [{ message: { content: '' }, finish_reason: 'error' }] }, null];
    control('B1', 'NULL: no error object (empty reply, null reply): http_status null live and candidate (the empty-reply path of 43103 qwen4max is untouched)', noErr.every(j => F.base.st(j || {}) === null && F.cand.st(j || {}) === null), 'null x3');
  }

  // =====================================================================================
  // neutrality + structure
  // =====================================================================================
  {
    const patch = JSON.parse(fs.readFileSync(path.join(ROOT, 'candidate', 'patch_phase3.json'), 'utf8'));
    const bad = patch.ops.filter(o => /\bDG-?\d|drift guard|drift_guard|Conclusion #|Sight \d|corpus/i.test(o.replace));
    control('NEUTRAL', 'no drift-guard, corpus, conclusion or sight text in any Phase 3 edit (Rulings 382/383)', bad.length === 0, bad.length + ' hits');
    control('NEUTRAL', 'no Phase 3 edit names a side (DEFENDER/CHALLENGER) except inside the grade words of a collision line', !patch.ops.some(o => /DEFENDER|CHALLENGER/.test(o.replace.replace(/(?:DEFENDER|CHALLENGER) LINK BROKEN/g, '') ) && !/(?:DEFENDER|CHALLENGER) LINK BROKEN/.test(o.find)), 'scan');
    const rep = JSON.parse(fs.readFileSync(P.cand.replace(/\.json$/, '') + '.report.json', 'utf8'));
    gate('structure: repack of the stack verified (round trip, header sha = body, 76/76 MAP, all stubs main+child rebuild, all sources and Code nodes compile, rest of the JSON identical, no new computed $())', rep.ok === true, JSON.stringify({ lib: rep.new_lib_sha16, map: rep.new_map_sha16_engine, child_changed: rep.child_changed }));
    gate('structure: PHASE2-CANDIDATE rev 2 files are byte-identical to their graded hashes', C.sha256hex(fs.readFileSync(path.join(ROOT, 'candidate', 'patch_phase2.json'), 'utf8')) === 'e5426378f69603b1904ae65c73d74adf0a0f477084154b4bd8b96674a7231c54' && C.sha256hex(fs.readFileSync(path.join(ROOT, 'candidate', 'wf_main_candidate.json'), 'utf8')) === 'b89cf35d96e44189c93946fdd4224618d0d34626b876585fb00d79aaaddc49fd' && C.sha256hex(fs.readFileSync(path.join(ROOT, 'candidate', 'wf_child_candidate.json'), 'utf8')) === 'fac192180c1addfe22d47815b7bcadbe18b655703090e3372fcbb64393cf0f4c', 'sha256 compare');
  }

  R.summary = { controls: R.controls.length, controls_passed: R.controls.filter(c => c.ok).length, gates: R.gates.length, gates_passed: R.gates.filter(g => g.ok).length };
  R.ok = R.controls.every(c => c.ok) && R.gates.every(g => g.ok);
  const OUTP = path.resolve(ROOT, arg('--out', 'replay/phase3_replay_report'));
  fs.writeFileSync(OUTP + '.json', JSON.stringify(R, null, 1)); fs.writeFileSync(OUTP + '.md', md(R));
  console.log(JSON.stringify({ summary: R.summary, failed_gates: R.gates.filter(g => !g.ok), failed_controls: R.controls.filter(c => !c.ok), ereread: R.sections.ereread.summary }, null, 1));
  process.exit(R.ok ? 0 : 1);
})().catch(e => { console.error('HARNESS ERROR', e && e.stack || e); process.exit(2); });

function md(R) {
  const esc = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const T = (h, rows) => '| ' + h.join(' | ') + ' |\n|' + h.map(() => '---').join('|') + '|\n' + rows.map(r => '| ' + r.map(esc).join(' | ') + ' |').join('\n') + '\n';
  const s = R.sections.ereread.summary;
  let o = '# Phase 3 offline replay report (PHASE3-CANDIDATE 3A on PHASE2-CANDIDATE rev 2)\n\n**Controls ' + R.summary.controls_passed + '/' + R.summary.controls + ' passed; gates ' + R.summary.gates_passed + '/' + R.summary.gates + ' held.**\n\nFiles: ' + Object.entries(R.files).map(([k, v]) => k + ' `' + path.basename(v.path) + '` ' + v.sha256.slice(0, 16)).join('; ') + '\n\n';
  o += '## Gates\n\n' + T(['gate', 'held', 'detail'], R.gates.map(g => [g.name, g.ok ? 'YES' : 'NO', String(g.detail).slice(0, 400)]));
  o += '\n## E-REREAD, 101 stored rows\n\n' + T(['', 'count', 'rows'], [['AGREE', s.agree, ''], ['DISAGREE', s.disagree, ''], ['not made', s.not_made, ''], ['T1 FIRST READING NOT CONFIRMED', s.T1.length, s.T1.join(', ')], ['T2 GROUND CHANGED BY THE REPLACEMENT', s.T2.length, s.T2.join(', ')], ['T3 NEW DEFECT IN REPLACED TEXT', s.T3.length, s.T3.join(', ')], ['C2 (live rule) only', s.C2.length, s.C2.join(', ')], ['genuine (no check fires)', s.genuine.length, s.genuine.join(', ')], ['counted in drv_uncured: stored', s.stored_counted.length, s.stored_counted.join(', ')], ['counted: live code', s.base_counted.length, s.base_counted.join(', ')], ['counted: candidate', s.cand_counted.length, s.cand_counted.join(', ')], ['cure_status changed', s.status_changed.length, s.status_changed.join(', ')], ['row label changed', s.labels_changed.length, s.labels_changed.join(', ')]]);
  o += '\nAgreement with @forensics-judges #26: ' + esc(JSON.stringify(s.matches_forensics_judges_26)) + '\n\n';
  o += T(['id', 'run', 'role', 'seat', 'item', 'verdict', 'stored', 'live', 'cand', 'live counted', 'cand counted', 'cand tag'], R.sections.ereread.rows.map(r => [r.id, r.run.slice(5, 10), r.role, r.seat, String(r.item).slice(0, 50), r.verdict, r.stored_status, r.base_status, r.cand_status, r.base_counted ? 'yes' : '', r.cand_counted ? 'yes' : '', r.cand_tag]));
  const p = R.sections.pkgPTR_declined; o += '\n## pkgPTR (specified in #27, DECLINED): what it would have done on the stored send-back passes\n\nE-COL/E-HOLD CHANGE answers checked: ' + p.e_col_e_hold_change_answers_checked + '; the specified test fires on ' + p.fires.length + '; E-REREAD rows it would drop: ' + p.ereread_rows_it_would_drop.join(', ') + '; regressions (a stored CURED item, or the clean run 42373): ' + p.regressions.join(', ') + '\n\n' + T(['row id', 'run', 'seat', 'role', 'sid', 'rule', 'stored cure', 'CHANGE TO it would read as KEEP'], p.fires.map(f => [f.id, f.run, f.seat, f.role, f.sid, f.rule, f.stored, f.to]));
  o += '\n## Phase 2 on the stack\n\n' + esc(JSON.stringify(R.sections.phase2_on_stack)) + '\n\n## Controls\n\n' + T(['fix', 'control', 'pass', 'detail'], R.controls.map(c => [c.fix, c.name, c.ok ? 'PASS' : 'FAIL', String(c.detail).slice(0, 300)]));
  return o;
}
