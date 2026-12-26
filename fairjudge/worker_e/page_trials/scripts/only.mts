import fs from 'fs';
const B='./eng/vercel-dashboard/'; const RA=await import(B+'engine/core/round_audit.ts'), SR=await import(B+'engine/orchestrator/stages_rounds.ts');
const t=fs.readFileSync('R3.txt','utf8').split(/\n\n(?=ANSWER: )/);
const T='../t16/C_',rd=(f:string)=>fs.readFileSync(f,'utf8');
const mk=(o:any)=>({rounds:o,flags:{},arsenal:{guards:[{rule_num:8}],conclusions:[]},arsenal_raw:{served_labels:['S-32','S-1822','S-266','S-519','S-1826','S-1829']}});
const r23=t.filter(b=>b.startsWith('ANSWER: Matthew 1:23')).slice(0,2).join('\n\n');
const all={CR1:rd(T+'O1.txt'),CR2:rd(T+'O2.txt'),DR1:rd(T+'X1.txt'),DR2:rd(T+'X2.txt')};
for(const [n,o] of [['1:25 named by the opponent in DR1 and DR2',all],['1:25 cut out of both',{...all,DR1:all.DR1.replace(/Matthew 1:25/g,'Matthew 1:22').replace(/knew her not/g,'x'),DR2:all.DR2.replace(/Matthew 1:25/g,'Matthew 1:22')}],['1:25 named only in DR1',{...all,DR2:all.DR2.replace(/Matthew 1:25/g,'Matthew 1:22')}]] as any) console.log(n,'->',JSON.stringify(SR.computeOraclePlyTelemetry(mk(o) as any,'D3',r23,true).oracleReqTelemetry?.findings.map((f:any)=>f.rule+f.missing)));
// span with 1:24-25 etc: does the joined check hold when 1:18 answer has two quotations
const two=t.filter(b=>b.startsWith('ANSWER: Matthew 1:25')).join('\n\n').replace(/\[L3\] Matthew 1:24-25 "(.*?his wife:) (And knew.*?)"/,'[L3] Matthew 1:24 "$1"\n\n[L3] Matthew 1:25 "$2"');
console.log('1:25 answer, two quotations, no joined words in [L4]:',RA.checkMatt12425JoinedSentence(two).length);
