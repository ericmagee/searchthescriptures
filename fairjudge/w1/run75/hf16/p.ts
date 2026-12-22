// close pairs + NRH + synthesis: LOST / ADD, whole text
import {O,N,runs} from './lib.ts';
for(const x of runs){const out:string[]=[];
 const f=(m:any)=>m.harvestCloseEnforcerCandidates(x.rounds).map((c:any)=>`${c.side} ${c.kind} ${c.n??c.verse??''} ${c.earlier_round}>${c.closing_round} by=${c.by}\n     E: ${c.earlier_q}\n     C: ${c.closing_q}`);
 let p:string[]=[],q:string[]=[];try{p=f(O);q=f(N)}catch(e){out.push('ERR '+e)}
 for(const y of p)if(!q.includes(y))out.push(' LOST '+y);for(const y of q)if(!p.includes(y))out.push(' ADD '+y);
 if(x.synthesis){const g=(m:any)=>m.extractSynthesisGiveGroundClaims(x.synthesis,x.rounds).map((c:any)=>`${c.side} | ${String(c.claim??c.sentence??c.quote??'').slice(0,250)}`+'\n'+String(c.own_give_ground).split('\n').map((l:string)=>'        '+l.slice(0,230)).join('\n'));
  const lines=(a:string[])=>new Set(a.flatMap(s=>{const L=s.split('\n');return L.slice(1).map(l=>L[0].slice(0,120)+' >> '+l.trim())}));
  const a=lines(g(O)),b=lines(g(N));for(const y of a)if(!b.has(y))out.push(' SLOST '+y);for(const y of b)if(!a.has(y))out.push(' SADD '+y)}
 console.log('==',x.t,p.length,q.length);if(out.length)console.log(out.join('\n'))}
