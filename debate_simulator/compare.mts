// Old against new, decision by decision. Usage: node --experimental-strip-types debate_simulator/compare.mts <run folder A> <run folder B>
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SIM_ROOT } from './lib/engine.mts';
const dir = (x: string) => (x.includes('/') ? resolve(x) : join(SIM_ROOT, 'runs', x));
const [A, B] = [dir(process.argv[2]), dir(process.argv[3])]; const [a, b] = [A, B].map(d => JSON.parse(readFileSync(join(d, 'result.json'), 'utf8')));
console.log(`SIMULATION, NOT A LIVE DEBATE\nA  ${a.name}  engine ${a.engine.slice(0, 9)}\nB  ${b.name}  engine ${b.engine.slice(0, 9)}\n`);
for (const [k, what] of [['result', 'RESULT'], ['undecided', 'CHALLENGES LEFT UNDECIDED'], ['conceded_by_count', 'LINKS CONCEDED BY THE DASHBOARD'], ['taken_back', 'TAKEN BACK'], ['report_reached', 'BAD TESTIMONY REPORT'], ['four_layers', 'FOUR LAYERS']]) { const show = (h: any) => (Array.isArray(h?.[k]) ? h[k].join(', ') || 'none' : Object.entries(h?.[k] || {}).filter(([, v]: any) => v.length).map(([s, v]) => `${s} ${v}`).join(' | ') || 'none'); console.log(`${what}\n   A ${show(a.head)}\n   B ${show(b.head)}`); }
console.log(`OUTCOME\n   A ${a.outcome} ${a.split ?? ''}\n   B ${b.outcome} ${b.split ?? ''}\n\nEACH DIFFERENCE`);
let n = 0; const row = (what: string, x: any, y: any) => { const [p, q] = [x, y].map(v => JSON.stringify(v ?? null)); if (p !== q) { n++; console.log(`${what}\n   A ${p.slice(0, 300)}\n   B ${q.slice(0, 300)}`); } };
row('OUTCOME', a.outcome, b.outcome); row('SPLIT', a.split, b.split); row('ERROR', a.error, b.error); row('SENT BACK', a.returns, b.returns); row('SAVES', a.saves, b.saves);
if (a.saved?.load && b.saved?.load) { // what the save carries: the first four do not depend on the machine
  const [x, y] = [a.saved.load, b.saved.load]; const times = (p: number, q: number) => (p > 0 ? `${(q / p).toFixed(2)} times` : ''); console.log('THE SAVE, B beside A'); for (const [k, what] of [['writes', 'writes'], ['chars', 'characters sent'], ['largest', 'largest single write'], ['trigger_runs', 'trigger runs'], ['ms', 'time on this machine, ms']]) console.log(`   ${what}: ${x[k]} and ${y[k]}  ${times(x[k], y[k])}`);
  for (const op of new Set([...Object.keys(x.by_write), ...Object.keys(y.by_write)])) { const p = x.by_write[op] || { writes: 0, chars: 0 }, q = y.by_write[op] || { writes: 0, chars: 0 }; if (p.writes !== q.writes || Math.abs(p.chars - q.chars) > 0.01 * Math.max(p.chars, 1)) console.log(`   ${op}: ${p.writes} writes, ${p.chars} characters; ${q.writes} writes, ${q.chars} characters`); } }
for (const seat of new Set([...a.seats, ...b.seats].map((s: any) => s.seat))) { const x = a.seats.find((s: any) => s.seat === seat) || {}, y = b.seats.find((s: any) => s.seat === seat) || {};
  for (const k of ['result', 'defense', 'challenge']) row(`${seat} ${k}`, x[k], y[k]);
  for (const k of ['links', 'answers', 'collisions']) for (const id of new Set([...Object.keys(x[k] || {}), ...Object.keys(y[k] || {})])) row(`${seat} ${id}`, x[k]?.[id], y[k]?.[id]); }
// The pages each decision was made on: matched by role and turn, so an added or missing call shows as itself.
const pages = (d: string) => new Map(readdirSync(join(d, 'pages')).sort().reduce((m: [string, string][], f) => { const k = f.slice(4, -4), i = m.filter(e => e[0].startsWith(k + '#')).length + 1; m.push([`${k}#${i}`, readFileSync(join(d, 'pages', f), 'utf8').split('\n\n===== REPLY\n')[0]]); return m; }, []));
const [pa, pb] = [pages(A), pages(B)]; let same = 0;
for (const k of new Set([...pa.keys(), ...pb.keys()])) { const x = pa.get(k), y = pb.get(k); if (x === y) { same++; continue; } n++;
  if (x === undefined || y === undefined) { console.log(`PAGE ${k}: only in ${x === undefined ? 'B' : 'A'}`); continue; }
  const xs = new Set(x.split('\n')), ys = new Set(y.split('\n')); const gone = [...xs].filter(l => !ys.has(l)), added = [...ys].filter(l => !xs.has(l));
  console.log(`PAGE ${k}: ${gone.length} lines gone, ${added.length} lines new`); for (const [s, l] of [...gone.slice(0, 2).map(l => ['-', l]), ...added.slice(0, 2).map(l => ['+', l])]) console.log(`   ${s} ${l.slice(0, 170)}`); }
console.log(`\n${n ? `${n} differences` : 'NO DIFFERENCE'}; ${same} pages the same`);
