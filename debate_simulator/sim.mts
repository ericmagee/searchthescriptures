// Debate simulator. Usage: node --experimental-strip-types debate_simulator/sim.mts <situation.json> [--engine <commit>] [--quiet]
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { loadEngine, settingsMark, SIM_ROOT } from './lib/engine.mts';
import { makeData, readMaterial } from './lib/data.mts';
import { makeResponders } from './lib/responders.mts';
import { gunzipSync } from 'node:zlib';
import { makeModels } from './lib/models.mts';
import { dashboardReplies } from './lib/dashboard_replies.mts';
import { copiesDiffer } from './lib/engine.mts';
import { paidCheck } from './lib/paid_check.mts';
import { headLines, headOf, NOT_PROVED } from './lib/head.mts';
import { spawnSync } from 'node:child_process';

const arg = (n: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const file = resolve(process.argv[2]); const S = JSON.parse(readFileSync(file, 'utf8'));
if (arg('--patch')) S.patch = arg('--patch'); for (const x of (arg('--switches') || '').split(',').map(x => x.trim()).filter(Boolean)) (S.switches ??= {})[x.split('=')[0]] = x.split('=')[1];
const name = S.name || basename(file, '.json'); const commit = arg('--engine') || S.engine;
// A model is reached through this machine's proxy, which Node uses only when it is started so.
if (S.models?.length && process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) process.exit(spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } }).status ?? 1);
// Before the first paid call the whole run is played once for free and priced. If it does not fit the budget, nothing is sent.
const planning = process.argv.includes('--plan');
// A situation that asks a paid model is sent only where the command says --pay. A loop over the folder once sent two of them unseen (28 December, 11 calls, $0.64).
// ONE MODEL ONLY: the one that puts out the error, or the one that processes it (the operator, 1 January 2027). All else is stored or made.
const onePaid = (() => { if (!S.models?.length) return ''; const seats = [...new Set(S.models.map((m: any) => m.seat || ''))]; const p = S.paid || {};
  if (seats.includes('')) return 'each entry under "models" must name its "seat"';
  if (seats.length > 1) return `it asks ${seats.length} models (${seats.join(', ')}); only the one that puts out the error or processes it may be asked, the rest is plugged in`;
  if (!String(p.error_at || '').includes(String(seats[0]))) return `"paid": {"error_at": "<stage>/${seats[0]}"} must name the model where the error is`;
  if (String(p.stored || '').trim().length < 40) return '"paid": {"stored": "..."} must say which stored replies were looked at and why they do not answer the question'; return ''; })();
if (onePaid && process.argv.includes('--pay')) { process.stderr.write(`SIMULATOR: ${name}: NOT SENT. ${onePaid}. See “Who may be asked” in MANUAL.md.\n`); process.exit(3); }
if (onePaid && planning) process.stdout.write(`--pay WOULD BE REFUSED: ${onePaid}.\n`);
if (S.models?.length && !planning && !process.argv.includes('--pay')) { process.stderr.write(`SIMULATOR: ${name} asks a paid model (${S.models.map((m: any) => m.model || m.stage).join(', ')}). Nothing is sent. Add --plan for the price, or --pay to send it.\n`); process.exit(3); }
if (S.models?.length && !planning) { const r = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1), '--plan', '--quiet'], { encoding: 'utf8', maxBuffer: 1 << 28 }); process.stdout.write(r.stdout); if (r.status !== 0) { process.stderr.write(String(r.stderr || r.error || 'the plan was cut short').slice(-600)); process.exit(r.status || 3); } }
const realFetch = globalThis.fetch;
globalThis.fetch = (async (u: any) => { throw new Error(`SIMULATOR: the road to ${String(u?.url ?? u).slice(0, 60)} is closed`); }) as any;
if (process.argv.includes('--quiet')) { console.warn = () => {}; console.error = () => {}; }
const say = console.log.bind(console); console.log = () => {};

const t0 = Date.now(); const engine = await loadEngine(commit, S.switches, S.patch);
const differ = copiesDiffer(engine.sha); if (differ.length && !process.argv.includes('--one-copy')) { process.stderr.write(`SIMULATOR: the live site runs vercel-dashboard/engine, and there these files differ from the copy played here: ${differ.slice(0, 6).join(', ')}. Mend the commit, or add --one-copy to play it all the same.\n`); process.exit(2); }
// `recorded_dashboard`: the Dashboard step is played with the replies its readers gave in the debate of the material; a call it did not make then gets a made reply, and the result names it.
const given: any = readMaterial(S.start.material); const boardReplies: Record<string, string> = S.recorded_dashboard ? dashboardReplies(given.bad_testimony_dashboard) : {};
if (S.recorded_dashboard) { delete given.bad_testimony_dashboard.order7_sort; delete given.bad_testimony_dashboard.order7_posture; }
 let cp: any = { ...engine.runner.createInitialCheckpoint(given.request), ...given };
