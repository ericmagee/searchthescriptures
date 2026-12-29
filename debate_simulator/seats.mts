// A build names its seat. This plays the kept set on the old and the new version and fails if anything of the OTHER seat moved: a link, a check, a count, a standing, or a sentence of a page.
// Usage: node --experimental-strip-types debate_simulator/seats.mts <old commit> <new commit> DEFENDER|CHALLENGER [name part] [--have]   (--have: the runs that are there are read, only missing ones are played)
// The result of a debate is of both seats: it is printed, not judged, and so is a page or a sentence that follows from a moved count of the named seat (LOOK). Where nothing of the named seat moved, a changed sentence of the other seat, or one that names no seat and so reaches both, fails.
// It ends with the points where the two seats' own rule files differ.
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { engineDir, SIM_ROOT } from './lib/engine.mts';

const args = process.argv.slice(2); const h = args.indexOf('--have'); if (h >= 0) args.splice(h, 1);
const [old, now, seatArg, part] = args; const SEAT = String(seatArg || '').toUpperCase();
if (!['DEFENDER', 'CHALLENGER'].includes(SEAT)) throw new Error('Name the seat this build is for: DEFENDER or CHALLENGER.');
const OTHER = SEAT === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
const dirs = [old, now].map(c => engineDir(c)); const shas = dirs.map(d => d.sha.slice(0, 9));
const names = readdirSync(join(SIM_ROOT, 'situations')).filter(f => f.endsWith('.json') && (!part || f.includes(part)))
  .map(f => ({ f, s: JSON.parse(readFileSync(join(SIM_ROOT, 'situations', f), 'utf8')) })).filter(x => !x.s.models?.length && !/^live_replies/.test(x.s.name));
const folder = (name: string, c: string) => join(SIM_ROOT, 'runs', `${name}__${c}`);
const jobs = names.flatMap(x => shas.map(c => [x.f, x.s.name, c])).filter(([, n, c]) => h < 0 || !existsSync(join(folder(n, c), 'state.json')));
await Promise.all([0, 1].map(async () => { for (let j; (j = jobs.shift());) await new Promise<void>(ok => execFile(process.execPath, ['--experimental-strip-types', '--no-warnings', join(SIM_ROOT, 'sim.mts'), join(SIM_ROOT, 'situations', j[0]), '--engine', j[2], '--quiet'], { maxBuffer: 1 << 28 }, () => ok())); }));

