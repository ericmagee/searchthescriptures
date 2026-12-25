import fs from 'node:fs'; import path from 'node:path';
import * as D0 from './tr/base/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts';
const D=D0 as any;
const R=JSON.parse(fs.readFileSync('rounds66_78.json','utf8')); 
const base='rep/reports/'; const files:string[]=[];
for(const d of ['phase2_readers_paid_test_6eb1492a7']) for(const f of fs.readdirSync(base+d).sort()) if(/run_\d+_raw/.test(f)) files.push(d+'/'+f);
const ent=(t:string)=>{const m=t.slice(t.indexOf('{'),t.lastIndexOf('}')+1);try{return JSON.parse(m).entries||[]}catch{return null}};
const tot:any={};
for(const f of files){const j=JSON.parse(fs.readFileSync(base+f,'utf8')); const run=Number(f.match(/run_(\d+)/)![1]);
 const rr=R.find((x:any)=>Number(x.run)===run); if(!rr){console.log('no rounds',run);continue}
 const rounds:any={};for(const k of ['CR1','CR2','CR3','CR4','DR1','DR2','DR3','DR4']) rounds[k]=rr[k]; const calls=j.calls||Object.values(j).find((v:any)=>Array.isArray(v)&&v[0]?.raw_text!==undefined);
 const out:any={};
 for(const on of ['','1']){process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED=on; let led:any[]=[];
  for(const r of [2,3,4]){const pick=(w:string)=>{const c=calls.filter((x:any)=>new RegExp(`P1_R${r}_${w}`).test(x.stage)&&x.raw_text).pop(); return c?ent(c.raw_text):null};
   const g=pick('GLM'),l=pick('LUNA'); if(!g||!l){console.log('  lost reading',f.slice(0,30),run,'R'+r,!!g,!!l);continue}
   const cap:any={};for(const k of Object.keys(rounds)) if(Number(k[2])<=r) cap[k]=rounds[k];
   const ok=(e:any)=>e.quote&&cap[e.round]&&cap[e.round].includes(e.quote); const gg=g.filter(ok).map((e:any,i:number)=>({...e,step1_idx:i})),ll=l.filter(ok).map((e:any,i:number)=>({...e,step1_idx:i}));
   led=D.matchDualReaderEntries(gg,ll,led,r,cap,null,null,[],gg);}
  out[on||'0']=led;}
 const f1=(L:any[])=>L.map(e=>[e.side,e.class,e.round,e.link_id,e.dispute_kind==='ENTRY_MISMATCH'?(String(e.glm_reading).startsWith('NOT ENT')?'LUNA only':String(e.luna_reading).startsWith('NOT ENT')?'GLM only':'classes differ'):'BOTH '+e.status].join(' ')+' | '+e.quote.slice(0,80));
 const A=f1(out['0']),B=f1(out['1']); console.log('##',f.slice(7,24),'run',run,'oracle',j.oracle_side,'OFF',out['0'].filter((e:any)=>e.dispute_kind!=='ENTRY_MISMATCH').length,'both',A.filter(x=>/only|differ/.test(x)).length,'one; ON',out['1'].filter((e:any)=>e.dispute_kind!=='ENTRY_MISMATCH').length,'both',B.filter(x=>/only|differ/.test(x)).length,'one');
 for(const x of B) if(!A.includes(x)) console.log('   ON +',x); for(const x of A) if(!B.includes(x)) console.log('   OFF -',x);
 if(run===75)console.log(A.join('\n'),'\n--ON\n'+B.join('\n'));
 for(const x of A) if(/only|differ/.test(x)) console.log('     ',x);
 for(const e of out['0']) if(e.dispute_kind==='ENTRY_MISMATCH'){const k=(e.side.toLowerCase()===(j.oracle_side||rr.oracle||'?')?'Oracle ':'other ')+e.class;tot[k]=(tot[k]||0)+1}
}
console.log(tot);
