import fs from 'node:fs';const S=process.cwd();const B:any=await import(S+'/tr/circ/vercel-dashboard/engine/core/bad_testimony_dashboard.ts');
const ow=fs.readFileSync('ow.txt','utf8').split('\n').map(l=>{const [book,chapter,verse,strongs_number,morph]=l.split('|');return {book,chapter:+chapter,verse:+verse,strongs_number,morph}});
const T=JSON.parse(fs.readFileSync('wf_targets.json','utf8'));
for(const r of ['77','78']){const a=B.buildWordFormLinesFromOriginalWords(T[r].pairs,ow),d=B.buildWordFormLinesFromOriginalWords(T[r].D,ow),c=B.buildWordFormLinesFromOriginalWords(T[r].C,ow);console.log(r,'lines',a.length,'chars',a.join('\n').length,'Defender',d.length,'Challenger',c.length,'undecoded',a.filter((x:string)=>!/\(/.test(x)).length);if(r==='78')console.log(a.join('\n'))}
