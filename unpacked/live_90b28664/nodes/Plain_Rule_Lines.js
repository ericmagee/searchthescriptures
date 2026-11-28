const x = $input.first().json;
const WHY = {
  'BROKEN-1': "the challenger refuted at least one of the defender's declared links from the text",
  'BROKEN-2': 'the defender withdrew more than half of the links it declared, or withdrew its conclusion link',
  'PARTIAL-1': 'the defender withdrew at least one declared link',
  'PARTIAL-2': "the defender's defense standing is COLLAPSED",
  'HELD-1': 'none of the conditions for BROKEN or PARTIAL was met'
};
const SENT_AT = String(x.md || '').indexOf('\n## What the judges were sent\n');
const HEAD = SENT_AT >= 0 ? String(x.md).slice(0, SENT_AT) : String(x.md || ''), TAIL = SENT_AT >= 0 ? String(x.md).slice(SENT_AT) : '';
const md0 = HEAD.replace(/^CLAUSE: ((BROKEN|PARTIAL|HELD)-\d) -- counted after the judge's cure(?:; retracted: (.*))?$/gm, (m, code, word, rx) => 'Rule applied: ' + word + ', because ' + (WHY[code] || 'the judge applied rule ' + code) + " (the clause counted after the judge's cure" + (rx ? '; retracted: ' + rx : '') + ').').replace(/^(> )?CLAUSE:\s*((BROKEN|PARTIAL|HELD)-\d)\s*(?:(?:--|—|–)\s*)?n=(\d+)\s+w=(\d+)\s+k=(\d+)\s*$/gm, (m, qt, code, word, n, w, k) => (qt || '') + 'Rule applied: ' + word + ', because ' + (WHY[code] || 'the judge applied rule ' + code) + '. The defender declared ' + n + ' links, withdrew ' + w + ', and the challenger refuted ' + k + '.');
let AGM='';try{const AG=$('Accept Final').first().json.acc;const q=t=>String(t==null?'':t).split('\n').map(l=>'> '+l).join('\n');
 AGM='\n## The judges\' agreement\n\nBefore the debate was judged, every judge was sent the posture and asked to accept it. A judge that refused, or failed the check twice, did not judge.\n\n'+
  (AG.seats||[]).map(x=>'### '+x.seat+' ('+x.api_model+'): '+x.status+(x.placed?'':' -- not seated')+'\n\n'+q(x.first_text)+(x.return_text!=null?'\n\nReturned once ('+(x.faults||[]).join('; ')+'):\n\n'+q(x.return_text):'')).join('\n\n')+'\n';}catch(e){AGM='\n## The judges\' agreement\n\nThe agreement record was not found.\n';}
let COST='';try{const R=$('Get Row').first().json;const L=Array.isArray(R.call_costs)?R.call_costs:null;const d=v=>'$'+Number(v).toFixed(4);const t=v=>Number(v||0).toLocaleString('en-US');
 if(!L)COST='\n## Cost of this run\n\nNo cost record is stored for this run.\n';else{const G={};for(const e of L){const k=e.m||'?';const g=G[k]=G[k]||{c:0,i:0,cr:0,w:0,o:0,u:0,np:0,s:new Set()};g.c++;g.i+=Number(e.i||0);g.cr+=Number(e.cr||0);g.w+=Number(e.w5||0)+Number(e.w1||0);g.o+=Number(e.o||0);if(e.usd==null)g.np++;else g.u+=Number(e.usd);g.s.add(e.src||'');}
  const np=L.filter(e=>e.usd==null).length,sb=k=>L.filter(e=>e.src===k).reduce((a,e)=>a+Number(e.usd||0),0),P=[];if(sb('billed'))P.push('billed by OpenRouter '+d(sb('billed'))+' (measured)');if(sb('price list'))P.push('priced from the price list '+d(sb('price list'))+' (estimate)');
  COST='\n## Cost of this run\n\nTotal '+d(R.run_cost_usd||0)+' for '+L.length+' model calls'+(P.length?': '+P.join('; '):'')+(np?'; '+np+' calls have no price and are not in the total':'')+'. The cost of each call is stored with the run in the database.\n\n| Model | Calls | Input | Cache read | Cache write | Output | Cost | Source |\n|---|---|---|---|---|---|---|---|\n'+
  Object.entries(G).map(([m,g])=>'| '+m+' | '+g.c+' | '+t(g.i)+' | '+t(g.cr)+' | '+t(g.w)+' | '+t(g.o)+' | '+(g.np===g.c?'no price':d(g.u)+(g.np?' ('+g.np+' without price)':''))+' | '+[...g.s].join(', ')+' |').join('\n')+'\n';}}catch(e){COST='\n## Cost of this run\n\nThe cost record was not found.\n';}
const md = md0 + AGM + TAIL + COST;
const left = (md0.match(/BROKEN-\d|PARTIAL-\d|HELD-\d|2w > n|k >= 1/g) || []).length;
return [{ json: { ...x, md, chars: md.length, codes_left: left } }];