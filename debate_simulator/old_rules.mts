// The judges' rules of the Challenger win of 12-18 (engine 339da53ee) put to the same judge, Terra 6.1, on a later stored debate.
// The old engine builds the page itself. First it rebuilds the page of its own win and sets it beside the page that was sent then.
// node --experimental-strip-types debate_simulator/old_rules.mts <material> --plan|--pay <run name>
import { spawnSync } from 'node:child_process'; import { existsSync, mkdirSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
import { engineDir, loadEngine, SIM_ROOT } from './lib/engine.mts'; import { makeData, readMaterial } from './lib/data.mts'; import { makeModels } from './lib/models.mts';
const [material, mode, run] = process.argv.slice(2); if (!/^--(plan|pay)$/.test(mode || '') || !run) throw new Error('material, --plan or --pay, and a name of the run');
if (process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) process.exit(spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } }).status ?? 1);
const OLD = engineDir('339da53ee'); const S: any = await import(pathToFileURL(join(OLD.dir, 'supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts')).href);
const win: any = readMaterial('win_2026-12-18_0200.json.gz'), base: any = readMaterial(material);
const signed = { exchange: win.messages.slice(1, 3), placed: true };
const pageOf = (cp: any) => S.stagePanelBuild(cp).panel_prompts.find((p: any) => p.seat === 'chatgpt').messages as Array<{ role: string; content: string }>;
const seatOf = (cp: any) => ({ ...cp.seats, judges: win.cp.seats.judges });
const own = pageOf({ ...win.cp, arsenal_raw: { served_labels: win.cp.arsenal_raw }, posture_exchanges: { chatgpt: signed } });
own.forEach((m, i) => { const b = win.messages[i].content; let k = 0; while (k < b.length && b[k] === m.content[k]) k++; console.log(`win, message ${i} (${m.role}): ${m.content.length} beside ${b.length}, ${m.content === b ? 'THE SAME' : `parts at ${k}: “${m.content.slice(k, k + 160)}” / “${b.slice(k, k + 160)}”`}`); });
const cp = material.startsWith('win_') ? win.cp : { ...base, flags: win.cp.flags, seats: seatOf(base), posture_exchanges: { chatgpt: signed }, qr_result: null };
const messages = material.startsWith('win_') ? win.messages : pageOf(cp); const out = join(SIM_ROOT, 'runs', `old_rules_${run}`); mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'page.txt'), messages.map(m => `===== ${m.role}\n${m.content}`).join('\n\n')); console.log(`page: ${messages.map(m => m.content.length).join(', ')} characters`);
const live: any = await loadEngine('ca86d894d'); const models = makeModels(live, globalThis.fetch, makeData(base, new Set()).prices, out, 0.75);
const j = win.cp.seats.judges.find((x: any) => x.seat === 'chatgpt'); const req = { stage: 'OLD_RULES_JUDGING', seat: 'chatgpt', fam: j.fam, model: j.api_model, messages, max_tokens: j.max_tokens, timeout_ms: 660000, reasoning_effort: j.reasoning_effort, seatConfig: j };
const slot = { max_tokens: 32000, expect_tokens: 14000 }; const q = models.quote(req, slot); console.log(`about $${q.about.toFixed(3)}, at most $${q.most.toFixed(3)}; seat ${JSON.stringify(Object.fromEntries(Object.entries(j).filter(([k]) => !/jfl/.test(k)))).slice(0, 500)}`);
if (mode === '--pay') { if (existsSync(join(out, 'reply.txt'))) throw new Error('this run was sent already'); const r = await models.call(req, slot); writeFileSync(join(out, 'reply.txt'), r.text);
  const p = S.parseJudgeSeatResponse(j, 'PANEL', r.text, messages, r.finish_reason); console.log(`finish ${r.finish_reason}, tokens ${r.prompt_tokens}/${r.completion_tokens}, $${models.spent().toFixed(4)}`); console.log(JSON.stringify({ verdict: p.verdict_tag, defense: p.defense_standing, challenge: p.challenge_standing, defender_links_lost: p.conceded_links, challenger_links_lost: p.challenger_conceded_links, removed: p.removed_reason }, null, 1)); }
