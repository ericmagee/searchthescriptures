/* ==== Queue tab: live Any vs Any (ORACLE_DEBATE_V1) checkpoint progress & recent completed debates. ==== */
var __qWin=(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:{}));
function clearQueuePoll(){
 if(__qWin.__qpoll){if(typeof clearInterval==='function')clearInterval(__qWin.__qpoll);__qWin.__qpoll=null;}
}
function queueStampNow(){
 try{
  return new Date().toLocaleTimeString('en-US',{timeZone:'America/Chicago',hour12:false,timeZoneName:'short'});
 }catch(_e){
  return new Date().toISOString().slice(11,19)+' UTC';
 }
}
if(!__qWin.__qWrapped){
 __qWin.__qWrapped=true;
 if(typeof go==='function'){
  var __origGoQ=go;
  go=function(t){
   if(t!=='queue')clearQueuePoll();
   return __origGoQ.apply(this,arguments);
  };
 }
 if(typeof lock==='function'){
  var __origLockQ=lock;
  lock=function(){
   clearQueuePoll();
   return __origLockQ.apply(this,arguments);
  };
 }
}
function formatQueueStage(st){
 var k=String(st||'').trim();
 if(!k)return '';
 var exact={
  ROUND_D1:'Phase 1: Debating (Constructive Defender)',
  ROUND_D1B:'Phase 1: Debating (Constructive (Retry) Defender)',
  ROUND_C1:'Phase 1: Debating (Constructive Challenger)',
  ROUND_C1B:'Phase 1: Debating (Constructive (Retry) Challenger)',
  ROUND_D2:'Phase 1: Debating (Rebuttal Defender)',
  ROUND_D2B:'Phase 1: Debating (Rebuttal (Retry) Defender)',
  ROUND_C2:'Phase 1: Debating (Rebuttal Challenger)',
  ROUND_C2B:'Phase 1: Debating (Rebuttal (Retry) Challenger)',
  KEYSTONE_LINE:'Phase 1: Debating (Keystone Line)',
  MID_DEBATE_GRANTS_R2:'Phase 1: Conceded-Ground Check (After Rebuttal)',
  ROUND_D3:'Phase 1: Debating (Link Examination Defender)',
  ROUND_D3B:'Phase 1: Debating (Link Examination (Retry) Defender)',
  ROUND_C3:'Phase 1: Debating (Link Examination Challenger)',
  ROUND_C3B:'Phase 1: Debating (Link Examination (Retry) Challenger)',
  MID_DEBATE_GRANTS_R3:'Phase 1: Conceded-Ground Check (After Link Examination)',
  ROUND_D4:'Phase 1: Debating (Closing Statement Defender)',
  ROUND_D4B:'Phase 1: Debating (Closing Statement (Retry) Defender)',
  ROUND_C4:'Phase 1: Debating (Closing Statement Challenger)',
  ROUND_C4B:'Phase 1: Debating (Closing Statement (Retry) Challenger)'
 };
 if(exact[k])return exact[k];
 return k
  .replace(/\bMID_DEBATE_GRANTS_R2\b/g,'Phase 1: Conceded-Ground Check (After Rebuttal)')
  .replace(/\bMID_DEBATE_GRANTS_R3\b/g,'Phase 1: Conceded-Ground Check (After Link Examination)')
  .replace(/\bRound\s+1B\b/gi,'Constructive (Retry)')
  .replace(/\bRound\s+1\b/gi,'Constructive')
  .replace(/\bRound\s+2B\b/gi,'Rebuttal (Retry)')
  .replace(/\bRound\s+2\b/gi,'Rebuttal')
  .replace(/\bRound\s+3B\b/gi,'Link Examination (Retry)')
  .replace(/\bRound\s+3\b/gi,'Link Examination')
  .replace(/\bRound\s+4B\b/gi,'Closing Statement (Retry)')
  .replace(/\bRound\s+4\b/gi,'Closing Statement')
  .replace(/\bQuestion\s+Round\b/gi,'Clarification Check');
}
function formatQueueOutcome(r,odRow){
 var out=String((r&&r.outcome)||(odRow&&odRow.outcome)||'').trim();
 var spl=String((r&&r.panel_split)||(odRow&&odRow.panel_split)||'').trim();
 if(out)return spl?(out+' ('+spl+')'):out;
 var pv=String((r&&r.verdict)||(odRow&&odRow.panel_verdict)||'').trim();
 if(!pv)return '';
 var disp=pv.toUpperCase()==='PARTIAL'?'UNDERDETERMINED':pv;
 return spl?(disp+' ('+spl+')'):disp;
}
renderQueue=function(isAuto){
 if(__qWin.__qbusy)return Promise.resolve();
 var ctl=document.getElementById('ctl');
 var btn=document.getElementById('qbtn');
 if(ctl&&!btn){
  ctl.innerHTML='<button class="btn" id="qbtn" onclick="renderQueue(false)">Refresh queue</button>';
  btn=document.getElementById('qbtn');
 }
 __qWin.__qbusy=true;
 if(btn){btn.disabled=true;btn.textContent='Refreshing...';}
 return rpc('queue').then(function(d){
  var rows=(d&&d.rows)||[];
  var needOutcome=rows.some(function(r){return r&&r.result_id&&!('outcome' in r&&'panel_split' in r);});
  var odP=needOutcome?rpc('odv1_debates').catch(function(){return [];}):Promise.resolve([]);
  return odP.then(function(odRows){
   __qWin.__qbusy=false;
   var b=document.getElementById('qbtn');
   if(b){b.disabled=false;b.textContent='Refresh queue';}
   if(typeof cur!=='undefined'&&cur!=='queue'){clearQueuePoll();return;}
   if(typeof clrErr==='function')clrErr();
   var odById={};
   (Array.isArray(odRows)?odRows:[]).forEach(function(o){if(o&&o.id)odById[o.id]=o;});
   var running=Number((d&&d.running)||0);
   var finished=Number((d&&d.finished_24h)||0);
   if(running>0){
    if(!__qWin.__qpoll&&typeof setInterval==='function'){
     __qWin.__qpoll=setInterval(function(){
      if(typeof cur!=='undefined'&&cur!=='queue'){clearQueuePoll();return;}
      renderQueue(true);
     },15000);
    }
   }else{
    clearQueuePoll();
   }
   var stamp=queueStampNow();
   var tzMatch=stamp.match(/\b([A-Z]{2,4})$/);
   var tzLabel=tzMatch?tzMatch[1]:'CT';
   var h='<div class="ovgrid"><div class="kpi"><div class="n">'+esc(running)+'</div><div class="l">Running</div></div><div class="kpi"><div class="n">'+esc(finished)+'</div><div class="l">Finished, last 24 h</div></div></div>';
   h+='<p class="stamp" id="qstamp">Last updated <b>'+esc(stamp)+'</b>'+(running>0?' &middot; Auto-refreshing every 15s while a run is active':'')+'</p>';
   h+='<p class="stamp">Live and recent Any vs Any debates, active runs first. Active runs show their current stage and completed LLM call count from live checkpoints; FAILED rows display the recorded stage error. Tap any finished run to open its full transcript.</p>';
   if(!rows.length){listHTML(h+empty());return;}
   h+='<div class="card">'+rows.map(function(r){
    var st=String(r.status||'').toUpperCase();
    var cls=st==='COMPLETE'?'t-green':(st==='RUNNING'?'t-blue':'t-red');
    var lab=st;
    if(st==='RUNNING'){
     var parts=['RUNNING'];
     if(r.stage)parts.push(formatQueueStage(r.stage));
     if(r.calls_done!==null&&r.calls_done!==undefined&&Number(r.calls_done)>=0)parts.push(Number(r.calls_done)+' calls');
     lab=parts.join(' \u00b7 ');
    }else if(st==='FAILED'){
     lab=r.error?'FAILED':'NO RESULT';
    }
    var click=r.result_id?' onclick="odOpen(\''+r.result_id+'\')"':'';
    var subParts=[esc(r.sides||''),esc(r.submitted_at||'')];
    var odRow=r.result_id?odById[r.result_id]:null;
    var outDisp=formatQueueOutcome(r,odRow);
    if(outDisp)subParts.push('Panel: '+esc(outDisp));
    if(st==='RUNNING'&&r.elapsed_min!==null&&r.elapsed_min!==undefined)subParts.push('Total: '+esc(r.elapsed_min)+'m');
    if(st==='RUNNING'&&r.stage_updated_at){
     subParts.push('Stage started '+esc(r.stage_updated_at)+' '+esc(tzLabel));
    }
    if(r.run_token&&st!=='COMPLETE')subParts.push(esc(r.run_token));
    var errHtml=(st==='FAILED'&&r.error)?'<span class="sub" style="display:block;white-space:normal;color:var(--red,#e06c75)">Error: '+esc(r.error)+'</span>':'';
    return '<div class="item q-item'+(st==='RUNNING'?' q-run':'')+'"'+click+'><div class="g"><span class="ttl">'+esc(r.topic||'')+'</span><span class="sub">'+subParts.filter(Boolean).join(' &middot; ')+'</span>'+errHtml+'</div><span class="tag '+cls+'">'+esc(lab)+'</span>'+(r.result_id?'<span class="chev">&rsaquo;</span>':'')+'</div>';
   }).join('')+'</div>';
   listHTML(h);
  });
 }).catch(function(e){
  __qWin.__qbusy=false;
  var b=document.getElementById('qbtn');
  if(b){b.disabled=false;b.textContent='Refresh queue';}
  if(isAuto){showErr('Auto-refresh failed: '+(e&&e.message?e.message:String(e)));return;}
  fail(e);
 });
};
/* ==== end Queue tab ==== */