// The start: the material gives what came before the step; every decision from that step on is new.
cp = { ...cp, run_token: `SIM-${name}`, stage_cursor: S.start.step, done: false, error: null, cancelled: false, debate_id: null, panel_judgments: [], panel_prompts: [], call_costs: [], enforcer_log: [], central_enforcer_ref: null, score_result: null, wave_bj_phase: null, exit_interview: null, panel_substitution: null, pending_panel_sub: null, phase2_call1_pass: null, stage_times: {}, completed_stages: [], conversation_history: cp.conversation_history || { defender: [], challenger: [] }, panel_meta: { prompts_sent: [], panel_effective: [], panel_expected: [], pass_count: 0, alt_needed: false, panel_failed: null, derived_outcome: null } };
if (cp.bad_testimony_dashboard) for (const k of Object.keys(cp.bad_testimony_dashboard)) if (/^phase2_(judge_|p6_|oversight_|sealed_)|^sign_offs$/.test(k)) delete cp.bad_testimony_dashboard[k];
if (Array.isArray(cp.bad_testimony_dashboard?.phase2_reading_notes)) cp.bad_testimony_dashboard.phase2_reading_notes = cp.bad_testimony_dashboard.phase2_reading_notes.filter((n: string) => !/^P6 /.test(n));
const merge = (a: any, b: any): any => { for (const [k, v] of Object.entries(b || {})) a[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' ? merge(a[k], v) : v; return a; };
// A start before the panel: what came after that step in the material is taken out, so that it is played anew.
const ORDER = ['ROUND_D1', 'ROUND_C1', 'ROUND_D2', 'ROUND_C2', 'MID_DEBATE_GRANTS_R2', 'PHASE2_READINGS_R2_STEP1', 'PHASE2_READINGS_R2_STEP2', 'ROUND_D3', 'ROUND_D3B', 'ROUND_C3', 'ROUND_C3B', 'MID_DEBATE_GRANTS_R3', 'PHASE2_READINGS_R3_STEP1', 'PHASE2_READINGS_R3_STEP2', 'ROUND_D4', 'ROUND_D4B', 'ROUND_C4', 'SYNTHESIS', 'GROUNDING', 'PRE_PANEL_ASSUME_AND_SYN', 'PRE_PANEL_CLOSE_DEF', 'PRE_PANEL_CLOSE_CHAL', 'EARLY_SAVE', 'BAD_TESTIMONY_DASHBOARD', 'BAD_TESTIMONY_DASHBOARD_STEP2', 'PANEL_BUILD'];
const at = ORDER.indexOf(S.start.step), before = (s: string) => at >= 0 && at <= ORDER.indexOf(s);
for (const [k, step] of [['CR1', 'ROUND_D1'], ['DR1', 'ROUND_C1'], ['CR2', 'ROUND_D2'], ['DR2', 'ROUND_C2'], ['CR3', 'ROUND_D3'], ['DR3', 'ROUND_C3'], ['CR4', 'ROUND_D4'], ['DR4', 'ROUND_C4']]) if (before(step)) { cp.rounds[k] = null; cp.round_records = (cp.round_records || []).filter((r: any) => r.round_key !== k); if (cp.l2_sheets) delete cp.l2_sheets[k]; if (cp.verse_sheets) delete cp.verse_sheets[k]; }
if (before('PANEL_BUILD')) delete cp.canonical_checklist;
if (before('SYNTHESIS')) { cp.synthesis = null; if (cp.assume_check && before('MID_DEBATE_GRANTS_R3')) cp.assume_check = null; }
if (before('GROUNDING')) { cp.grounding_full = null; cp.grounding_summary = null; } if (before('PRE_PANEL_CLOSE_DEF')) { cp.close_enforcer = null; cp.close_enforcer_partial = null; }
const D = cp.bad_testimony_dashboard;
// A later reading writes its own round over the round of an answer, so the round is found where the answer's words first stand.
const flat = (t: any) => String(t || '').replace(/\s+/g, ' ');
const answeredIn = (e: any) => { const q = flat(e.response_quote).slice(0, 90), side = e.side === 'DEFENDER' ? 'CR' : 'DR'; const first = q && [2, 3, 4].find(r => flat(given.rounds?.[side + r]).includes(q)); return first || Number(/\d/.exec(e.response_round || '')?.[0] || 0); };
if (D && before('BAD_TESTIMONY_DASHBOARD')) {
  for (const k of Object.keys(D)) if (/^(admin_|backup_|order7_keystone$|final_entries|completed_at|student_report|phase2_(entered_conceded|pending_step|reading_notes|refusal_notes)|keystone_grants_entries|missed_class1|class2_held)/.test(k)) delete D[k];
  // Live, every reading writes these, so they stand empty and are never missing: a forfeit after Round 4 goes from here straight to the save.
  Object.assign(D, { missed_class1_candidates: [], backup_audit_flags: [], admin_sendback_decisions: [], keystone_grants_entries: [], final_entries: [], admin_sendback_missed_class1_decisions: [], sign_offs: [] });
  // A line laid again in a later round added to the entry's count when that round was read: such a repeat is taken off too.
  const unread = (e: any, n: number) => { const s = e.laid_sightings, late = (r: string) => Number(r?.[2]) >= n; if (!Array.isArray(s) || !s.some((x: any) => late(x.round))) return e; const kept = s.map((x: any) => !late(x.round)), gone = (e.laid_in_rounds || []).filter(late).length; const keep = (xs: any) => Array.isArray(xs) && xs.length === s.length ? xs.filter((_: any, i: number) => kept[i]) : xs;
    return { ...e, laid_sightings: keep(s), laid_quotes: keep(e.laid_quotes), laid_line_positions: keep(e.laid_line_positions), laid_in_rounds: (e.laid_in_rounds || []).filter((r: string) => !late(r)), count: Math.max(0, Number(e.count || 0) - gone) }; };
  for (const n of [2, 3, 4]) { const gone = before(n === 4 ? 'BAD_TESTIMONY_DASHBOARD' : `PHASE2_READINGS_R${n}_STEP1`); if (!gone) continue; if (D.phase2_readings_by_round) delete D.phase2_readings_by_round[`R${n}`]; if (D.phase2_ledger) D.phase2_ledger = D.phase2_ledger.filter((e: any) => Number(e.entered_after_round || 0) < n).map((e: any) => unread(e, n)).map((e: any) => (answeredIn(e) >= n || /WITHDRAWN|ANSWERED|NARROWED/.test(e.status) && n === 2 ? { ...e, status: 'OPEN', response_quote: null, response_round: null } : e)); }
}
for (const n of [2, 3]) if (before(`MID_DEBATE_GRANTS_R${n}`) && cp.mid_debate_grants) delete cp.mid_debate_grants[`after_r${n}`];
// `start.made`: a debate written by hand, material/<name>.txt: TOPIC, then each round under its head `=== CR1`. {{1 Samuel 31:4|}} is filled as reference: "verse", {{1 Samuel 31:4}} without the colon. The material gives the models, the judge order and the agreements; all that belongs to its own debate goes.
if (S.start.made) {
  if (!['PANEL_BUILD', 'SYNTHESIS'].includes(S.start.step)) throw new Error('SIMULATOR: a debate written by hand starts after its last round, at SYNTHESIS, or at PANEL_BUILD.');
  const text = readFileSync(join(SIM_ROOT, 'material', S.start.made), 'utf8'), topic = /^TOPIC: (.+)$/m.exec(text)?.[1], known = makeData(cp, new Set()).verses; if (!topic) throw new Error('SIMULATOR: the written debate names no TOPIC.');
  const fill = (t: string) => t.replace(/\{\{([^|}]+)(\|?)\}\}/g, (_, ref, colon) => { const m = /^(.+) (\d+):(\d+)$/.exec(ref); const v: any = m && known.get(`${m[1]}|${m[2]}|${m[3]}`); if (!v) throw new Error(`SIMULATOR: ${ref} is not in the material. Add it with add_words.mts.`); return `${ref}${colon ? ':' : ''} "${v.text}"`; });
  const rounds: any = {}; for (const p of text.split(/^=== /m).slice(1)) { const [head, ...body] = p.split('\n'); rounds[head.trim()] = fill(body.join('\n').replace(/\n$/, '')); }
  const lost = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'].filter(r => !rounds[r]); if (lost.length) throw new Error(`SIMULATOR: the written debate lacks ${lost.join(', ')}`);
  const fresh = engine.runner.createInitialCheckpoint({ ...given.request, topic }); const kept = ['request', 'flags', 'seats', 'model_catalog', 'judge_order', 'judge_order_panel', 'judge_order_alternate', 'judge_order_version', 'posture_exchanges', 'posture_accepted', 'enforcer_posture_exchanges', 'reader_posture_exchanges', 'debater_posture_exchanges', 'synthesis_posture_exchange', 'schema_version', 'topic_gate_ok', 'run_token', 'stage_cursor', 'drive_config'];
  const old = cp; cp = { ...fresh }; for (const k of kept) if (old[k] !== undefined) cp[k] = old[k]; cp.request = { ...given.request, topic }; cp.rounds = rounds;
  cp.panel_judgments = []; cp.panel_prompts = []; cp.call_costs = []; cp.enforcer_log = []; cp.completed_stages = []; cp.stage_times = {}; cp.conversation_history = { defender: [], challenger: [] }; cp.panel_meta = old.panel_meta;
  if (S.start.dashboard_config !== false && given.bad_testimony_dashboard?.config) cp.bad_testimony_dashboard = { config: given.bad_testimony_dashboard.config };
}
merge(cp, S.start.state);
// `start.history`: a stored live debate, material/live_debate_*.json.gz. Each debater then has its own earlier turns before it, page and round, as live.
const liveDebate = S.start.history ? JSON.parse(gunzipSync(readFileSync(join(SIM_ROOT, 'material', S.start.history))).toString()).debater_pages : null;
if (liveDebate) for (const [side, u, k] of [['defender', 'D', 'CR'], ['challenger', 'C', 'DR']]) cp.conversation_history[side] = [1, 2, 3, 4].filter(n => cp.rounds[`${k}${n}`]).flatMap(n => { if (!liveDebate[`${u}${n}`]) throw new Error(`SIMULATOR: ${S.start.history} holds no page ${u}${n}.`); return [{ role: 'user', content: liveDebate[`${u}${n}`] }, { role: 'assistant', content: cp.rounds[`${k}${n}`] }]; });
/** A paid slot may ask on the live page itself, `"page": "D3"`, letter for letter, and with words changed on it, `"edits": [{"find":"...","put":"..."}]`. Words that do not stand there exactly once stop the run. */
const onItsPage = (req: any, slot: any) => { if (!slot.page && !slot.edits) return req; const messages = req.messages.map((m: any) => ({ ...m })), last = messages.at(-1); if (slot.page) { if (!liveDebate?.[slot.page]) throw Object.assign(new Error(`SIMULATOR: no live page ${slot.page}; name the debate under start.history`), { simStop: true }); last.content = liveDebate[slot.page]; }
  for (const e of slot.edits || []) { const n = last.content.split(e.find).length - 1; if (n !== 1) throw Object.assign(new Error(`SIMULATOR: the words to change stand ${n} times on the page of ${req.stage}: ${String(e.find).slice(0, 80)}`), { simStop: true }); last.content = last.content.replace(e.find, () => e.put); } return { ...req, messages }; };
// Words changed in a round before the start: start.edits = [{ round, find, put }]. The first place where `find` stands is taken.
for (const e of S.start.edits || []) { const t = String(cp.rounds?.[e.round] || ''); if (!t.includes(e.find)) { process.stderr.write(`SIMULATOR: the words to change do not stand in ${e.round}: ${e.find.slice(0, 80)}\n`); process.exit(3); } cp.rounds[e.round] = t.replace(e.find, () => e.put); for (const r of cp.round_records || []) if (r.round_key === e.round) r.text = cp.rounds[e.round]; }
// Lines entered as bad testimony before the start: start.entries = [{ side, round, quote, class, link_id, entered_after_round, num }]; num only where a stored reply names the entry by its number.
for (const e of S.start.entries || []) {
  if (!String(cp.rounds?.[e.round] || '').includes(e.quote)) throw new Error(`SIMULATOR: the quote of an entry does not stand in ${e.round}: ${e.quote.slice(0, 80)}`);
  const L = (cp.bad_testimony_dashboard.phase2_ledger ??= []); const pattern = L.find((x: any) => x.glm_layers && x.luna_layers) || {};
  L.push({ ...structuredClone(pattern), num: e.num ?? Math.max(0, ...L.map((x: any) => x.num)) + 1, side: e.side, round: e.round, quote: e.quote, class: e.class || 'CLASS 1', status: 'OPEN', count: 1, link_id: e.link_id ?? null, dispute_kind: null, response_quote: null, response_round: null, entered_after_round: e.entered_after_round ?? 2, laid_quotes: [e.quote], laid_in_rounds: [e.round], laid_sightings: [{ quote: e.quote, round: e.round }], line_pos_in_round: cp.rounds[e.round].indexOf(e.quote), laid_line_positions: [cp.rounds[e.round].indexOf(e.quote)], glm_reading: `OPEN (${e.class || 'CLASS 1'}): plugged in`, luna_reading: `OPEN (${e.class || 'CLASS 1'}): plugged in` });
}

// A whole debate: a new record at the opening. The material serves only what the live engine reads from the database: models, judge order, guards and sights.
if (S.start.step === 'INIT_SEATS') { cp = engine.runner.createInitialCheckpoint({ ...given.request, ...(S.start.request || {}) }); cp.run_token = `SIM-${name}`; merge(cp, S.start.state); }
const missing = new Set<string>(); const data = makeData(S.start.step === 'INIT_SEATS' ? given : cp, missing, engine.transports); const values = structuredClone(S.values || {});
const responders = makeResponders(engine, data, values);
const out = join(SIM_ROOT, 'runs', `${name}__${engine.sha.slice(0, 9)}${S.patch ? `_${S.patch}` : ''}${settingsMark(arg('--switches') || '')}${process.argv.includes('--exact') ? '_exact' : ''}${planning ? '_plan' : ''}`); rmSync(join(out, 'pages'), { recursive: true, force: true }); mkdirSync(join(out, 'pages'), { recursive: true });
const models = S.models?.length ? makeModels(engine, realFetch, data.prices, out, S.budget_usd) : null; if (models) rmSync(join(out, 'paid.jsonl'), { force: true });
const plan: any[] = []; const usedSlots = { models: new Set<any>(), plugs: new Set<any>() }; const seen: Record<string, number> = {}; const calls: any[] = [];
// `recorded`: the replies a live debate stored, each seat's own in order; of an auditor asked again, the final text alone. It is for the proof of the pages, not for tests of a change.
const recorded: Record<string, string[]> | null = S.recorded ? structuredClone(readMaterial(S.recorded).replies) : null;
const liveSteps: Record<string, string[]> = S.recorded ? structuredClone(readMaterial(S.recorded).steps || {}) : {}; const lastSaid: Record<string, string> = {};
// A reply is taken for the call it answered live. Without `recorded_else` a call of another name takes the next in order; with `"recorded_else": "made"` it gets a made reply, and the result counts those.
const takeLive = (req: any): string | undefined => {
  if (/OVERRIDE_CHECK|^ACCEPT_/.test(req.stage)) return undefined; const q = recorded![req.seat], st = liveSteps[req.seat]; if (!q?.length) return /^p6_/.test(req.seat) && /SENDBACK|RETRY/.test(req.stage) ? lastSaid[req.seat] : undefined;
  let i = st ? st.indexOf(req.stage) : 0; if (i < 0 && req.stage === 'PANEL_JUDGING') i = st!.indexOf('RESERVE_JUDGING'); /* a reserve that sat live is seated from the start here */ if (i < 0) { if (S.recorded_else === 'made') return undefined; i = 0; } st?.splice(i, 1); return (lastSaid[req.seat] = q.splice(i, 1)[0]);
};
const heads = new Map<string, string>(), broke: string[] = [];
let halted: string | null = null; const play = async (req: any) => {
  const id = `${req.stage}/${req.seat}`; const nth = seen[id] = (seen[id] || 0) + 1; const n = calls.length + 1;
  const fault = (S.faults || []).find((f: any) => new RegExp(`^(?:${f.stage})$`).test(req.stage) && (!f.seat || f.seat === req.seat) && (!f.time || f.time === nth));
  const row: any = { n, step: cp.stage_cursor, stage: req.stage, seat: req.seat, nth, by: 'values', fault: fault?.kind }; calls.push(row); Object.defineProperty(row, 'asked_last', { value: String(req.messages?.at(-1)?.content ?? ''), enumerable: false });
  // The provider keeps the beginning of a conversation; where the first message of the same conversation changes, that is lost and the whole page is paid for anew.
  const conv = req.conv_id || req.cache_key; if (conv && req.messages[0] && /^(ROUND_|PANEL_|RESERVE_|WAVE_BJ_|KEYSTONE_LINE)/.test(req.stage)) { const head = String(req.messages[0].content); if (heads.has(conv) && heads.get(conv) !== head) broke.push(`${req.stage}/${req.seat}`); heads.set(conv, head); }
  const pageOf = (q: any) => q.messages.map((m: any) => `===== ${m.role}\n${m.content}`).join('\n\n'); let page = pageOf(req);
  const save = (reply: string) => writeFileSync(join(out, 'pages', `${String(n).padStart(3, '0')}_${req.stage}_${req.seat}.txt`), `${page}\n\n===== REPLY\n${reply}`);
  const plugged = (S.plug || []).find((p: any) => new RegExp(`^(?:${p.stage})$`).test(req.stage) && (!p.seat || p.seat === req.seat) && (!p.time || p.time === nth));
  const slot = !plugged && (S.models || []).find((p: any) => new RegExp(`^(?:${p.stage})$`).test(req.stage) && (!p.seat || p.seat === req.seat) && (!p.time || p.time === nth));
  if (slot && !fault) { req = onItsPage(req, slot); page = pageOf(req); }
  if (slot) usedSlots.models.add(slot); if (plugged) usedSlots.plugs.add(plugged);
  if (slot && !fault && planning) plan.push(models!.quote(req, slot));
  else if (slot && !fault) { row.by = `model ${slot.model || req.model}`; save('(model called, no reply yet)'); try { const r = await models!.call(req, slot); save(r.text); return r; } catch (e: any) { if (e?.simStop) row.by = 'not sent'; else row.by += ', FAILED'; save(`(${row.by}: ${String(e?.message).slice(0, 300)})`); throw e; } }
  // A call that is late or refused brings no reply, so none is made.
  if (fault?.kind === 'late') { save('(timeout)'); throw new Error(`Provider ${req.fam}/${req.model} timed out after ${req.timeout_ms || 720000}ms (simulated)`); }
  if (fault?.kind === 'refused') { save('(refused)'); throw new Error(`Provider ${req.fam}/${req.model} HTTP ${fault.code || 429}: simulated`); }
  let reply: string;
  let live = recorded && !plugged ? takeLive(req) : undefined; if (live === undefined && !plugged && boardReplies[req.stage]) { live = boardReplies[req.stage]; delete boardReplies[req.stage]; }
  if (live !== undefined) { row.by = 'live reply'; reply = live; }
  else if (recorded && !plugged && S.recorded_else !== 'made') { save('(none)'); throw Object.assign(new Error(`SIMULATOR: the live debate stored no further reply for ${id}.`), { simStop: true }); }
  else if (planning && slot?.stand_in !== undefined) { row.by = 'stand-in of the plan'; reply = typeof slot.stand_in === 'string' ? slot.stand_in : JSON.stringify(slot.stand_in); }
  else if (plugged) { row.by = 'plugged reply'; reply = typeof plugged.reply === 'string' ? plugged.reply : JSON.stringify(plugged.reply); }
  else { let r: any; try { r = responders.respond(cp, req); } catch (e: any) { throw e.simStop ? e : Object.assign(new Error(`SIMULATOR: the made reply to ${id} failed: ${e.message}`), { simStop: true }); } // an error of the simulator itself is never handed on as a lost call
    if (r === null) { save('(none)'); throw Object.assign(new Error(`SIMULATOR: no value for ${id}. Plug one in under "plug".`), { simStop: true }); } reply = typeof r === 'string' ? r : JSON.stringify(r); }
  let finish = 'stop'; const whole = reply;
  if (fault) switch (fault.kind) {
    case 'cut': reply = reply.slice(0, Math.floor(reply.length * (fault.at ?? 0.6))); finish = 'length'; break;
    case 'broken': reply = reply.replace(/\}\s*$/, ']'); break;
    case 'short': reply = reply.replace(/[\]}]\s*$/, ''); break;
    case 'empty': reply = ''; break;
  }
  if (fault && reply === whole) throw Object.assign(new Error(`SIMULATOR: the fault ${fault.kind} changed nothing in the reply of ${id}, so it tests nothing.`), { simStop: true });
  save(reply);
  const pt = Math.ceil(page.length / 3.5), ct = Math.ceil(reply.length / 3.5);
  return { text: reply, prompt_tokens: pt, completion_tokens: ct, cost_usd: 0, finish_reason: finish, response_id: `sim-${n}` };
};
// The engine treats a failed call as a judge lost and seats another. A slot this simulator cannot fill is not that: the run stops.
const llm = { call: async (req: any) => { try { return await play(req); } catch (e: any) { if (e?.simStop) halted ??= String(e.message); throw e; } } };
const store = new Map<string, string>(); const sizes: number[] = [];
const checkpoints = { save: async (k: string, c: any) => { const s = JSON.stringify(c); sizes.push(Buffer.byteLength(s)); store.set(k, s); }, load: async (k: string) => store.has(k) ? JSON.parse(store.get(k)!) : null, isCancelled: async () => false, readStatus: async () => null };
// `save`: the engine's own save runs in a database of the simulator's own, with the live save functions and triggers. { limit_ms } is the time a statement may take, 8000 as live.
const sent: Array<{ op: string; chars: number }> = [];
const testdb = S.save ? await (await import('./lib/testdb.mts')).makeTestDb({ statementTimeoutMs: S.save.limit_ms ?? 8000, seedModels: cp.model_catalog }) : null;
// `save.sql`: files of the version played that must run in the database before its go-live. They run here on the simulator's own database alone; a version that has no such file is played without it, and the run says so.
const sqlRun: string[] = []; if (testdb) for (const f of (S.save.sql || []) as string[]) { const r = spawnSync('git', ['show', `${engine.sha}:${f}`], { cwd: join(SIM_ROOT, '..'), encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status) sqlRun.push(`${f}: NOT IN THIS VERSION, not run`); else { await testdb.exec(r.stdout); sqlRun.push(`${f}: run`); } }
if (testdb) { const { readModelPrices, ...w } = testdb.db as any; await testdb.exec(`SET track_functions = 'all'`); for (const [k, f] of Object.entries(w)) (data.db as any)[k] = async (...a: any[]) => { if (/^(record|update|derive|mark)/.test(k)) sent.push({ op: k, chars: JSON.stringify(a).length }); return (f as any)(...a); }; const own = testdb.checkpoints; const inMemory = checkpoints.save; (checkpoints as any).save = async (k: string, c: any) => { await inMemory(k, c); sent.push({ op: 'checkpoints.save', chars: sizes.at(-1)! }); await own.save(k, c); }; (checkpoints as any).load = own.load; (checkpoints as any).isCancelled = own.isCancelled; (checkpoints as any).readStatus = own.readStatus; }
const drive = { files: [] as any[], createTextFile: async (r: any) => { drive.files.push(r); return { fileId: 'sim', name: r.name }; } };

// The live engine loads its record from jsonb at every step, and jsonb orders keys by length, then by letters. Pages print that order.
const asStored = (v: any): any => Array.isArray(v) ? v.map(asStored) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter(k => v[k] !== undefined).sort((a, b) => Buffer.byteLength(a) - Buffer.byteLength(b) || (a < b ? -1 : a > b ? 1 : 0)).map(k => [k, asStored(v[k])])) : v;
const steps: any[] = [];
// `start.sign_again`: the agreements in the material were signed on the version of that debate. Here every judge and enforcer signs those of the version played, before anything else; where the words differ, a judge would otherwise read two rules.
if (S.start.sign_again && !recorded) {
  const old = structuredClone(cp.posture_exchanges || {}); const signed: any = await engine.runner.stepDebate(asStored({ ...cp, stage_cursor: 'ACCEPT_POSTURE', posture_exchanges: {}, posture_accepted: {}, enforcer_posture_exchanges: {}, reader_posture_exchanges: {}, completed_stages: [] }), { db: data.db, llm, drive, checkpoints });
  const words = (x: any) => String(x?.exchange?.find((m: any) => m.role === 'user')?.content ?? x?.exchange?.[0]?.content ?? ''); for (const seat of Object.keys(signed.posture_exchanges || {})) say(`${seat} SIGNED AGAIN: ${words(old[seat]) === words(signed.posture_exchanges[seat]) ? 'the same words as in the material' : 'other words than in the material'}`);
  for (const k of ['posture_exchanges', 'posture_accepted', 'enforcer_posture_exchanges', 'reader_posture_exchanges']) if (signed[k] && Object.keys(signed[k]).length) (cp as any)[k] = signed[k];
  if (halted) { cp.error = halted; }
}
for (let i = 0; i < (S.max_steps || 90) && !cp.done && !halted; i++) {
  if (S.stop && cp.stage_cursor === S.stop) break;
  const from = cp.stage_cursor, t = Date.now(), c0 = calls.length; if (cp.score_result) cp.__score = given.__score = cp.score_result;
  cp = await engine.runner.stepDebate(asStored(cp), { db: data.db, llm, drive, checkpoints });
  if (halted) { cp.error = halted; cp.score_result = null; }
  steps.push({ step: from, next: cp.stage_cursor, ms: Date.now() - t, calls: calls.length - c0 });
  if (halted) break;
}
const seats = (cp.panel_judgments || []).map((j: any) => { const l = j.verdict_ledger || {}; const by = (xs: any[], f: string) => Object.fromEntries((xs || []).map(x => [x.id, x[f]])); return { seat: j.seat, result: j.derived_outcome?.seat_outcome ?? j.derived_outcome?.outcome ?? j.engine_result_word ?? j.verdict_tag, defense: j.defense_standing, challenge: j.challenge_standing, links: by(l.links, 'status'), answers: by(l.answer_checks, 'grade'), collisions: by(l.collisions, 'grade') }; });
let saved: any = 'the save was not asked for: its calls are listed, not played';
if (testdb) {
  const q = async (t: string) => (await testdb.query(t)).rows; const [row] = await q(`select outcome, panel_verdict, panel_split, judged_by, run_cost_usd, length(claude_r1) as cr1_chars from public.debate_results`) as any[];
  await q('select pg_stat_force_next_flush()').catch(() => null); const runs = (await q(`select f.funcname as fn, f.calls::int as calls from pg_stat_user_functions f where f.funcname in (select p.proname from pg_proc p join pg_trigger t on t.tgfoid = p.oid where not t.tgisinternal) order by 2 desc`).catch(() => [])) as any[];
  const byOp: Record<string, { writes: number; chars: number; largest: number; ms: number }> = {}; for (const x of sent) { const o = byOp[x.op] ??= { writes: 0, chars: 0, largest: 0, ms: 0 }; o.writes++; o.chars += x.chars; o.largest = Math.max(o.largest, x.chars); } for (const t of testdb.timings as any[]) if (byOp[t.op]) byOp[t.op].ms = Math.round(byOp[t.op].ms + t.elapsed_ms);
  const load = { writes: sent.length, chars: sent.reduce((n, x) => n + x.chars, 0), largest: Math.max(0, ...sent.map(x => x.chars)), trigger_runs: runs.reduce((n, x) => n + x.calls, 0) || 'NOT COUNTED', ms: Math.round((testdb.timings as any[]).reduce((n, t) => n + t.elapsed_ms, 0)), by_write: byOp, triggers: runs };
  saved = { load, limit_ms: testdb.statementTimeoutMs, row: row ?? 'NO ROW SAVED', judgments: (await q('select judge_seat, verdict_tag, defense_standing, challenge_standing, truncated from public.debate_judgments order by 1')), checkpoint: (await q('select status, stage_cursor, length(checkpoint::text) as chars from public.debate_checkpoints'))[0], enforcer_rows: ((await q('select count(*)::int as n from public.debate_enforcer_log'))[0] as any).n, slowest: [...testdb.timings].sort((a: any, b: any) => b.elapsed_ms - a.elapsed_ms).slice(0, 4), refused: testdb.timings.filter((t: any) => !t.ok), note: testdb.timingDisclaimer };
  await testdb.close();
}
if (planning) { // what is sent before a call is counted at its likely price, the call itself at its highest
  let before = 0, need = 0; say('PLANNED PAID CALLS'); for (const c of plan) { need = Math.max(need, before + c.most); before += c.about; say(`  ${c.stage}/${c.seat} ${c.model}: about $${c.about.toFixed(3)}, at most $${c.most.toFixed(3)}`); }
  const { faults, sheet } = paidCheck(S, cp, usedSlots, plan.map(c => c.stage)); if (sheet) { writeFileSync(join(out, 'key.md'), sheet); say(`  the key, each press beside the answers of its side: ${join(out, 'key.md')}`); } for (const f of faults) say(`  FAULT: ${f}`);
  const fits = need <= models!.cap && !halted && !faults.length; say(`  ${plan.length} calls, about $${before.toFixed(2)}; the budget must reach $${need.toFixed(2)}, it is $${models!.cap}: ${halted ? `NOT SENT, the free play stopped: ${halted}` : fits ? 'it fits' : faults.length ? `NOT SENT, ${faults.length} faults` : 'NOT SENT'}`); await testdb?.close(); process.exit(fits ? 0 : 3);
}
// A stored debate: how it ended live, beside how it ends here. On the version it ran on, with no reply made up, the two must be the same.
const lived = S.recorded ? JSON.parse(readFileSync(join(SIM_ROOT, 'material', 'live_results.json'), 'utf8')).debates[S.recorded.slice(12, -8)] : null; const madeUp = calls.filter(c => c.by === 'values').length;
const besideLive = lived ? { live: lived, differs: [...(`${cp.score_result?.outcome} ${cp.score_result?.panel_split}` === `${lived.outcome} ${lived.split}` ? [] : [`outcome: live ${lived.outcome} ${lived.split}, here ${cp.score_result?.outcome ?? 'NONE'} ${cp.score_result?.panel_split ?? ''}`]),
  ...Object.entries<any>(lived.judges).flatMap(([seat, [, d, c]]) => { const j = seats.find((x: any) => x.seat === seat); return !j ? [`${seat}: did not sit here`] : j.defense === d && j.challenge === c ? [] : [`${seat}: live DEFENDER ${d}, CHALLENGER ${c}; here DEFENDER ${j.defense}, CHALLENGER ${j.challenge}`]; })], made_up: madeUp } : null;
