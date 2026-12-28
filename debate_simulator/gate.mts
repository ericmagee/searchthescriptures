// THE GATE: no version goes to the operator before this has run on that very commit. No model is called.
// Usage: node --experimental-strip-types debate_simulator/gate.mts <live commit> <new commit> [--words <file of old and new words>] [--on NAME=true] [--part <part of a name>] [--no-tests] [--keep]
// It writes reports/gate/<live>_<new>.md and ends with PASS, FAIL or PARTIAL. Needs `npm ci --ignore-scripts` once in this folder (TypeScript).
import { execFile, execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import ts from 'typescript';
import { copiesDiffer, engineDir, SIM_ROOT } from './lib/engine.mts';
import { changedWords, flat, untold, wordsFile } from './lib/words_changed.mts';

const args = process.argv.slice(2); const take = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : ''; }; const flag = (k: string) => { const i = args.indexOf(k); return i >= 0 && !!args.splice(i, 1); };
const wordsPath = take('--words'), on = take('--on'), part = take('--part'), noTests = flag('--no-tests'), keep = flag('--keep'); if (args.length !== 2) throw new Error('GATE: name the live commit and the new commit.');
const E = args.map(c => engineDir(c)), sha = E.map(e => e.sha), s9 = sha.map(s => s.slice(0, 9)); const repo = join(SIM_ROOT, '..');
const out: string[] = [], fails: string[] = [], partial: string[] = []; const say = (l = '') => { out.push(l); console.log(l); };
const verdict = (name: string, ok: boolean, why: string) => { say(`**${ok ? 'PASS' : 'FAIL'}** ${name}: ${why}`); if (!ok) fails.push(name); };
const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'));

say(`# The gate: ${s9[1]} beside live ${s9[0]}`); say(); say(`Whole commit ids: live \`${sha[0]}\`, new \`${sha[1]}\`.${on ? ` The new version played with ${on}.` : ''} Live settings from \`material/live_settings.json\`. No model was called.`);

// 1. The live site runs the copy in vercel-dashboard/engine; the simulator plays the other.
say(); say('## 1. The two copies of the engine'); say(); const apart = copiesDiffer(sha[1]); verdict('copies', !apart.length, apart.length ? `these differ: ${apart.join(', ')}` : 'both alike');

// 2. Type errors, line numbers left out, beside the live version. Each commit is checked once and its list kept.
const tree = (i: number) => { const dir = join(SIM_ROOT, '.engines', `tree_${sha[i].slice(0, 12)}`); if (!existsSync(join(dir, 'vercel-dashboard'))) { mkdirSync(dir, { recursive: true }); execFileSync('bash', ['-c', `git archive ${sha[i]} supabase/functions vercel-dashboard | tar x -C "${dir}"`], { cwd: repo }); } return dir; };
const cached = async (name: string, make: () => Promise<string[]>) => { const f = join(SIM_ROOT, '.engines', name); if (existsSync(f)) return read(f) as string[]; const v = await make(); writeFileSync(f, JSON.stringify(v)); return v; };
const typeErrors = (i: number) => cached(`types_${sha[i].slice(0, 12)}_${ts.version}.json`, () => new Promise(ok => execFile(process.execPath, [join(SIM_ROOT, 'node_modules/typescript/bin/tsc'), '--noEmit', '-p', join(tree(i), 'vercel-dashboard/tsconfig.json')], { maxBuffer: 1 << 28, cwd: join(tree(i), 'vercel-dashboard') }, (_e, so) => ok(so.split('\n').filter(l => /error TS/.test(l)).map(l => l.replace(/\(\d+,\d+\)/, '')).sort()))));
const more = (a: string[], b: string[]) => { const n = new Map<string, number>(); for (const x of a) n.set(x, (n.get(x) || 0) + 1); return b.filter(x => { const k = n.get(x) || 0; if (k) n.set(x, k - 1); return !k; }); };

