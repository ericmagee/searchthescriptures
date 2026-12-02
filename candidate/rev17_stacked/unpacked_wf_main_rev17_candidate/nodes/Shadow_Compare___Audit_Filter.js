if(false){$("Init Seats");$("Shadow Collect Phase 1");}
try{
 const S=$('Init Seats').first().json||{};const tok=S.run_token||'';const logOk=S.shadow_log_ok===true;
 const sc=$('Shadow Collect Phase 1');if(!sc||!sc.isExecuted)return [];
 const reqs=sc.all().map(x=>x.json);
 const resps=$input.all().map(x=>x.json);
 if(!reqs.length||reqs[0].shadow_skip===true)return [];
 const canon=v=>{if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(canon).join(',')+']';return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';};
 const mismatches=[];let checked=0;
 for(let i=0;i<reqs.length;i++){
  const q=reqs[i]||{};const r=resps[i]||{};if(q.shadow_skip)continue;checked++;
  const st=r.statusCode!=null?r.statusCode:null;const body=(r.body&&typeof r.body==='object')?r.body:r;
  const hdrs=r.headers||{};const sv=hdrs['x-schema-version']||(body&&body.schema_version)||null;
  if(r.error||(st!=null&&(st<200||st>=300))||sv!=='2026-11-28.phase0.v1'||!body||body.ok!==true){mismatches.push({handler:q.handler,scope:q.scope,kind:'transport_or_contract',status:st,schema:sv,err:String((r.error&&(r.error.message||r.error))||(body&&body.error)||'invalid response').slice(0,160)});continue;}
  if(q.handler==='sendback-extract'){if(!body.data||!Array.isArray(body.data.dis)||typeof body.data.count!=='number'){mismatches.push({handler:q.handler,scope:q.scope,kind:'contract_shape'});continue;}if(typeof q.expected==='number'&&body.data.count!==q.expected)mismatches.push({handler:q.handler,scope:q.scope,kind:'parity_mismatch'});continue;}
  const got=q.handler==='es2-adjudicate'?(body.data&&body.data.es2?body.data.es2:null):body.data;
  if(canon(got)!==canon(q.expected))mismatches.push({handler:q.handler,scope:q.scope,kind:'parity_mismatch'});
 }
 if(!mismatches.length&&!logOk)return [];
 return [{json:{p_event:'PHASE1_SHADOW_COMPARE',p_note:JSON.stringify({run_token:tok,checked,mismatch_count:mismatches.length,mismatches:mismatches.slice(0,10),fail_open:true})}}];
}catch(e){return [{json:{p_event:'PHASE1_SHADOW_COMPARE',p_note:JSON.stringify({fail_open:true,compare_error:String(e&&e.message||e).slice(0,160)})}}];}