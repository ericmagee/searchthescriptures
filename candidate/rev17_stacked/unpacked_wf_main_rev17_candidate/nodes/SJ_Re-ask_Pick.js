const r=$input.first().json||{};let o=null;try{o=$('Verdict Normalizer').first().json;}catch(e){o=null;}
const add=(a,b)=>{if(a==null)return b;if(b==null)return a;if(typeof a==='number'&&typeof b==='number')return a+b;
 if(typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){const z={};for(const k of new Set([...Object.keys(a),...Object.keys(b)]))z[k]=add(a[k],b[k]);return z;}return b;};
const t=r&&Array.isArray(r.choices)&&r.choices[0]&&r.choices[0].message?r.choices[0].message.content:null;
let mode='full';try{mode=$('SJ Re-ask Build').first().json.sjr.mode||'full';}catch(e){mode='full';}
if(typeof t==='string'&&t.trim()&&mode==='full')return [{json:{...r,usage:add(o&&o.usage,r.usage),sjr_pick:{used:'reask',finish:r.choices[0].finish_reason||null}}}];
if(typeof t==='string'&&t.trim()&&o&&Array.isArray(o.choices)){const ml=t.replace(/[*_\x60]+/g,'').split('\n').map(s=>s.trim()).filter(s=>/^(?:[-\u2022]\s*)?(DEFENDER|CHALLENGER) CHAIN MARK\s*:/i.test(s)).map(s=>s.replace(/^[-\u2022]\s*/,''));
 if(ml.length){const c0=String(o.choices[0].message&&o.choices[0].message.content||'');const ch=o.choices.map((c,i)=>i?c:{...c,message:{...c.message,content:c0.replace(/\s+$/,'')+'\n\n'+ml.join('\n')}});
  return [{json:{...o,choices:ch,usage:add(o.usage,r.usage),sjr_pick:{used:'marks',lines:ml.length}}}];}}
const e=r&&r.error;const why=e?(typeof e==='string'?e:(e.message||JSON.stringify(e))):(typeof t==='string'&&t.trim()?'the re-ask reply held no CHAIN MARK line':'the re-ask reply held no text');
return [{json:{...(o||{}),usage:add(o&&o.usage,r.usage),sjr_pick:{used:'first',why:String(why).slice(0,200)}}}];