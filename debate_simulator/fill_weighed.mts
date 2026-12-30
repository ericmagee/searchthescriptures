// Fills `weighed` on the made reply of the last part (the presses), so that a free or paid test of the link returns carries no return on a press.
// node --experimental-strip-types debate_simulator/fill_weighed.mts <situation> <engine> : reads runs/<situation>__<engine>, writes the plug into the situation.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { engineDir, SIM_ROOT } from './lib/engine.mts';
const [name, engine] = process.argv.slice(2); const run = join(SIM_ROOT, 'runs', `${name}__${engine}`); const E = engineDir(engine);
const W: any = await import(pathToFileURL(join(E.dir, 'supabase/functions/debate-engine-ts/core/weigh_first_rows.ts')).href);
const { rounds } = JSON.parse(readFileSync(join(run, 'state.json'), 'utf8')); const pages = readdirSync(join(run, 'pages'));
const file = pages.find(p => /PANEL_JUDGING_CALL2_PART\d+_chatgpt/.test(p) && /===== REPLY\s*\{[^]*"collisions":\[\{/.test(readFileSync(join(run, 'pages', p), 'utf8')))!; const stage = /PANEL_JUDGING_CALL2_PART\d+/.exec(file)![0];
const reply = JSON.parse(readFileSync(join(run, 'pages', file), 'utf8').split('===== REPLY')[1].trim());
const page = readFileSync(join(run, 'pages', pages.find(p => /PANEL_CURING_STEP2_RETRY_chatgpt/.test(p))!), 'utf8'); let n = 0; const whole = pages.map(p => readFileSync(join(run, 'pages', p), 'utf8').split('===== REPLY')[0]).filter(x => x.includes('ROWS LAID AT')).join('\n');
for (const c of reply.collisions) { c.weighed ??= []; const line = page.split('\n').find(l => new RegExp(`^\\d+\\. COLLISION ${c.id}:`).test(l)) || '';
  for (const m of line.matchAll(/for (DEFENDER|CHALLENGER) at ((?:\d )?[A-Z][A-Za-z ]+ \d+:\d+)/g)) { const laid = W.laidByRound(rounds, m[1], m[2])[0]; const row = laid.rows[0];
    const at = whole.indexOf(`- ${row}: "`); if (at < 0) throw new Error(`no text of ${row} on the page`); const words = whole.slice(at + row.length + 5).split('\n')[0].replace(/[\[(].*$/, '').split(' ').slice(0, 6).join(' ').replace(/["\u201c\u201d,;:.]+$/, '');
    c.weighed.push({ side: m[1], pressed_verse: m[2], round: laid.round, row, words }); n++; } }
const f = join(SIM_ROOT, 'situations', `${name}.json`); const S = JSON.parse(readFileSync(f, 'utf8')); S.plug = S.plug.filter((p: any) => p.stage !== `^${stage}$`).concat({ stage: `^${stage}$`, seat: 'chatgpt', reply }); writeFileSync(f, JSON.stringify(S, null, 1)); console.log(stage, reply.collisions.length, 'presses,', n, 'rows filled');
