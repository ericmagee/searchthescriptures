// synthesis give-ground claims: live vs Rev 3; every claim that is new, lost, or changed its own line
import {runs,S} from '../hf16/lib.ts';
const F=async(d:string)=>{for(const f of ['orchestrator/stages_rounds.ts','orchestrator/stages_panel.ts','core/panel_artifacts.ts']){const m=await import(S+d+'/supabase/functions/debate-engine-ts/'+f) as any;if(m.extractSynthesisGiveGroundClaims)return m.extractSynthesisGiveGroundClaims}};
const A=await F('hf15r2'),B=await F('hf16r3');
const st=(x:any)=>typeof x.synthesis=='string'?x.synthesis:(x.synthesis?.text||x.synthesis?.content||JSON.stringify(x.synthesis||''));
let na=0,nb=0,ea=0,eb=0;for(const x of runs){const s=st(x);if(!s||s.length<50)continue;const a=A(s,x.rounds),b=B(s,x.rounds);na+=a.length;nb+=b.length;const no=(c:any)=>/none found/.test(c.own_give_ground);ea+=a.filter(no).length;eb+=b.filter(no).length;for(const c of b){const o=a.find((y:any)=>y.sentence==c.sentence&&y.side==c.side)||a.find((y:any)=>y.sentence==c.sentence);if(no(c)&&(!o||!no(o)))console.log('NOW NONE',x.t,c.side,c.sentence.slice(0,420),'\n   was:',o?.own_give_ground?.slice(0,600))}}
console.log('claims',na,nb,'none found',ea,eb);
