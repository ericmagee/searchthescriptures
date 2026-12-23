import fs from 'node:fs';
const S=process.cwd(); const g=await import(`${S}/gk/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts`); const a=await import(`${S}/ga/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts`);
const seen=new Map();let n=0,k=0;
for (const r of [72,73,74,75,77]) { const c=JSON.parse(fs.readFileSync(`cps/${r}.json`)); const lex=a.dedupServedLexiconSheet(c.l2_sheets||{});
 const fsx=[`pt/raw_${r}.json`,`v3/reports/phase2_class3_p4_v3_check_29bf724e6/run_${r}_raw_replies.json`,`ra/part_b_run_${r}_raw_replies.json`].filter(f=>fs.existsSync(f));
 for(const f of fsx) for (const x of JSON.parse(fs.readFileSync(f)).calls) { const m=/_P1_R(\d)_(GLM|LUNA)/.exec(x.stage); if(!m||!x.raw_text) continue; const t=x.raw_text; let j; try{j=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1))}catch{continue}
  const rounds=Object.fromEntries(Object.entries(c.rounds).filter(([q])=>Number(q.slice(2))<=Number(m[1])));
  const o={enforceClass1DisputedGround:true};
  const va=a.validateCardsDeterministic(j.entries||[],rounds,lex.map,o), vg=g.validateCardsDeterministic(j.entries||[],rounds,lex.map,o);
  const kg=new Set(vg.kept.map(z=>z.step1_idx));
  for(const z of va.kept){ const d=!kg.has(z.step1_idx); if(d&&z.class!=='CLASS 3') console.log('!! OTHER CLASS LOST',r,z.quote); if(z.class==='CLASS 3'){n++; if(!d)k++; const key=`${d?'DROP':'KEEP'} | ${r} ${z.side} ${z.round} | ${z.card.l2_lexicon.strong} | ${z.quote.slice(0,110)}`; seen.set(key,(seen.get(key)||0)+1);} }
 }}
console.log(n,'class 3 entries kept today;',k,'kept with gate'); for(const [q,c] of [...seen].sort()) console.log(c,q);
