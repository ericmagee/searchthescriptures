const fs=require('fs'),path=require('path');const C=require('../tools/libcore');
const ROOT=path.resolve(__dirname,'..');
const code=(wf,n)=>JSON.parse(fs.readFileSync(wf,'utf8')).nodes.find(x=>x.name===n).parameters.jsCode;
const cand=C.splitLib(code(path.join(ROOT,'candidate/rev43/wf_main_rev43_candidate.json'),'Shared Library'));
const base=C.splitLib(code(path.join(ROOT,'live_snapshots/wf_main_rev42_readback.json'),'Shared Library'));
const REFP=new Function(C.rebuild(cand.lines,cand.map['REFP'])+'\nreturn REFP;')();
const mk=(p,k)=>new Function('$','__RF',"const REFP=new Proxy({},{get:(o,k)=>{const r=__RF();const x=r[k];return typeof x==='function'?x.bind(r):x;}});\n"+C.rebuild(p.lines,p.map[k])+'\nreturn L2C;')(()=>({all:()=>[]}),()=>REFP);
const B=mk(base,'L2C Citation Scan'),Cc=mk(cand,'L2C Citation Scan');let n=-1;
for(const [rd_,f] of [['CR2','C2_claude_r2'],['CR3','D3_engine_r3']]){const t=fs.readFileSync(path.join(ROOT,`inputs/run_45270/${f}.txt`),'utf8').replace(/\r\n/g,'\n');
 const tb=B.tags([['DEFENDER',rd_,t]]),tc=Cc.tags([['DEFENDER',rd_,t]]);
 tb.forEach((a,i)=>{const b=tc[i];if(JSON.stringify(a.verses)!==JSON.stringify(b.verses)){n++;if([3,12,17,47].includes(n)){const o={...b};delete o.verses;console.log('#'+n,rd_,JSON.stringify(o).slice(0,900));}}});}