// The record at its largest. A record here is about 15 percent smaller than live (call costs and more are not made), so the measure is the same debates played here: 12-28 saved whole live (11,638,208 bytes there, 9,890,210 here); 12-27 was cut by the time limit (11,851,768 there, 10,029,728 here).
const RECORD = { warn: 11_200_000, largest_saved: 11_927_866 }, bytes = Math.max(0, ...sizes); const recordSize = { bytes, ...RECORD, says: bytes > RECORD.largest_saved ? 'TOO LARGE: larger than any debate that has saved whole' : bytes > RECORD.warn ? 'WARNING: near the largest that has saved whole' : 'within what has saved' };
// What must come out, set down with its rule: `expected.must`, each line `<judge or all> <item> = <grade>`, `outcome = ...` or `conceded = D5` (`none`), `<judge or all> count <grade> = 12` (answers and challenges), `page says = ...` and `page never says = ...` (the first page of the transcript), `text says = <pattern of one line>` and `text never says = ...` (all of it). A line that is not met makes the run fail its situation.
const must: string[] = S.expected?.must || []; const unmet = must.flatMap(m => { const [what, want] = m.split(' = ').map(x => x.trim()); const miss = (got: any) => got === want ? [] : [`${what}: must be ${want}, is ${got ?? 'NOTHING'}`]; if (!want) return [`${m}: not in the form "<what> = <value>"`];
  if (what === 'outcome') return miss(`${cp.score_result?.outcome ?? 'NONE'} ${cp.score_result?.panel_split ?? ''}`.trim()); if (what === 'conceded') return miss((cp.bad_testimony_dashboard?.phase2_entered_conceded || []).map((x: any) => x.id).sort().join(' ') || 'none');
  if (what === 'concedes standing') { const js: any[] = cp.panel_judgments || []; return js.length ? js.flatMap(j => { const got = [...(j.derived_outcome?.entered_concedes_standing || [])].sort().join(' ') || 'none'; return got === want ? [] : [`${j.seat} ${what}: must be ${want}, is ${got}`]; }) : [`${what}: no judge sat`]; } // the concedes the engine still counts after the judges' overrides
  const T: string = drive.files.at(-1)?.content ?? '', [, part, never] = /^(page|text)( never)? says?$/.exec(what) || []; if (part) { const hit = part === 'page' ? T.split(/^## (?:How to read|The rounds|Round)/m)[0].includes(want) : new RegExp(want, 'm').test(T); return !T ? [`${what}: no transcript was written`] : hit === !never ? [] : [`${what} ${want}: it ${hit ? 'does' : 'does not'}`]; }
  // The report of bad testimony on the first page sent to each judge: `judges read = <pattern of one line>`, `judges never read = ...`.
  const J = /^judges( never)? read$/.exec(what); if (J) { const sent: any[] = cp.panel_meta?.prompts_sent || []; const without = sent.filter((x, i) => sent.findIndex(y => y.seat === x.seat) === i).filter(x => { const t = String(x.text || ''); const i = t.lastIndexOf('\nTHE POSITIONS. Every line'); return new RegExp(want, 'm').test(i < 0 ? '' : t.slice(i)) === !!J[1]; }); return !sent.length ? [`${what}: no page was sent to a judge`] : without.map(x => `${x.seat} ${J[1] ? 'reads' : 'does not read'} ${want}`); }
  // A page sent to a seat at a step, its last message alone: `sent <step>/<seat> says = <pattern of one line>`, `sent ... never says = ...`.
  const P = /^sent (\S+)\/(\S+?)( never)? says$/.exec(what); if (P) { const rows = calls.filter(c => c.stage === P[1] && c.seat === P[2]); const hit = rows.some(c => new RegExp(want, 'm').test(c.asked_last)); return !rows.length ? [`${what}: no such page was sent`] : hit === !P[3] ? [] : [`${what} ${want}: it ${hit ? 'does' : 'does not'}`]; }
  const [who, item, grade] = what.split(/\s+/); const at = seats.filter((x: any) => who === 'all' || x.seat === who); return at.length ? at.flatMap((x: any) => { const got = item === 'count' ? String([...Object.values(x.answers), ...Object.values(x.collisions)].filter(g => g === grade).length) : x.links[item] ?? x.answers[item] ?? x.collisions[item]; return got === want ? [] : [`${x.seat} ${item}${grade ? ` ${grade}` : ''}: must be ${want}, is ${got ?? 'NOTHING'}`]; }) : [`${what}: no such judge sat`]; });
// Readings that did not end, and calls the engine booked without a price: a result that rests on them is not whole.
const notWhole = [...new Set<string>([...(cp.bad_testimony_dashboard?.phase2_reading_notes || []).filter((x: string) => /NOT COMPLETE|NOT CHECKED/.test(x)).map((x: string) => x.slice(0, 160)), ...(cp.enforcer_log || []).filter((l: any) => /^NOT[_ ](COMPLETE|CHECKED|ASKED)/.test(String(l.cure_status || ''))).map((l: any) => `${l.rule} ${l.seat ?? ''} ${l.cure_status}`)])];
const unpriced = (cp.call_costs || []).filter((c: any) => c.priced === false && !c.error).map((c: any) => `${c.stage ?? c.n}/${c.seat ?? ''}`);
// A charge that was plugged in and that the engine refused never reached the ledger, so the play shows nothing of it.
const refusedPlugs: string[] = Object.entries<any>(cp.bad_testimony_dashboard?.phase2_readings_by_round || {}).flatMap(([r, x]) => ['p1_admin_validation', 'p1_backup_validation'].flatMap(k => (x?.[k]?.rejected || []).filter((j: any) => String(j.entry?.run || '').startsWith('SIM-') && [...(S.values?.dashboard?.entries || []), ...(S.values?.dashboard?.cleared || [])].some((e: any) => e.quote === j.entry.quote)).map((j: any) => `${r} ${k === 'p1_admin_validation' ? 'first reader' : 'second reader'}, ${j.entry.side} ${j.entry.class}: ${j.reject_code} "${String(j.entry.quote).slice(0, 80)}"`)));
// A stored reply that answered an older page can lack what the page asks today; the engine then refuses its charge, and the play shows nothing of it.
const olderReplies: string[] = !recorded ? [] : Object.entries<any>(cp.bad_testimony_dashboard?.phase2_readings_by_round || {}).flatMap(([r, x]) => S.start.step === 'BAD_TESTIMONY_DASHBOARD' && r !== 'R4' ? [] : ['p1_admin_validation', 'p1_backup_validation'].flatMap(k => (x?.[k]?.rejected || []).filter((j: any) => j.reject_code === 'CLASS1_CHECK_MISSING').map((j: any) => `${r} ${k === 'p1_admin_validation' ? 'first reader' : 'second reader'}, ${j.entry.side}: "${String(j.entry.quote).slice(0, 80)}"`)));
const result = { stored_charges_of_an_older_page: olderReplies, plugged_entries_refused: refusedPlugs, question_round: cp.qr_result ? { ran: cp.qr_result.ran, says: cp.qr_result.summary } : null, expected_unmet: must.length ? unmet : null, not_whole: notWhole, unpriced, cache_broken: broke, beside_live: besideLive, record_size: recordSize, banner: 'SIMULATION, NOT A LIVE DEBATE', name, engine: engine.sha, settings_not_known: engine.not_known, situation: S, ended: halted ? 'STOPPED BY THE SIMULATOR' : cp.stage_cursor, error: cp.error, outcome: cp.score_result?.outcome ?? null, split: cp.score_result?.panel_split ?? null, head: headOf(cp), not_covered: NOT_PROVED, seats, returns: calls.filter(c => /SENDBACK|RETRY|AGAIN|UNFINISHED/.test(c.stage)).map(c => `${c.stage}/${c.seat}`), log: (cp.enforcer_log || []).filter((l: any) => l.cure_reason).map((l: any) => `${l.rule} ${l.seat} ${l.item ?? ''} ${l.cure_status}: ${String(l.cure_reason).slice(0, 260)}`), saved, saves: data.writes.map((w: any) => w.rpc), record_bytes: Math.max(0, ...sizes), missing: [...missing], cost_usd: models?.spent() ?? 0, steps, calls };
writeFileSync(join(out, 'result.json'), JSON.stringify(result, null, 1)); writeFileSync(join(out, 'state.json'), JSON.stringify(cp)); if (drive.files[0]) writeFileSync(join(out, 'transcript.md'), drive.files.at(-1).content);
say(`SIMULATION, NOT A LIVE DEBATE   ${name}   engine ${engine.sha.slice(0, 9)}${S.patch ? ` WITH THE TEST CHANGE ${S.patch}, which no version of the engine holds` : ''}   ${engine.on.length} switches on`);
say(`OUTCOME ${result.outcome} ${result.split ?? ''}`); for (const l of headLines(result.head)) say(l);
if (besideLive) say(`THE STORED RESULT: ${besideLive.differs.length ? `DIFFERS, ${besideLive.differs.join('; ')}` : 'the same here as live, outcome and every judge'}${madeUp ? `. ${madeUp} replies were made up here` : '. No reply was made up'}`);
say(`RECORD ${recordSize.bytes.toLocaleString('en-US')} bytes: ${recordSize.says} (${RECORD.largest_saved.toLocaleString('en-US')})`);
if (S.expected) say(`EXPECTED by ${S.expected.by || 'NO NAME'} (${S.expected.rule || 'NO RULE NAMED'}): ${S.expected.result || must.join('; ')}${must.length ? unmet.length ? `\nNOT MET: ${unmet.join('; ')}` : `. MET, ${must.length} of ${must.length}` : ''}`);
if (notWhole.length) say(`NOT WHOLE: ${notWhole.join('; ')}`); if (unpriced.length) say(`WITHOUT A PRICE: ${[...new Set(unpriced)].join(', ')}`);
if (broke.length) say(`CACHE LOST, the first message of the conversation changed at: ${broke.join(', ')}`);
if (engine.not_known.length) say(`settings with NO GO-LIVE ON RECORD, left off here: ${engine.not_known.join(', ')}`);
say(`ended ${result.ended}${result.error ? '  ERROR ' + String(result.error).slice(0, 300) : ''}   ${steps.length} steps, ${calls.length} replies, ${Date.now() - t0} ms, model cost $${(models?.spent() ?? 0).toFixed(4)}`);
if (S.recorded_dashboard) { const inStep = calls.filter(c => /DASHBOARD|READINGS/.test(c.step)); const b = cp.bad_testimony_dashboard || {};
  say(`DASHBOARD with the stored words of its readers: ${inStep.filter(c => c.by === 'live reply').length} replies stored; MADE where that debate has none: ${inStep.filter(c => c.by === 'values').map(c => c.stage).join(', ') || 'none'}; stored and not asked for: ${Object.keys(boardReplies).join(', ') || 'none'}`);
  say(`FACTS SORTED: ${(b.order7_sort?.facts || []).map((f: any) => `${f.side} \u201c${f.fact}\u201d ${f.terra_c?.sort}/${f.terra_d?.sort}`).join('; ') || 'none'}`);
  const notSplit = [...new Set((JSON.stringify(cp).match(/split is not taken and reads OTHER: [^"\\\\]{0,160}/g) || []))]; if (notSplit.length) say(`SPLIT FACT NOT TAKEN BY THE ENGINE: ${notSplit.join('; ')}`);
  if (/^BAD_TESTIMONY_DASHBOARD/.test(S.start.step) && given.grounding_full && !(S.start.state && 'grounding_full' in S.start.state)) say('NOT THE ORDER OF THE LIVE SITE: at this start the check of the quotations already stands. Live, the last reading starts before that check has ended. For anything that reads it, a fact in two parts above all, start at SYNTHESIS.');
  say(`ENTERED CONCEDED: ${(b.phase2_entered_conceded || []).map((e: any) => `${e.id} of the ${e.side} (${e.source})`).join(', ') || 'none'}`);
  say(`ENTRIES: ${(b.phase2_ledger || []).map((e: any) => `${e.num} ${e.side} ${e.link_id ?? 'no link'} ${e.status} ${e.count}`).join('; ') || 'none'}`); }
if (recorded) say(`LIVE REPLIES of ${S.recorded.slice(12, -8)}: ${calls.filter(c => c.by === 'live reply').length}; MADE where that debate has none: ${calls.filter(c => c.by === 'values').map(c => `${c.stage}/${c.seat}`).join(', ') || 'none'}`); const byModel = calls.filter(c => c.by.startsWith('model')); say(byModel.length ? `TESTED BY A MODEL: ${byModel.map(c => `${c.stage}/${c.seat} (${c.by.slice(6)})`).join(', ')}; every other reply is made` : 'NO MODEL WAS ASKED: this shows what the engine does with made replies, not what a model would write');

for (const x of sqlRun) say(`SQL IN THE TEST DATABASE, ${x}`);
{ const o = /^\| Outcome \| (.*?) \|/m.exec(drive.files.at(-1)?.content ?? '')?.[1]; if (testdb && o && result.outcome && !o.startsWith(result.outcome)) say(`THE FIRST PAGE SAYS ANOTHER RESULT: ${o}, the judges' result is ${result.outcome}. Look at the functions of the database.`); }
if (testdb) say(`SAVED in the test database: ${typeof saved.row === 'string' ? saved.row : `${saved.row.outcome} ${saved.row.panel_split}, ${saved.judgments.length} judgments, ${saved.enforcer_rows} enforcer rows`}; record ${saved.checkpoint?.chars} characters; ${saved.load.writes} writes, ${saved.load.chars} characters sent, largest ${saved.load.largest}, ${saved.load.trigger_runs} trigger runs; slowest ${saved.slowest[0]?.op} ${saved.slowest[0]?.elapsed_ms} ms of ${saved.limit_ms} here, which is not the live server's time${saved.refused.length ? `; REFUSED ${saved.refused.map((r: any) => `${r.op}: ${String(r.error).slice(0, 160)}`).join(' | ')}` : ''}`);
if (olderReplies.length) say(`STORED CHARGES THAT ANSWER AN OLDER PAGE, refused here for want of the three checks: ${olderReplies.join('; ')}. To play them as they were counted: --switches CIRCULAR_THREE_CHECKS_ENABLED=false`);
for (const x of refusedPlugs) say(`A PLUGGED CHARGE WAS REFUSED BY THE ENGINE AND COUNTS NOTHING: ${x}`);
if (result.returns.length) say(`sent back: ${result.returns.join(', ')}`); if (cp.qr_result && !cp.qr_result.ran) say(`THE QUESTION ROUND DID NOT REACH THE JUDGES: ${cp.qr_result.summary}`); if (missing.size) say(`not in the material: ${missing.size} (see result.json)`); say(`result: ${join(out, 'result.json')}`); say(NOT_PROVED);
