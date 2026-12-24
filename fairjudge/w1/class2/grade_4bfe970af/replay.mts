import fs from 'node:fs'; import path from 'node:path';
const copy=process.argv[2]; const root=`/dev/shm/w1/${copy}/supabase/functions/debate-engine-ts/core/`;
const m:any=await import(root+'bad_testimony_dashboard.ts');
const S='/dev/shm/w1/shared/';
const cpOf=(k:string)=>{ if(k==='ts77') return JSON.parse(fs.readFileSync('/dev/shm/w1/ts77.json','utf8'));const r=JSON.parse(fs.readFileSync(S+`inputs/${k}/checkpoint.json`,'utf8'));const f=Array.isArray(r)?r[0]:r;return f?.checkpoint||f?.state||f;};
const parse=(t:string)=>{t=t.replace(/^\s*```(?:json)?/i,'').replace(/```\s*$/,'');const a=t.indexOf('{'),b=t.lastIndexOf('}');try{return JSON.parse(t.slice(a,b+1));}catch{return null}};
const files=fs.readdirSync(S+'reports',{recursive:true} as any).map(String).filter(f=>/raw_replies\.json$/.test(f)&&!/NOT_SCORED/.test(f)).sort();
const out:any[]=[];
for(const f of files){const d=JSON.parse(fs.readFileSync(S+'reports/'+f,'utf8'));
 for(const c of d.calls){ if(!/_P1_|_P3_/.test(c.stage)) continue; const o=parse(c.raw_text||''); const ents=o?.entries||o?.new_entries||o?.final_entries||(o&&Object.values(o).find((v:any)=>Array.isArray(v)&&v[0]?.class)); 
  if(!Array.isArray(ents)){out.push({f,stage:c.stage,idx:c.call_idx,err:1});continue;}
  const cp=cpOf(c.run_key||d.run_key); const n=c.after_round||Number(/_R(\d)/.exec(c.stage)?.[1]||4); const rd:any={}; for(let i=1;i<=n;i++){rd['CR'+i]=cp.rounds['CR'+i];rd['DR'+i]=cp.rounds['DR'+i];}
  let sm:any=new Map(); try{sm=m.buildDashboardLexiconSheet(cp).servedMap}catch(e){}
  const v=m.validateCardsDeterministic(ents,rd,sm,{enforceClass1DisputedGround:true});
  ents.forEach((e:any,i:number)=>{const k=v.kept.find((x:any)=>x.step1_idx===i),r=v.rejected.find((x:any)=>x.idx===i),h=(v.held_link_questions||[]).find((x:any)=>x.step1_idx===i);
   out.push({f:f.split('/')[0].slice(0,40)+'/'+(c.run_key||d.run_key),stage:c.stage,call:c.call_idx,i,cls:e.class,side:e.side,round:e.round,q:e.quote,close:e.status_at_close,res:k?'KEPT':r?r.reject_code:h?'HELD':'?',blk:h?h.enclosing_block.length:null, blkText:h?.enclosing_block});});
 }}
fs.writeFileSync(`/dev/shm/w1/rep_${copy}_${process.env.CLASS2_LINK_QUESTION_ENABLED||'off'}.json`,JSON.stringify(out));
