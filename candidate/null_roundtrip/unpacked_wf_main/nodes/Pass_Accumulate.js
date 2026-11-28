
const __SA=$('Second Alternate?').first().json;const __ST=__SA.__a379||{};const __a2r=__SA.a2r||{};const __in=$input.first().json||{};
const __err=__in.error?String(__in.error.message||__in.error).replace(/\s+/g,' ').slice(0,300):(!Array.isArray(__in.bodies)?'the pass returned no result':null);
const __RS=$('Resolve Seats').first().json;const __pool=(__RS.alternates||[]);
const __ALTL=(s,a,m,why)=>'[AUDIT v21: ALTERNATE TRIED -- SEAT: '+s+'; ALTERNATE: '+a+'; MODEL: '+m+'; RESULT: NOT SEATED; WHY: '+why+']';
const R2=__err?(()=>{const seatOf=b=>{try{return JSON.parse(b).payload.judge_seat;}catch(e){return null;}};const tried=[],bodies=[];(__a2r.seats||[]).forEach((s,i)=>{const fs=(__a2r.free||[])[i];const a=__pool.find(x=>x.seat===fs);const why='sub-workflow error: '+__err+(a?'':' (no alternate was assigned)');tried.push({removed_seat:s,alternate:a?a.seat:'none',api_model:a?a.api_model:'none',result:'NOT SEATED',why});const b0=(__SA.bodies||[]).find(b=>seatOf(b)===s);if(b0){const b=JSON.parse(b0);b.payload.verdict_raw=String(b.payload.verdict_raw==null?'':b.payload.verdict_raw)+'\n'+__ALTL(s,a?a.seat:'none',a?a.api_model:'none',why);bodies.push(JSON.stringify(b));}});return {bodies,summary:[],alternates_seated:[],drv_removed:[],alternates_tried:tried,enforcer_log:[]};})():__in;
const R1=__ST.R?__ST.R:$('Alternate Merge 1').first().json;
const __AMOUT=(()=>{
const __cecL0=[['Close Enforcer Record','cec_log'],['Judge Contradiction Record','jcc_log'],['Assume Check Record','acx_log']]  .flatMap(([n,k])=>{try{return $(n).isExecuted?($(n).first().json[k]||[]):[];}catch(e){return [];}});
const __cecL=[];
let SA=null;try{SA=$('Second Alternate?').first().json.a2r;}catch(e){SA=null;}
const seatOf=b=>{try{return JSON.parse(b).payload.judge_seat;}catch(e){return null;}};
const rawOf=b=>{try{return String(JSON.parse(b).payload.verdict_raw==null?'':JSON.parse(b).payload.verdict_raw);}catch(e){return '';}};
const ALT=/^\[AUDIT v(?:21|39): ALTERNATE (?:TRIED|UNSEATED) -- /;
const newLines=(r2raw,r1raw)=>{const have=new Set(r1raw.split('\n'));return String(r2raw).split('\n').filter(l=>ALT.test(l.trim())&&!have.has(l));};
const bodies=(R1.bodies||[]).slice();const summary=(R1.summary||[]).map(x=>({...x}));
const s2=(R2.alternates_seated||[]).slice();const rm2=(R2.drv_removed||[]).map(x=>({...x}));
const r2alt=new Set((R2.alternates_tried||[]).filter(x=>x&&x.alternate).map(x=>x.alternate));const result=[];
for(const rs of ((SA&&SA.seats)||[])){const k1=bodies.findIndex(b=>seatOf(b)===rs);
 if(k1<0){result.push({seat:rs,error:'the removed seat was not found in round 1'});continue;}
 const r1raw=rawOf(bodies[k1]);const st=s2.find(x=>x.removed_seat===rs);
 if(st){const k2=(R2.bodies||[]).findIndex(b=>seatOf(b)===st.alternate_seat);
  if(k2<0){result.push({seat:rs,error:'the round-2 alternate body was not found'});continue;}
  bodies[k1]=R2.bodies[k2];if(R2.summary&&R2.summary[k2])summary[k1]={...R2.summary[k2]};
  const e=rm2.find(x=>x.seat===rs);if(e){const nl=newLines(e.verdict_raw==null?'':e.verdict_raw,r1raw);e.verdict_raw=r1raw+(nl.length?'\n'+nl.join('\n'):'');}
  result.push({seat:rs,seated:st.alternate_seat,api_model:st.alternate_api_model});}
 else{const k2=(R2.bodies||[]).findIndex(b=>seatOf(b)===rs);const nl=k2>=0?newLines(rawOf(R2.bodies[k2]),rawOf(($('Second Alternate?').first().json.bodies||[]).find(b=>seatOf(b)===rs))):[];
  if(nl.length){const b=JSON.parse(bodies[k1]);b.payload.verdict_raw=r1raw+'\n'+nl.join('\n');bodies[k1]=JSON.stringify(b);}
  result.push({seat:rs,seated:null,lines:nl.length});}}
const enforcer_log=__cecL.concat(R1.enforcer_log||[]).concat(  (R2.enforcer_log||[]).filter(x=>x&&x.seat_role==='alternate'&&r2alt.has(x.seat)));
const out={...R1,bodies,summary,panel_effective:summary.map(x=>x.seat).sort(),alternates_seated:(R1.alternates_seated||[]).concat(s2),
 drv_removed:(R1.drv_removed||[]).concat(rm2),alternates_tried:(R1.alternates_tried||[]).concat(R2.alternates_tried||[]),enforcer_log,
 alternate_round2:{seats:(SA&&SA.seats)||[],tried:(SA&&SA.tried)||[],free:(SA&&SA.free)||[],retry:(SA&&SA.retry)||[],result}};
if(R1.alt_apply||R2.alt_apply)out.alt_apply=(R1.alt_apply||[]).concat(R2.alt_apply||[]);
return [{json:out}];
})();
const __o=__AMOUT[0].json;const passes=(__ST.passes||[]).concat([{pass:__ST.pass||((__ST.passes||[]).length+2),a2r:__a2r,error:__err}]);
return [{json:{...__o,__a379:{passes,nodes:__err?{}:(__in.__a379_nodes||{})}}}]; 