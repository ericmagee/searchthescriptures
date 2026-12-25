import fs from 'node:fs';
const VL:any=await import(process.cwd()+'/tr/6ec7bebc9/vercel-dashboard/engine/core/verdict_ledger.ts');
const J=JSON.parse(fs.readFileSync('j78.json','utf8'));
const sheetIdx:any={spark:10,sol:6,chatgpt:8};
for(const j of J){
 const L=j.ledger;const raw=j.msgs[sheetIdx[j.seat]].content;const o=JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1));
 const P=JSON.parse(JSON.stringify(L));
 const g:any={};for(const k of['links','answer_checks','collisions'])for(const x of o[k])g[x.id]=x.grade||x.status;
 for(const x of P.links)x.status=g[x.id];for(const x of P.answer_checks)x.grade=g[x.id];for(const x of P.collisions)x.grade=g[x.id];
 const show=(n:string,l:any)=>{const d=VL.deriveSeatOutcome(l,{});console.log(j.seat,n,d.result_word,'| def',d.defense_standing,d.def_breakdown.total,'chal',d.challenge_standing,d.chal_breakdown.total,'keystone',d.keystone)};
 show('before reconsideration',P);show('final',L);
}
