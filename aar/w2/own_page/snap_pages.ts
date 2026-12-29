import { createHash } from 'node:crypto';
const p = await import(process.argv[2] + '/prompts/intake_prompts.ts');
const out: any = {};
for (const d of ['oracle','plain']) for (const c of ['oracle','plain']) for (const g of ['', '\n\nGUARDS']) for (const b of [true,false,undefined]) for (const t of ['50','49','']) {
  const r = p.buildInitSystemPrompts({ defenderProfile: d, challengerProfile: c, guardsText: g, conclusionsText: 'CC', tensionsText: 'TT', isBioFatherTopic: b, includeRev50SummaryTag: t==='50', includeRev49SummaryTag: t==='49' });
  for (const k of ['dsys','csys','fref','posline']) out[[d,c,g.length,b,t,k].join('/')] = r[k].length + ' ' + createHash('sha256').update(r[k]).digest('hex');
}
console.log(JSON.stringify(out, null, 1));
