// The question to the Central Enforcer on a declared act, asked by the build's own step (stageKeystoneLine) on whole stored Round 1 texts: DECLARED ACT: is set by hand on one stored link, nothing else is changed. Wall 21403, 1 and 2.
// Six lines, three of each side, each asked once; a second call is not sent. node --experimental-strip-types debate_simulator/act_question.mts <commit> --plan | --pay   (SPENT_BEFORE=<dollars> takes earlier cost off the stop of 0.90)
import { spawnSync } from 'node:child_process'; import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
import { loadEngine, SIM_ROOT } from './lib/engine.mts'; import { makeData, readMaterial } from './lib/data.mts'; import { makeModels } from './lib/models.mts';
const [commit] = process.argv.slice(2), pay = process.argv.includes('--pay'); if (!commit || pay === process.argv.includes('--plan')) throw new Error('Name a commit, and --plan or --pay.');
if (process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) process.exit(spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } }).status ?? 1);
const say = console.log.bind(console); console.log = console.warn = console.error = () => {}; const realFetch = globalThis.fetch;
const engine: any = await loadEngine(commit, { KEYSTONE_FROZEN_ENABLED: 'true' }); const E = join(engine.dir ?? join(SIM_ROOT, '.engines', engine.sha.slice(0, 12)), 'supabase/functions/debate-engine-ts'); const L: any = await import(join(E, 'orchestrator/stages_keystone_line.ts'));
// [debate, link]: the side that answers yes (the Oracle in all three), then the side that answers no.
const LINES: Array<[string, string]> = [['2026-12-28_1901', 'D5'], ['2026-12-28_2124', 'C3'], ['2026-12-28_2124', 'C2'], ['2026-12-29_1731', 'D2'], ['2026-12-28_1901', 'C2'], ['2026-12-28_2124', 'D4']];
const MAX = 8000; // the longest reply; the six are far shorter
const stop = 0.5 - Number(process.env.SPENT_BEFORE || 0);
const out = join(SIM_ROOT, 'runs', `act_question__${engine.sha.slice(0, 9)}`); mkdirSync(out, { recursive: true }); const paidFile = join(out, 'answers.jsonl'); if (pay && existsSync(paidFile)) throw new Error(`${paidFile} exists: this test was sent already. Nothing is sent twice.`);
let models: any, sum = 0, most = 0;
for (const [when, link] of LINES) {
  const m: any = readMaterial(`start_${when}.json.gz`), side = link[0] as 'D' | 'C', K = side === 'D' ? 'CR1' : 'DR1', key = `${side}1`, name = `${when.slice(5)} ${side === 'D' ? 'DEFENDER' : 'CHALLENGER'} ${link}`;
  models ??= makeModels(engine, realFetch, makeData(m, new Set()).prices, out, stop);
  const label = new RegExp(`^(\\d\\. ${link}: )`, 'm'), text = String(m.rounds[K]); if (text.split(label).length !== 3) throw new Error(`${name}: the link does not stand once in the chain`); const round = text.replace(label, '$1DECLARED ACT: ');
  let asked: any = null, reply: any = null, failed = '', again = false;
  const transports = { llm: { call: async (req: any) => { if (req.stage !== 'KEYSTONE_APPROVAL') { again ||= req.stage === 'KEYSTONE_APPROVAL_RETRY'; throw new Error('not sent in this test'); } asked = req; if (!pay) throw new Error('price only'); try { reply = await models.call(req, { stage: 'KEYSTONE_APPROVAL', max_tokens: MAX }); return reply; } catch (e: any) { failed = String(e.message); throw e; } } } };
  let cp: any = { ...m, run_token: `SIM-AQ-${name.replace(/\W+/g, '-')}`, rounds: { [K]: round }, call_costs: [], keystone_lines: [], pending_keystone_line: null, stage_cursor: 'NEXT', round_records: [{ round_key: key, side: side === 'D' ? 'defender' : 'challenger', text: round }], conversation_history: { defender: [], challenger: [] } };
  cp = L.afterRoundKeystoneLine(cp, key); if (cp.stage_cursor === 'KEYSTONE_LINE') cp = await L.stageKeystoneLine(cp, transports);
  const page = String(asked?.messages.at(-1).content ?? ''), line = /The same side's declared act line is: .*? You check only/.exec(page)?.[0].replace(' You check only', '') ?? 'NO ACT IS ASKED ABOUT'; writeFileSync(join(out, `page ${name}.txt`), page);
  if (!pay) { if (!asked) { say(`${name}: NOTHING IS ASKED`); continue; } const q = models.quote(asked, { max_tokens: MAX, expect_tokens: 1000 }); most = Math.max(most, sum + q.most); sum += q.about; say(`${name}: ${line}`); continue; }
  const r = cp.keystone_lines[0], a = r?.act, row = { name, line, act: a, keystone: r?.approvals?.[0]?.answer, again, failed, cost_so_far: models.spent(), text: reply?.text }; appendFileSync(paidFile, JSON.stringify(row) + '\n');
  say(`${name}: ACT ${a?.answer ?? 'NONE'}, “${a?.quote ?? ''}”. ${a?.statement ?? failed} KEYSTONE ${row.keystone}${again ? '. NOT WHOLE: the build would ask again' : ''}`); if (/passes the budget|no key|no price/.test(failed)) { say('STOPPED'); break; }
}
say(pay ? `Cost $${models.spent().toFixed(4)}` : `${LINES.length} calls, about $${sum.toFixed(3)} with answers of 1,000 tokens; the budget must reach $${most.toFixed(2)}, the stop is $${stop.toFixed(2)}: ${most <= stop ? 'it fits' : 'IT DOES NOT FIT'}`);
