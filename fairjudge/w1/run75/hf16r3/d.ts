// own narrowing/drop sentences cut from the text sent: live, fix3, Rev 3, Rev 3 + fix B; cap 6 and cap lifted. Then Rev 3 to fix B, line by line.
import {runs,S} from '../hf16/lib.ts';
const L=async(d:string)=>(await import(S+d+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts')) as any;
const n=(t:string)=>String(t||'').replace(/[*_`]+/g,'').replace(/\s+/g,' ').trim();
const sents=(t:string)=>n(t).split(/(?<=[.!?]["\u201d]?)\s+(?=[A-Z"\u201c*\[#])/);
const chg=/\bNARROWED\s+TO\b|\b(?:I|we)\s+(?:drop|withdraw|concede|grant|narrow|retract)\b/i;
const key=(c:any)=>[c.side,c.kind,c.n,c.earlier_round,n(c.closing_q).slice(0,80)].join('|');
const M:any={};for(const d of ['hf15r2','nc_hf15r2','hf16r3','nc_hf16r3','fxr3','nc_fxr3'])M[d]=await L(d);
for(const d in M){let cut=0,tot=0;for(const x of runs)for(const c of M[d].harvestCloseEnforcerCandidates(x.rounds)){if(c.kind!='VERSE')continue;for(const w of ['earlier_q','closing_q']){const q=n(c[w]);const rs=w=='earlier_q'?[c.earlier_round]:[c.side=='CHALLENGER'?'DR4':'CR4'];const line=rs.flatMap((r:string)=>String(x.rounds[r]).split('\n')).map(n).find((l:string)=>chg.test(l)&&l.length<=600&&l.length>30&&(q.startsWith(l.slice(0,25))||q.includes(l.slice(0,60))||l.includes(q.slice(0,60))));if(!line)continue;tot++;if(!q.includes(line)){cut++;if(!d.startsWith('nc_'))console.log('CUT',d,x.t,c.side,c.n,w,'\n   LINE',line.slice(0,600),'\n   SENT',q)}}}console.log(d,'change lines sent',tot,'cut',cut)}
for(const [p,q] of [['hf16r3','fxr3'],['nc_hf16r3','nc_fxr3']]){let ch=0,k=0;for(const x of runs){const f=(m:any)=>m.harvestCloseEnforcerCandidates(x.rounds);const a=f(M[p]),b=f(M[q]);k+=b.length-a.length;a.forEach((c:any,i:number)=>{if(b[i]&&JSON.stringify(c)!=JSON.stringify(b[i])){ch++;console.log('CH',q,x.t,c.n,b[i].earlier_q,'||',b[i].closing_q.slice(0,250))}})}console.log(p,q,'changed',ch,'count diff',k)}
