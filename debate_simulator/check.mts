// The simulator proves itself. Usage: node --experimental-strip-types debate_simulator/check.mts
// It plays situations/page_check.json and sets the judge page beside the page the live debate stored, line by line.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { engineDir, SIM_ROOT } from './lib/engine.mts';
import { readMaterial } from './lib/data.mts';

const S = JSON.parse(readFileSync(join(SIM_ROOT, 'situations/page_check.json'), 'utf8'));
const { dir, sha } = engineDir(S.engine);
execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', join(SIM_ROOT, 'sim.mts'), join(SIM_ROOT, 'situations/page_check.json'), '--quiet']);
// The engine changes some sentences and adds the word sheet as it sends; the database keeps the text from before that.
const { fourLayersWords } = await import(join(dir, 'supabase/functions/debate-engine-ts/core/original_words.ts'));
const pages = join(SIM_ROOT, 'runs', `page_check__${sha.slice(0, 9)}`, 'pages');
const sent = readFileSync(join(pages, readdirSync(pages).find(f => /^001_/.test(f))!), 'utf8').split('\n\n===== REPLY\n')[0].split(/(?:^|\n\n)===== (?:system|user|assistant)\n/).slice(1);
const live = readMaterial('live_page_2026-12-26_0849_spark.json.gz');
let bad = 0;
for (const [name, stored, mine] of [['system', live.system, sent[0]], ['posture', live.posture, sent[1]], ['page', live.page, sent[3]]] as const) {
  const a = fourLayersWords(stored).split('\n'), b = mine.split('\n\nTHE SERVED SHEET: THE HEBREW AND GREEK')[0].split('\n');
  const inB = new Set(b), inA = new Set(a); const gone = a.filter(l => !inB.has(l)), extra = b.filter(l => !inA.has(l)); const same = a.join('\n') === b.join('\n');
  if (!same) bad++;
  console.log(`${same ? 'SAME     ' : 'DIFFERENT'} ${name}: ${a.length} lines stored, ${b.length} built; ${gone.length} only in the live page, ${extra.length} only in the simulator`);
  for (const l of [...gone.slice(0, 4).map(l => `  live: ${l}`), ...extra.slice(0, 4).map(l => `  sim:  ${l}`)]) console.log(l.slice(0, 200));
}
console.log(bad ? 'NOT TRUE TO THE ENGINE' : 'TRUE TO THE ENGINE: the page is the page the live debate stored, letter for letter');
process.exit(bad ? 1 : 0);
