if(false){$("R2 Alt Judge Enforcer Build");$("R2 Alt Judge Enforcer Call openrouter");$("R2 Alt Judge Enforcer Retry Build");$("R2 Alt Judge Enforcer Retry Call openrouter");}
const RB=$('R2 Alt Judge Enforcer Retry Build').all().map(x=>x.json),out=[];
let RR=[];try{if($('R2 Alt Judge Enforcer Retry Call openrouter').isExecuted)RR=$('R2 Alt Judge Enforcer Retry Call openrouter').all().map(x=>x.json);}catch(e){RR=[];}
if(RR.length)RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
try{
 let B=[];try{B=$('R2 Alt Judge Enforcer Build').all().map(x=>x.json);}catch(e){B=[];}
 let R0=[];try{if($('R2 Alt Judge Enforcer Call openrouter').isExecuted)R0=$('R2 Alt Judge Enforcer Call openrouter').all().map(x=>x.json);}catch(e){R0=[];}
 const first=B[0]||{};
 if(!first.je_skip&&B.length&&R0.length){
  let nb=B.slice(),nr=R0.slice();
  if(RR.length){const nbx=[],nrx=[];B.forEach((b,i)=>{const hs=RB.map((h,k)=>({h,r:RR[k]})).filter(z=>z.h&&z.h.esr_retry===true&&z.h.esr_of===i);if(!hs.length){nbx.push(b);nrx.push(R0[i]);return;}for(const z of hs){nbx.push({...b,ids:z.h.ids,body:z.h.body});nrx.push(z.r||{});}});nb=nbx;nr=nrx;}
  const V1={};const RX=/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)(?:\s*(?:\(\s*[A-Za-z][\w.-]*\s*\)|,\s*[A-Za-z][\w.-]*))?\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i;
  const __eplSame=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const a=ids.map(x=>String(x.grade||'')+'|'+String(x.flagged_line||''));return a.every(y=>y===a[0]);};
  nr.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){return;}if(!txt.trim())return;const __sk=[];
   for(const l of txt.split('\n')){let __t=l.replace(/[*_`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)\s*\)\s*((?:--|—|–|-)[\s\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(RX);
    if(m&&!/\./.test(m[1])){const __c=((nb[i]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplSame(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!V1[id])V1[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}
    if(m){V1[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};continue;}
    const s=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\d/i.test(s[1]))__sk.push(s);}
   if(__sk.length){const ids=((nb[i]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!V1[id]){const s=__sk[k];V1[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase()};}});}
  });
  const byBlk=new Map();let sys0=null,hdr0=null,ack0=null;
  nb.forEach((b,i)=>{if(!b||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages)||b.body.messages.length<2)return;
   const m4=b.body.messages.length>=4;
   if(sys0==null)sys0=String(b.body.messages[0].content||'');
   if(m4){if(hdr0==null)hdr0=String(b.body.messages[1].content||'');if(ack0==null)ack0=String(b.body.messages[2].content||'');}
   const u=String((m4?b.body.messages[3]:b.body.messages[1]).content||'');const at=u.search(/(?:^|\n\n)ITEM [A-Z]+\d+ \(/);
   if(!m4&&hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
   const blks={};for(const p of u.split(/(?:^|\n\n)(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m)blks[m[1]]=p;}
   for(const x of b.ids){if(!x||x.rule!=='E-ANS')continue;const id=String(x.id||'').toUpperCase();const v=V1[id];if(!v||v.v!=='DISAGREE')continue;
    const g0=String(x.grade||'').toUpperCase();const g=g0==='FAILS'?'MISSES':g0;
    if(!((g==='MEETS'&&v.right==='MISSES')||(g==='MISSES'&&v.right==='MEETS')))continue;
    const bk=id.split('.')[0];const blk=blks[bk];if(!blk)continue;
    if(!byBlk.has(bk))byBlk.set(bk,{bk,blk,ids:[]});const gEnt=byBlk.get(bk);if(!gEnt.ids.some(z=>String(z.id).toUpperCase()===id))gEnt.ids.push({...x,id});
   }
  });
  if(byBlk.size&&sys0!=null&&hdr0!=null){
   const CALL_CHARS=40000;const batches=[[]];let used=0;
   for(const gEnt of byBlk.values()){
    const rline=gEnt.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+gEnt.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'\nREPLY LINE DUE FOR THIS ITEM: '+gEnt.ids[0].id;
    const txt=gEnt.blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+rline;
    const sz=txt.length+2;
    if(used+sz>CALL_CHARS&&batches[batches.length-1].length){batches.push([]);used=0;}
    batches[batches.length-1].push({bk:gEnt.bk,ids:gEnt.ids,txt});used+=sz;
   }
   const b0=nb.find(x=>x&&x.body)||first;const mt=Math.max(Number(b0.body&&b0.body.max_tokens)||0,16000);
   batches.forEach((c,ci)=>{if(!c.length)return;const body={model:b0.model,max_tokens:mt,temperature:0,messages:ack0!=null?[{role:'system',content:sys0},{role:'user',content:hdr0},{role:'assistant',content:ack0},{role:'user',content:c.map(z=>z.txt).join('\n\n')}]:[{role:'system',content:sys0},{role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}]};
    out.push({json:{ers_resend:true,ers_s2:true,s2_call:ci+1,s2_calls:batches.length,ids:c.flatMap(z=>z.ids),body,model:b0.model,run_token:b0.run_token||first.run_token||null}});});
  }
 }
}catch(__e){if(out.length)out[0].json.s2_build_error=String(__e&&__e.message||__e).slice(0,200);}
return out.length?out:[{json:{ers_resend:false}}];