const IMP=(T=>{const L=JSON.parse(T.slice(T.indexOf('\n/*LIB*/')+8,T.lastIndexOf('\n/*MAP*/')));const M=JSON.parse(T.slice(T.lastIndexOf('\n/*MAP*/')+8,T.lastIndexOf('\n/*END*/')))['IMP B Build'];if(!M)throw new Error('ASK 576: the Shared Library holds no IMP B Build entry');const S=M.p.map(e=>typeof e==='number'?L[e]:typeof e[0]==='string'?e[0]:L.slice(e[0],e[1]+1).join('\n')).join('\n');if(S.length!==M.n)throw new Error('ASK 576: rebuilt IMP B Build is '+S.length+', expected '+M.n);return new Function(S+'\nreturn IMP;')();})($('Shared Library').params.jsCode);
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
const LAY=(T=>{const L=JSON.parse(T.slice(T.indexOf('\n/*LIB*/')+8,T.lastIndexOf('\n/*MAP*/')));const M=JSON.parse(T.slice(T.lastIndexOf('\n/*MAP*/')+8,T.lastIndexOf('\n/*END*/'))).LAY;if(!M)throw new Error('pkgLAYB: the Shared Library holds no LAY entry');const S=M.p.map(e=>typeof e==='number'?L[e]:typeof e[0]==='string'?e[0]:L.slice(e[0],e[1]+1).join('\n')).join('\n');if(S.length!==M.n)throw new Error('pkgLAYB: rebuilt LAY is '+S.length+', expected '+M.n);return new Function('$',S+'\nreturn LAY;')($);})($('Shared Library').params.jsCode);
const __RD=(own)=>{const o={};const rd=(k,f)=>{try{const j=f();if(j&&typeof j.raw==='string')o[k]=j.raw;}catch(e){}};if((()=>{try{return $('D1 Extract').isExecuted;}catch(e){return false;}})())rd('CR1',()=>$('D1 Extract').first().json);if((()=>{try{return $('C1B Extract').isExecuted;}catch(e){return false;}})())rd('DR1',()=>$('C1B Extract').first().json);if((()=>{try{return $('D2B Extract').isExecuted;}catch(e){return false;}})())rd('CR2',()=>$('D2B Extract').first().json);if((()=>{try{return $('C2B Extract').isExecuted;}catch(e){return false;}})())rd('DR2',()=>$('C2B Extract').first().json);o['CR3']=own;return o;};
const PLY=(T=>{const L=JSON.parse(T.slice(T.indexOf('\n/*LIB*/')+8,T.lastIndexOf('\n/*MAP*/')));const M=JSON.parse(T.slice(T.lastIndexOf('\n/*MAP*/')+8,T.lastIndexOf('\n/*END*/')))['PRESS LAYERS'];if(!M)throw new Error('ASK 654: the Shared Library holds no PRESS LAYERS entry');const S=M.p.map(e=>typeof e==='number'?L[e]:typeof e[0]==='string'?e[0]:L.slice(e[0],e[1]+1).join('\n')).join('\n');if(S.length!==M.n)throw new Error('ASK 654: rebuilt PRESS LAYERS is '+S.length+', expected '+M.n);return new Function(S+'\nreturn PLY;')();})($('Shared Library').params.jsCode); /* ASK 654 */
const X=$('D3 Extract').first().json;const C=$('D3 Build').first().json;let B=C.call,__base='D3 Build';
let __lc=null;const pass=(why,c)=>[{json:{run_token:X.run_token,round:'D3B',resend:false,why,bar_check:c||null,lay_check:__lc}}];
let c;try{c=BAR.check('CR3',X.raw,__RD(X.raw));}catch(e){return pass('check error: '+String(e&&e.message||e).slice(0,200));}
try{__lc=LAY.check(X.raw,undefined,{oracle:(($('Init Seats').first().json.defender||{}).profile==='oracle')});}catch(e){__lc=null;}const __ln=__lc&&__lc.items?__lc.items.length:0;  
let __ply=null;try{if(((($('Init Seats').first().json.defender||{}).profile)==='oracle')){const o=__RD(X.raw);__ply=PLY.check([o.DR1,o.DR2],X.raw,o);}}catch(e){__ply={error:String(e&&e.message||e).slice(0,200),items:[]};}const __pn=__ply&&__ply.items?__ply.items.length:0; /* ASK 654: pressed verses short of their layers, link round */
if(!c.applies)return pass('no round text',c);if(c.pass&&!__ln&&!__pn)return pass(c.rebutted.length?'every harvested sentence rebuts the other side (NOT A REQUIREMENT verified)':'no barred move harvested',c);
if(!B||!B.body)return pass('no call to continue',c);
const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c),__pn?PLY.note(__ply.items):''].filter(Boolean).join('\n\n');  const body=JSON.parse(JSON.stringify(B.body));
if(B.fam==='gemini'){body.contents=(body.contents||[]).concat([{role:'model',parts:[{text:X.raw}]},{role:'user',parts:[{text:note}]}]);}
else{body.messages=(body.messages||[]).concat([{role:'assistant',content:X.raw},{role:'user',content:note}]);}
if(body.diagnostics)body.diagnostics={previous_message_id:X.msg_id||null};
return [{json:{...C,run_token:X.run_token,round:'D3B',resend:true,why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s); '+__pn+' pressed verse(s) short of their layers',press_layers:__ply,note,bar_check:c,lay_check:__lc,base:__base,call:{...B,body}}}];