const fs=require('fs'),path=require('path');const C=require('./../tools/libcore');
const ROOT=path.resolve(__dirname,'..');
const ld=f=>C.loadWorkflow(fs.readFileSync(path.join(ROOT,f),'utf8')).wf;
const bw=ld('live_snapshots/wf_main_rev42_readback.json'),cw=ld('candidate/rev43/wf_main_rev43_candidate.json');
const nc=(w,n)=>w.nodes.find(x=>x.name===n).parameters.jsCode;
const lib=nc(cw,'Shared Library');
const rt=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
function runCS(code,F){const fn=new Function('$','$input',code);const r=fn(nm=>nm==='Shared Library'?{params:{jsCode:lib}}:{isExecuted:nm!=='Regrade Load',first:()=>({json:F}),all:()=>[]},{first:()=>({json:{}}),all:()=>[]});return r[0].json.items||[];}
const R='inputs/run_45270/';
const F={cr1:rt(R+'D1_engine_r1.txt'),gr1:rt(R+'C1_claude_r1.txt'),cr2:rt(R+'D2_engine_r2.txt'),gr2:rt(R+'C2_claude_r2.txt'),cr3:rt(R+'D3_engine_r3.txt'),dr3:rt(R+'C3_challenger_r3.txt'),cr4:rt(R+'D4_defender_r4.txt'),dr4:rt(R+'C4_challenger_r4.txt'),synthesis:''};
const b=runCS(nc(bw,'Citation Scan'),F),c=runCS(nc(cw,'Citation Scan'),F);
const k=x=>[x.side,x.round,x.ref,x.quote].join('|');const cs=new Map();c.forEach(x=>cs.set(k(x),(cs.get(k(x))||0)+1));
console.log('base',b.length,'cand',c.length);
for(const x of b){const kk=k(x);if(cs.get(kk)){cs.set(kk,cs.get(kk)-1);}else console.log('REMOVED',x.side,x.round,x.ref,JSON.stringify(x.quote).slice(0,160),'verdict:',x.status||x.verdict||x.ok);}
