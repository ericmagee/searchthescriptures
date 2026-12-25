import fs from 'node:fs';
const root = process.argv[2];
process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = 'true'; process.env.JUDGES_LAYERS_RULE_ENABLED = 'true';
const v: any = await import(root + '/supabase/functions/debate-engine-ts/core/verdict_ledger.ts');
for (const f of process.argv.slice(3)) {
  const cp = JSON.parse(fs.readFileSync(f, 'utf8')).checkpoint;
  const cl = v.extractCanonicalChecklist(cp.rounds);
  const n = (x: any) => (Array.isArray(x) ? x.length : 0);
  const all = [...(cl.pressed_verses || []), ...(cl.collisions || [])];
  const per = all.flatMap((e: any) => [n(e.defender_laid_rows), n(e.challenger_laid_rows)]);
  console.log(f.split('/').pop(), '| pressed verses', n(cl.pressed_verses), '| collisions', n(cl.collisions), '| most rows one side laid at one verse', Math.max(...per), '| side-and-verse places with more than 6 rows', per.filter((x: number) => x > 6).length, 'of', per.length);
}
