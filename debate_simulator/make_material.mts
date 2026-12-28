// Makes starting material and proof out of a stored debate. Usage: node --experimental-strip-types debate_simulator/make_material.mts <record.json> <replies.json> <date_time, as 2026-12-27_0656>
// Both files are read from the live record by hand (MANUAL.md, part 7). This script reads files only; it has no road to a database.
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SIM_ROOT } from './lib/engine.mts';
const [record, replies] = [2, 3].map(i => JSON.parse(readFileSync(process.argv[i], 'utf8'))); const when = process.argv[4];
const put = (name: string, v: any) => { writeFileSync(join(SIM_ROOT, 'material', name), gzipSync(JSON.stringify(v), { level: 9 })); console.log(`material/${name}`); };
put(`start_${when}.json.gz`, record);
const by = (role: string) => Object.fromEntries(Object.entries<any>(replies.conv).map(([s, m]) => [s, m.filter((x: any) => x.role === role).map((x: any) => x.content)]));
const said: Record<string, string[]> = by('assistant');
for (const [s, v] of Object.entries<any>(replies.p6 || {})) for (const r of ['glm', 'luna']) if (v[r]) said[`p6_${r}_${s}`] = [v[r]];
for (const l of replies.central || []) if (l.reply) (said[l.seat] ??= []).push(l.reply);
// Which call each reply answered: the calls of a seat in the order they were paid, those that failed left out. Kept only where the two counts agree.
const steps: Record<string, string[]> = {}; for (const [seat, v] of Object.entries(said)) { const c = (replies.costs || []).filter((x: any) => x[1] === seat && !x[3] && !/POSTURE|OVERRIDE_CHECK|FORFEIT|ASSUME|CLOSE_ENFORCER|SYNTHESIS|GRANTS/.test(x[0])).map((x: any) => x[0]); if (c.length === v.length) steps[seat] = c; else console.log(`${seat}: ${v.length} replies, ${c.length} calls: kept in order only (${c.join(' ')})`); }
const rounds: any = { defender: ['D1', 'D2', 'D3', 'D4'], challenger: ['C1', 'C2', 'C3', 'C4'] }; const debater_pages: any = {};
for (const side of ['defender', 'challenger']) (replies.debaters?.[side] || []).filter((m: any) => m.role === 'user').forEach((m: any, i: number) => { debater_pages[rounds[side][i]] = m.content; });
put(`live_debate_${when}.json.gz`, { about: `The debate of ${when}: the replies its judges and enforcers gave, in order, and what the engine asked them. Used by check.mts as proof of the pages.`, replies: said, steps, asked: by('user'), sums: Object.fromEntries((replies.central || []).filter((l: any) => l.md5).map((l: any) => [l.rule, l.md5])), first_pages: replies.first, debater_pages });
