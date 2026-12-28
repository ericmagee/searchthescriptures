// The result of one judge's finished sheet, by the engine's own count. node --experimental-strip-types --no-warnings winner.mts <seat> <folder in runs> ...
// One judge alone: no enforcer, no other judge and no later step has touched the sheet.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SIM_ROOT, loadEngine } from './lib/engine.mts';
const [seat, ...runs] = process.argv.slice(2);
for (const run of runs) {
  const cp = JSON.parse(readFileSync(join(SIM_ROOT, 'runs', run, 'state.json'), 'utf8'));
  const S = JSON.parse(readFileSync(join(SIM_ROOT, 'situations', `${run.split('__')[0]}.json`), 'utf8'));
  const e: any = await loadEngine(S.engine, S.switches || {}, S.patch);
  const L = await import(join(e.base, 'core/verdict_ledger.ts'));
  // The engine keeps to itself the code that hands entered concedes to the count. Where there are any, this tool does not guess.
  if (cp.bad_testimony_dashboard?.phase2_entered_conceded?.length) { console.log(`${run}\n  NOT COUNTED: the Dashboard entered a concede in this run`); continue; }
  const v = cp.panel_judgments.find((j: any) => j.seat === seat).verdict_ledger;
  const d = L.deriveSeatOutcome(v, {});
  console.log(`${run}\n  ${d.result_word}   defender ${d.defense_standing}, challenger ${d.challenge_standing}, defender's keystone ${d.keystone}; failed links ${d.def_breakdown.total} and ${d.chal_breakdown.total}`);
}
