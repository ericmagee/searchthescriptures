const POSTURE=(T=>{const __K='POSTURE Accept Final',a=T.indexOf('\n/*LIB*/')+8,b=T.lastIndexOf('\n/*MAP*/'),c=T.lastIndexOf('\n/*END*/'),mi=T.indexOf('\n/*MIDX*/\n',c),li=T.indexOf('\n/*LIDX*/',c),le=T.indexOf('\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\n'+__K+'\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\n',q),t=T.indexOf('\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 575: no POSTURE Accept Final entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);return T.slice(a+s,a+t);}).join(',')+']'):[];const src=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\n')).join('\n');return new Function(src+'\nreturn POSTURE;')();})($('Shared Library').params.jsCode);
const AF=(()=>{try{return $('Accept Final').first().json.acc;}catch(e){return {seats:[]};}})();
const chk=$('Lazy Accept Early Alt Check').all().map(x=>x.json);
const pass=(chk[0]&&chk[0].pass_items)||[];
const newSeats=[];
let parsed=[];try{if($('Lazy Accept Early Alt Parse').isExecuted)parsed=$('Lazy Accept Early Alt Parse').all().map(x=>x.json);}catch(e){parsed=[];}
let retReps=[];try{if($('Lazy Accept Early Alt Return Call').isExecuted)retReps=$('Lazy Accept Early Alt Return Call').all().map(x=>x.json);}catch(e){retReps=[];}
let rk=0;
for(const p of parsed){
 let r2=null;
 if(p.ret){const rr=retReps[rk++]||{};const e=POSTURE.env(rr);r2={...(e.ok?POSTURE.check(e.text):{status:'ERROR',faults:['call failed: '+e.why],lines:{},accept_line:false}),text:e.ok?e.text:null};}
 const status=POSTURE.final(p.first,r2);
 const use=r2&&(status==='ACCEPT_ON_RETURN'||status==='HEDGE_ON_RETURN')?r2:p.first;
 const exchange=[{role:'user',content:POSTURE.PROMPT},{role:'assistant',content:p.first.text||''}].concat(r2?[{role:'user',content:POSTURE.RET(p.first.faults)},{role:'assistant',content:r2.text||''}]:[]);
 newSeats.push({seat:p.seat,role:'judge',api_model:p.api_model,fam:p.fam,status,placed:POSTURE.PLACED.indexOf(status)>=0,lines:use.lines||{},exchange});
}
const mergedSeats=(AF.seats||[]).concat(newSeats);
return pass.length?pass.map(j=>({json:{...j,lazy_acc:{seats:mergedSeats}}})):[{json:{lazy_acc:{seats:mergedSeats}}}];