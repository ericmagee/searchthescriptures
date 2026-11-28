const __L={"Accept Check":()=>$('Accept Check'),"Accept DS Return Build":()=>$('Accept DS Return Build'),"Accept Return Build":()=>$('Accept Return Build'),"Accept Return Call openrouter":()=>$('Accept Return Call openrouter'),"Debate Start":()=>$('Debate Start'),"Dry Run Config":()=>$('Dry Run Config')};
const POSTURE=(T=>{const L=JSON.parse(T.slice(T.indexOf('\n/*LIB*/')+8,T.lastIndexOf('\n/*MAP*/')));const M=JSON.parse(T.slice(T.lastIndexOf('\n/*MAP*/')+8,T.lastIndexOf('\n/*END*/')))['POSTURE Accept Final'];if(!M)throw new Error('ASK 575: the Shared Library holds no POSTURE Accept Final entry');const S=M.p.map(e=>typeof e==='number'?L[e]:typeof e[0]==='string'?e[0]:L.slice(e[0],e[1]+1).join('\n')).join('\n');if(S.length!==M.n)throw new Error('ASK 575: rebuilt POSTURE Accept Final is '+S.length+', expected '+M.n);return new Function(S+'\nreturn POSTURE;')();})($('Shared Library').params.jsCode);
const __SRC=(()=>{for(const n of ['Debate Start','Dry Run Config']){try{if(__L[n]().isExecuted)return __L[n]().first().json;}catch(e){}}return {};})();
const __B=(__SRC&&__SRC.body&&typeof __SRC.body==='object')?__SRC.body:__SRC;const RT=' execution='+$execution.id;
const A=$('Accept Check').first().json.acc;
const second={};const take=(bn,cn)=>{let RB=[],RR=[];try{if(__L[cn]().isExecuted){RB=__L[bn]().all().map(i=>i.json.acc).filter(Boolean);RR=__L[cn]().all().map(i=>i.json);}}catch(e){RB=[];RR=[];}
 if(RB.length!==RR.length)throw new Error('FAIL-CLOSED: Accept Final read '+RR.length+' return replies for '+RB.length+' returns ('+cn+').'+RT);
 RB.forEach((b,k)=>{const e=POSTURE.env(RR[k]);second[b.idx]={...(e.ok?POSTURE.check(e.text):{status:'ERROR',faults:['call failed: '+e.why],lines:{},accept_line:false}),text:e.ok?e.text:null,finish:e.ok?e.finish:null};});};
take('Accept Return Build','Accept Return Call openrouter');
const seats=A.seats.map((s,i)=>{const r=second[i]||null;const status=POSTURE.final(s.first,r);const use=r&&(status==='ACCEPT_ON_RETURN'||status==='HEDGE_ON_RETURN')?r:s.first;
 const exchange=[{role:'user',content:POSTURE.PROMPT},{role:'assistant',content:s.first.text||''}].concat(r?[{role:'user',content:POSTURE.RET(s.first.faults)},{role:'assistant',content:r.text||''}]:[]);
 return {seat:s.seat,role:s.role,api_model:s.api_model,fam:s.fam,status,placed:POSTURE.PLACED.indexOf(status)>=0,lines:use.lines||{},faults:s.first.faults,return_faults:r?r.faults:null,
  first_text:s.first.text,return_text:r?r.text:null,first_status:s.first.status,return_status:r?r.status:null,exchange};});
$execution.customData.set('posture_accept',seats.map(s=>s.seat+':'+s.status).join(','));
return [{json:{acc:{seats,probe:false},src:__SRC}}];