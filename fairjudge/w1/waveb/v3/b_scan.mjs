import fs from 'node:fs';
const [W,rowsF,refsF,kjvF,bookF,outF]=process.argv.slice(2);
const rows=JSON.parse(fs.readFileSync(rowsF)); const refs=JSON.parse(fs.readFileSync(refsF)); const kjv=JSON.parse(fs.readFileSync(kjvF));
const book= bookF && fs.existsSync(bookF)? JSON.parse(fs.readFileSync(bookF)) : null;
const M=await import(W+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts');
const nk=s=>s.toLowerCase().replace(/^psalm\b/,'psalms');
const res={}; const pend=new Map();
for(const r of rows){
 const cited=refs[r.id];
 const fetched=new Set(cited.map(c=>nk(`${c.book} ${c.chapter}:${c.verse}`)));
 const opts={fetchedRefKeys:fetched,kjvFetchFailed:false,kjvFetchError:null};
 if(book) opts.bookSearchRows=book;
 const c=M.scanAndVerifyCitations({CR1:r.CR1,DR1:r.DR1,CR2:r.CR2,DR2:r.DR2,CR3:r.CR3,DR3:r.DR3,CR4:r.CR4,DR4:r.DR4},kjv,cited,null,opts);
 for(const q of c.pending_book_queries||[]) pend.set(q.book+'|'+q.pattern,q);
 res[r.id]={checked:c.checked,matches:c.matches,items:c.items};
}
fs.writeFileSync(outF,JSON.stringify(res));
console.log('pending',pend.size); fs.writeFileSync('pending.json',JSON.stringify([...pend.values()]));