type Any = any;
const KEY = { DEFENDER: ['def', 'defense', 'conceded_links'], CHALLENGER: ['chal', 'challenge', 'challenger_conceded_links'] } as Record<string, string[]>;
/** A keystone that was challenged and not broken is called HELD on the winning side only: the word follows the result. */
const word = (v: unknown) => v === undefined ? v : JSON.parse(JSON.stringify(v).replace(/"HELD"/g, '"challenged, not broken"'));
/** Everything a sheet holds of one seat. */
function record(state: Any, seat: string): Record<string, unknown> {
  const out: Record<string, unknown> = {}; const [k, st, con] = KEY[seat];
  for (const j of state.panel_judgments || []) {
    const o = j.derived_outcome || {}, l = j.verdict_ledger || {}, put = (what: string, v: unknown) => { out[`${j.seat} ${what}`] = word(v) ?? null; };
    put('standing', o[`${st === 'defense' ? 'defense' : 'challenge'}_standing`]); put('failed links by ground', o[`${k}_breakdown`]); put('links', o[`${k}_links_summary`]);
    put('conceded links', o[con]); put('keystone', seat === 'DEFENDER' ? o.keystone_status : o.chal_keystone_status); put('chain failed', o[`${k}_chain_failed`]);
    for (const x of l.links || []) if (x.side === seat) put(`link ${x.id}`, x.status);
    for (const x of l.answer_checks || []) if (x.side === seat) put(`check ${x.id}`, x.grade);
    for (const x of l.collisions || []) if (x.grade === `${seat}_LINK_BROKEN`) put(`break ${x.id}`, x.grade);
  }
  return out;
}
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Whose sentence it is: the seat whose link, keystone, chain, premise, answer or standing it speaks of. */
const OF: Record<string, RegExp> = {
  DEFENDER: /\bDEFENDER_LINK_BROKEN\b|\bDEF(?:ENDER)?(?:'s)?\s+(?:KEYSTONE|LINKS?|CHAIN|PREMISES?|ANSWERS?|STANDING|ONE LINK|COLLAPSED|SELF-SUPPORTED|UNBROKEN)|\bDEFENSE STANDING|\bD\d+\b/i,
  CHALLENGER: /\bCHALLENGER_LINK_BROKEN\b|\bCHAL(?:LENGER)?(?:'s)?\s+(?:KEYSTONE|LINKS?|CHAIN|PREMISES?|ANSWERS?|STANDING|ONE LINK|COLLAPSED|SELF-SUPPORTED|UNBROKEN)|\bCHALLENGE STANDING|\bC\d+\b/i,
};
/** Clock times, run times and the version's own name differ from play to play and say nothing of a seat. */
const CLOCK = /^\d+s \|$|^\*\*Run ?time:?\*\*|\b\d{1,2}:\d\d(?::\d\d)?\b.*\b(?:CST|CDT|UTC)\b|^\$[\d.]+ across \d+ call|\bGenerated\b/i;
const sentences = (t: string) => new Set(t.replace(/\\n/g, '\n').split(/\n|(?<=[.;:])\s+| \| /).map(x => x.trim()).filter(x => x && !CLOCK.test(x)));
const pages = (d: string) => new Map(existsSync(join(d, 'pages')) ? readdirSync(join(d, 'pages')).sort().reduce((m: [string, string][], f) => { const k = f.slice(4, -4), i = m.filter(e => e[0].startsWith(k + '#')).length + 1; m.push([`${k}#${i}`, readFileSync(join(d, 'pages', f), 'utf8').split('\n\n===== REPLY\n')[0]]); return m; }, []) : []);

let bad = 0, own = 0, asked = 0, follows = 0, still = 0; const failed = new Set<string>(); const said = new Map<string, string>();
for (const { s } of names) {
  const [A, B] = shas.map(c => folder(s.name, c)); const states = [A, B].map(d => { try { return JSON.parse(readFileSync(join(d, 'state.json'), 'utf8')); } catch { return null; } });
  if (!states[0] || !states[1]) { failed.add(s.name); bad++; console.log(`FAIL     ${s.name}: NOT PLAYED on ${!states[0] ? shas[0] : shas[1]}`); continue; }
  asked++; const lines: string[] = [], own0 = own;
  for (const seat of [OTHER, SEAT]) { const [a, b] = states.map(x => record(x, seat));
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!same(a[k], b[k])) { if (seat === SEAT) own++; else { bad++; failed.add(s.name); lines.push(`   ${OTHER} MOVED: ${k}: ${JSON.stringify(a[k] ?? null)} -> ${JSON.stringify(b[k] ?? null)}`); } } }
  const moved = own > own0; if (!moved) still++;
  const [pa, pb] = [A, B].map(pages);
  const texts: [string, string, string][] = [...new Set([...pa.keys(), ...pb.keys()])].map(k => [`page ${k}`, pa.get(k) ?? '', pb.get(k) ?? '']); texts.push(['transcript', ...[A, B].map(d => existsSync(join(d, 'transcript.md')) ? readFileSync(join(d, 'transcript.md'), 'utf8') : '')] as [string, string, string]);
  for (const [where, x, y] of texts) { if (x === y) continue; if (moved && (!x || !y)) { follows++; continue; } const [xs, ys] = [sentences(x), sentences(y)];
    for (const [sign, l] of [...[...xs].filter(l => !ys.has(l)).map(l => ['-', l]), ...[...ys].filter(l => !xs.has(l)).map(l => ['+', l])]) {
      const mine = OF[SEAT].test(l), theirs = OF[OTHER].test(l); if (mine && !theirs) { own++; continue; } if (moved) { follows++; continue; }
      const what = theirs ? `a sentence of the ${OTHER}` : 'a sentence that names no seat'; const key = `${sign} ${l}`; if (said.has(key)) { bad++; failed.add(s.name); continue; } said.set(key, s.name); bad++; failed.add(s.name); lines.push(`   ${what} CHANGED, ${where}: ${sign} ${l.slice(0, 220)}`); } }
  const r = states.map(x => `${x.score_result?.outcome ?? 'NONE'} ${x.score_result?.panel_split ?? ''}`.trim());
  if (lines.length || failed.has(s.name)) console.log(`FAIL     ${s.name}\n${lines.slice(0, 12).join('\n')}${lines.length > 12 ? `\n   and ${lines.length - 12} more` : ''}`); else if (r[0] !== r[1]) console.log(`RESULT   ${s.name}: ${r[0]} -> ${r[1]}`);
}
if (!still && !bad) { bad++; console.log('FAIL     every situation moved: there is none left to read the sentences of the other seat in'); }
console.log(`\n${shas[0]} beside ${shas[1]}, a build for the ${SEAT}: ${asked} of ${names.length} situations read; ${own} changes of the ${SEAT}; ${still} situations where no count of the ${SEAT} moved, each sentence read there; ${follows} pages and sentences that follow from a moved count (LOOK); ${bad} of the ${OTHER} or of both${failed.size ? `, in ${[...failed].join(', ')}` : ''}.\n${bad ? 'FAIL' : own ? 'PASS' : 'PASS, and nothing of its own seat moved either: no situation reached the build'}`);

// The two seats' own rule files, one read with the seat words changed over: every line that then still differs is a difference in the rule itself.
const core = join(dirs[1].dir, 'supabase/functions/debate-engine-ts/core'); const files = readdirSync(core);
const turn = (t: string) => t.replace(/DEFENDER|CHALLENGER|Defender|Challenger|defender|challenger/g, w => ({ DEFENDER: 'CHALLENGER', CHALLENGER: 'DEFENDER', Defender: 'Challenger', Challenger: 'Defender', defender: 'challenger', challenger: 'defender' } as Record<string, string>)[w]);
console.log('\nWHERE THE RULES OF THE TWO SEATS DIFFER');
for (const f of files.filter(f => /_(?:defender|challenger)\.ts$/.test(f))) { const pair = turn(f); if (!files.includes(pair)) { console.log(`   ${f}: ${pair} is not there`); continue; } if (/_challenger\.ts$/.test(f)) continue;
  const [a, b] = [readFileSync(join(core, f), 'utf8'), turn(readFileSync(join(core, pair), 'utf8'))].map(t => t.split('\n')); const d = [...a.filter(l => !b.includes(l)).map(l => `DEFENDER only: ${l.trim()}`), ...b.filter(l => !a.includes(l)).map(l => `CHALLENGER only: ${turn(l).trim()}`)];
  console.log(`   ${f} and ${pair}: ${d.length ? `${d.length} lines differ` : 'the same rule, seat words apart'}`); for (const l of d) console.log(`      ${l.slice(0, 200)}`); }
process.exitCode = bad ? 1 : 0;
