import fs from 'node:fs';
import * as D from './tr/base/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts';
const d=JSON.parse(fs.readFileSync('dash78.json','utf8')), rounds=JSON.parse(fs.readFileSync('rd78.json','utf8'));
const g=d.admin_step1_validation.kept, l=d.backup_step1_validation.kept;
const prior=d.phase2_ledger.filter((e:any)=>e.entered_after_round<4);
const show=(t:string,x:any[])=>{console.log('--',t);for(const e of x)console.log(e.num,e.side,e.class,e.round,e.link_id,e.status,e.dispute_kind??'',e.count,'|',e.quote.slice(0,90))};
for(const [s,q] of [['CHALLENGER',g[0]],['CHALLENGER',l[0]]] as any) console.log('bound',q.round,JSON.stringify((D as any).resolveLinkIdForQuotedLine(s,q.round,q.quote,rounds,(D as any).resolveEffectiveCanonicalChecklist(rounds,null))));
for(const on of ['','1']){process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED=on;
 for(const [t,st] of [['GLM withdrew (what happened)',[]],['GLM kept',g]] as any){
  show(`switch ${on||'OFF'}; ${t}`,D.matchDualReaderEntries(st,l,prior,4,rounds,null,null,[{side:'CHALLENGER',quote:g[0].quote}],g));}}
