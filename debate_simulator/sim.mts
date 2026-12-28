// Debate simulator. Usage: node --experimental-strip-types debate_simulator/sim.mts <situation.json> [--engine <commit>] [--quiet]
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { loadEngine, SIM_ROOT } from './lib/engine.mts';
import { makeData, readMaterial } from './lib/data.mts';
import { makeResponders } from './lib/responders.mts';
import { makeModels } from './lib/models.mts';
import { spawnSync } from 'node:child_process';

const arg = (n: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const file = resolve(process.argv[2]); const S = JSON.parse(readFileSync(file, 'utf8'));
const name = S.name || basename(file, '.json'); const commit = arg('--engine') || S.engine;
// A model is reached through this machine's proxy, which Node uses only when it is started so.
if (S.models?.length && process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) process.exit(spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } }).status ?? 1);
const realFetch = globalThis.fetch;
globalThis.fetch = (async (u: any) => { throw new Error(`SIMULATOR: the road to ${String(u?.url ?? u).slice(0, 60)} is closed`); }) as any;
if (process.argv.includes('--quiet')) { console.warn = () => {}; console.error = () => {}; }
const say = console.log.bind(console); console.log = () => {};

const t0 = Date.now(); const engine = await loadEngine(commit, S.switches);
let cp: any = readMaterial(S.start.material);
// The start: the material gives what came before the step; every decision from that step on is new.
cp = { ...cp, run_token: `SIM-${name}`, stage_cursor: S.start.step, done: false, error: null, cancelled: false, debate_id: null, panel_judgments: [], panel_prompts: [], call_costs: [], enforcer_log: [], central_enforcer_ref: null, score_result: null, wave_bj_phase: null, exit_interview: null, panel_substitution: null, pending_panel_sub: null, phase2_call1_pass: null, stage_times: {}, completed_stages: [], conversation_history: cp.conversation_history || { defender: [], challenger: [] }, panel_meta: { prompts_sent: [], panel_effective: [], panel_expected: [], pass_count: 0, alt_needed: false, panel_failed: null, derived_outcome: null } };
if (cp.bad_testimony_dashboard) for (const k of Object.keys(cp.bad_testimony_dashboard)) if (/^phase2_(judge_|p6_|oversight_|sealed_)|^sign_offs$/.test(k)) delete cp.bad_testimony_dashboard[k];
if (Array.isArray(cp.bad_testimony_dashboard?.phase2_reading_notes)) cp.bad_testimony_dashboard.phase2_reading_notes = cp.bad_testimony_dashboard.phase2_reading_notes.filter((n: string) => !/^P6 /.test(n));
const merge = (a: any, b: any): any => { for (const [k, v] of Object.entries(b || {})) a[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' ? merge(a[k], v) : v; return a; };
merge(cp, S.start.state);

const missing = new Set<string>(); const data = makeData(cp, missing); const values = structuredClone(S.values || {});
const responders = makeResponders(engine, data, values);
const out = join(SIM_ROOT, 'runs', `${name}__${engine.sha.slice(0, 9)}${process.argv.includes('--exact') ? '_exact' : ''}`); rmSync(join(out, 'pages'), { recursive: true, force: true }); mkdirSync(join(out, 'pages'), { recursive: true });
const models = S.models?.length ? makeModels(engine, realFetch, data.prices, out, S.budget_usd) : null; if (models) rmSync(join(out, 'paid.jsonl'), { force: true });
const seen: Record<string, number> = {}; const calls: any[] = [];
let halted: string | null = null; const play = async (req: any) => {
  const id = `${req.stage}/${req.seat}`; const nth = seen[id] = (seen[id] || 0) + 1; const n = calls.length + 1;
  const fault = (S.faults || []).find((f: any) => new RegExp(`^(?:${f.stage})$`).test(req.stage) && (!f.seat || f.seat === req.seat) && (!f.time || f.time === nth));
  const row: any = { n, step: cp.stage_cursor, stage: req.stage, seat: req.seat, nth, by: 'values', fault: fault?.kind }; calls.push(row);
  const page = req.messages.map((m: any) => `===== ${m.role}\n${m.content}`).join('\n\n');
  const save = (reply: string) => writeFileSync(join(out, 'pages', `${String(n).padStart(3, '0')}_${req.stage}_${req.seat}.txt`), `${page}\n\n===== REPLY\n${reply}`);
  const plugged = (S.plug || []).find((p: any) => new RegExp(`^(?:${p.stage})$`).test(req.stage) && (!p.seat || p.seat === req.seat) && (!p.time || p.time === nth));
  const slot = !plugged && (S.models || []).find((p: any) => new RegExp(`^(?:${p.stage})$`).test(req.stage) && (!p.seat || p.seat === req.seat) && (!p.time || p.time === nth));
  if (slot && !fault) { row.by = `model ${slot.model || req.model}`; save('(model called, no reply yet)'); try { const r = await models!.call(req, slot); save(r.text); return r; } catch (e: any) { if (e?.simStop) row.by = 'not sent'; else row.by += ', FAILED'; save(`(${row.by}: ${String(e?.message).slice(0, 300)})`); throw e; } }
  let reply: string;
  if (plugged) { row.by = 'plugged reply'; reply = typeof plugged.reply === 'string' ? plugged.reply : JSON.stringify(plugged.reply); }
  else { const r = responders.respond(cp, req); if (r === null) { save('(none)'); throw Object.assign(new Error(`SIMULATOR: no value for ${id}. Plug one in under "plug".`), { simStop: true }); } reply = typeof r === 'string' ? r : JSON.stringify(r); }
  let finish = 'stop';
  if (fault) switch (fault.kind) {
    case 'cut': reply = reply.slice(0, Math.floor(reply.length * (fault.at ?? 0.6))); finish = 'length'; break;
    case 'broken': reply = reply.replace(/\}\s*$/, ']'); break;
    case 'empty': reply = ''; break;
    case 'late': save('(timeout)'); throw new Error(`Provider ${req.fam}/${req.model} timed out after ${req.timeout_ms || 720000}ms (simulated)`);
    case 'refused': save('(refused)'); throw new Error(`Provider ${req.fam}/${req.model} HTTP ${fault.code || 429}: simulated`);
  }
  save(reply);
  const pt = Math.ceil(page.length / 3.5), ct = Math.ceil(reply.length / 3.5);
  return { text: reply, prompt_tokens: pt, completion_tokens: ct, cost_usd: 0, finish_reason: finish, response_id: `sim-${n}` };
};
// The engine treats a failed call as a judge lost and seats another. A slot this simulator cannot fill is not that: the run stops.
const llm = { call: async (req: any) => { try { return await play(req); } catch (e: any) { if (e?.simStop) halted ??= String(e.message); throw e; } } };
const store = new Map<string, string>(); const sizes: number[] = [];
const checkpoints = { save: async (k: string, c: any) => { const s = JSON.stringify(c); sizes.push(Buffer.byteLength(s)); store.set(k, s); }, load: async (k: string) => store.has(k) ? JSON.parse(store.get(k)!) : null, isCancelled: async () => false, readStatus: async () => null };
const drive = { files: [] as any[], createTextFile: async (r: any) => { drive.files.push(r); return { fileId: 'sim', name: r.name }; } };

// The live engine loads its record from jsonb at every step, and jsonb orders keys by length, then by letters. Pages print that order.
const asStored = (v: any): any => Array.isArray(v) ? v.map(asStored) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter(k => v[k] !== undefined).sort((a, b) => Buffer.byteLength(a) - Buffer.byteLength(b) || (a < b ? -1 : a > b ? 1 : 0)).map(k => [k, asStored(v[k])])) : v;
const steps: any[] = [];
for (let i = 0; i < (S.max_steps || 90) && !cp.done; i++) {
  if (S.stop && cp.stage_cursor === S.stop) break;
  const from = cp.stage_cursor, t = Date.now(), c0 = calls.length; if (cp.score_result) cp.__score = cp.score_result;
  cp = await engine.runner.stepDebate(asStored(cp), { db: data.db, llm, drive, checkpoints });
  if (halted) { cp.error = halted; cp.score_result = null; }
  steps.push({ step: from, next: cp.stage_cursor, ms: Date.now() - t, calls: calls.length - c0 });
  if (halted) break;
}
const seats = (cp.panel_judgments || []).map((j: any) => { const l = j.verdict_ledger || {}; const by = (xs: any[], f: string) => Object.fromEntries((xs || []).map(x => [x.id, x[f]])); return { seat: j.seat, result: j.derived_outcome?.seat_outcome ?? j.derived_outcome?.outcome ?? j.engine_result_word ?? j.verdict_tag, defense: j.defense_standing, challenge: j.challenge_standing, links: by(l.links, 'status'), answers: by(l.answer_checks, 'grade'), collisions: by(l.collisions, 'grade') }; });
const result = { banner: 'SIMULATION, NOT A LIVE DEBATE', name, engine: engine.sha, situation: S, ended: halted ? 'STOPPED BY THE SIMULATOR' : cp.stage_cursor, error: cp.error, outcome: cp.score_result?.outcome ?? null, split: cp.score_result?.panel_split ?? null, seats, returns: calls.filter(c => /SENDBACK|RETRY|AGAIN|UNFINISHED/.test(c.stage)).map(c => `${c.stage}/${c.seat}`), log: (cp.enforcer_log || []).filter((l: any) => l.cure_reason).map((l: any) => `${l.rule} ${l.seat} ${l.item ?? ''} ${l.cure_status}: ${String(l.cure_reason).slice(0, 260)}`), saves: data.writes.map((w: any) => w.rpc), record_bytes: Math.max(0, ...sizes), missing: [...missing], cost_usd: models?.spent() ?? 0, steps, calls };
writeFileSync(join(out, 'result.json'), JSON.stringify(result, null, 1)); writeFileSync(join(out, 'state.json'), JSON.stringify(cp)); if (drive.files[0]) writeFileSync(join(out, 'transcript.md'), drive.files.at(-1).content);
say(`SIMULATION, NOT A LIVE DEBATE   ${name}   engine ${engine.sha.slice(0, 9)}   ${engine.on.length} switches on`);
say(`ended ${result.ended}${result.error ? '  ERROR ' + String(result.error).slice(0, 300) : ''}   ${steps.length} steps, ${calls.length} replies, ${Date.now() - t0} ms, model cost $${(models?.spent() ?? 0).toFixed(4)}`);
const byModel = calls.filter(c => c.by.startsWith('model')); say(byModel.length ? `TESTED BY A MODEL: ${byModel.map(c => `${c.stage}/${c.seat} (${c.by.slice(6)})`).join(', ')}; every other reply is made` : 'NO MODEL WAS ASKED: this shows what the engine does with made replies, not what a model would write');
say(`OUTCOME ${result.outcome} ${result.split ?? ''}`); for (const s of seats) say(`  ${s.seat}: ${s.result} | defense ${s.defense} | challenge ${s.challenge}`);
if (result.returns.length) say(`sent back: ${result.returns.join(', ')}`); if (missing.size) say(`not in the material: ${missing.size} (see result.json)`); say(`result: ${join(out, 'result.json')}`);
