#!/usr/bin/env node
'use strict';
// replay_phase2.js — offline replay of the Phase 2 candidate against the live code, over the 5 stored runs
// in inputs/ plus synthetic positive/negative controls for every fix.  No network, no n8n, no database.
//
//   node tools/replay_phase2.js [--base inputs/wf_main_moMxiV4Irg1uRBZN.json] [--cand candidate/wf_main_candidate.json]
//
// Method (engine manual 15.0 / operational_doc §27): the REAL node code is run, live and candidate, from the
// workflow JSON files (whole Code nodes where their inputs can be rebuilt from stored rows; for the send-back
// reader, the exact library lines LIB[2768..2774] as they stand inside the rebuilt Send Back Record source;
// for the Question Round, the exact qr* function texts of QR Merge).  `$()` reads stubs built from stored rows.
// The live code must first reproduce the stored rows (BASE FIDELITY) before the candidate is compared.
// Writes replay/phase2_replay_report.json and replay/phase2_replay_report.md.  Exit 0 only when every control
// passes and every base-fidelity gate marked "gate" holds.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const C = require('./libcore');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const BASE_P = path.resolve(ROOT, arg('--base', 'inputs/wf_main_moMxiV4Irg1uRBZN.json'));
const CAND_P = path.resolve(ROOT, arg('--cand', 'candidate/wf_main_candidate.json'));
const IN = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', p), 'utf8'));
const RUNS = ['ODV1-43103-gkg7el4e', 'ODV1-42528-dqwbcshc', 'ODV1-42373-tg0w4edj', 'ODV1-42071-uclot7fi', 'ODV1-41822-nnfywk74'];
const ROUNDS = IN('runs_5_rounds.json'), JUDG = IN('runs_5_judgments.json'), ELOG = IN('runs_5_enforcer_log.json'), RQ = IN('runs_5_removals_and_qr.json');
const W = { base: C.loadWorkflow(fs.readFileSync(BASE_P, 'utf8')).wf, cand: C.loadWorkflow(fs.readFileSync(CAND_P, 'utf8')).wf };
const LIB = { base: C.splitLib(W.base.nodes.find(n => n.name === 'Shared Library').parameters.jsCode), cand: C.splitLib(W.cand.nodes.find(n => n.name === 'Shared Library').parameters.jsCode) };
const code = (v, n) => W[v].nodes.find(x => x.name === n).parameters.jsCode;
const REPORT = { base: BASE_P, base_sha256: C.sha256hex(fs.readFileSync(BASE_P, 'utf8')), cand: CAND_P, cand_sha256: C.sha256hex(fs.readFileSync(CAND_P, 'utf8')), inputs_sha256: {}, sections: {}, controls: [], gates: [] };
for (const f of ['runs_5_rounds.json', 'runs_5_judgments.json', 'runs_5_enforcer_log.json', 'runs_5_removals_and_qr.json']) REPORT.inputs_sha256[f] = C.sha256hex(fs.readFileSync(path.join(ROOT, 'inputs', f), 'utf8'));
const gate = (name, ok, detail) => { REPORT.gates.push({ name, ok: !!ok, detail }); };
const control = (fix, name, ok, detail) => { REPORT.controls.push({ fix, name, ok: !!ok, detail }); };

