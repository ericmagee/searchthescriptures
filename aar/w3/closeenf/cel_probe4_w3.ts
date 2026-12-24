import { readFileSync } from 'node:fs';
const which = process.argv[2];
const sr = await import(`../${which}/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts`);
const pp = await import(`../${which}/supabase/functions/debate-engine-ts/core/panel_pipeline.ts`);
const runs = JSON.parse(readFileSync(new URL('./runs.json', import.meta.url), 'utf8'));
// 1. line parser on stored lines, with and without a LINKS place
let n = 0, same = 0, diff = 0, lost = 0;
const L = 'L1: This verse gives the point the close keeps. L2: This word carries the same sense here. L3: These verses agree with it -- as the close says.';
for (const r of runs) for (const x of (r.lines || []).filter((x: any) => x.rule === 'E-CLOSECON')) {
  n++;
  const a = sr.parseCloseEnforcerReply(x.line);
  const b = sr.parseCloseEnforcerReply(x.line.replace(/\s*\|\s*\[L4\]/, ` | [LINKS] ${L} | [L4]`));
  if (a.length !== 1 || b.length !== 1) { lost++; continue; }
  const pick = (p: any) => JSON.stringify([p.id, p.side, p.link, p.status, p.earlier_q, p.closing_q]);
  if (pick(a[0]) === pick(b[0]) && /\[LINKS\]/.test(b[0].note)) same++; else diff++;
}
console.log(which, '| line parser: lines', n, '| same fields and note keeps the LINKS place:', same, '| differs:', diff, '| not parsed as one line:', lost);
// 2. texts with the new switch off / on, readers rule on
if (sr.buildCloseFormatRetryPrompt) {
  const held = [{ id: 'X1', side: 'DEFENDER', link: 'D5', note: 'N' }];
  for (const [rd, ce] of [['true', ''], ['true', 'true'], ['', ''], ['', 'true']]) {
    process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = rd; process.env.CLOSE_ENFORCER_LINKS_ENABLED = ce;
    const t = sr.buildCloseFormatRetryPrompt(held); const a = sr.getCloseEnforcerFourLayerAppendix();
    console.log(`readers rule ${rd || 'off'}, links switch ${ce || 'off'} | retry bracket: ${(t.match(/\(\[L1\][^)]*\)/) || [''])[0]}`);
    console.log(`   appendix length ${a.length}, has FORM OF THE LINE: ${/FORM OF THE LINE/.test(a)}`);
  }
}
