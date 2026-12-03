const S=$('Init Seats').first().json||{};
const AF=(()=>{try{return $('Accept Final').first().json.acc;}catch(e){return null;}})();
const M={};try{$('Accept Models').all().forEach(i=>{const x=i.json;if(x&&x.seat)M[x.seat]=x;});}catch(e){}
const POSTURE=(T=>{const __K='POSTURE Accept Build',a=T.indexOf('\n/*LIB*/')+8,b=T.lastIndexOf('\n/*MAP*/'),c=T.lastIndexOf('\n/*END*/'),mi=T.indexOf('\n/*MIDX*/\n',c),li=T.indexOf('\n/*LIDX*/',c),le=T.indexOf('\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\n'+__K+'\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\n',q),t=T.indexOf('\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 575: no POSTURE Accept Build entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);return T.slice(a+s,a+t);}).join(',')+']'):[];const src=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\n')).join('\n');return new Function(src+'\nreturn POSTURE;')();})($('Shared Library').params.jsCode);
const RS=$('Resolve Seats').first().json||{};const wantSeats=(RS.alternates||[]).slice(0,2).map(x=>x.seat);
const items=$input.all();
const todo=[];
for(const seat of wantSeats){
 const ex=AF&&Array.isArray(AF.seats)?AF.seats.find(x=>x&&x.seat===seat):null;
 if(ex)continue;
 const row=M[seat];if(!row||!row.api_model)continue;
 const p=String(row.provider||'').trim().toLowerCase();
 const fam=p==='google'?'gemini':(p==='xai'||p==='x-ai')?'grok':p==='xiaomi'?'mimo':(p==='openai'||p==='anthropic'||p==='deepseek'||p==='qwen'||p==='meta')?p:'openrouter';
 const mt=Math.max(Number(row.max_tokens)||0,8000);
 const body={model:row.api_model,max_tokens:mt,messages:[{role:'user',content:POSTURE.PROMPT}]};
 todo.push({seat,fam,api_model:row.api_model,body});
}
if(!todo.length)return [{json:{needs_accept:false,pass_items:items.map(x=>x.json)}}];
return todo.map(t=>({json:{needs_accept:true,...t,pass_items:items.map(x=>x.json)}}));