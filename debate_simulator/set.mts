// The whole kept set, old beside new; `--on NAME=true` is a setting for the new version alone. Usage: node --experimental-strip-types debate_simulator/set.mts <old commit> <new commit> [name part] [--on NAME=true]
// Every situation that asks no model is played on both versions; each is SAME or DIFFERS, by its decisions and by its pages. A change that touches a situation it did not name is looked at before the next one.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { engineDir, settingsMark, SIM_ROOT } from './lib/engine.mts';
const args = process.argv.slice(2), k = args.indexOf('--on'), on = k >= 0 ? args.splice(k, 2)[1] : ''; if (k >= 0 && (!on || on.startsWith('--'))) throw new Error('SET: --on stands without its value.'); const [old, now, part] = args; const shas = [old, now].map((c, i) => engineDir(c).sha.slice(0, 9) + (i ? settingsMark(on) : '')); if (shas[0] === shas[1]) throw new Error('SET: one commit under one setting beside itself compares nothing. Name another commit, or --on NAME=value.');
const names = readdirSync(join(SIM_ROOT, 'situations')).filter(f => f.endsWith('.json') && (!part || f.includes(part))).map(f => ({ f, s: JSON.parse(readFileSync(join(SIM_ROOT, 'situations', f), 'utf8')) })).filter(x => !x.s.models?.length && !/^live_replies/.test(x.f));
const run = (script: string, ...a: string[]) => new Promise<string>(ok => execFile(process.execPath, ['--experimental-strip-types', '--no-warnings', join(SIM_ROOT, script), ...a], { maxBuffer: 1 << 28 }, (e, out, err) => ok(out + (e ? `\nFAILED ${err.slice(-300)}` : ''))));
// SIM_KEEP_OLD=1: a finished play of the old version is read again, not played again, if nothing it was played from is newer. Pages newer than its result are a play that was stopped: it is played anew.
const newest = Math.max(...[join(SIM_ROOT, 'sim.mts'), ...['lib', 'material'].flatMap(d => readdirSync(join(SIM_ROOT, d), { recursive: true }).map(f => join(SIM_ROOT, d, String(f))))].filter(f => existsSync(f)).map(f => statSync(f).ctimeMs));
// A play on a test copy has the name of its patch in its folder, as sim.mts writes it.
const mark = (f: string) => { const p = JSON.parse(readFileSync(join(SIM_ROOT, 'situations', f), 'utf8')).patch; return p ? `_${p}` : ''; };
const kept = (n: string, f: string) => { try { const d = join(SIM_ROOT, 'runs', `${n}__${shas[0]}${mark(f)}`), r = join(d, 'result.json'), p = join(d, 'pages'), at = statSync(r).mtimeMs; return process.env.SIM_KEEP_OLD === '1' && JSON.parse(readFileSync(r, 'utf8')).ended === 'DONE' && JSON.stringify(JSON.parse(readFileSync(r, 'utf8')).situation?.switches ?? {}) === JSON.stringify(JSON.parse(readFileSync(join(SIM_ROOT, 'situations', f), 'utf8')).switches ?? {}) && at > Math.max(newest, statSync(join(SIM_ROOT, 'situations', f)).ctimeMs) && !(existsSync(p) && statSync(p).mtimeMs > at + 2000); } catch { return false; } };
const jobs = names.flatMap(x => shas.filter((_, i) => i === 1 || !kept(x.s.name, x.f)).map(c => [x.f, c])); await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await run('sim.mts', join(SIM_ROOT, 'situations', j[0]), '--engine', j[1].slice(0, 9), '--quiet', ...(on && j[1] === shas[1] ? ['--switches', on] : [])); }));
let same = 0; const differ: string[] = [];
for (const { s, f } of names) {
  const t = await run('compare.mts', `${s.name}__${shas[0]}${mark(f)}`, `${s.name}__${shas[1]}${mark(f)}`); const [a, b] = shas.map(c => { try { return JSON.parse(readFileSync(join(SIM_ROOT, 'runs', `${s.name}__${c}${mark(f)}`, 'result.json'), 'utf8')); } catch { return {}; } });
  if (/NO DIFFERENCE/.test(t)) { same++; console.log(`SAME     ${s.name}`); continue; } differ.push(s.name);
  const d = (k: string) => JSON.stringify(a.head?.[k]) === JSON.stringify(b.head?.[k]); const pages = (t.match(/^PAGE /gm) || []).length;
  console.log(`DIFFERS  ${s.name}: ${a.outcome === b.outcome && a.split === b.split ? `outcome the same, ${b.outcome} ${b.split ?? ''}` : `OUTCOME ${a.outcome} ${a.split ?? ''} to ${b.outcome} ${b.split ?? ''}`}; ${['result', 'undecided', 'conceded_by_count', 'taken_back', 'report_reached', 'four_layers'].filter(k => !d(k)).join(', ') || 'the head is the same'}; ${pages} pages${a.ended !== 'DONE' || b.ended !== 'DONE' ? `; ENDED ${a.ended} and ${b.ended}` : ''}`);
}
console.log(`\n${shas[0]} and ${shas[1]}: ${same} the same, ${differ.length} differ${differ.length ? `: ${differ.join(', ')}` : ''}`);
