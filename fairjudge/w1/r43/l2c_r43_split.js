const fs=require('fs'),path=require('path');const C=require('../tools/libcore');
const ROOT=path.resolve(__dirname,'..');
const code=(wf,n)=>JSON.parse(fs.readFileSync(wf,'utf8')).nodes.find(x=>x.name===n).parameters.jsCode;
const cand=C.splitLib(code(path.join(ROOT,'candidate/rev43/wf_main_rev43_candidate.json'),'Shared Library'));
const REFP=new Function(C.rebuild(cand.lines,cand.map['REFP'])+'\nreturn REFP;')();
const mk=(p,k)=>new Function('$','__RF',"const REFP=new Proxy({},{get:(o,k)=>{const r=__RF();const x=r[k];return typeof x==='function'?x.bind(r):x;}});\n"+C.rebuild(p.lines,p.map[k])+'\nreturn L2C;')(()=>({all:()=>[]}),()=>REFP);
const S=mk(cand,'L2C Citation Scan'),E=mk(cand,'L2C Extract');
const runs={run_45270:{CR1:'C1_claude_r1',CR2:'C2_claude_r2',CR3:'D3_engine_r3',CR4:'D4_defender_r4',DR1:'D1_engine_r1',DR2:'D2_engine_r2',DR3:'C3_challenger_r3',DR4:'C4_challenger_r4'}};
runs.run_45137=runs.run_45270;runs.run_45081={CR1:'def_r1_grok',CR2:'def_r2_grok',CR3:'def_r3_grok',CR4:'def_r4_grok',DR1:'chal_r1_spark',DR2:'chal_r2_spark',DR3:'chal_r3_spark',DR4:'chal_r4_spark'};
for(const [run,m] of Object.entries(runs)){let diff=0,n=0;for(const [rd_,f] of Object.entries(m)){const side=rd_[0]==='C'?'DEFENDER':'CHALLENGER';const t=fs.readFileSync(path.join(ROOT,`inputs/${run}/${f}.txt`),'utf8').replace(/\r\n/g,'\n');
 const a=S.tags([[side,rd_,t]]),b=E.tags([[side,rd_,t]]);n+=a.length;if(JSON.stringify(a.map(x=>x.verses))!==JSON.stringify(b.map(x=>x.verses))){diff++;console.log(run,rd_,'SPLIT')}}
 console.log(run,'tags',n,'rounds where Scan and Extract bind differently:',diff);}
