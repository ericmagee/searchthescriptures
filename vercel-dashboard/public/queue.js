/* ==== Queue tab: live Any vs Any (ORACLE_DEBATE_V1) checkpoint progress & recent completed debates. ==== */
renderQueue=function(){
 document.getElementById('ctl').innerHTML='<button class="btn" onclick="loadTab()">Refresh queue</button>';
 return rpc('queue').then(function(d){
  var rows=(d&&d.rows)||[];
  var h='<div class="ovgrid"><div class="kpi"><div class="n">'+esc((d&&d.running)||0)+'</div><div class="l">Running</div></div><div class="kpi"><div class="n">'+esc((d&&d.finished_24h)||0)+'</div><div class="l">Finished, last 24 h</div></div></div>';
  h+='<p class="stamp">Live and recent Any vs Any debates, active runs first. Active runs show their current stage and completed LLM call count from live checkpoints; FAILED rows display the recorded stage error. Tap any finished run to open its full transcript.</p>';
  if(!rows.length){listHTML(h+empty());return;}
  h+='<div class="card">'+rows.map(function(r){
   var st=String(r.status||'').toUpperCase();
   var cls=st==='COMPLETE'?'t-green':(st==='RUNNING'?'t-blue':'t-red');
   var lab=st;
   if(st==='RUNNING'){
    var parts=['RUNNING'];
    if(r.stage)parts.push(String(r.stage));
    if(r.calls_done!==null&&r.calls_done!==undefined&&Number(r.calls_done)>=0)parts.push(Number(r.calls_done)+' calls');
    lab=parts.join(' \u00b7 ');
   }else if(st==='FAILED'){
    lab=r.error?'FAILED':'NO RESULT';
   }
   var click=r.result_id?' onclick="odOpen(\''+r.result_id+'\')"':'';
   var subParts=[esc(r.sides||''),esc(r.submitted_at||'')];
   if(r.verdict)subParts.push('Panel: '+esc(r.verdict));
   if(st==='RUNNING'&&r.elapsed_min!==null&&r.elapsed_min!==undefined)subParts.push(esc(r.elapsed_min)+'m elapsed');
   if(r.run_token&&st!=='COMPLETE')subParts.push(esc(r.run_token));
   var errHtml=(st==='FAILED'&&r.error)?'<span class="sub" style="display:block;white-space:normal;color:var(--red,#e06c75)">Error: '+esc(r.error)+'</span>':'';
   return '<div class="item"'+click+'><div class="g"><span class="ttl">'+esc(r.topic||'')+'</span><span class="sub">'+subParts.filter(Boolean).join(' &middot; ')+'</span>'+errHtml+'</div><span class="tag '+cls+'">'+esc(lab)+'</span>'+(r.result_id?'<span class="chev">&rsaquo;</span>':'')+'</div>';
  }).join('')+'</div>';
  listHTML(h);
 }).catch(fail);
};
/* ==== end Queue tab ==== */
