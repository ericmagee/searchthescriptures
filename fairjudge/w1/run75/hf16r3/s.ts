// probe: a narrowing written on a markdown LINK heading, restored in the close. Run mxsnojre challenger, stored text with the close line changed.
import {O,S,runs} from '../hf16/lib.ts';
const N=(await import(S+"hf16r3/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts")) as any;
const x=runs.find((r:any)=>/mxsnojre/.test(r.t));
const show=(t:string,r:any)=>{for(const [n,m] of [['OLD',O],['NEW',N]] as any){const c=m.harvestCloseEnforcerCandidates(r).filter((c:any)=>/every row|Isaiah 7:11|untouched/.test(c.earlier_q+c.closing_q));console.log('##',t,n,c.length);for(const y of c)console.log('  ',y.side,y.kind,y.n,y.by,'\n     E:',y.earlier_q.slice(0,260),'\n     C:',y.closing_q.slice(0,260))}};
show('stored',x.rounds);
const L=x.rounds.DR4.split('\n').find((l:string)=>/^## C1 \(LINK 1\)/.test(l));console.log('LINE',L);
show('restored',{...x.rounds,DR4:x.rounds.DR4.replace(L,'## C1 (LINK 1): SUPPORTED: in every row the verbs of Luke 1:35 give presence and never a begetting.')});