// 3. The test set: every test file by itself, all switches off and with the live settings. The names that fail are set beside those of the live version.
const testSet = (i: number, mode: 'off' | 'live') => cached(`tests_${sha[i].slice(0, 12)}_${mode}${mode === 'live' && i && on ? `_${on.replace(/\W/g, '_')}` : ''}.json`, async () => {
  const dir = join(tree(i), 'supabase/functions/debate-engine-ts/tests'), env: any = { ...process.env }; if (mode === 'live') { (await import(join(tree(i), 'vercel-dashboard/lib/working_builds.ts'))).putBuildsToWork(env); const { about, not_known, ...live } = read(join(SIM_ROOT, 'material/live_settings.json')); Object.assign(env, live, i && on ? Object.fromEntries(on.split(',').map(x => x.split('='))) : {}); }
  const files = readdirSync(dir).filter(f => /\.(m?ts|mjs)$/.test(f)).sort(), bad: string[] = [];
  await Promise.all([0, 1, 2, 3].map(async () => { for (let f; (f = files.shift());) await new Promise<void>(ok => { const p = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', '--test', '--test-reporter=tap', join(dir, f!)], { cwd: tree(i), env }); let t = ''; p.stdout.on('data', d => { t += d; }); p.stderr.on('data', d => { t += d; }); const k = setTimeout(() => { bad.push(`${f} :: STOPPED after four minutes`); p.kill('SIGKILL'); }, 240000); p.on('close', () => { clearTimeout(k); for (const m of t.matchAll(/^\s*not ok \d+ - (.*)$/gm)) bad.push(`${f} :: ${m[1].replaceAll(tree(i), '')}`); ok(); }); }); }));
  return bad.sort(); });

// 4. Every kept situation and every stored live debate, on both versions, to its end.
const names = readdirSync(join(SIM_ROOT, 'situations')).filter(f => f.endsWith('.json') && (!part || f.includes(part))).map(f => ({ f, s: read(join(SIM_ROOT, 'situations', f)) })).filter(x => !x.s.models?.length && !/^live_replies/.test(x.f));
const play = async () => { const jobs = names.flatMap(x => s9.map((c, i) => [x.f, c, i] as const)); await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await new Promise<void>(ok => execFile(process.execPath, ['--experimental-strip-types', '--no-warnings', join(SIM_ROOT, 'sim.mts'), join(SIM_ROOT, 'situations', j![0]), '--engine', j![1], '--quiet', ...(on && j![2] ? ['--switches', on] : [])], { maxBuffer: 1 << 28 }, (e, _o, err) => { if (e) broken.set(`${j![0]}@${j![2]}`, err.trim().split('\n').find(l => /Error/.test(l)) || err.slice(-200)); ok(); })); })); };
const broken = new Map<string, string>(); if (keep) say('\nThe runs were NOT played again (--keep): the results stand from an earlier run of these commits.'); else await play();
const run = (x: any, i: number) => join(SIM_ROOT, 'runs', `${x.s.name}__${s9[i]}`); const played = names.map(x => { const r = [0, 1].map(i => { try { return broken.has(`${x.f}@${i}`) ? null : read(join(run(x, i), 'result.json')); } catch { return null; } }); return { ...x, r }; });
say(); say('## 2. The kept situations and the stored live debates, played to the end'); say();
const wrongEnd = played.filter(p => !p.r[1] || p.r[1].error || (p.r[0] && p.r[0].ended !== p.r[1].ended)); const wrongLive = played.filter(p => !p.r[0] || p.r[0].error);
verdict('played to the end', !wrongEnd.length, wrongEnd.length ? wrongEnd.map(p => `${p.s.name}: ${p.r[1] ? `${p.r[1].ended} ${String(p.r[1].error ?? '').slice(0, 160)}` : broken.get(`${p.f}@1`) || 'no result'}`).join('; ') : `${played.length} of ${played.length} on ${s9[1]}`);
if (wrongLive.length) { say(`On live these do not end, so they compare nothing: ${wrongLive.map(p => p.s.name).join(', ')}.`); }
const debates = played.filter(p => p.s.recorded); say(); say('| Stored live debate | Live | New |'); say('|---|---|---|'); const line = (r: any) => r ? `${r.outcome ?? 'NO OUTCOME'} ${r.split ?? ''}. ${Object.entries<string>(r.head?.result || {}).map(([s, v]) => `${s}: ${v}`).join('; ')}. Undecided: ${Object.entries(r.head?.undecided || {}).map(([s, v]) => `${s} ${v}`).join(', ')}` : 'DID NOT PLAY'; for (const p of debates) say(`| ${p.s.name} | ${line(p.r[0])} | ${line(p.r[0]) === line(p.r[1]) ? 'the same' : line(p.r[1])} |`);
if (debates.length < 3) partial.push(`only ${debates.length} stored live debates were played`);
const keys = ['result', 'undecided', 'conceded_by_count', 'taken_back', 'report_reached', 'four_layers']; const moved = played.filter(p => p.r[0] && p.r[1] && (p.r[0].outcome !== p.r[1].outcome || p.r[0].split !== p.r[1].split || keys.some(k => JSON.stringify(p.r[0].head?.[k]) !== JSON.stringify(p.r[1].head?.[k]))));
say(); say(moved.length ? `**READ THESE: the result or its head is not the same in ${moved.length}:**` : 'The result and its head are the same in every one.'); for (const p of moved) { say(`- ${p.s.name}`); if (p.r[0].outcome !== p.r[1].outcome || p.r[0].split !== p.r[1].split) say(`  - OUTCOME: ${p.r[0].outcome} ${p.r[0].split ?? ''} | ${p.r[1].outcome} ${p.r[1].split ?? ''}`); for (const k of keys) { const [a, b] = p.r.map((r: any) => JSON.stringify(r.head?.[k])); if (a !== b) say(`  - ${k}: ${a} | ${b}`); } }

// 5. The corrections each version refused. The result alone once hid a fault that stood only in this list.
say(); say('## 3. The corrections refused, old beside new'); say(); const REFUSED = /REFUSED|NOT_ENTERED|NOT_WHOLE|FIRST_GRADE_STANDS|NOT_COMPLETE|NOT_CHECKED/;
const refused = (x: any, i: number) => { try { return (read(join(run(x, i), 'state.json')).enforcer_log || []).filter((l: any) => REFUSED.test(String(l.cure_status || ''))).map((l: any) => `${l.seat} | ${l.rule} ${l.cure_status} | ${String(l.item ?? '').slice(0, 120)} | ${String(l.cure_reason ?? '').replace(/\s+/g, ' ').slice(0, 400)}`) as string[]; } catch { return []; } };
let lists = 0, nOld = 0, nNew = 0; for (const p of played) { if (!p.r[0] || !p.r[1]) continue; const [a, b] = [refused(p, 0), refused(p, 1)]; nOld += a.length; nNew += b.length; const [gone, added] = [more(b, a), more(a, b)]; if (!gone.length && !added.length) continue; lists++; say(`- ${p.s.name}: ${a.length} on live, ${b.length} on the new version`); for (const l of gone) say(`  - no longer refused: ${l}`); for (const l of added) say(`  - NEWLY REFUSED: ${l}`); }
say(lists ? `\n**READ THESE.** ${nOld} refusals on live, ${nNew} on the new version.` : `The same lists in every situation: ${nOld} refusals on each.`);

// 6. The words. Every sentence of the engine's own that changed and stands on a page played must be in the file for the operator.
say(); say('## 4. The words on the pages'); say(); // The pages of a whole set are too long for one text: each different line is kept once. A sentence never runs over a line, for the code is read line by line too.
const pagesOf = (i: number) => { const lines = new Set<string>(); for (const p of played) if (p.r[i]) for (const f of readdirSync(join(run(p, i), 'pages'))) for (const l of readFileSync(join(run(p, i), 'pages', f), 'utf8').split('\n\n===== REPLY\n')[0].split('\n')) lines.add(l); const all = [...lines].map(flat), parts: string[] = []; for (let n = 0; n < all.length; n += 20000) parts.push(all.slice(n, n + 20000).join('\n')); return { includes: (x: string) => parts.some(t => t.includes(x)) }; };
const onPages = [pagesOf(0), pagesOf(1)]; const { added, gone, unseen } = changedWords(ts, E.map(e => join(e.dir, 'supabase/functions/debate-engine-ts')), onPages);
if (!added.length && !gone.length) verdict('words', true, 'no sentence of the engine on a page changed');
else if (!wordsPath) verdict('words', false, `${added.length} new and ${gone.length} old pieces stand on pages, and no file of words was named (--words)`);
else { const w = wordsFile(readFileSync(resolve(wordsPath), 'utf8')); const lack = (list: typeof added, told: string, other: { includes: (x: string) => boolean }, is: string) => list.flatMap(x => { const u = untold(x.flat, told, other); return u ? [`${is}, not in the file: “${u.slice(0, 300)}” (${x.file})`] : []; }); const bad = [...w.faults, ...lack(added, w.now, onPages[0], 'NEW'), ...lack(gone, w.old, onPages[1], 'OLD')]; verdict('words', !bad.length, bad.length ? `${bad.length} faults in ${basename(wordsPath)}` : `${added.length} new and ${gone.length} old pieces, all in ${basename(wordsPath)}; ${w.entries} entries, none empty, none unchanged`); for (const b of bad) say(`- ${b}`); }
if (!wordsPath) { for (const x of added) say(`- NEW: “${x.text.slice(0, 300)}” (${x.file})`); for (const x of gone) say(`- OLD: “${x.text.slice(0, 300)}” (${x.file})`); }
if (unseen.length) { say(); say(`Changed in the code and on no page played, so NOT CHECKED here (${unseen.length}); some are notes of the report, some are words no situation reaches:`); for (const x of unseen) say(`- ${x.is}: “${x.text.slice(0, 200)}” (${x.file})`); }

// The same words can carry other facts: each page that differs is counted, and what it lost or gained is shown.
const turn = (x: any, i: number) => { const m = new Map<string, string>(), n = new Map<string, number>(); for (const f of readdirSync(join(run(x, i), 'pages')).sort()) { const k = f.slice(4, -4), t = (n.get(k) || 0) + 1; n.set(k, t); m.set(`${k}#${t}`, readFileSync(join(run(x, i), 'pages', f), 'utf8').split('\n\n===== REPLY\n')[0]); } return m; };
const differ: string[] = []; for (const p of played) { if (!p.r[0] || !p.r[1]) continue; const [a, b] = [turn(p, 0), turn(p, 1)]; const which = [...new Set([...a.keys(), ...b.keys()])].filter(k => a.get(k) !== b.get(k)); if (!which.length) continue; const k = which[0], [x, y] = [a, b].map(m => new Set((m.get(k) ?? '').split('\n'))); const lost = [...x].filter(l => l.trim() && !y.has(l)), won = [...y].filter(l => l.trim() && !x.has(l));
  differ.push(`- ${p.s.name}: ${which.length} pages (${which.slice(0, 6).map(w => w.replace(/#1$/, '')).join(', ')}${which.length > 6 ? ', ...' : ''}). In the first: ${lost.length} lines gone, ${won.length} new${lost[0] ? `; gone: \u201c${lost[0].slice(0, 200)}\u201d` : ''}${won[0] ? `; new: \u201c${won[0].slice(0, 200)}\u201d` : ''}`); }
say(); say(differ.length ? `**READ THESE: pages differ in ${differ.length} of ${played.length} situations.**` : 'Every page is the same, letter for letter.'); for (const l of differ) say(l);

say(); say('## 5. Type errors'); say(); const [t0, t1] = await Promise.all([typeErrors(0), typeErrors(1)]); const newTypes = more(t0, t1); verdict('types', !newTypes.length, `${t0.length} lines on live, ${t1.length} on the new version, ${newTypes.length} new`); for (const l of newTypes) say(`- ${l}`);

say(); say('## 6. The test set'); say(); if (noTests) { say('**NOT RUN** (--no-tests).'); partial.push('the test set was not run'); }
else for (const mode of ['off', 'live'] as const) { const a = await testSet(0, mode), b = await testSet(1, mode); const n = more(a, b), g = more(b, a); verdict(`tests, ${mode === 'off' ? 'all switches off' : 'live settings'}`, !n.length, `${a.length} fail on live, ${b.length} on the new version, ${n.length} new${g.length ? `, ${g.length} no longer` : ''}`); for (const l of n) say(`- NEW: ${l}`); }

if (part) partial.push(`only the situations with “${part}” in their name were played`); const end = fails.length ? `FAIL: ${fails.join(', ')}` : partial.length ? `PARTIAL: ${partial.join('; ')}` : 'PASS';
say(); say(`# ${end}`); say(); say('PASS says that the engine does its work on these cases. It does not say that a model obeys new words. What is marked READ THESE is for a person to read before the version goes on.');
const file = join(SIM_ROOT, 'reports/gate', `${s9[0]}_${s9[1]}${on ? '_on' : ''}${part ? `_${part}` : ''}.md`); mkdirSync(join(SIM_ROOT, 'reports/gate'), { recursive: true }); writeFileSync(file, `${out.join('\n')}\n`); console.log(`\nwritten: ${file}`); process.exit(fails.length ? 1 : partial.length ? 2 : 0);
