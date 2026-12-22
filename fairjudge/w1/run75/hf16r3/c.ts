// probes: L-b set-aside; restored narrowing; short-heading and set-aside counts
import {runs,S} from '../hf16/lib.ts';
const L=async(d:string)=>(await import(S+d+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts')) as any;
const V:any={old:await L('hf15r2'),hf16:await L('hf16'),r3:await L('hf16r3')};
const bare=(q:string)=>/^\s*#{1,6}\s/.test(q)&&q.replace(/\s+/g,' ').length<120;
for(const n in V){let b=0,c=0,t=0;for(const x of runs)for(const y of V[n].harvestCloseEnforcerCandidates(x.rounds)){t++;if(y.kind=='VERSE'&&(bare(y.earlier_q)||bare(y.closing_q))){b++;if(n=='r3')console.log('BARE',x.t,y.side,y.n,'|',y.earlier_q.slice(0,130),'|',y.closing_q.slice(0,130))}if(y.kind=='LINK'&&/set aside/i.test(y.closing_q))c++}console.log(n,'pairs',t,'short heading',b,'set-aside link',c)}
const x=runs.find((r:any)=>r.t=='ts75');
for(const s of ['Judges, I set aside link 1 and rest on the others.','I set aside D1 before the panel.','I ask the panel to set aside C2 as unproved.','I ask the judges to set aside any outside training and weigh link 1 on its rows.','Judges, set aside doctrine you brought with you.','The panel should set aside inherited tradition.','The defender asks the judges to set aside link 2.','I no longer rest on link 1.'])for(const side of ['CR4','DR4']){const r={...x.rounds,[side]:x.rounds[side]+'\n\n'+s+'\n'};console.log(side,s);for(const n in V){const k=V[n].harvestCloseEnforcerCandidates(r).filter((c:any)=>c.closing_q.includes(s.slice(0,30)));console.log('   ',n,k.map((c:any)=>c.side+' '+c.kind+' '+c.by+' '+c.n).join('; ')||'-')}}
