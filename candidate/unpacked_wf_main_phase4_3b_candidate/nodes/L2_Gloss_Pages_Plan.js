 
let P=[],R=[];try{P=$('L2 Gloss Plan').all().map(i=>i.json);}catch(e){P=[];}try{const n=$('L2 Gloss Read');if(n.isExecuted)R=n.all().map(i=>i.json);}catch(e){R=[];}
const tot=r=>{const h=(r&&r.headers)||{};const m=String(h['content-range']||h['Content-Range']||'').match(/\/(\d+)\s*$/);return m?+m[1]:null;};
const good=r=>!!r&&!r.error&&(r.statusCode===200||r.statusCode===206)&&Array.isArray(r.body);
const out=[];if(R.length===P.length)P.forEach((p,i)=>{if(!p||p.k!=='ren')return;const r=R[i];if(!good(r))return;const t=tot(r);if(t==null||t<=1000||r.body.length!==1000)return;for(let o=1000;o<t&&o<10000;o+=1000)out.push({k:'ren_page',num:p.num,offset:o,total:t,url:p.url+'&offset='+o,prefer:'count=exact'});});
if(!out.length)return [{json:{none:true}}];
return out.map(j=>({json:j}));