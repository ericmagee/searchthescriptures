// Puts Terra's own answers of the second sort test (reports/fact_sort) in the place of the made sorts of the situations dashboard_*_fact_whole. The keystone answers in them stay MADE: no reader was ever handed the fact.
// node --experimental-strip-types terra_sorts.mts <commit>
import { readFileSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
import { loadEngine, SIM_ROOT } from './lib/engine.mts'; import { readMaterial } from './lib/data.mts';
const engine: any = await loadEngine(process.argv[2]); const B: any = await import(join(engine.base, 'core/bad_testimony_dashboard.ts'));
const rows = readFileSync(join(SIM_ROOT, 'reports/fact_sort/answers_c3eb04f09_words_21604B_21606A.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
for (const [tag, n] of [['12-25_1329', '12-25_1329'], ['12-27_0656', '12-27_0656'], ['12-28_0818', '12-28_0818'], ['12-29_1104', '12-29_1104'], ['12-30', '12-30_0712']]) {
  const s = JSON.parse(readFileSync(join(SIM_ROOT, `situations/dashboard_${tag}_fact_whole.json`), 'utf8')), base: any = readMaterial(s.start.material);
  const { orderedFacts } = B.buildUserPromptOrder7Sort(base.request.topic, base.assume_check.both_not_stated); const put: string[] = [], kept: string[] = [];
  for (const [stage, i] of [['ORDER7_SORT_TERRA_C', 0], ['ORDER7_SORT_TERRA_D', 1]] as Array<[string, number]>) {
    const p = s.plug.filter((x: any) => x.stage === stage); if (p.length !== 1) throw new Error(`${tag} ${stage}: ${p.length} replies`);
    for (const f of orderedFacts) {
      const a = rows.filter((r) => r.case === n && r.fact === f.fact), at = p[0].reply.items.findIndex((x: any) => Number(x.num) === f.num); if (a.length > 1 || at < 0) throw new Error(`${tag} fact ${f.num}`);
      if (!a.length) { p[0].reply.items[at].split = 'NO'; kept.push(`${f.num} ${f.fact}`); continue; }
      p[0].reply.items[at] = { ...a[0].whole[i], num: f.num }; put.push(`${f.num} ${f.fact}: ${a[0].whole[i].sort} ${a[0].whole[i].person}`);
    }
  }
  s.name = `dashboard_${tag}_terra_sort_whole`; s.engine = engine.sha;
  s.about = "As dashboard_" + tag + "_fact_whole, but the sorts are Terra's own answers of the second sort test (Wall 21608), not made. MADE stays: the keystone answers that name the fact, because no reader was ever handed it. A fact the test did not hold keeps its live sort, with split NO filled in.";
  writeFileSync(join(SIM_ROOT, `situations/${s.name}.json`), JSON.stringify(s, null, 1) + '\n'); console.log(tag, '\n  Terra:', put.join('\n         '), '\n  live sort kept:', [...new Set(kept)].join(' | ') || 'none');
}