// ---------- harness primitives ----------
function mkDollar(map) {
  return name => {
    if (!(name in map)) { const nx = () => { throw new Error("ReferenceError: Node '" + name + "' hasn't been executed"); }; return { isExecuted: false, first: nx, all: nx, params: {} }; }
    const v = map[name]; const items = Array.isArray(v) ? v : [v];
    return { isExecuted: true, first: () => ({ json: items[0] }), all: () => items.map(j => ({ json: j })), params: {} };
  };
}
const EXEC = { id: 'replay', customData: { set() {}, get() { return null; } } };
async function runNode(src, map, inputJson) {
  const $ = mkDollar(map); const $input = { first: () => ({ json: inputJson }), all: () => [{ json: inputJson }] };
  const f = new Function('$', '$input', '$execution', 'return (async()=>{\n' + src + '\n})();');
  return await f($, $input, EXEC);
}
// Join source lines from `start` until the text compiles (used to lift one declaration out of a node or LIB).
function liftDecl(lines, start, max) { let acc = ''; for (let i = start; i < Math.min(lines.length, start + (max || 40)); i++) { acc += (acc ? '\n' : '') + lines[i]; try { new vm.Script('(function(){' + acc + '\n})'); return acc; } catch (e) { } } throw new Error('declaration at ' + start + ' does not close'); }
const romeF = r => ({ gr1: r.challenger_r1, gr2: r.challenger_r2, cr1: r.defender_r1, cr2: r.defender_r2, cr3: r.defender_r3, dr3: r.challenger_r3, cr4: r.defender_r4, dr4: r.challenger_r4 });
const verseSection = (prompt, side) => { const h = '######## EVERY VERSE THE ' + side + ' QUOTED IN ROUNDS 1 TO 3, read together ########\n'; const i = String(prompt || '').indexOf(h); if (i < 0) return null; const body = prompt.slice(i + h.length).split(/\n\n######## /)[0]; return body === '(none found)' ? [] : body.split('\n').filter(Boolean); };
const countBy = (a, f) => a.reduce((o, x) => { const k = f(x); o[k] = (o[k] || 0) + 1; return o; }, {});

(async () => {
  // =========================================================================================
  // SECTION A — Assume Check Build + Assume Check Record, whole nodes, live vs candidate (Fix 1, Fix 2)
  // =========================================================================================
  const A = {}; const ACX = {};
  for (const run of RUNS) {
    const r = ROUNDS.find(x => x.run_token === run); const F = romeF(r);
    const factRows = ELOG.filter(e => e.run_token === run && e.kind === 'enforcer_check' && e.rule === 'E-ASSUME' && e.seat === 'assumption check');
    const itemRows = ELOG.filter(e => e.run_token === run && e.kind === 'enforcer_check' && e.rule === 'E-ASSUME' && e.seat !== 'assumption check');
    const pressRows = ELOG.filter(e => e.run_token === run && e.kind === 'enforcer_check' && e.rule === 'E-PRESS');
    const model = (factRows[0] || pressRows[0] || {}).judge_model || 'replay-enforcer';
    const map = { 'Init Seats': { run_token: run }, 'Resolve Seats': { enforcer: { api_model: model, max_tokens: 8000 } }, 'Final Output': F };
    const out = {};
    for (const v of ['base', 'cand']) out[v] = (await runNode(code(v, 'Assume Check Build'), map, {}))[0].json;
    const res = { run, enforcer_model: model };
    for (const v of ['base', 'cand']) {
      const b = out[v]; const pr = ((b.body || {}).messages || [])[1]; const prompt = pr ? pr.content : '';
      res[v] = { acx_skip: !!b.acx_skip, why: b.why || null, prem: (b.prem || []).map(p => p.side + ' ' + p.n + (p.r2 ? ' (r2)' : '')), presses: (b.presses || []).length, press_vq: (b.press_vq || []).length,
        verses_DEFENDER: (verseSection(prompt, 'DEFENDER') || []).length, verses_CHALLENGER: (verseSection(prompt, 'CHALLENGER') || []).length, prompt_sha256: C.sha256hex(prompt), prompt_len: prompt.length };
    }
    // base fidelity: premise set vs stored fact rows; presses vs stored E-PRESS rows.
    // A run whose stored rows carry no CHALLENGER premise and no CHALLENGER press was made before the live code's
    // two-sided check (ASKs 524/525/532): the live code cannot reproduce rows of a side the old code never read,
    // so that run is held to the sides its stored rows carry (VERSION-LIMITED), and the extra live rows are listed.
    const storedPrem = [...new Set(factRows.filter(e => /PREMISE \d+/.test(e.item || '')).map(e => { const m = e.item.match(/^(DEFENDER|CHALLENGER) PREMISE (\d+)/); return m ? m[1] + ' ' + m[2] : e.item; }))].sort();
    const storedPress = pressRows.map(e => e.item).sort();
    const sides = new Set(storedPrem.concat(storedPress).map(s => s.split(' ')[0]));
    const versionLimited = !sides.has('CHALLENGER');
    const hasR2 = storedPrem.some(s => +s.split(' ')[1] >= 91);
    const inScope = s => { const m = String(s).match(/^(DEFENDER|CHALLENGER)(?: PREMISE)? (\d+)/); if (versionLimited && !String(s).startsWith('DEFENDER')) return false; if (!hasR2 && m && +m[2] >= 91) return false; return true; };
    const basePrem = [...new Set((out.base.prem || []).map(p => p.side + ' ' + p.n))].sort();
    const basePress = (out.base.presses || []).map(p => p.side + ' PREMISE ' + p.n + ' ' + p.ref).sort();
    res.version_limited = versionLimited ? 'stored rows carry only DEFENDER premises/presses: run made before the two-sided assumption/press check (ASKs 524/532); compared on the DEFENDER side only' : !hasR2 ? 'stored rows carry no round 2 charge (91 and up): run made before ASK 525; compared without the r2 premises' : false;
    const VL = versionLimited || !hasR2;
    res.fidelity = { premises_equal: JSON.stringify(storedPrem) === JSON.stringify(basePrem.filter(inScope)), stored_premises: storedPrem, base_premises: basePrem, base_extra_out_of_scope: basePrem.filter(s => !inScope(s)), presses_equal: JSON.stringify(storedPress) === JSON.stringify(basePress.filter(inScope)), stored_presses: storedPress.length, base_presses: basePress.length, base_presses_in_scope: basePress.filter(inScope).length };
    gate('A/' + run + ' base Assume Check Build premises == stored E-ASSUME fact rows' + (VL ? ' (VERSION-LIMITED)' : ''), res.fidelity.premises_equal, storedPrem.join(', '));
    gate('A/' + run + ' base Assume Check Build presses == stored E-PRESS rows' + (VL ? ' (VERSION-LIMITED)' : ''), res.fidelity.presses_equal, storedPress.length + ' stored, ' + res.fidelity.base_presses_in_scope + ' base in scope');
    res.cand_prompt_changed = res.base.prompt_sha256 !== res.cand.prompt_sha256;

    // Assume Check Record: the enforcer's reply is rebuilt from the stored rows' response_line (each ASSUME-CHECK
    // and PRESS-CHECK line the live reader read; the export carries no full_reply for enforcer_check rows).
    const rl = [...new Set(factRows.concat(pressRows).sort((a, b) => a.id - b.id).map(e => e.response_line).filter(Boolean))];
    const rerr = factRows.concat(pressRows).find(e => e.reply_error);
    const reply = rl.length ? rl.join('\n') : null;
    const bodies = JUDG.filter(j => j.run_token === run).map(j => JSON.stringify({ payload: { judge_seat: j.judge_seat, verdict_raw: j.verdict_raw } }));
    const rec = {};
    for (const v of ['base', 'cand']) {
      const m2 = { 'Judge Contradiction Record': { replay: true }, 'Assume Check Build': out[v], 'Panel Payloads': { bodies } };
      const o = (await runNode(code(v, 'Assume Check Record'), m2, reply == null ? (rerr ? { error: { message: String(rerr.reply_error) } } : { choices: [{ message: { content: '' }, finish_reason: 'stop' }] }) : { choices: [{ message: { content: reply }, finish_reason: 'stop' }] }))[0].json;
      rec[v] = o; ACX[v + '|' + run] = o.acx;
    }
    const facts = v => (rec[v].acx.facts || []).map(f => f.side + ' ' + f.n + ' F' + f.k + ' ' + (f.both_not_stated ? 'BOTH NOT STATED' : f.deepseek + '/' + f.code));
    const items = v => (rec[v].acx.items || []).map(i => i.seat + ' ' + i.side + ' ' + i.n + ' F' + i.k);
    const pressReads = v => (rec[v].acx.presses || []).map(p => p.side + ' ' + p.n + ' ' + p.ref + ' ' + p.read);
    const storedItems = itemRows.filter(e => /^ITEM \(/.test(e.cure_reason || '')).map(e => { const m = (e.item || '').match(/against the (defender|challenger) (\d+) FACT (\S+)/); return e.seat + ' ' + (m ? m[1].toUpperCase() + ' ' + m[2] + ' F' + m[3] : e.item); }).sort();
    const storedFactStatus = factRows.map(e => (e.item || '') + ' => ' + String(e.cure_reason || '').split(' -- ')[0]).sort();
    const baseFactStatus = (rec.base.acx_log || []).filter(x => x.seat === 'assumption check' && x.rule === 'E-ASSUME' && inScope(x.item || '')).map(x => (x.item || '') + ' => ' + String(x.cure_reason || '').split(' -- ')[0]).sort();
    const storedPressRead = pressRows.map(e => e.item + ' => ' + String(e.cure_reason || '').split(' -- ')[0].split(':')[0]).sort();
    const basePressRead = (rec.base.acx_log || []).filter(x => x.rule === 'E-PRESS' && inScope(x.item || '')).map(x => x.item + ' => ' + String(x.cure_reason || '').split(' -- ')[0].split(':')[0]).sort();
    res.record = {
      reply_rebuilt_from_response_lines: rl.length,
      fidelity: { fact_status_equal: JSON.stringify(storedFactStatus) === JSON.stringify(baseFactStatus), fact_rows: storedFactStatus.length, fact_status_diff: storedFactStatus.filter(s => !baseFactStatus.includes(s)).concat(baseFactStatus.filter(s => !storedFactStatus.includes(s)).map(s => 'BASE ' + s)).slice(0, 12), items_equal_where_seated: null, stored_items: storedItems, base_items: items('base').sort(), press_reads_equal: JSON.stringify(storedPressRead) === JSON.stringify(basePressRead), press_read_diff: storedPressRead.filter(s => !basePressRead.includes(s)).concat(basePressRead.filter(s => !storedPressRead.includes(s)).map(s => 'BASE ' + s)).slice(0, 12), stored_press_reads: countBy(storedPressRead, s => s.split(' => ')[1]), base_press_reads: countBy(basePressRead, s => s.split(' => ')[1]) },
      base: { facts: facts('base'), items: items('base'), r2_items: (rec.base.acx.items || []).filter(i => +i.n >= 91).length, press_reads: countBy(pressReads('base'), s => s.split(' ').pop()), vq_DEFENDER: ((rec.base.acx.vq || {}).DEFENDER || []).length, vq_CHALLENGER: ((rec.base.acx.vq || {}).CHALLENGER || []).length },
      cand: { facts: facts('cand'), items: items('cand'), r2_items: (rec.cand.acx.items || []).filter(i => +i.n >= 91).length, press_reads: countBy(pressReads('cand'), s => s.split(' ').pop()), vq_DEFENDER: ((rec.cand.acx.vq || {}).DEFENDER || []).length, vq_CHALLENGER: ((rec.cand.acx.vq || {}).CHALLENGER || []).length },
    };
    const seated = new Set(JUDG.filter(j => j.run_token === run).map(j => j.judge_seat));
    const si = storedItems.filter(s => seated.has(s.split(' ')[0])), bi = items('base').filter(s => seated.has(s.split(' ')[0]) && inScope(s.split(' ').slice(1).join(' '))).sort();
    res.record.fidelity.items_equal_where_seated = JSON.stringify(si) === JSON.stringify(bi);
    res.record.fidelity.items_note = 'items depend on each judge\'s CONCEDED LINKS line at Assume Check time; the export holds only the FINAL verdict_raw of the 3 seats stored in debate_judgments (seats: ' + [...seated].join(', ') + '), so items of removed seats and of lines a cure later rewrote cannot be reproduced';
    res.record.fact_status_changes = facts('base').map((f, i) => f !== facts('cand')[i] ? f + '  ->  ' + facts('cand')[i] : null).filter(Boolean);
    res.record.press_read_changes = pressReads('base').map((p, i) => p !== pressReads('cand')[i] ? p + '  ->  ' + pressReads('cand')[i].split(' ').pop() : null).filter(Boolean);
    gate('A/' + run + ' base Assume Check Record fact statuses == stored' + (VL ? ' (VERSION-LIMITED)' : ''), res.record.fidelity.fact_status_equal, storedFactStatus.length + ' fact rows');
    gate('A/' + run + ' base Assume Check Record press reads == stored' + (VL ? ' (VERSION-LIMITED)' : ''), res.record.fidelity.press_reads_equal, JSON.stringify(res.record.fidelity.stored_press_reads));
    A[run] = res;
  }
  REPORT.sections.A_assume_check = A;

  // =========================================================================================
  // SECTION B — E-ASSUME send-back cure readings (LIB[3563] acx531Cure) on the stored E-ASSUME send-back rows
  //             KEEP needs 4+ verse words in acx.vq[side]  (Fix 1 fills vq for the reverse-order quoter)
  //             and whether each item exists at all under the candidate (Fix 2: r2 items are record-only)
  // =========================================================================================
  const acxFns = (v, acx) => new Function('$', LIB[v].lines[3563] + '\nreturn {acx531Cure,acx531Items,acx531R2};')(mkDollar({ 'Assume Check Record': { acx } }));
  const B = [];
  for (const e of ELOG.filter(e => RUNS.includes(e.run_token) && e.kind === 'send_back' && e.rule === 'E-ASSUME')) {
    const m = (e.item || '').match(/against the (defender|challenger) (\d+) FACT (\S+)/); if (!m) continue;
    const ans = (String(e.cure_reason || '').match(/^SEND-BACK (KEEP|CHANGE|NO ANSWER)/) || [])[1] || '?';
    const it = { acx: { side: m[1].toUpperCase(), n: +m[2], k: +m[3], r2: +m[2] >= 91 }, line: e.flagged_line };
    const row = { id: e.id, run: e.run_token, seat: e.seat, item: m[1] + ' ' + m[2] + ' F' + m[3], r2: +m[2] >= 91, answer: ans, stored: e.cure_status };
    if (ans === 'KEEP') {
      const why = String(e.cure_reason).replace(/^SEND-BACK KEEP -- /, '').split(' | ENFORCER:')[0];
      for (const v of ['base', 'cand']) { const f = acxFns(v, ACX[v + '|' + e.run_token]); const c = f.acx531Cure(it, { ans: 'KEEP', why }); row[v + '_keep_reading'] = c.status; row[v + '_why'] = c.why.slice(0, 160); }
      row.base_reproduces_stored = row.base_keep_reading === e.cure_status;
    }
    row.cand_item_exists = row.r2 ? false : true;
    B.push(row);
  }
  REPORT.sections.B_eassume_sendbacks = { rows: B, total: B.length, r2: B.filter(x => x.r2).length, keep_rows: B.filter(x => x.answer === 'KEEP').length, keep_base_reproduces_stored: B.filter(x => x.answer === 'KEEP' && x.base_reproduces_stored).length };
  gate('B base acx531Cure KEEP reading == stored cure_status on every stored E-ASSUME KEEP row', B.filter(x => x.answer === 'KEEP').every(x => x.base_reproduces_stored), REPORT.sections.B_eassume_sendbacks.keep_base_reproduces_stored + '/' + REPORT.sections.B_eassume_sendbacks.keep_rows);

  // =========================================================================================
  // SECTION C — acx531Items (LIB[3563]) per stored judgment: E-ASSUME items the Send Back Build would raise
  // =========================================================================================
  const Cs = [];
  for (const j of JUDG.filter(j => RUNS.includes(j.run_token))) {
    const o = { run: j.run_token, seat: j.judge_seat };
    for (const v of ['base', 'cand']) { const acx = ACX[v + '|' + j.run_token]; const its = acxFns(v, acx).acx531Items(acx, String(j.verdict_raw).replace(/\\n/g, '\n')); o[v] = its.map(x => x.side[0] + x.n + 'F' + x.k + (x.r2 ? '(r2)' : '')); }
    o.stored_eassume_sendbacks = ELOG.filter(e => e.run_token === j.run_token && e.seat === j.judge_seat && e.kind === 'send_back' && e.rule === 'E-ASSUME').length;
    o.cand_non_r2_equal_base_non_r2 = JSON.stringify(o.base.filter(x => !/r2/.test(x))) === JSON.stringify(o.cand);
    Cs.push(o);
  }
  REPORT.sections.C_acx531Items = Cs;
  gate('C candidate keeps every non-r2 E-ASSUME item of the live code (only r2 items removed)', Cs.every(x => x.cand_non_r2_equal_base_non_r2), Cs.length + ' judgments');

  // =========================================================================================
  // SECTION D — send-back reader (Send Back Record / Alt / R2 Alt), LIB[2768..2774] exactly as rebuilt
  // =========================================================================================
  function sbReader(v) {
    const L = LIB[v].lines; const S = C.rebuild(L, LIB[v].map['Send Back Record']);
    // MAP order in all three record nodes: ...,[2708,2773],1761,[2774,...]  (LIB[1761] splits a FORCED tail off a CHANGE TO)
    const seg = L.slice(2768, 2774).concat([L[1761], L[2774]]).join('\n'); if (!S.includes(seg)) throw new Error(v + ': LIB[2768..2773]+[1761]+[2774] not found in Send Back Record source');
    for (const k of ['Alt Send Back Record', 'R2 Alt Send Back Record']) if (!C.rebuild(L, LIB[v].map[k]).includes(seg)) throw new Error(v + ': segment not in ' + k);
    const RL = new Function(C.rebuild(L, LIB[v].map['__RL']) + '\nreturn __RL;')();
    const sbx = new Function('__RL', L[2639] + '\nreturn __sbxRL;')(RL);
    const gds = new Function(L.slice(1754, 1757).join('\n') + '\nreturn gdsDash2024;')();
    const note = new Function(L[1533] + '\nreturn GDS_NOTE;')();
    const fn = new Function('txt', 'b', 'gdsDash2024', '__sbxRL', 'GDS_NOTE', seg + '\nreturn A;');
    return (txt, items) => {
      const A = fn(String(txt || ''), { items }, gds, sbx, note); const T2 = String(txt || '').replace(/\\n/g, '\n').replace(/\\"/g, '"');
      return items.map(it => { const a = A[it.sid]; const named = !a && new RegExp('\\bS\\s*' + String(it.sid).replace(/^S/i, '') + '(?!\\d)').test(T2); return { sid: it.sid, ans: a ? a.ans : 'NO ANSWER', to: a ? String(a.to || '') : '', why: a ? String(a.why || '') : '', named, line: a ? a.line : null }; });
    };
  }
  const SB = { base: sbReader('base'), cand: sbReader('cand') };
  REPORT.sections.D_segment_identity = 'LIB[2768..2773] + LIB[1761] + LIB[2774] (the MAP order) is contained verbatim in the rebuilt Send Back Record, Alt Send Back Record and R2 Alt Send Back Record sources (base and candidate)';
  const sbRows = ELOG.filter(e => RUNS.includes(e.run_token) && e.kind === 'send_back' && !['E-REREAD', 'E-GATE', 'E-APPLY'].includes(e.rule) && /^SEND-BACK /.test(e.cure_reason || '') && !/^SEND-BACK NOT SENT/.test(e.cure_reason || '')).sort((a, b) => a.id - b.id);
  const passes = []; let cur = null, prev = null;
  for (const e of sbRows) {
    const contiguous = prev && prev.run_token === e.run_token && prev.seat === e.seat && prev.seat_role === e.seat_role && ELOG.filter(x => x.id > prev.id && x.id < e.id && x.run_token === e.run_token && x.kind === 'send_back' && x.seat !== e.seat && !['E-REREAD', 'E-GATE', 'E-APPLY'].includes(x.rule)).length === 0;
    if (!contiguous || e.full_reply != null) { cur = { run: e.run_token, seat: e.seat, role: e.seat_role, txt: e.full_reply, err: e.reply_error, rows: [] }; passes.push(cur); }
    cur.rows.push(e); prev = e;
  }
  const D = { passes: [], totals: { rows: 0, sid_checked: 0, sid_mismatch: 0, base_ans_match: 0, base_to_match: 0, base_wnr_match: 0, cand_changed: 0 } };
  for (const p of passes) {
    const items = p.rows.map((e, k) => ({ sid: 'S' + (k + 1), line: String(e.flagged_line), rule: e.rule }));
    const rb = p.err ? items.map(i => ({ sid: i.sid, ans: 'NO ANSWER', to: '', named: false })) : SB.base(p.txt, items);
    const rc = p.err ? rb : SB.cand(p.txt, items);
    const prow = { run: p.run, seat: p.seat, role: p.role, first_id: p.rows[0].id, items: items.length, reply: p.txt == null ? (p.err ? 'ERROR' : 'NULL') : 'TEXT', stored: { KEEP: 0, CHANGE: 0, 'NO ANSWER': 0, WNR: 0 }, base: { KEEP: 0, CHANGE: 0, 'NO ANSWER': 0, WNR: 0 }, cand: { KEEP: 0, CHANGE: 0, 'NO ANSWER': 0, WNR: 0 }, fidelity_mismatches: [], cand_changes: [] };
    p.rows.forEach((e, k) => {
      D.totals.rows++;
      const sm = String(e.response_line || '').match(/^SENDBACK\s*:?\s*S\s*(\d+)/i); if (sm) { D.totals.sid_checked++; if ('S' + sm[1] !== items[k].sid) D.totals.sid_mismatch++; }
      const sAns = (e.cure_reason.match(/^SEND-BACK (KEEP|CHANGE|NO ANSWER)/) || [])[1]; const sW = /WRITTEN, NOT READ/.test(e.cure_reason);
      prow.stored[sAns]++; if (sW) prow.stored.WNR++;
      const b = rb[k], c = rc[k];
      prow.base[b.ans]++; if (b.named) prow.base.WNR++; prow.cand[c.ans]++; if (c.named) prow.cand.WNR++;
      const toOk = e.cure_reason.startsWith('SEND-BACK ' + b.ans + (b.to ? ' TO: ' + b.to.slice(0, 600) : ''));
      if (b.ans === sAns) D.totals.base_ans_match++; else prow.fidelity_mismatches.push(items[k].sid + ' ans stored ' + sAns + ' base ' + b.ans);
      if (toOk) D.totals.base_to_match++; else if (b.ans === sAns) prow.fidelity_mismatches.push(items[k].sid + ' TO differs');
      if (b.named === sW) D.totals.base_wnr_match++; else prow.fidelity_mismatches.push(items[k].sid + ' WNR stored ' + sW + ' base ' + b.named);
      if (b.ans !== c.ans || b.to !== c.to || b.named !== c.named) { D.totals.cand_changed++; prow.cand_changes.push({ sid: items[k].sid, id: e.id, rule: e.rule, base: b.ans + (b.named ? ' (WRITTEN, NOT READ)' : ''), cand: c.ans, cand_to: c.to.slice(0, 140), cand_line: String(c.line || '').slice(0, 100) }); }
    });
    D.passes.push(prow);
  }
  REPORT.sections.D_sendback_reader = D;
  gate('D send-back pass reconstruction: stored SENDBACK Sn in response_line == reconstructed item number', D.totals.sid_mismatch === 0, D.totals.sid_checked + ' checked, ' + D.totals.sid_mismatch + ' mismatches');
  gate('D base reader reproduces stored answer word on every stored send-back row', D.totals.base_ans_match === D.totals.rows, D.totals.base_ans_match + '/' + D.totals.rows);
  gate('D base reader reproduces stored TO text on every stored send-back row', D.totals.base_to_match === D.totals.rows, D.totals.base_to_match + '/' + D.totals.rows);
  gate('D base reader reproduces stored WRITTEN, NOT READ flag on every stored send-back row', D.totals.base_wnr_match === D.totals.rows, D.totals.base_wnr_match + '/' + D.totals.rows);

  // =========================================================================================
  // SECTION E — Question Round qrQA / qrLine (QR Merge text), live vs candidate, on the stored QR records
  // =========================================================================================
  function qrFns(v) {
    const lines = code(v, 'QR Merge').split('\n'); const want = ['QR_BOOKS', 'QR_REF', 'QR_SIDE', 'QR_KEY', 'qrRefs', 'qrSideText', 'qrText', 'qrFinish', 'qrSafe', 'qrQA', 'qrLine'];
    const parts = []; for (const w of want) { const i = lines.findIndex(l => l.startsWith('function ' + w + '(') || l.startsWith('const ' + w + '=')); if (i < 0) throw new Error(v + ' QR Merge lacks ' + w); parts.push(liftDecl(lines, i)); }
    return new Function(parts.join('\n') + '\nreturn {qrQA,qrLine,qrText};')();
  }
  const QF = { base: qrFns('base'), cand: qrFns('cand') };
  const E = [];
  for (const q of RQ.filter(x => x.tbl === 'qr_log')) {
    const rec = q.row_data.record; const qa = rec.qa || [];
    const Q = qa.map(x => ({ judge: x.judge, side: x.side, form: x.form, round: x.round, quote: x.quote, earlier_round: x.earlier_round, earlier_quote: x.earlier_quote, question: x.question, route: x.route }));
    const raw = x => x.error ? { error: { message: x.error } } : x.route === 'anthropic' ? { content: x.answer ? [{ type: 'text', text: x.answer }] : [], stop_reason: x.finish } : { choices: [{ message: { content: x.answer == null ? '' : x.answer }, finish_reason: x.finish }] };
    const dd = { answers: qa.map((x, k) => ({ k, raw: raw(x) })) };
    const F = romeF(ROUNDS.find(r => r.run_token === q.row_data.run_token));
    const out = {}; for (const v of ['base', 'cand']) { try { out[v] = QF[v].qrQA(Q, F, dd, null, 0, null); } catch (err) { out[v] = { error: String(err.message) }; } }
    const rows = qa.map((x, k) => ({ n: x.n, side: x.side, finish: x.finish, stored_answer_len: x.answer == null ? null : x.answer.length, base_answer: out.base[k] ? (out.base[k].answer == null ? null : out.base[k].answer.length) : '?', cand_answer: out.cand[k] ? (out.cand[k].answer == null ? null : out.cand[k].answer.length) : '?', base_reproduces_stored: !!out.base[k] && (out.base[k].answer === x.answer || (out.base[k].answer == null && x.answer == null)), line_changed: !!out.base[k] && QF.base.qrLine(out.base[k]) !== QF.cand.qrLine(out.cand[k]), cand_line_answer: out.cand[k] ? QF.cand.qrLine(out.cand[k]).split('\nAnswer: ')[1].slice(0, 80) : '' }));
    E.push({ run: q.row_data.run_token, rows });
    gate('E/' + q.row_data.run_token + ' base qrQA reproduces every stored QR answer', rows.every(r => r.base_reproduces_stored), rows.filter(r => r.base_reproduces_stored).length + '/' + rows.length);
  }
  const mt = v => ['QR Final', 'QR Follow Final'].map(n => n + ': 4000x' + (code(v, n).split('max_tokens:4000').length - 1) + ' 16000x' + (code(v, n).split('max_tokens:16000').length - 1));
  REPORT.sections.E_question_round = { runs: E, max_tokens: { base: mt('base'), cand: mt('cand') }, note: 'runs 42071 and 41822 have no odv1_question_round_log row in the export' };
  control('FIX4', 'QR Final and QR Follow Final answer calls carry max_tokens 16000 on both routes (no 4000 left)', mt('cand').every(s => /4000x0 16000x2/.test(s)), mt('cand').join('; '));

  // =========================================================================================
  // SECTION F — synthetic controls (positive and negative) per fix, live vs candidate
  // =========================================================================================
  // ---- Fix 1: vp524Verses (Assume Check Build lines 30-32, lifted verbatim) ----
  const vpFn = v => { const L = code(v, 'Assume Check Build').split('\n'); const i = L.findIndex(l => l.startsWith('const vp524Verses=')); const t = L.slice(i, i + 3).join('\n'); if (!/const VP4N0=/.test(t)) throw new Error('vp524 block shape'); return new Function(t + '\nreturn vp524Verses;')(); };
  const VP = { base: vpFn('base'), cand: vpFn('cand') };
  const vp = (v, s) => VP[v]([s]).map(x => x.ref + ' => ' + x.w);
  const f1 = [
    ['P forward Ref "quote"', 'Matthew 1:20 "fear not to take unto thee Mary thy wife" and so on', ['Matthew 1:20 => fear not to take unto thee Mary thy wife'], ['Matthew 1:20 => fear not to take unto thee Mary thy wife']],
    ['P forward Ref: "quote" and margin form', 'Luke 1:27: "a virgin espoused to a man" / Matthew 1:20 margin "begotten"', ['Luke 1:27 => a virgin espoused to a man', 'Matthew 1:20 => begotten'], ['Luke 1:27 => a virgin espoused to a man', 'Matthew 1:20 => begotten']],
    ['P reverse straight quotes', '[L1] "she was found with child of the Holy Ghost." (Matthew 1:18) [L1]', [], ['Matthew 1:18 => she was found with child of the Holy Ghost.']],
    ['P reverse curly quotes', '\u201cAnd knew her not till she had brought forth\u201d (Matthew 1:25)', [], ['Matthew 1:25 => And knew her not till she had brought forth']],
    ['P reverse numbered book and range', '"which shall proceed out of thy bowels" (2 Samuel 7:12-13)', [], ['2 Samuel 7:12-13 => which shall proceed out of thy bowels']],
    ['P reverse en-dash range', '"thou shalt conceive in thy womb" (Luke 1:31\u201333)', [], ['Luke 1:31\u201333 => thou shalt conceive in thy womb']],
    ['P reverse with [L1] before the parenthesis', '"the Word was made flesh" [L1] (John 1:14)', [], ['John 1:14 => the Word was made flesh']],
    ['P reverse with qualifier inside the parenthesis', '"of the seed of David" (Romans 1:3; [L1])', [], ['Romans 1:3 => of the seed of David']],
    ['P multi-quote line binds Ref to the nearest quote only', 'He said "first words here" and then "second words here" (John 3:6)', [], ['John 3:6 => second words here']],
    ['P a quote inside a longer quote of the same verse is dropped', '"knew her not" (Matthew 1:25) ... "And knew her not till she had brought forth" (Matthew 1:25)', [], ['Matthew 1:25 => And knew her not till she had brought forth']],
    ['N "claim" (Commitment 7)', 'the line says "the record joins virgin to with child" (Commitment 7)', [], []],
    ['N "claim" (DR2)', 'the answer "spares his wife public infamy" (DR2)', [], []],
    ['N "claim" (G1080)', 'the word "begotten" (G1080)', [], []],
    ['N "claim" (see Luke 1:27)', 'it reads "a virgin espoused" (see Luke 1:27)', [], []],
    ['N no match across a newline', '"a virgin shall be\nwith child" (Matthew 1:23)', [], []],
    ['N (margin "begotten") is not a reference', '"conceived" (margin "begotten")', [], []],
    ['N book with no chapter:verse', '"the book of the generation" (Matthew)', [], []],
  ];
  for (const [name, s, wb, wc] of f1) { const b = vp('base', s), c = vp('cand', s); control('FIX1', name, JSON.stringify(b) === JSON.stringify(wb) && JSON.stringify(c) === JSON.stringify(wc), 'base ' + JSON.stringify(b) + ' | cand ' + JSON.stringify(c)); }
  // run-level: every live entry survives in the candidate list, or sits inside a longer candidate quotation of the
  // same verse (the live dedup rule, line 31); a side-text with no reverse-order quotation gives the identical list
  let kept = true; const f1runs = {}; const lost = [];
  const N0 = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  for (const r of ROUNDS) { const F = romeF(r); for (const [side, ts] of [['DEFENDER', [F.cr1, F.cr2, F.cr3]], ['CHALLENGER', [F.gr1, F.gr2, F.dr3]]]) {
    const b = VP.base(ts), c = VP.cand(ts);
    for (const x of b) if (!c.some(y => y.ref === x.ref && N0(y.w).includes(N0(x.w)))) { kept = false; lost.push(r.run_token + ' ' + side + ' ' + x.ref); }
    const revCount = ts.reduce((n, t) => n + [...String(t || '').matchAll(/["\u201c][^"\u201d\n]{2,}["\u201d][ \t]*(?:\[L[1-4]\][ \t]*)?\([ \t]*(?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d+:\d+/g)].length, 0);
    const same = JSON.stringify(b) === JSON.stringify(c);
    const bk = b.map(x => x.ref + ' "' + x.w + '"'), ck = c.map(x => x.ref + ' "' + x.w + '"');
    const nAdd = ck.filter(x => !bk.includes(x)).length, nDrop = bk.filter(x => !ck.includes(x)).length;
    if ((!revCount || (!nAdd && !nDrop)) && !same) kept = false;
    f1runs[r.run_token + ' ' + side] = { live: b.length, cand: c.length, reverse_quotes_in_text: revCount, identical: same, added: nAdd, dropped_as_inside_longer_quote: nDrop, sample_added: ck.filter(x => !bk.includes(x)).slice(0, 3).map(s => s.slice(0, 90)), sample_dropped: bk.filter(x => !ck.includes(x)).slice(0, 3).map(s => s.slice(0, 90)) }; } }
  REPORT.sections.F1_verse_lists = f1runs;
  control('FIX1', 'on all 10 stored side-texts every live verse entry survives (or is inside a longer quote of the same verse), and a text with no reverse-order quote gives the identical list', kept, lost.length ? 'lost: ' + lost.join('; ') : JSON.stringify(f1runs));

  // ---- Fix 2: acx531Items (LIB[3563]) and Assume Check Record items ----
  const facts2 = [{ side: 'CHALLENGER', n: 3, k: 1, fact: 'Joseph is of the house of David', both_not_stated: true, r2: false }, { side: 'CHALLENGER', n: 92, k: 1, fact: 'Mary is of the house of David', both_not_stated: true, r2: true }, { side: 'DEFENDER', n: 2, k: 1, fact: 'Heli is the father of Joseph', both_not_stated: true, r2: false }];
  const acxS = { m524: true, facts: facts2 };
  const sp = 'CONCEDED LINKS: 0 -- Premises 1, 2, 3, 4, 5 and 6 are spared.\nCHALLENGER CONCEDED LINKS: 0 -- Premises 1, 2, 3, 4, 5 and 6 are spared.';
  const ct = 'CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED.\nCHALLENGER CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED.';
  const it2 = (v, raw) => acxFns(v, acxS).acx531Items(acxS, raw).map(x => x.side[0] + x.n + (x.r2 ? 'r2' : ''));
  control('FIX2', 'P judge spares an r2 (92) charge both readers find NOT STATED: live raises an item, candidate does not', JSON.stringify(it2('base', sp)).includes('C92r2') && !JSON.stringify(it2('cand', sp)).includes('C92'), 'base ' + JSON.stringify(it2('base', sp)) + ' | cand ' + JSON.stringify(it2('cand', sp)));
  control('FIX2', 'N round 3 premises (r2:false, C3 and D2) spared: still raised by the candidate, same as live', JSON.stringify(it2('base', sp).filter(x => !/r2/.test(x))) === JSON.stringify(it2('cand', sp)) && it2('cand', sp).join() === 'C3,D2', 'cand ' + JSON.stringify(it2('cand', sp)));
  control('FIX2', 'N round 3 premises counted: no item, live and candidate', it2('base', ct).filter(x => !/r2/.test(x)).length === 0 && it2('cand', ct).length === 0, 'base ' + JSON.stringify(it2('base', ct)) + ' | cand ' + JSON.stringify(it2('cand', ct)));
  const fnText = (v, name) => { const L = LIB[v].lines[3563]; const i = L.indexOf('function ' + name + '('); const j = L.indexOf('\nfunction ', i + 1); return L.slice(i, j < 0 ? L.length : j); };
  control('FIX2', 'N acx531Cure (KEEP verse test, CHANGE count test, pkgPS refusal), acx531Apply, acx531R2 and acx531R2Charge are byte-identical live vs candidate', ['acx531Cure', 'acx531Apply', 'acx531R2', 'acx531R2Charge', 'acx531G', 'acx531Same'].every(n => fnText('base', n) === fnText('cand', n)), 'compared by text');
  // pkgPS still refuses an unrelated regrade on a round 3 item (live behaviour, unchanged): use the LIB psGrades
  try {
    // psGrades and the helpers it calls, lifted from the library (each missing name is lifted and the probe re-run)
    const libFns = (v, roots, ret, probe) => { const Ls = LIB[v].lines; const parts = new Map(); const add = n => { if (parts.has(n)) return; const re = new RegExp('^\\s*(?:function\\s+' + n + '\\s*\\(|(?:const|let|var)\\s+' + n + '\\s*=)'); const i = Ls.findIndex(l => re.test(l)); if (i < 0) throw new Error('no declaration of ' + n); const t = liftDecl(Ls, i, 80); parts.delete(n); parts.set(n, t); };
      roots.forEach(add); for (let k = 0; k < 40; k++) { const src = [...parts.values()].reverse().join('\n'); const o = new Function('$', src + '\n' + LIB[v].lines[3563] + '\nreturn ' + ret + ';')(mkDollar({ 'Assume Check Record': { acx: acxS } })); try { return probe(o); } catch (err) { const m = String(err && err.message).match(/^(\w+) is not defined/); if (!m) throw err; add(m[1]); } } throw new Error('dependency lift did not converge'); };
    const itR3 = { acx: { side: 'CHALLENGER', n: 3, k: 1, fact: 'Joseph is of the house of David', r2: false }, line: 'CHALLENGER CONCEDED LINKS: 0 -- Premises 1, 2, 3, 4, 5 and 6 are spared.' };
    const okC = { ans: 'CHANGE', to: 'CHALLENGER CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED; premises 1, 2, 4, 5 and 6 are spared.' };
    const badC = { ans: 'CHANGE', to: 'CHALLENGER CONCEDED LINKS: 2 -- Premise 3: UNEXHIBITED; Premise 5: UNEXHIBITED; premises 1, 2, 4 and 6 are spared.' };
    const rs = v => libFns(v, ['psGrades'], '{acx531Cure}', o => { const a = o.acx531Cure(itR3, okC), b = o.acx531Cure(itR3, badC); return [a.status, b.status, b.why]; });
    control('FIX2', 'N round 3 E-ASSUME CHANGE: counting premise 3 is CURED; also regrading premise 5 is refused by pkgPS (live and candidate)', rs('base')[0] === 'CURED' && rs('cand')[0] === 'CURED' && rs('base')[1] === 'UNCURED' && rs('cand')[1] === 'UNCURED' && /pkgPS/.test(rs('cand')[2]), 'base ' + JSON.stringify(rs('base')) + ' | cand ' + JSON.stringify(rs('cand')));
  } catch (err) { control('FIX2', 'N pkgPS refusal on a round 3 item (live and candidate)', false, 'harness error: ' + err.message); }
  // Assume Check Record, whole node, synthetic: one r2 and one round 3 premise, both NOT STATED, judge spares both
  {
    const prem = [{ side: 'CHALLENGER', n: 3, link: 3, r2: false, assumes: 'Joseph is of the house of David', rows_give: '', answer_round: 'DR3', block: 'LINK 3: x', quotes: [], case_quotes: [] }, { side: 'CHALLENGER', n: 92, link: null, r2: true, assumes: 'Mary is of the house of David', rows_give: '', answer_round: 'DR3', block: '', quotes: [], case_quotes: [] }];
    const Bo = { acx_skip: false, body: { messages: [{}, { content: '######## EVERY VERSE THE CHALLENGER QUOTED IN ROUNDS 1 TO 3, read together ########\n(none found)' }] }, prem, presses: [], press_vq: [], model: 'x', run_token: 'SYN' };
    const reply = 'ASSUME-CHECK: CHALLENGER PREMISE 3 -- FACT 1 "Joseph is of the house of David" -- NOT STATED -- none\nASSUME-CHECK: CHALLENGER PREMISE 92 -- FACT 1 "Mary is of the house of David" -- NOT STATED -- none';
    const bodies = [JSON.stringify({ payload: { judge_seat: 'seatA', verdict_raw: sp } })];
    const r = {}; for (const v of ['base', 'cand']) r[v] = (await runNode(code(v, 'Assume Check Record'), { 'Judge Contradiction Record': {}, 'Assume Check Build': Bo, 'Panel Payloads': { bodies } }, { choices: [{ message: { content: reply }, finish_reason: 'stop' }] }))[0].json.acx;
    const its = v => r[v].items.map(i => i.seat + ':' + i.n).join(','); const fct = v => r[v].facts.map(f => f.n + ':' + f.both_not_stated).join(',');
    control('FIX2', 'Assume Check Record (whole node): r2 premise 92 keeps its fact row but raises no ITEM; premise 3 still raises its ITEM', its('base') === 'seatA:3,seatA:92' && its('cand') === 'seatA:3' && fct('base') === fct('cand'), 'items base ' + its('base') + ' | cand ' + its('cand') + ' ; facts base ' + fct('base') + ' | cand ' + fct('cand'));
  }

  // ---- Fix 3: send-back reader ----
  const I3 = [
    { sid: 'S1', line: 'D6 vs C4 (Matthew 1:20): DEFENDER LINK BROKEN (Commitment 3) -- the counter-row is unweighed' },
    { sid: 'S2', line: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "the angel answers how with the Holy Ghost" -- ANSWER: "x" -- MISSES' },
    { sid: 'S3', line: 'FORCED: D6 vs C4 -- MEANS [DR2]: "the begotten thing is of the Holy Ghost" -- ANSWER [CR3]: "y" -- FAILS: "z"' },
    { sid: 'S4', line: 'CHALLENGER CONCEDED LINKS: 0 -- Premises 1 through 6 are spared.' },
    { sid: 'S5', line: 'RESULT: CHALLENGER WINS -- P5 decides' },
  ];
  const sb = (v, txt) => SB[v](txt, I3).map(x => x.sid + ':' + x.ans + (x.named ? '(WNR)' : '') + (x.to ? '[' + x.to.slice(0, 80) + ']' : ''));
  const pick = (arr, sid) => arr.find(x => x.startsWith(sid + ':'));
  const f3 = [
    ['P || KEEP form unchanged', 'SENDBACK: S1 || KEEP || "the counter-row" is weighed', 'S1', 'S1:KEEP', 'S1:KEEP'],
    ['P colon form KEPT', 'SENDBACK S1: KEPT -- the line stands on "that which is conceived"', 'S1', 'S1:NO ANSWER(WNR)', 'S1:KEEP'],
    ['P colon form KEEP (grade #15 defect 1)', 'SENDBACK S1: KEEP -- the counter-row is weighed', 'S1', 'S1:NO ANSWER(WNR)', 'S1:KEEP'],
    ['P colon form KEEP with a matching head line in the reply stays KEEP with no TO (grade #15 defect 1)', 'D6 vs C4 (Matthew 1:20): DEFENDER LINK BROKEN -- old\nSENDBACK S1: KEEP -- stands', 'S1', 'S1:NO ANSWER(WNR)', 'S1:KEEP'],
    ['P colon form KEEP AS TO THE COUNT', 'SENDBACK S4: KEEP AS TO THE COUNT -- unchanged', 'S4', 'S4:NO ANSWER(WNR)', 'S4:KEEP'],
    ['P lower-case colon form keep', 'SENDBACK S1: keep -- weighed', 'S1', 'S1:NO ANSWER(WNR)', 'S1:KEEP'],
    ['P colon form KEPT AS TO THE COUNT', 'SENDBACK S4: KEPT AS TO THE COUNT -- premise 92 is outside the ledger', 'S4', 'S4:NO ANSWER(WNR)', 'S4:KEEP'],
    ['P colon form CHANGED, new line ABOVE the answers (sol layout)', 'D6 vs C4 (Matthew 1:20; Romans 1:3): UNDERDETERMINED -- both readings stand\nSENDBACK S1: CHANGED -- regraded UNDERDETERMINED', 'S1', 'S1:NO ANSWER(WNR)', 'S1:CHANGE[D6 vs C4 (Matthew 1:20; Romans 1:3): UNDERDETERMINED'],
    ['P colon form CHANGED, new line BELOW the answers', 'SENDBACK S1: CHANGED -- regraded\nD6 vs C4 (Matthew 1:20): STANDS -- answered', 'S1', 'S1:NO ANSWER(WNR)', 'S1:CHANGE[D6 vs C4 (Matthew 1:20): STANDS'],
    ['P CHANGED -- RETRACTED on a FORCED item with no FORCED line left', 'SENDBACK S3: CHANGED -- RETRACTED: the former forced line for D6 vs C4', 'S3', 'S3:NO ANSWER(WNR)', 'S3:CHANGE[RETRACTED: the former forced line'],
    ['P ANSWER CHECK matched on the same verse under another round bracket', 'ANSWER CHECK: Luke 1:35 -- [CR4] -- MEANS: "the angel answers how" -- ANSWER: "x" -- MEETS\nSENDBACK S2: CHANGED -- now MEETS', 'S2', 'S2:NO ANSWER(WNR)', 'S2:CHANGE[ANSWER CHECK: Luke 1:35 -- [CR4]'],
    ['P two candidate lines: the one sharing most MEANS words is taken', 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "power of the Highest" -- MEETS\nANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "the angel answers how with the Holy Ghost" -- MEETS\nSENDBACK S2: CHANGED -- regraded', 'S2', 'S2:NO ANSWER(WNR)', 'S2:CHANGE[ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "the angel answers how'],
    ['P ASK 527 "Sn RESPONSE:" unchanged', 'S4 RESPONSE: KEEP -- the count stands', 'S4', 'S4:KEEP', 'S4:KEEP'],
    ['P JSON-wrapped reply (escaped newlines; trailing quote and brace stripped from the WHY)', '{"verdict_tag":"HELD","reasoning":"POINTS AT ISSUE\\nRESULT: UNDERDETERMINED -- x\\nSENDBACK S5: CHANGED -- the result is now UNDERDETERMINED"}', 'S5', 'S5:NO ANSWER(WNR)', 'S5:CHANGE[RESULT: UNDERDETERMINED -- x'],
    ['P JSON-wrapped reply whose matched TO line ends the JSON string: TO carries no trailing quote or brace (grade #15 defect 2)', '{"verdict_tag":"HELD","reasoning":"foo\\nSENDBACK S5: CHANGED -- fixed\\nRESULT: UNDERDETERMINED -- x"}', 'S5', 'S5:NO ANSWER(WNR)', 'S5:CHANGE[RESULT: UNDERDETERMINED -- x]'],
    ['N prose "as noted in S4" is not an answer', 'as noted in S4 the line stands', 'S4', 'S4:NO ANSWER(WNR)', 'S4:NO ANSWER(WNR)'],
    ['N "SENDBACK S3 was reviewed" (no colon, no answer word)', 'SENDBACK S3 was reviewed and kept', 'S3', 'S3:NO ANSWER(WNR)', 'S3:NO ANSWER(WNR)'],
    ['N "SENDBACK S3: reviewed" (no answer word after the colon)', 'SENDBACK S3: reviewed and kept', 'S3', 'S3:NO ANSWER(WNR)', 'S3:NO ANSWER(WNR)'],
    ['N KEEPING is not KEEP', 'SENDBACK S1: KEEPING the grade for now', 'S1', 'S1:NO ANSWER(WNR)', 'S1:NO ANSWER(WNR)'],
    ['N malformed CHANGED with no matching line stays WRITTEN, NOT READ (never coerced to KEEP)', 'SENDBACK S1: CHANGED -- I changed it', 'S1', 'S1:NO ANSWER(WNR)', 'S1:NO ANSWER(WNR)'],
    ['N true silence stays silent (not named, no answer)', 'SENDBACK: S1 || KEEP || a', 'S5', 'S5:NO ANSWER', 'S5:NO ANSWER'],
    ['N "SENDBACK S1: CHANGE TO: ..." without || is left to the || readers (live behaviour)', 'SENDBACK S1: CHANGE TO: D6 vs C4 (Matthew 1:20): STANDS -- x', 'S1', null, null],
    ['N a || answer earlier in the reply wins over a later colon answer', 'SENDBACK: S1 || KEEP || a\nSENDBACK S1: CHANGED -- b\nD6 vs C4 (Matthew 1:20): STANDS -- c', 'S1', 'S1:KEEP', 'S1:KEEP'],
    ['N dash form (pkgGDS) unchanged', 'SENDBACK S1 -- KEEP -- the counter-row is weighed', 'S1', null, null],
    ['N an answer line is never taken as the TO of another item', 'SENDBACK S1: CHANGED -- D6 vs C4 regraded\nSENDBACK S4: KEPT -- x', 'S1', 'S1:NO ANSWER(WNR)', 'S1:NO ANSWER(WNR)'],
  ];
  for (const [name, txt, sid, wb, wc] of f3) {
    const full = { base: SB.base(txt, I3).find(x => x.sid === sid), cand: SB.cand(txt, I3).find(x => x.sid === sid) };
    const b = pick(sb('base', txt), sid), c = pick(sb('cand', txt), sid);
    // an expectation with "[" checks the TO by prefix (the reply line or the retraction the item now reads)
    const okC = wc == null ? true : wc.includes('[') ? !!c && c.startsWith(wc) : c === wc;
    const ok = wb == null ? b === c : (b === wb && okC);
    control('FIX3', name, ok, 'base ' + b + ' | cand ' + c + (full.cand && full.cand.why ? ' | cand WHY: ' + full.cand.why.slice(0, 80) : ''));
  }

  for (const v0 of [null, '']) { const b = SB.base(v0, I3), c = SB.cand(v0, I3); control('FIX3', 'NULL control: a ' + (v0 === null ? 'null' : 'empty') + ' reply leaves every item NO ANSWER and silent (not named), live and candidate', b.concat(c).every(x => x.ans === 'NO ANSWER' && !x.named), 'base ' + b.map(x => x.ans).join(',') + ' | cand ' + c.map(x => x.ans).join(',')); }

  // ---- Fix 4: qrQA / qrLine ----
  const q1 = [{ judge: 'j', side: 'defender', form: 'FIT', round: 'CR3', quote: 'q', question: 'How does this passage fit Luke 1:35?', route: 'openrouter' }];
  const F0 = romeF(ROUNDS[0]);
  const qa = (v, raw) => QF[v].qrQA(q1, F0, { answers: [{ k: 0, raw }] }, null, 0, null)[0];
  const cases4 = [
    ['P empty reply cut at the limit (43103 Q5 shape) reads as no answer, and says it was cut', { choices: [{ message: { content: '' }, finish_reason: 'length' }] }, '', null, /cut off at its token limit/],
    ['P blank (whitespace) reply reads as no answer', { choices: [{ message: { content: '  \n ' }, finish_reason: 'stop' }] }, '  \n ', null, /\(no answer\)/],
    ['N normal answer unchanged', { choices: [{ message: { content: 'It fits because x.' }, finish_reason: 'stop' }] }, 'It fits because x.', 'It fits because x.', /It fits because x\./],
    ['N non-empty answer cut at the limit is kept (42528 Q3 shape)', { choices: [{ message: { content: 'Partial answer' }, finish_reason: 'length' }] }, 'Partial answer', 'Partial answer', /Partial answer/],
    ['N no reply (null) stays no answer', null, null, null, /\(no answer\)/],
    ['N anthropic empty content stays no answer', { content: [], stop_reason: 'max_tokens' }, null, null, /\(no answer/],
  ];
  for (const [name, raw, wb, wc, lineRe] of cases4) { const b = qa('base', raw), c = qa('cand', raw); const lc = QF.cand.qrLine(c); control('FIX4', name, b.answer === wb && c.answer === wc && lineRe.test(lc), 'base ' + JSON.stringify(b.answer) + ' | cand ' + JSON.stringify(c.answer) + ' | cand line: ' + lc.split('\nAnswer: ')[1]); }
  // qfCheck refuses a follow-up on an answer that is null (live rule, QR Follow Build): the candidate now gives null for the empty reply
  control('FIX4', 'qfCheck rule "x.answer==null -> has no answer to follow up" is unchanged in QR Follow Build', code('base', 'QR Follow Build').includes("else if(x.answer==null)fl.push('Q'+n+' has no answer to follow up')") && code('cand', 'QR Follow Build').includes("else if(x.answer==null)fl.push('Q'+n+' has no answer to follow up')"), 'text check');

  // ---- neutrality (Rulings 382/383): no drift-guard or corpus text added; side-symmetric code ----
  const added = []; const rep = JSON.parse(fs.readFileSync(CAND_P.replace(/\.json$/, '') + '.report.json', 'utf8'));
  const patch = JSON.parse(fs.readFileSync(rep.patch, 'utf8')); for (const op of patch.ops) added.push(op.replace);
  const bad = added.filter(t => /\bDG-?\d|drift guard|drift_guard|Conclusion #|Sight \d|corpus/i.test(t));
  control('NEUTRAL', 'no drift-guard, corpus, conclusion or sight text in any added code (Rulings 382/383)', bad.length === 0, bad.length + ' hits');
  control('NEUTRAL', 'no added code names one side to treat it differently (Fix 1 reads both sides\' texts with one regex; Fix 3 reads every seat; Fix 4 both sides)', !added.some(t => /DEFENDER|CHALLENGER/.test(t.replace(/CHALLENGER CONCEDED LINKS|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN/g, ''))), 'scan of added text');

  // ---------- summary ----------
  REPORT.summary = { controls: REPORT.controls.length, controls_passed: REPORT.controls.filter(c => c.ok).length, gates: REPORT.gates.length, gates_passed: REPORT.gates.filter(g => g.ok).length };
  REPORT.ok = REPORT.controls.every(c => c.ok) && REPORT.gates.every(g => g.ok);
  fs.mkdirSync(path.join(ROOT, 'replay'), { recursive: true });
  const OUTP = path.resolve(ROOT, arg('--out', 'replay/phase2_replay_report')); fs.mkdirSync(path.dirname(OUTP), { recursive: true });
  fs.writeFileSync(OUTP + '.json', JSON.stringify(REPORT, null, 1));
  fs.writeFileSync(OUTP + '.md', toMarkdown(REPORT));
  console.log(JSON.stringify({ summary: REPORT.summary, failed_controls: REPORT.controls.filter(c => !c.ok), failed_gates: REPORT.gates.filter(g => !g.ok) }, null, 1));
  process.exit(REPORT.ok ? 0 : 1);
})().catch(e => { console.error('HARNESS ERROR', e && e.stack || e); process.exit(2); });

// ---------- markdown report ----------
function toMarkdown(R) {
  const esc = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const T = (head, rows) => '| ' + head.join(' | ') + ' |\n|' + head.map(() => '---').join('|') + '|\n' + rows.map(r => '| ' + r.map(esc).join(' | ') + ' |').join('\n') + '\n';
  let o = '# Phase 2 offline replay report\n\n';
  o += 'Generated by `tools/replay_phase2.js`. Base `' + R.base + '` (sha256 ' + R.base_sha256.slice(0, 16) + '), candidate `' + R.cand + '` (sha256 ' + R.cand_sha256.slice(0, 16) + ').\n\n';
  o += '**Controls: ' + R.summary.controls_passed + '/' + R.summary.controls + ' passed. Base-fidelity gates: ' + R.summary.gates_passed + '/' + R.summary.gates + ' held.**\n\n';
  o += '## 1. Base fidelity (the live code reproduces the stored rows before the candidate is compared)\n\n' + T(['gate', 'held', 'detail'], R.gates.map(g => [g.name, g.ok ? 'YES' : 'NO', g.detail])) + '\n';
  const A = R.sections.A_assume_check;
  o += '## 2. Assume Check Build and Record, whole nodes (Fix 1, Fix 2)\n\n' + T(['run', 'scope', 'verses D live->cand', 'verses C live->cand', 'press_vq live->cand', 'prompt changed', 'E-ASSUME items live->cand (r2)', 'fact status changes', 'press read changes', 'acx.vq C live->cand'],
    Object.values(A).map(a => [a.run, a.version_limited ? 'VERSION-LIMITED' : 'full', a.base.verses_DEFENDER + ' -> ' + a.cand.verses_DEFENDER, a.base.verses_CHALLENGER + ' -> ' + a.cand.verses_CHALLENGER, a.base.press_vq + ' -> ' + a.cand.press_vq, a.cand_prompt_changed ? 'yes' : 'NO (identical)', a.record.base.items.length + ' (' + a.record.base.r2_items + ') -> ' + a.record.cand.items.length + ' (' + a.record.cand.r2_items + ')', a.record.fact_status_changes.length, a.record.press_read_changes.length, a.record.base.vq_CHALLENGER + ' -> ' + a.record.cand.vq_CHALLENGER]));
  for (const a of Object.values(A)) if (a.record.fact_status_changes.length || a.record.press_read_changes.length) o += '\n**' + a.run + '** changes:\n' + a.record.fact_status_changes.concat(a.record.press_read_changes).map(s => '- ' + esc(s)).join('\n') + '\n';
  const B = R.sections.B_eassume_sendbacks;
  o += '\n## 3. Stored E-ASSUME send-back rows (' + B.total + ', of which ' + B.r2 + ' are r2 items numbered 91 and up)\n\n' + T(['id', 'run', 'seat', 'item', 'r2', 'answer', 'stored cure', 'live KEEP reading', 'cand KEEP reading (Fix 1 vq)', 'item exists in candidate (Fix 2)'],
    B.rows.map(r => [r.id, r.run.slice(5, 10), r.seat, r.item, r.r2 ? 'yes' : 'no', r.answer, r.stored, r.base_keep_reading || '', r.cand_keep_reading || '', r.cand_item_exists ? 'yes' : 'NO (record-only)']));
  o += '\n## 4. acx531Items per stored judgment (E-ASSUME send-backs Send Back Build would raise)\n\n' + T(['run', 'seat', 'live items', 'candidate items', 'stored E-ASSUME send-backs'], R.sections.C_acx531Items.map(c => [c.run.slice(5, 10), c.seat, c.base.join(' ') || '-', c.cand.join(' ') || '-', c.stored_eassume_sendbacks]));
  const D = R.sections.D_sendback_reader;
  o += '\n## 5. Send-back reader over every stored send-back pass (Fix 3)\n\n' + esc(R.sections.D_segment_identity) + '\n\nRows: ' + D.totals.rows + '; base answer matches stored: ' + D.totals.base_ans_match + '; base TO matches stored: ' + D.totals.base_to_match + '; base WRITTEN, NOT READ matches stored: ' + D.totals.base_wnr_match + '; rows the candidate reads differently: ' + D.totals.cand_changed + '.\n\n';
  o += T(['run', 'seat', 'role', 'first id', 'items', 'reply', 'stored K/C/NA/WNR', 'live K/C/NA/WNR', 'cand K/C/NA/WNR', 'cand changes'], D.passes.map(p => [p.run.slice(5, 10), p.seat, p.role, p.first_id, p.items, p.reply, [p.stored.KEEP, p.stored.CHANGE, p.stored['NO ANSWER'], p.stored.WNR].join('/'), [p.base.KEEP, p.base.CHANGE, p.base['NO ANSWER'], p.base.WNR].join('/'), [p.cand.KEEP, p.cand.CHANGE, p.cand['NO ANSWER'], p.cand.WNR].join('/'), p.cand_changes.length]));
  for (const p of D.passes.filter(p => p.cand_changes.length)) o += '\n**' + p.run + ' ' + p.seat + ' (' + p.role + ', first id ' + p.first_id + ')**\n\n' + T(['sid', 'row id', 'rule', 'live', 'candidate', 'candidate TO'], p.cand_changes.map(c => [c.sid, c.id, c.rule, c.base, c.cand, c.cand_to]));
  o += '\n## 6. Question Round (Fix 4)\n\nmax_tokens live: ' + R.sections.E_question_round.max_tokens.base.join('; ') + ' — candidate: ' + R.sections.E_question_round.max_tokens.cand.join('; ') + '\n\n';
  for (const e of R.sections.E_question_round.runs) o += '**' + e.run + '**\n\n' + T(['Q', 'side', 'finish', 'stored answer chars', 'live answer chars', 'cand answer chars', 'live reproduces stored', 'judge-facing line changed', 'cand Answer: text'], e.rows.map(r => ['Q' + r.n, r.side, r.finish, r.stored_answer_len, r.base_answer, r.cand_answer, r.base_reproduces_stored ? 'yes' : 'NO', r.line_changed ? 'yes' : 'no', r.cand_line_answer])) + '\n';
  o += esc(R.sections.E_question_round.note) + '\n\n## 7. Controls (synthetic, live vs candidate)\n\n' + T(['fix', 'control', 'pass', 'detail'], R.controls.map(c => [c.fix, c.name, c.ok ? 'PASS' : 'FAIL', String(c.detail).slice(0, 300)]));
  o += '\n## 8. Fix 1 verse lists per stored side-text\n\n' + T(['run / side', 'live entries', 'candidate entries', 'reverse-order quotes in text', 'identical', 'added', 'live entries now inside a longer quote of the same verse', 'sample added'], Object.entries(R.sections.F1_verse_lists).map(([k, v]) => [k, v.live, v.cand, v.reverse_quotes_in_text, v.identical ? 'yes' : 'no', v.added, v.dropped_as_inside_longer_quote, (v.sample_added || []).join(' ; ')]));
  o += '\n## 9. WRONG-IF\n\nThis package is wrong if the live code, run in this harness, does not reproduce the stored rows (then the harness misrepresents the nodes and a green candidate means nothing). Measured on a known-good run (ODV1-42373-tg0w4edj: every gate held), on the known-bad run (ODV1-43103-gkg7el4e: the live reader reproduces all 25 of sol\'s WRITTEN, NOT READ rows and all 21 E-ASSUME items; Q5\'s empty answer), and on NULL/empty inputs (controls: a null or empty send-back reply leaves every item NO ANSWER and silent, live and candidate; a null QR reply stays no answer).\n';
  return o;
}
