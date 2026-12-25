// synthesis claims: Rev 3 against Rev 3 + fix (two points)
import {runs,S} from '../hf16/lib.ts';
const L=async(d:string)=>(await import(S+d+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts') as any).extractSynthesisGiveGroundClaims;
const A=await L('hf16r3'),B=await L('fxr3');const st=(x:any)=>typeof x.synthesis=='string'?x.synthesis:(x.synthesis?.text||x.synthesis?.content||JSON.stringify(x.synthesis||''));
let n=0,c=0;for(const x of runs){const s=st(x);const a=A(s,x.rounds),b=B(s,x.rounds);n+=a.length;if(a.length!=b.length)console.log('LEN',x.t);a.forEach((y:any,i:number)=>{if(JSON.stringify(y)!=JSON.stringify(b[i])){c++;console.log(x.t,y.side,y.sentence.slice(0,300),'\n  -',y.own_give_ground.slice(0,500),'\n  +',b[i].own_give_ground.slice(0,700))}})}console.log('claims',n,'changed',c);
