import fs from 'node:fs'; import zlib from 'node:zlib';
const b:any=await import('/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/tr/kr/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts');
const I='/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/wt410/aar/w2/break_rule_test/inputs/', K='/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/wt410/aar/w2/kept_lines_test/raw_in_engine/';
for (const d of ['first','second','third']) { const j=JSON.parse(zlib.gunzipSync(fs.readFileSync(I+d+'_debate.json.gz')).toString());
 for (const side of ['DEFENDER','CHALLENGER']) for (const t of [1,2,3]) { const get=(k:string)=>{ const f=K+d+'_t'+t+'_ORDER7_KEYSTONE_'+side+'_TERRA_'+k+'.raw.json'; if(!fs.existsSync(f)) return null; const r=JSON.parse(fs.readFileSync(f,'utf8')).reply; return JSON.parse(r.text??r.raw.choices[0].message.content).items; };
  const c=get('C'),e=get('D'); if(!c||!e) { console.log(d,side,t,'no replies'); continue; }
  const o=j.dash.keystone_grants_entries.find((x:any)=>x.side!==side); const O=b.extractOrder7KeystoneRefs(o.keystone_line),N=b.order7RowsOfKeystone(o,j.cp.rounds);
  const ent=(R:any)=>c.filter((x:any)=>{const y=e.find((z:any)=>z.num===x.num); return y&&[x,y].every(i=>i.grants==='YES'&&i.fact!=null&&b.order7KeystoneRowsLaid(i.layers,R).length>0)}).map((x:any)=>x.num).join(',');
  console.log(d,side,'t'+t,'items',c.length,'old',ent(O)||'-','new',ent(N)||'-','fact by any reader',new Set([...c,...e].filter((i:any)=>i.grants==='YES'&&i.fact!=null).map((i:any)=>i.num)).size); } }
