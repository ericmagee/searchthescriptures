import {readFileSync} from 'node:fs';
import {extractDashboardJsonObject as x} from '../glmfull/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts';
const g=JSON.parse(readFileSync('/tmp/claude-0/-home-claude/25c53118-408e-5b9f-a314-6593b8f02ba2/scratchpad/glm4/glm_full_sheet_4call_raw_replies.json','utf8'));
const t=g.calls[3].raw_text as string;
console.log('live parser:',x(t));
const s=t.trimEnd(); console.log('trailing blank chars',t.length-s.length,'ends with ]:',s.endsWith(']'),'entries with brace:',(x(s+'}') as any)?.entries?.length);
for(const c of g.calls.slice(0,3)) console.log(c.id,Object.keys(x(c.raw_text)!));
// negatives: cut inside an entry, cut after a finished entry
const w=g.calls[0].raw_text.trimEnd() as string;
for(const n of [500,1500,3000]){const k=w.slice(0,n)+' '.repeat(2000);const u=k.trimEnd();console.log('cut',n,u.endsWith(']'),!!(u.endsWith(']')&&x(u+'}')))}
const i=w.indexOf('},{"run"');const k=w.slice(0,i+1);console.log('cut after entry 1',k.endsWith(']'));
let bad=0;for(let n=1;n<w.length-1;n++){const u=w.slice(0,n).trimEnd();if(u.endsWith(']')){const o=x(u+'}') as any;if(o&&Array.isArray(o.entries)&&o.entries.length!==3)bad++;}}console.log('cuts wrongly taken as whole',bad,'of',w.length-2);
