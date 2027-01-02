// The sort of the facts no row states, asked by the build's own step (runOrder7PostureAndSort) on stored and turned facts, with the words of Wall 21598 B, 21604 B and 21606 A. Both readings of each fact, once each; a second call is not sent.
// node --experimental-strip-types debate_simulator/sort_question.mts <commit> --plan | --pay   (--as-built: the words of the commit are used as they stand)
import { spawnSync } from 'node:child_process'; import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
import { loadEngine, SIM_ROOT } from './lib/engine.mts'; import { makeData, readMaterial } from './lib/data.mts'; import { makeModels } from './lib/models.mts';
const [commit] = process.argv.slice(2), pay = process.argv.includes('--pay'), built = process.argv.includes('--as-built'); if (!commit || pay === process.argv.includes('--plan')) throw new Error('Name a commit, and --plan or --pay.');
if (process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) process.exit(spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } }).status ?? 1);
const say = console.log.bind(console); console.log = console.warn = console.error = () => {}; const realFetch = globalThis.fetch;
const engine: any = await loadEngine(commit); const D: any = await import(join(engine.base, 'orchestrator/stages_dashboard.ts')); const B: any = await import(join(engine.base, 'core/bad_testimony_dashboard.ts'));
const base: any = readMaterial('start_2026-12-30_0712.json.gz'), cfg = base.bad_testimony_dashboard.config, signed = base.bad_testimony_dashboard.order7_posture;
const CHANGES: Array<[string, string]> = [
  ['a row laid under it says of that same person what the fact says.', 'the rows laid under it, one row or several joined line upon line, say of that same person what the fact says. For a fact of two parts, below, only its first part is asked.\nA FACT OF TWO PARTS: a fact that a person carries seed, flesh, a house or a line, or that it passes through that person or reaches that person. The person may be named, or told by a relation, such as a mother or a husband, where the rows laid name who that is. The first part is that this person is of that house, tribe or line, or of its seed. The second part is how it reaches the one the topic asks about. Sort the fact by its first part alone, `LINE` or `STATED`, give the person\'s name in `person`, and write `split` YES. The one the topic asks about, the one the house or line is named after, and one it is said to pass beside are never that person. A fact on a man, a woman or a people in general tells no one person, and is `OTHER`.'],
  ['reaches the one the topic asks about is OTHER, whoever it passes through.', 'reaches the one the topic asks about is OTHER where no person, named or told by a relation, carries it.'],
  ['"person":"<the named person, or NONE>",', '"person":"<the named person, or NONE>","split":"YES|NO",'],
];
const words = (s: string) => built ? s : CHANGES.reduce((t, [a, b]) => { if (t.split(a).length !== 2) throw new Error(`does not stand once: ${a}`); return t.replace(a, () => b); }, s);
const cases: any[] = JSON.parse(readFileSync(join(SIM_ROOT, 'reports/fact_sort/cases_2.json'), 'utf8')); const out = join(SIM_ROOT, 'runs', `sort_question_2__${engine.sha.slice(0, 9)}`); mkdirSync(out, { recursive: true });
const paidFile = join(out, 'answers.jsonl'); if (pay && existsSync(paidFile)) throw new Error(`${paidFile} exists: this test was sent already. Nothing is sent twice.`);
const models = makeModels(engine, realFetch, makeData(base, new Set()).prices, out, 0.5); let sum = 0, most = 0, calls = 0; const MAX = 6000;
const one = async (c: any) => {
  const raw: any = {}; const notes: string[] = [];
  const transports = { llm: { call: async (req: any) => {
    const x = /TERRA_C/.test(req.stage) ? 'c' : 'd';
    if (/POSTURE/.test(req.stage)) return { text: signed[`terra_${x}_reply`], finish_reason: 'stop', prompt_tokens: 0, completion_tokens: 0 };
    if (!/^ORDER7_SORT_TERRA_[CD]$/.test(req.stage)) { notes.push(`${req.stage} not sent`); throw new Error('not sent in this test'); }
    const messages = req.messages.map((m: any, i: number) => i === 0 ? { ...m, content: words(m.content) } : m); const r2 = { ...req, messages }; calls++;
    if (x === 'c') writeFileSync(join(out, `page ${c.name}.txt`), messages.map((m: any) => `===== ${m.role}\n${m.content}`).join('\n\n'));
    if (!pay) { const q = models.quote(r2, { max_tokens: MAX, expect_tokens: 350 * c.facts.length + 100 }); sum += q.about; most += q.most; throw new Error('price only'); }
    const r = await models.call(r2, { stage: req.stage, max_tokens: MAX }); raw[x] = r.text; return r;
  } } };
  const cp: any = { ...base, run_token: `SIM-SORT-${c.name.replace(/\W+/g, '-')}`, call_costs: [], assume_check: { ...base.assume_check, skipped: false, both_not_stated: c.facts.map((f: any, i: number) => ({ side: f.side, fact: f.fact, reason: f.reason, premise_num: i + 1, fact_num: 1 })) } };
  let sorted: any = null; try { sorted = (await D.runOrder7PostureAndSort({ cp, transports, cfg, prevDash: null, addedCosts: [], warnings: notes })).order7Sort; } catch (e: any) { notes.push(String(e.message)); }
  if (!pay) return;
  const { orderedFacts } = B.buildUserPromptOrder7Sort(base.request.topic, cp.assume_check.both_not_stated);
  const items = (x: string): any[] => { try { const t = String(raw[x]); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)).items; } catch { return []; } };
  const C = items('c'), E = items('d');
  for (const f of orderedFacts) {
    const a = C.find((i: any) => Number(i.num) === f.num), b = E.find((i: any) => Number(i.num) === f.num), s = sorted?.facts?.find((i: any) => i.num === f.num);
    const row = { case: c.name, side: f.side, fact: f.fact, first: a && [a.sort, a.person, a.split], second: b && [b.sort, b.person, b.split], engine_agreed_line: s?.agreed_line ?? null, notes, whole: [a, b] };
    appendFileSync(paidFile, JSON.stringify(row) + '\n');
    say(`${c.name} | ${f.fact} | ${row.first} | ${row.second} | agreed LINE ${row.engine_agreed_line}${notes.length ? ' | ' + [...new Set(notes)].join('; ').slice(0, 160) : ''}`);
  }
};
const queue = [...cases];
await Promise.all(Array.from({ length: pay ? 4 : 1 }, async () => { for (let c; (c = queue.shift());) await one(c); }));
say(pay ? `Cost $${models.spent().toFixed(4)}, ${calls} calls` : `${calls} calls, about $${sum.toFixed(3)}; booked at most $${most.toFixed(2)}, the stop is $0.50`);
