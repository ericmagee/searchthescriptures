import { readFileSync } from 'node:fs';
import { decisionsGroundedOnSilence } from '/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/tr/nx/supabase/functions/debate-engine-ts/core/silence_ground.ts';
const d = JSON.parse(readFileSync('/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/fu/led.json','utf8'));
let sheets=0,n=0,dec=0;
for (const r of d) for (const j of r.j||[]) { if(!j.l) continue; sheets++; dec+=(j.l.links||[]).length+(j.l.answer_checks||[]).length+(j.l.collisions||[]).length;
 for (const f of decisionsGroundedOnSilence(j.l)) { n++; const x=[...j.l.links||[],...j.l.answer_checks||[],...j.l.collisions||[]].find((y:any)=>y.id===f.item_id); console.log(r.cst,j.s,f.item_id,x.side||x.target_side,x.status||x.grade,'|',x.reason,'|',x.why_not_fit,'|',x.layers?.l4);} }
console.log({debates:d.length,sheets,dec,n});
