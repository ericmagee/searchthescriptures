const fs=require('fs'),path=require('path');const C=require('../tools/libcore');
const ROOT=path.resolve(__dirname,'..');
const code=(wf,n)=>JSON.parse(fs.readFileSync(wf,'utf8')).nodes.find(x=>x.name===n).parameters.jsCode;
const cand=C.splitLib(code(path.join(ROOT,'candidate/rev43/wf_main_rev43_candidate.json'),'Shared Library'));
const base=C.splitLib(code(path.join(ROOT,'live_snapshots/wf_main_rev42_readback.json'),'Shared Library'));
const REFP=new Function(C.rebuild(cand.lines,cand.map['REFP'])+'\nreturn REFP;')();
const mk=(p,k)=>new Function('$','__RF',"const REFP=new Proxy({},{get:(o,k)=>{const r=__RF();const x=r[k];return typeof x==='function'?x.bind(r):x;}});\n"+C.rebuild(p.lines,p.map[k])+'\nreturn L2C;')(()=>({all:()=>[]}),()=>REFP);
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8').replace(/\r\n/g,'\n');
const runs={run_45270:{CR1:'C1_claude_r1',CR2:'C2_claude_r2',CR3:'D3_engine_r3',CR4:'D4_defender_r4',DR1:'D1_engine_r1',DR2:'D2_engine_r2',DR3:'C3_challenger_r3',DR4:'C4_challenger_r4'}};
runs.run_45137=runs.run_45270;runs.run_44708x={CR1:'CR1',CR2:'CR2',CR3:'CR3',CR4:'CR4',DR1:'DR1',DR2:'DR2',DR3:'DR3',DR4:'DR4'};
const r81={CR1:'def_r1_grok',CR2:'def_r2_grok',CR3:'def_r3_grok',CR4:'def_r4_grok',DR1:'chal_r1_spark',DR2:'chal_r2_spark',DR3:'chal_r3_spark',DR4:'chal_r4_spark'};runs.run_45081=r81;
for(const key of ['L2C Citation Scan','L2C Extract']){
 const B=mk(base,key),Cc=mk(cand,key);
 for(const [run,m] of Object.entries(runs)){let nb=0,nc=0,chg=[];
  for(const [rd_,f] of Object.entries(m)){const side=rd_[0]==='C'?'DEFENDER':'CHALLENGER';const t=rd(`inputs/${run}/${f}.txt`);
   const tb=B.tags([[side,rd_,t]]),tc=Cc.tags([[side,rd_,t]]);nb+=tb.length;nc+=tc.length;
   const k=x=>(x.words||[]).map(w=>w.w).join('/')+'@'+(x.at??x.pos??'');
   for(let i=0;i<Math.max(tb.length,tc.length);i++){const a=tb[i],b=tc[i];const va=JSON.stringify(a&&a.verses),vb=JSON.stringify(b&&b.verses);if(va!==vb)chg.push(`${rd_} ${(b||a).words.map(w=>w.w).join('/')}: ${va} -> ${vb}`);}}
  console.log(key,run,'tags base',nb,'cand',nc,'changed',chg.length);chg.forEach(x=>console.log('   ',x.slice(0,300)));}}
{const B=mk(base,'L2C Citation Scan'),Cc=mk(cand,'L2C Citation Scan');const out=[];
 for(const [rd_,f] of Object.entries(runs.run_44708x)){const side=rd_[0]==='C'?'DEFENDER':'CHALLENGER';const t=rd(`inputs/run_44708x/${f}.txt`);
  const tb=B.tags([[side,rd_,t]]),tc=Cc.tags([[side,rd_,t]]);
  tb.forEach((a,i)=>{const b=tc[i];if(JSON.stringify(a.verses)!==JSON.stringify(b.verses))out.push({r:rd_,w:a.words.map(w=>w.w),bv:a.verses,cv:b.verses});});}
 fs.writeFileSync('/tmp/claude-0/r43/l2chg_44708.json',JSON.stringify(out));}
