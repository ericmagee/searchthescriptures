import { readFileSync } from 'node:fs';
import { validateJudgeLedger } from '/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/tr/nx/supabase/functions/debate-engine-ts/core/verdict_ledger.ts';
const F='/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/fu/'; const J=(f:string)=>JSON.parse(readFileSync(F+f,'utf8'));
const rs=new Map(J('in.json').map((r:any)=>[r.t,r.r])), led=J('led.json'); let n=0,bad=0,rn=0; const side=new Map<string,string>();
const test=(tag:string,t:string,a:any)=>{const d=validateJudgeLedger({links:[],answer_checks:[a],collisions:[]} as any,rs.get(t) as any).defects.filter(x=>x.code==='ANSWER_QUOTE_NOT_IN_BLOCK'); if(d.length){bad++;console.log(tag,a.id,a.side,a.grade,'|',a.quoted_answer.slice(0,260));}};
for(const r of led) for(const j of r.j||[]) for(const a of j.l?.answer_checks||[]) {side.set(r.t+a.id,a.side); if(a.quoted_answer&&rs.has(r.t)){n++;test(r.cst.slice(5,16)+' sheet '+j.s,r.t,a);}}
console.log('sheets',n,bad); bad=0;
for(const x of J('rec.json')){ let o:any; try{const s=x.reply.indexOf('{');o=JSON.parse(x.reply.slice(s,x.reply.lastIndexOf('}')+1));}catch{continue;}
 for(const p of o.replies||o.statements||[]){const s=side.get(x.t+p.item_id); if(s&&p.quoted_answer&&rs.has(x.t)){rn++;test(x.id+' reply '+x.seat+' '+p.action,x.t,{id:p.item_id,side:s,verse:'',grade:p.new_grade||'HOLD',quoted_answer:p.quoted_answer});}}}
console.log('replies',rn,bad);
