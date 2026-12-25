import fs from 'node:fs';
const W=process.argv[2]; const rows=JSON.parse(fs.readFileSync(process.argv[3]));
const M=await import(W+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts');
const out={};
for(const r of rows){const t=['CR1','DR1','CR2','DR2','CR3','DR3','CR4','DR4'].map(k=>r[k]||'');
 out[r.id]=M.extractVerseRefsFromTexts(t,200);}
const all=new Set(); for(const k in out) for(const v of out[k]) all.add(`${v.book}|${v.chapter}|${v.verse}`);
fs.writeFileSync(process.argv[4],JSON.stringify(out));
console.log('refs per row',Object.values(out).map(x=>x.length).join(','),'union',all.size);
console.log(JSON.stringify([...all]));
