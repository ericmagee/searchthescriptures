const IMP=(T=>{const __K='IMP B Build',a=T.indexOf('\n/*LIB*/')+8,b=T.lastIndexOf('\n/*MAP*/'),c=T.lastIndexOf('\n/*END*/'),mi=T.indexOf('\n/*MIDX*/\n',c),li=T.indexOf('\n/*LIDX*/',c),le=T.indexOf('\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\n'+__K+'\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\n',q),t=T.indexOf('\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 576: the Shared Library holds no IMP B Build entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);if(k<0||x+12>le||!(s>=0&&t>s&&a+t<=b))throw new Error('pkgLIB: bad slice '+k);return T.slice(a+s,a+t);}).join(',')+']'):[];const S=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\n')).join('\n');if(S.length!==M.n)throw new Error('ASK 576: rebuilt IMP B Build is '+S.length+', expected '+M.n);return new Function(S+'\nreturn IMP;')();})($('Shared Library').params.jsCode);
const BAR=(()=>{
 const W=s=>String(s||'').toLowerCase().replace(/[‘’]/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim();
 const NAR=/NOT A REQUIREMENT\s*--\s*rebuts\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*["“]([\s\S]+?)["”]/i;
 const MARK='[VOID (pkgBAR): a barred move struck by the system. The press this answered counts as unanswered.]';
 const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 function loc(raw,s){const t=String(raw||'');const w=String(s||'').trim().split(/\s+/).filter(Boolean);if(!w.length)return null;
  const re=new RegExp(w.map(esc).join('[\\s*_]+'));const m=t.match(re);return m?{i:m.index,len:m[0].length}:null;}
 const move=s=>/\b(?:needs?|requires?|must|would\s+have\s+to|has\s+to)\b/i.test(s)
  ?{code:'b',name:'BARRED MOVE (b), a requirement the verse never sets'}:{code:'a',name:'BARRED MOVE (a), an answer from silence'};
 function check(round,raw,R){const out={applies:true,round,hits:[],rebutted:[]};const t=String(raw||'');if(!t){out.applies=false;return out;}
  const H=IMP.harvest({[round]:t});
  for(const h of H){const at=loc(t,h.sentence);let nar=null;
   if(at){const tail=t.slice(at.i).split('\n').slice(0,3).join('\n');const m=tail.match(NAR);
    if(m){const v=IMP.rebutOk({nar:true,rround:m[1].toUpperCase(),rquote:m[2]},round,R||{});nar={rround:m[1].toUpperCase(),rquote:m[2],ok:v.ok,why:v.why};}}
   const x={id:'B'+(out.hits.length+out.rebutted.length+1),round,sentence:h.sentence,phrase:h.phrase,block:h.block,move:move(h.sentence),found:!!at,nar};
   (nar&&nar.ok?out.rebutted:out.hits).push(x);}
  out.pass=!out.hits.length;return out;}
 function note(c){return "BARRED MOVES CHECK -- computed by the system from your round, not by a model. Each sentence below answers from what a verse does not name, state, say or deny. That is a barred move (BARRED MOVES, your instructions).\n"
  +"Write your whole round again, the same case in the same words, but replace each sentence below with a positive answer: quote the words a verse does state ([L1], with its reference) and say what they carry. "
  +"If a sentence only denies a requirement that the other side imposed, you may keep it and write directly under it the line NOT A REQUIREMENT -- rebuts [<the other side's round>] \"<their words, 6 or more, word for word>\". "
  +"A sentence that still answers from silence in the round you return is VOID: the system strikes it from the round, the press it answered counts as unanswered, and the offense is named in the run report. The sentences:\n"
  +c.hits.map(h=>h.id+' ['+h.round+'] "'+h.sentence+'" -- '+h.move.name+(h.nar&&!h.nar.ok?' (your NOT A REQUIREMENT line does not verify: '+h.nar.why+')':'')).join('\n')
  +"\nReturn the whole round; this is the only request of its kind. Repeated offenses will result in disqualification.";}
 
 
 return {check,note,loc,move,MARK,NAR};})();
const PIN=(()=>{  
 const ORD=['CR1','DR1','CR2','DR2','CR3','DR3','CR4','DR4'];const REF=/((?:[1-3]\s)?[A-Z][a-z]+(?:\s(?:of\s)?[A-Z][a-z]+)?)\s(\d{1,3}):(\d{1,3})/g;
 const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');const has=(t,b,c,v)=>new RegExp('(?:^|[^A-Za-z])'+esc(b).replace(/\s+/g,'\\s+')+'\\s+'+c+':'+v+'(?![0-9])').test(String(t||''));
 function check(own,round,R){const out=[];const seen=new Set();const L=String(own||'').split('\n');
  for(const l0 of L){const l=l0.replace(/[*_`]+/g,'');const pm=l.match(/PROVEN IN\s*\[\s*([CD]R[1-4])\s*\]/i);if(!pm)continue;const rk=pm[1].toUpperCase();
   const rm=[...l.matchAll(REF)][0];if(!rm)continue;const ref=rm[1]+' '+rm[2]+':'+rm[3];if(seen.has(ref+'|'+rk))continue;seen.add(ref+'|'+rk);
   const later=ORD.indexOf(rk)>ORD.indexOf(round);const t=R[rk];if(!later&&typeof t==='string'&&has(t,rm[1],rm[2],rm[3]))continue;
   const alt=ORD.filter(k=>ORD.indexOf(k)<=ORD.indexOf(round)&&k!==round&&typeof R[k]==='string'&&has(R[k],rm[1],rm[2],rm[3]));
   out.push({ref,rk,why:later?'a round after this one':typeof t!=='string'?'no such round':'that round does not name '+ref,alt,line:l.trim().slice(0,300)});}
  return out;}
 function note(p){return "PROVEN IN CHECK -- computed by the system from your round, not by a model. Each press below writes PROVEN IN [<round>], but that round does not name the verse with its reference, so the press is UNPROVEN as written. "
  +"In the round you return, write each of these presses again with PROVEN IN naming a round that quotes the verse with its reference (the system found it in the round(s) named), or give the press its own [L2] or [L3] in place. Change nothing else for this check. The presses:\n"
  +p.map((x,i)=>'P'+(i+1)+' '+x.ref+' -- PROVEN IN ['+x.rk+']: '+x.why+(x.alt.length?'; it is named in ['+x.alt.join('], [')+']':'; no earlier round names it, so give it its own layer')).join('\n');}
 return {check,note};})();
const LAY=(T=>{const __K="LAY",a=T.indexOf('\n/*LIB*/')+8,b=T.lastIndexOf('\n/*MAP*/'),c=T.lastIndexOf('\n/*END*/'),mi=T.indexOf('\n/*MIDX*/\n',c),li=T.indexOf('\n/*LIDX*/',c),le=T.indexOf('\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\n'+__K+'\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\n',q),t=T.indexOf('\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('pkgLAYB: the Shared Library holds no LAY entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);if(k<0||x+12>le||!(s>=0&&t>s&&a+t<=b))throw new Error('pkgLIB: bad slice '+k);return T.slice(a+s,a+t);}).join(',')+']'):[];const S=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\n')).join('\n');if(S.length!==M.n)throw new Error('pkgLAYB: rebuilt LAY is '+S.length+', expected '+M.n);return new Function('$',S+'\nreturn LAY;')($);})($('Shared Library').params.jsCode);
const __RD=(own)=>{const o={};const rd=(k,f)=>{try{const j=f();if(j&&typeof j.raw==='string')o[k]=j.raw;}catch(e){}};if((()=>{try{return $('D1 Extract').isExecuted;}catch(e){return false;}})())rd('CR1',()=>$('D1 Extract').first().json);if((()=>{try{return $('C1B Extract').isExecuted;}catch(e){return false;}})())rd('DR1',()=>$('C1B Extract').first().json);if((()=>{try{return $('D2B Extract').isExecuted;}catch(e){return false;}})())rd('CR2',()=>$('D2B Extract').first().json);o['DR2']=own;return o;};
const X=$('C2 Extract').first().json;const C=$('C2 Build').first().json;let B=C.call,__base='C2 Build';
let __lc=null;const pass=(why,c)=>[{json:{run_token:X.run_token,round:'C2B',resend:false,why,bar_check:c||null,lay_check:__lc}}];
let c;try{c=BAR.check('DR2',X.raw,__RD(X.raw));}catch(e){return pass('check error: '+String(e&&e.message||e).slice(0,200));}
let __pin=[];try{__pin=PIN.check(X.raw,'DR2',__RD(X.raw));}catch(e){__pin=[];}  
try{__lc=LAY.check(X.raw);}catch(e){__lc=null;}const __ln=__lc&&__lc.items?__lc.items.length:0;  
if(!c.applies)return pass('no round text',c);if(c.pass&&!__pin.length&&!__ln)return pass(c.rebutted.length?'every harvested sentence rebuts the other side (NOT A REQUIREMENT verified)':'no barred move harvested',c);
if(/\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);
if(!B||!B.body)return pass('no call to continue',c);
const note=[__ln?LAY.note(__lc,true):null,c.pass?null:BAR.note(c),__pin.length?PIN.note(__pin):null].filter(Boolean).join('\n\n')+(c.pass?'\nReturn the whole round; this is the only request of its kind.':'');  const body=JSON.parse(JSON.stringify(B.body));
if(B.fam==='gemini'){body.contents=(body.contents||[]).concat([{role:'model',parts:[{text:X.raw}]},{role:'user',parts:[{text:note}]}]);}
else{body.messages=(body.messages||[]).concat([{role:'assistant',content:X.raw},{role:'user',content:note}]);}
if(body.diagnostics)body.diagnostics={previous_message_id:X.msg_id||null};
return [{json:{...C,run_token:X.run_token,round:'C2B',resend:true,why:[c.hits.length?c.hits.length+' barred sentence(s)':null,__pin.length?__pin.length+' PROVEN IN round(s) that do not name the verse (pkgPIN)':null,__ln?__ln+' layer point(s)':null].filter(Boolean).join('; '),note,bar_check:c,pin_check:__pin,lay_check:__lc,base:__base,call:{...B,body}}}];