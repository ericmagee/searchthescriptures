// The simulator proves itself against a live debate. Usage: node --experimental-strip-types debate_simulator/check.mts
// The debate of 12-26 08:49 (engine 41b6c6bc0) is played from its own rounds and its own replies; every page the engine then builds is set beside the page the live debate stored.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { engineDir, SIM_ROOT } from './lib/engine.mts';
import { readMaterial } from './lib/data.mts';

const read = (f: string) => JSON.parse(readFileSync(join(SIM_ROOT, f), 'utf8'));
const L = read('situations/live_replies.json'), { dir, sha } = engineDir(L.engine), live = readMaterial(L.recorded), md5 = (s: string) => createHash('md5').update(s).digest('hex');
// The engine changes some sentences as it sends; the record keeps the text from before that.
const { fourLayersWords } = await import(join(dir, 'supabase/functions/debate-engine-ts/core/original_words.ts'));
const play = (file: string) => new Promise<void>((ok, no) => { let err = ''; const p = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', join(SIM_ROOT, 'sim.mts'), file, '--quiet'], { stdio: ['ignore', 'ignore', 'pipe'] }); p.stderr.on('data', d => { err += d; }); p.on('exit', c => c ? no(new Error(err.slice(-600))) : ok()); });
const run = (name: string) => join(SIM_ROOT, 'runs', `${name}__${sha.slice(0, 9)}`);
let bad = 0, pages = 0, chars = 0;
const same = (name: string, stored: string, mine: string | undefined) => {
  pages++; chars += stored.length; if (stored === mine) return true; bad++;
  const a = stored.split('\n'), b = String(mine ?? '').split('\n'), A = new Set(a), B = new Set(b);
  console.log(`DIFFERENT ${name}: ${stored.length} characters stored, ${mine?.length ?? 'NO PAGE'} built`);
  for (const l of [...a.filter(l => !B.has(l)).slice(0, 4).map(l => `  live: ${l}`), ...b.filter(l => !A.has(l)).slice(0, 4).map(l => `  sim:  ${l}`)]) console.log(l.slice(0, 200));
  return false;
};
const sum = (name: string, stored: string, mine: string | undefined) => { pages++; if (stored === mine) return; bad++; console.log(`DIFFERENT ${name}: the check sum is not that of the live page`); };

// 1. The debaters: each round's page, from the rounds before it.
const tmp = join(SIM_ROOT, 'runs/.check'); mkdirSync(tmp, { recursive: true }); const values = read('situations/whole_debate.json').values;
const rounds = Object.keys(live.debater_pages); const jobs = [join(SIM_ROOT, 'situations/live_replies.json'), ...rounds.map(r => { const f = join(tmp, `${r}.json`); writeFileSync(f, JSON.stringify({ name: `check_${r}`, engine: L.engine, start: { ...L.start, step: `ROUND_${r}` }, max_steps: 1, values })); return f; })];
await Promise.all([0, 1, 2].map(async () => { for (let f; (f = jobs.shift());) await play(f); }));
for (const r of rounds) {
  const d = join(run(`check_${r}`), 'pages'), f = readdirSync(d).find(x => x.startsWith('001_'));
  same(`page of Round ${r}`, fourLayersWords(live.debater_pages[r]), f && readFileSync(join(d, f), 'utf8').split('\n\n===== REPLY\n')[0].split(/(?:^|\n\n)===== (?:system|user|assistant)\n/).at(-1));
}
console.log(`debaters: ${pages} pages, ${bad} different`);

// 2. The judges, whole: the first page of each, then every later page and return, in order.
const st = JSON.parse(readFileSync(join(run(L.name), 'state.json'), 'utf8')); let p0 = pages, b0 = bad;
for (const s of st.panel_meta.prompts_sent) sum(`first page of judge ${s.seat}`, live.first_pages[s.seat], md5(s.text));
for (const [seat, asked] of Object.entries(live.asked) as Array<[string, string[]]>) {
  const mine = (st.panel_judgments.find((j: any) => j.seat === seat)?.conversation_messages || []).slice(4).filter((m: any) => m.role === 'user').map((m: any) => m.content);
  asked.forEach((t, i) => same(`judge ${seat}, page ${i + 2}`, t, mine[i])); if (mine.length !== asked.length) { bad++; console.log(`DIFFERENT judge ${seat}: ${asked.length} later pages stored, ${mine.length} built`); }
}
console.log(`judges: ${pages - p0} pages, ${bad - b0} different`); p0 = pages; b0 = bad;

// 3. The Central Enforcer and the Final Oversight: the engine stored the check sum of the whole page, the rounds left out.
for (const [rule, s] of Object.entries(live.sums) as Array<[string, string]>) sum(rule === 'E-CENTRAL-REF' ? 'page of the Central Enforcer' : 'page of the Final Oversight', s, st.enforcer_log.find((l: any) => l.rule === rule)?.prompt_sent_full_md5);
console.log(`enforcers: ${pages - p0} pages, ${bad - b0} different`);
console.log(`verdict: ${st.score_result?.outcome} ${st.score_result?.panel_split}`);
console.log(bad ? `NOT TRUE TO THE ENGINE: ${bad} of ${pages} pages differ` : `TRUE TO THE ENGINE: ${pages} pages, letter for letter as the live debate stored them`);
console.log('NOT PROVED: the pages of the Dashboard readers, the grants, assumption, forfeit and closing checks and the summary writer. The live debate did not store them.');
process.exit(bad ? 1 : 0);
