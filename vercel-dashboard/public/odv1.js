/* ==== Any vs Any tab: the ORACLE_DEBATE_V1 flow (any engine in either seat, one seat may be The Oracle) ==== */
/* ASK 482: display names, for new and old records alike (old debates may name qwen or deepseek; judges sit on the panel). */
var ODV1_ENG=[['minimax4','MiniMax M4'],['spark','Meta Muse Spark 1.3'],['opus','Opus 5.6'],['claude','Sonnet 5.6'],['sol','GPT-6.1 Sol'],['chatgpt','GPT-6.1 Terra'],['sol62','GPT-6.2 Sol'],['astra63','GPT-6.3 Astra'],['qwen4max','Qwen 4 Max'],['grok','Grok 4.7'],['argon','Google 4 Argon'],['ergo','Amazon Ergo 1.0'],['neon','Google 4 Neon'],['gemini','Gemini'],['mimo','MiMo'],['haiku','Haiku'],['glm','GLM 5.3'],['glm_legal','GLM 5.3 FlashX Legal'],['glm54','GLM 5.4'],['qwen','Qwen'],['deepseek','DeepSeek V4.1 Flash'],['hydrogen','Google 4 Hydrogen'],['sonnet','Sonnet 5.6'],['luna','Luna 6'],['ember11','Meta Muse Ember 1.1'],['helium','Google Gemini Helium'],['kimi32flash','Kimi K3.2 Flash']];
/* ASK 482: the engines a debate may seat. Filled from the database (dash_api odv1_engines = dash_debaters(), the mirror of the engine's Init Seats list less refused engines), each with its model_config version. This static list is only the fallback when that read fails. */
var ODV1_PICK=[['minimax4','MiniMax M4'],['spark','Meta Muse Spark 1.3'],['opus','Opus 5.6'],['claude','Sonnet 5.6'],['sol','GPT-6.1 Sol'],['chatgpt','GPT-6.1 Terra'],['sol62','GPT-6.2 Sol'],['qwen4max','Qwen 4 Max'],['grok','Grok 4.7'],['argon','Google 4 Argon'],['ergo','Amazon Ergo 1.0'],['ember11','Meta Muse Ember 1.1'],['helium','Google Gemini Helium'],['kimi32flash','Kimi K3.2 Flash']];var ODV1_VER={};
function odPickDef(pref,fallbackIdx){if(ODV1_PICK.some(function(x){return x[0]===pref;}))return pref;return (ODV1_PICK[fallbackIdx]&&ODV1_PICK[fallbackIdx][0])||(ODV1_PICK[0]&&ODV1_PICK[0][0])||pref;}
function odLoadEng(){return rpc('odv1_engines').then(function(r){if(!Array.isArray(r)||!r.length)return;ODV1_PICK=r.map(function(x){ODV1_VER[x.key]=x.api_model||'';return [x.key,odMName(x.api_model)||x.name||odEng(x.key)];});var defD=odPickDef('minimax4',0),chD=odPickDef('spark',1);[['oddeng','Defender: ',defD],['odceng','Challenger: ',chD]].forEach(function(a){var el=document.getElementById(a[0]);if(!el)return;var v=el.value;el.innerHTML=odOpts(a[1],ODV1_PICK.some(function(x){return x[0]===v;})?v:a[2]);});}).catch(function(){});}
/* Engines whose keys do not work yet: shown, not selectable. The database refuses them too (dash_launch_odv1). */
var ODV1_NOKEY={};
function odEng(e){for(var i=0;i<ODV1_ENG.length;i++){if(ODV1_ENG[i][0]===e)return ODV1_ENG[i][1];}return e||'?';}
/* ASK 482 rev 3: clean identifiable model display names built from api_model id. */
function odMName(m){
 var raw=String(m||'').trim();if(!raw)return '';
 var s=raw.replace(/^.*\//,'');var low=s.toLowerCase();
 var g=low.match(/^gpt-([0-9.]+)-([a-z0-9]+)$/);if(g)return 'GPT-'+g[1]+' '+g[2].charAt(0).toUpperCase()+g[2].slice(1);
 var mm=low.match(/^minimax-m([0-9.]+)$/);if(mm)return 'MiniMax M'+mm[1];
 var erg=low.match(/^ergo-([0-9.]+)$/);if(erg)return 'Amazon Ergo '+erg[1];
 var gem=low.match(/^gemini-([0-9.]+)-(argon|neon|hydrogen)$/);if(gem)return 'Google '+gem[1]+' '+gem[2].charAt(0).toUpperCase()+gem[2].slice(1);
 if(/^gemini-helium$/.test(low))return 'Google Gemini Helium';
 var km=low.match(/^kimi-k([0-9.]+)-flash$/);if(km)return 'Kimi K'+km[1]+' Flash';
 var sp=low.match(/^(?:meta-)?muse-spark(?:-([0-9.]+))?$/);if(sp)return 'Meta Muse Spark '+(sp[1]||'1.3');
 if(/^(?:meta-)?muse-ember-1\.1$/.test(low))return 'Meta Muse Ember 1.1';
 if(/^glm-5\.3-flashx-legal$/.test(low))return 'GLM 5.3 FlashX Legal';
 if(/^deepseek-(?:v4\.1-)?flash$/.test(low))return 'DeepSeek V4.1 Flash';
 var qw=low.match(/^qwen-?([0-9.]+)-?max$/);if(qw)return 'Qwen '+qw[1]+' Max';
 var gr=low.match(/^grok-([0-9]+)[-.]([0-9]+)$/);if(gr)return 'Grok '+gr[1]+'.'+gr[2];
 var cl=low.match(/^claude-(opus|sonnet|haiku)-([0-9]+)[-.]([0-9]+)(?:-.*)?$/);if(cl)return cl[1].charAt(0).toUpperCase()+cl[1].slice(1)+' '+cl[2]+'.'+cl[3];
 var A={glm:'GLM',mimo:'MiMo',gpt:'GPT',deepseek:'DeepSeek',minimax:'MiniMax',qwen:'Qwen',grok:'Grok',ergo:'Ergo',kimi:'Kimi'};
 return s.split('-').map(function(t){var tl=t.toLowerCase();return A[tl]||(/^[a-z]/.test(t)&&!/^v[0-9]/.test(t)?t.charAt(0).toUpperCase()+t.slice(1):t);}).join(' ');
}
function odRName(e,m){return odMName(m)||odEng(e);}
function odSide(e,p,m){return odRName(e,m)+(String(p||'')==='oracle'?' as The Oracle':'');}
function odOpts(pre,sel){return ODV1_PICK.map(function(x){var off=!!ODV1_NOKEY[x[0]];var ver=ODV1_VER[x[0]];return '<option value="'+x[0]+'"'+(off?' disabled':'')+(x[0]===sel&&!off?' selected':'')+'>'+pre+esc(x[1])+(ver?' ('+esc(ver)+')':'')+(off?' (key needed)':'')+'</option>';}).join('');}
/* One side, and only one, is The Oracle: choosing one side's part sets the other's. */
function odOracle(me,other){var o=document.getElementById(other);if(o)o.value=odVal(me)==='oracle'?'plain':'oracle';}
function odJName(e,m){return odMName(m)||odEng(e);}
var OD_STAND_DEF={
 'SELF-SUPPORTED':'no link broken, and no challenge left undecided.',
 'UNBROKEN':'no link broken, but a judge left at least one challenge undecided.',
 'KEYSTONE HELD':'one link failed, the side won, and its keystone was challenged and held.',
 'KEYSTONE NOT CHALLENGED':'one link failed, the side won, and no listed press reached its keystone.',
 'KEYSTONE BROKEN':'only the keystone failed.',
 'KEYSTONE NULL':'its keystone takes no firm position on the topic, or it declared none, and the side cannot win.',
 'ONE LINK FAILED':'one link failed, not the keystone, and the side did not win.',
 'COLLAPSED':'two or more links failed.',
 'UNPROVEN':'no link broken, but a judge left at least one challenge undecided.',
 'PROP-DEPENDENT':'one link failed, and it is not the keystone.'
};
function odResolveKs(ks,sideWon){
 var raw=String(ks||'').trim(),up=raw.toUpperCase().replace(/\s+/g,' ');
 if(!raw||up==='NONE')return 'NONE';
 if(up==='BROKEN'||up==='WITHDRAWN')return 'BROKEN';
 if(up==='NULL')return 'NULL';
 if(up==='NO FOOTING')return 'NO FOOTING';
 if(up==='NARROWED (EXCESS)')return 'NARROWED (EXCESS)';
 if(up==='NOT CHALLENGED')return 'NOT CHALLENGED';
 if(up==='HELD'||up==='CHALLENGED, NOT BROKEN'||up==='STANDS')return sideWon?'HELD':'challenged, not broken';
 return sideWon?'HELD':'challenged, not broken';
}
function odResolveStand(st,sideWon,ks){
 var up=String(st||'').trim().toUpperCase().replace(/\s+/g,' ');
 if(up==='KEYSTONE HELD'||up==='KEYSTONE NOT CHALLENGED'||up==='ONE LINK FAILED'){
  if(!sideWon)return 'ONE LINK FAILED';
  var ksUp=String(ks||'').trim().toUpperCase();
  if(!ksUp)return up;
  if(ksUp==='NONE'||ksUp==='NO FOOTING'||ksUp==='NARROWED (EXCESS)')return 'ONE LINK FAILED';
  if(ksUp==='NOT CHALLENGED'||up==='KEYSTONE NOT CHALLENGED')return 'KEYSTONE NOT CHALLENGED';
  return 'KEYSTONE HELD';
 }
 return up;
}
/* The printed score names a keystone only when it is BROKEN, or NULL. */
function odKsTail(ks){return ks==='BROKEN'||ks==='NULL'?', KS='+ks:'';}
function odCount(sust,tot,nc,oth){
 var links=Math.max(0,tot-nc);
 return (links===0&&nc>0)?(nc+' '+oth+(nc===1?'LINK':'LINKS')+' NOT CHALLENGED'):(sust+'/'+links+' '+oth+'LINKS SUSTAINED'+(nc>0?(', '+nc+' NOT CHALLENGED'):''));
}
/* A judge's sheet as it is SHOWN: its score reads as the card does. The stored sheet is untouched. A sheet stored before 12-29 counted the links nobody challenged; its own machine line tells them apart. */
function odScoreLines(sheet){
 var raw=String(sheet||''),ld=odLedgerDetail(raw);
 return raw.replace(/^\[LEDGER DETAIL -- .*\]\n?/gm,'').replace(/^(?:CHALLENGER )?KEYSTONE: (?:(?:[CD]\d+|CK) -- )?(?:HELD|STANDS|NOT CHALLENGED|challenged, not broken|NO FOOTING|NARROWED \(EXCESS\)|NONE(?: \(no keystone named\))?)[ \t]*(?:\n|$(?![\s\S]))/gm,'').replace(/^((DEFENSE|CHALLENGE) STANDING: )(.*)$/gm,function(all,head,side,rest){
  var tot=ld&&(side==='DEFENSE'?ld.def_total_links:ld.chal_total_links),nc=ld&&(side==='DEFENSE'?ld.def_not_challenged_links:ld.chal_not_challenged_links);
  rest=rest.replace(/^(?:KEYSTONE HELD|KEYSTONE NOT CHALLENGED|ONE LINK FAILED)\b([^:]*)(?:: one link failed[^.]*\.)?/,'ONE LINK FAILED$1').replace(/ \(KEYSTONE\)/g,'');
  return head+rest.replace(/(\d+)\/(\d+) (OTHER )?LINKS SUSTAINED, (\d+) NOT CHALLENGED/,function(c,s,t,oth,n){return nc>0&&Number(t)===tot&&Number(n)===nc?odCount(Number(s),tot,nc,oth||''):c;});
 });
}
function odFormatStand(st,sust,tot,ks,sideWon,withDef,notChal){
 var ksDisp=(ks===null||ks===undefined||String(ks).trim()==='')?'':odResolveKs(ks,sideWon);
 var label=odResolveStand(st,sideWon,ksDisp);
 if(!label)return '';
 if(label==='KEYSTONE HELD'||label==='KEYSTONE NOT CHALLENGED')label='ONE LINK FAILED';
 var hasCnt=(typeof sust==='number'&&typeof tot==='number'&&isFinite(sust)&&isFinite(tot));
 var ncVal=(typeof notChal==='number'&&isFinite(notChal)&&notChal>0)?Math.floor(notChal):0;
 var oth=(label==='KEYSTONE NULL'||ksDisp==='NULL')?'OTHER ':'';
 var cntPart=hasCnt?', '+odCount(sust,tot,ncVal,oth):'';
 var def=(withDef&&label!=='ONE LINK FAILED'&&OD_STAND_DEF[label])?(': '+OD_STAND_DEF[label]):'';
 return label+cntPart+def;
}
function odLedgerDetail(raw){
 var txt=String(raw||'');if(!txt)return null;
 var line=(txt.match(/\[LEDGER DETAIL [^\]]*\]/)||[''])[0],na=function(side){var k=line.match(new RegExp('\\| '+side+' [^|]*?, not_answered=(\\d+)'));return k?Number(k[1]):0;};
 txt=txt.replace(/(narrow_cap=\d+), not_answered=\d+/g,'$1');
 var m=txt.match(/\[LEDGER DETAIL -- (v[\d.]+) \| DEF (SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|PROP-DEPENDENT|COLLAPSED|UNPROVEN) \(breaks=(\d+), unfooted=(\d+), conceded=(\d+), narrow_cap=(\d+), KS=(STANDS|HELD|NOT CHALLENGED|challenged,\s*not broken|NO FOOTING|NARROWED \(EXCESS\)|BROKEN|NULL|NONE)(?:, links=(\d+)\/(\d+)(?:, nc=(\d+))?)?\) \| CHAL (SELF-SUPPORTED|UNBROKEN|KEYSTONE HELD|KEYSTONE NOT CHALLENGED|KEYSTONE BROKEN|KEYSTONE NULL|ONE LINK FAILED|PROP-DEPENDENT|COLLAPSED|UNPROVEN) \(breaks=(\d+), unfooted=(\d+), conceded=(\d+), narrow_cap=(\d+)(?:, KS=(STANDS|HELD|NOT CHALLENGED|challenged,\s*not broken|NO FOOTING|NARROWED \(EXCESS\)|BROKEN|NULL|NONE))?(?:, links=(\d+)\/(\d+)(?:, nc=(\d+))?)?\)\]/);
 if(!m)return null;
 var nk=function(v){return /^challenged,\s*not broken$/i.test(String(v||''))?'challenged, not broken':v;};
 return {version:m[1],def_standing:m[2],def_breaks:Number(m[3]),def_unfooted:Number(m[4]),def_conceded:Number(m[5]),def_narrow_cap:Number(m[6]),def_not_answered:na('DEF'),keystone:nk(m[7]),def_sustained_links:m[8]!==undefined?Number(m[8]):null,def_total_links:m[9]!==undefined?Number(m[9]):null,def_not_challenged_links:m[10]!==undefined?Number(m[10]):null,chal_standing:m[11],chal_breaks:Number(m[12]),chal_unfooted:Number(m[13]),chal_conceded:Number(m[14]),chal_narrow_cap:Number(m[15]),chal_not_answered:na('CHAL'),chal_keystone:m[16]!==undefined?nk(m[16]):null,chal_sustained_links:m[17]!==undefined?Number(m[17]):null,chal_total_links:m[18]!==undefined?Number(m[18]):null,chal_not_challenged_links:m[19]!==undefined?Number(m[19]):null};
}
/* The Summary names a keystone only where a judge's own result for it is BROKEN: side, link (older sheets name none, or CK), and the judges who say so. */
function odBrokenKeystones(J){
 var out=[];
 [['Defender','KEYSTONE'],['Challenger','CHALLENGER KEYSTONE']].forEach(function(s){
  var links=[],by={};
  (J||[]).forEach(function(j){
   var raw=String(j&&j.verdict_raw||''),re=new RegExp('^'+s[1]+': ([^\\n]+?)\\s*$','gm'),m,last='';
   if(/^(?:DEFENSE|CHALLENGE) STANDING: NOT COUNTED/m.test(raw))return;
   while((m=re.exec(raw))!==null)last=m[1];
   m=/^(?:([CD]\d+)|CK)?(?: -- )?BROKEN$/.exec(last);
   if(!m)return;
   var l=m[1]||'';
   if(!by[l]){by[l]=[];links.push(l);}
   by[l].push(odJName(j.seat,j.model));
  });
  links.forEach(function(l){out.push(s[0]+(l?', '+l:'')+': '+esc(by[l].join(', ')));});
 });
 return out.length?'<span style="white-space:normal">'+out.join('<br>')+'</span>':'';
}
/* A keystone that is NULL is named in the Summary as on the first page of the transcript: the side, its link and why. */
function odNullKeystones(J){
 var out=[];
 (J||[]).forEach(function(j){
  var m,re=/^(DEFENDER|CHALLENGER)(?: ([CD]\d+))? -- KEYSTONE NULL: ([^\n]+)$/gm,raw=String(j&&j.verdict_raw||'');
  while((m=re.exec(raw))!==null){
   var row=(m[1]==='DEFENDER'?'Defender':'Challenger')+(m[2]&&!/declared no keystone/.test(m[3])?', '+m[2]:'')+': '+esc(m[3].trim());
   if(out.indexOf(row)<0)out.push(row);
  }
 });
 return out.length?'<span style="white-space:normal">'+out.join('<br>')+'</span>':'';
}
function odJudgeWord(j,row){
 if(!j)return 'UNDERDETERMINED';
 var rw=String(j&&j.result_word||'').trim().toUpperCase();
 if(rw==='DEFENDER WINS'||rw==='CHALLENGER WINS'||rw==='UNDERDETERMINED')return rw;
 var raw=String(j&&j.verdict_raw||'');
 if(raw){
  var m,last=null,re=/\[AUDIT\s+v61:\s*ENGINE\s+RESULT[^\]]*\bWORD:\s*(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED)\b/gi;
  while((m=re.exec(raw))!==null)last=m[1].replace(/\s+/g,' ').toUpperCase();
  if(last)return last;
  var ld=odLedgerDetail(raw);
  if(ld){
   var defStands=(ld.def_standing!=='COLLAPSED'&&ld.def_standing!=='KEYSTONE BROKEN'&&ld.def_standing!=='KEYSTONE NULL'&&ld.keystone!=='BROKEN'&&ld.keystone!=='NULL');
   var chalStands=(ld.chal_standing!=='COLLAPSED'&&ld.chal_standing!=='KEYSTONE BROKEN'&&ld.chal_standing!=='KEYSTONE NULL'&&ld.chal_keystone!=='BROKEN'&&ld.chal_keystone!=='NULL'&&(ld.def_standing!=='KEYSTONE NULL'||ld.chal_keystone==='HELD'));
   return defStands?'DEFENDER WINS':(chalStands?'CHALLENGER WINS':'UNDERDETERMINED');
  }
  var rm,rLast=null,rRe=/^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*RESULT[*_`]*\s*:\s*[*_`]*\s*(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED)\b/gim;
  while((rm=rRe.exec(raw))!==null)rLast=rm[1].replace(/\s+/g,' ').toUpperCase();
  if(rLast)return rLast;
 }
 var v=String(j&&j.verdict||'').trim().toUpperCase();
 if(v==='DEFENDER WINS'||v==='CHALLENGER WINS'||v==='UNDERDETERMINED')return v;
 var dsRaw=String(j&&j.defense_standing||'').trim().toUpperCase();
 var csRaw=String(j&&j.challenge_standing||'').trim().toUpperCase();
 var ds=(dsRaw&&dsRaw!=='UNKNOWN')?dsRaw:'';
 var cs=(csRaw&&csRaw!=='UNKNOWN')?csRaw:'';
 var dc=(j&&j.conceded_links!==null&&j.conceded_links!==undefined&&j.conceded_links!==''&&isFinite(Number(j.conceded_links)))?Number(j.conceded_links):NaN;
 var cc=(j&&j.challenger_conceded_links!==null&&j.challenger_conceded_links!==undefined&&j.challenger_conceded_links!==''&&isFinite(Number(j.challenger_conceded_links)))?Number(j.challenger_conceded_links):NaN;
 var defCollapsed=(ds==='COLLAPSED'||ds==='KEYSTONE BROKEN'||ds==='KEYSTONE NULL'||(isFinite(dc)&&dc>=2));
 var chalCollapsed=(cs==='COLLAPSED'||cs==='KEYSTONE BROKEN'||cs==='KEYSTONE NULL'||(isFinite(cc)&&cc>=2));
 /* Over a Defender that falls by its NULL keystone alone, only a keystone that was pressed and held wins. */
 var chalHeld=cs==='KEYSTONE HELD'||/^CHALLENGER KEYSTONE: (?:C\d+ -- )?HELD\b/m.test(raw);
 var byNullAlone=ds==='KEYSTONE NULL'&&!(isFinite(dc)&&dc>=2)&&!chalHeld;
 var hasDefInfo=Boolean(ds)||isFinite(dc);
 var hasChalInfo=Boolean(cs)||isFinite(cc);
 var createdMs=(row&&row.created_at)?Date.parse(row.created_at):NaN;
 var r110From=Date.parse('2026-12-16T12:49:30Z');
 var isR110=isNaN(createdMs)?(hasDefInfo||hasChalInfo):(createdMs>=r110From);
 if(isR110){
  var defFailed=(v==='BROKEN'||v==='WITHDRAWN'||v==='FORFEITED'||defCollapsed);
  var chalFailed=(v==='CHALLENGER_BROKEN'||v==='CHALLENGER_FORFEITED'||chalCollapsed);
  if(v==='CHALLENGER_BROKEN'||v==='CHALLENGER_FORFEITED')return defFailed?'UNDERDETERMINED':'DEFENDER WINS';
  if(defFailed){
   if(!hasChalInfo)return (v==='BROKEN'||v==='WITHDRAWN'||v==='FORFEITED')?v:'UNDERDETERMINED';
   return chalFailed||byNullAlone?'UNDERDETERMINED':'CHALLENGER WINS';
  }
  if(v==='HELD')return 'DEFENDER WINS';
  if(/^PARTIAL(?:[-_\s]\d+)?$/.test(v))return hasDefInfo?'DEFENDER WINS':'UNDERDETERMINED';
  return v||'?';
 }
 if(v==='HELD')return 'DEFENDER WINS';
 if(/^PARTIAL(?:[-_\s]\d+)?$/.test(v))return 'UNDERDETERMINED';
 if(v==='BROKEN'){
  if(cs==='SELF-SUPPORTED'||cs==='UNBROKEN'||cs==='UNPROVEN')return 'CHALLENGER WINS';
  if(hasDefInfo||hasChalInfo)return 'UNDERDETERMINED';
  return 'BROKEN';
 }
 return v||'?';
}
function odOutcomeSplit(js,fallbackSplit,row){
 var arr=js||[],nc=arr.length;
 if(!nc)return String(fallbackSplit||'');
 var dw=0,cw=0,uw=0;
 for(var i=0;i<nc;i++){
  var w=odJudgeWord(arr[i],row);
  if(w==='DEFENDER WINS')dw++;
  else if(w==='CHALLENGER WINS')cw++;
  else uw++;
 }
 if(dw*2>nc)return dw+'-'+(nc-dw);
 if(cw*2>nc)return cw+'-'+(nc-cw);
 if(uw===nc)return dw+'-'+cw+'-'+uw;
 if(uw===0)return Math.max(dw,cw)+'-'+Math.min(dw,cw);
 return dw+'-'+cw+'-'+uw;
}
function odPanelDisp(d){
 var out=String(d&&d.outcome||'').trim();
 if(out)return out;
 var pv=String(d&&d.panel_verdict||'').trim();
 if(!pv)return '';
 return pv.toUpperCase()==='PARTIAL'?'UNDERDETERMINED':pv;
}
function odJLine(js,row){return (js||[]).map(function(j){return odJName(j.seat,j.model)+' '+odJudgeWord(j,row);}).join(' &middot; ');}
/* Wave AZ (`Ruling 131` / `#3971`): display actual Step 1/2 chain-survival outcomes per judge and panel, zero PARTIAL badges. */
function odVSideT(d){return "each judge's chain-survival outcome between "+odRName(d&&d.defender_engine,d&&d.defender_model)+" (Defender) and "+odRName(d&&d.challenger_engine,d&&d.challenger_model)+" (Challenger)";}
/* Times shown in Central, as the Summary's Date row already is (2026-10-17). */
function odCT(x){try{var t=new Date(x);if(isNaN(t.getTime()))return String(x||'');return t.toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});}catch(e){return String(x||'');}}
function odDur(sec){var n=Math.floor(Number(sec));if(!isFinite(n)||n<=0)return '';var h=Math.floor(n/3600),m=Math.floor((n%3600)/60),s=n%60;return h>0?(h+'h '+m+'m'):(m>0?(m+'m '+s+'s'):(s+'s'));}
/* audience-facing text: record labels are back-office; the saved rows and the synthesis are untouched (operator 2026-10-17) */
var odSAN=x=>String(x==null?'':x).replace(/\s*\([^()\n]{0,160}?(?:DG-\d+|\bS-\d+|#\d+|\bSights?\s+#?\d+|\bConclusions?\s*#?\d+)[^()\n]{0,160}?\)/gi,'').replace(/\b(?:per|see|cf\.?)\s+(?:(?:DG-\d+|S-\d+|#\d+|Sights?\s+#?\d+|Conclusions?\s*#?\d+)\s*(?:,|and|&)?\s*)+[:,.;]?\s*/gi,'').replace(/(?:DG-\d+|\bS-\d+|\bSights?\s+#?\d+|\bConclusions?\s*#?\d+)(?:\s*\([a-z]\))?/gi,'').replace(/(^|[\s(])#\d+\b/g,'$1').replace(/^[ \t]*[,.;:]+[ \t]*$/gm,'').replace(/[ \t]{2,}/g,' ').replace(/ ([,.;:)])/g,'$1').replace(/\(\s*[,;]?\s*\)/g,'').replace(/\n{3,}/g,'\n\n');
function odTagCls(v){v=String(v||'').trim().toUpperCase();if(/\bDEFENDER\b/.test(v)||v==='HELD')return 't-green';if(/\bCHALLENGER\b/.test(v)||v==='BROKEN')return 't-red';return 't-gold';}
function isSeatDualSelfSupported(j){if(!j)return false;var ds=String(j.defense_standing||'').trim().toUpperCase(),cs=String(j.challenge_standing||'').trim().toUpperCase();return (ds==='SELF-SUPPORTED'||ds==='UNBROKEN'||ds==='UNPROVEN')&&(cs==='SELF-SUPPORTED'||cs==='UNBROKEN'||cs==='UNPROVEN');}
function isDualSelfSupported(r){if(!r)return false;var ds=String(r.defense_standing||'').trim().toUpperCase(),cs=String(r.challenge_standing||'').trim().toUpperCase();if((ds==='SELF-SUPPORTED'||ds==='UNBROKEN'||ds==='UNPROVEN')&&(cs==='SELF-SUPPORTED'||cs==='UNBROKEN'||cs==='UNPROVEN'))return true;var js=Array.isArray(r.judges)?r.judges:[];return js.filter(isSeatDualSelfSupported).length>=2;}
function odVal(id){var e=document.getElementById(id);return e?e.value:'';}
function odBtn(){var b=document.getElementById('odbtn');if(b){b.disabled=false;b.textContent='Launch debate';}}
function odStop(){if(window.__odpoll){clearInterval(window.__odpoll);window.__odpoll=null;}}
(function(){var i=-1;for(var k=0;k<TABS.length;k++){if(TABS[k][0]==='challenger'){i=k;break;}}if(i<0)i=TABS.length-1;TABS.splice(i+1,0,['odv1','Any vs Any']);})();
var __odPrevSetupCtl=setupCtl;
setupCtl=function(){if(cur==='odv1')return;return __odPrevSetupCtl.apply(this,arguments);};
var __odPrevLoadTab=loadTab;
loadTab=function(){if(cur==='odv1'){clrErr();return renderOdv1();}return __odPrevLoadTab.apply(this,arguments);};
function renderOdv1(){
 var defD=odPickDef('minimax4',0),chD=odPickDef('spark',1);
 document.getElementById('ctl').innerHTML='<input id="odtopic" placeholder="Debate topic" autocomplete="off">'
  +'<div class="row2"><select id="oddeng">'+odOpts('Defender: ',defD)+'</select><select id="oddprof" onchange="odOracle(\'oddprof\',\'odcprof\')"><option value="oracle" selected>Defender as The Oracle</option><option value="plain">Defender plain</option></select></div>'
  +'<div class="row2"><select id="odceng">'+odOpts('Challenger: ',chD)+'</select><select id="odcprof" onchange="odOracle(\'odcprof\',\'oddprof\')"><option value="plain" selected>Challenger plain</option><option value="oracle">Challenger as The Oracle</option></select></div>'
  +'<button class="btn" id="odbtn" onclick="launchOdv1()">Launch debate</button>';
 odLoadEng();
 return loadOdv1List('<p class="stamp">Any engine in either seat. One seat argues as The Oracle (with the record); the other is plain. The engine seats a panel of three judges, none of them a debater or of a debater&#39;s family; Claude never judges. Live progress is tracked in Queue. Saved to debate_results.</p>');
}
function loadOdv1List(prefix){return rpc('odv1_debates').then(function(rows){var h=(prefix||'');if(rows&&rows.length){h+='<div class="h2">Recent Any vs Any debates</div><div class="card">'+rows.map(function(r){var d=odCT(r.created_at),pd=odPanelDisp(r)||'?',ps=odOutcomeSplit(r.judges,r.panel_split,r),dss=isDualSelfSupported(r);return '<div class="item od-item" onclick="odOpen(\''+r.id+'\')"><div class="g"><span class="ttl">'+esc(r.topic||'')+'</span><span class="sub">'+esc(odSide(r.defender_engine,r.defender_profile,r.defender_model))+' defends &middot; '+esc(odSide(r.challenger_engine,r.challenger_profile,r.challenger_model))+' challenges &middot; '+esc(d)+(r.runtime_sec>0?' &middot; '+esc(odDur(r.runtime_sec)):'')+(r.note?' &middot; '+esc(r.note):'')+'</span>'+((r.judges&&r.judges.length)?'<span class="sub">Judges: '+odJLine(r.judges,r)+'</span>':'')+'<span class="sub" style="white-space:normal">Panel and judges: '+esc(odVSideT(r))+'</span><div class="od-tags"><span class="tag '+odTagCls(pd)+'">Panel: '+esc(pd)+(ps?' ('+esc(ps)+')':'')+'</span>'+(dss?'<span class="tag t-red">ALARM: 0 vs 0 (0 FAILED vs 0 FAILED)</span>':'')+'</div></div><span class="chev">&rsaquo;</span></div>';}).join('')+'</div>';}else{h+=empty();}listHTML(h);return rows;}).catch(fail);}
function launchOdv1(){
 var topic=odVal('odtopic').trim();if(topic.length<6){showErr('Give a fuller topic.');return;}
 /* The longest topic a debate can start with (Wall 22265, 3). 500 is the limit the database writes for a debate topic
    (debate_queue, topic_length). Measured 12-31: the read of the record for the Oracle takes 4 to 6 seconds at 500 characters and
    more than its limit of 8 seconds at 937 and at 1,000, and then the debate fails. Characters are counted as the database counts them. */
 var most=500,size=Array.from(topic).length;
 if(size>most){showErr('The topic is too long. It has '+size.toLocaleString('en-US')+' characters, and a debate topic can have at most '+most+'. No debate was started. Your topic is still in the box. Please shorten it and press Launch debate again.');return;}
 clrErr();
 var a={p_topic:topic,p_def_engine:odVal('oddeng'),p_def_profile:odVal('oddprof'),p_ch_engine:odVal('odceng'),p_ch_profile:odVal('odcprof')};
 if(a.p_def_profile==='oracle'&&a.p_ch_profile==='oracle'){showErr('Only one side can be The Oracle.');return;}
 if(a.p_def_profile!=='oracle'&&a.p_ch_profile!=='oracle'){showErr('One side must be The Oracle.');return;}
 if(ODV1_NOKEY[a.p_def_engine]||ODV1_NOKEY[a.p_ch_engine]){showErr('This engine needs a working key first.');return;}
 var b=document.getElementById('odbtn');b.disabled=true;b.textContent='Launching...';
 rpc('launch_odv1',a).then(function(res){
  if(!res||res.status!=='fired'){showErr('Launch: '+((res&&(res.message||res.error||res.status))||'no answer'));odBtn();return;}
  window.__odreq=res.request_id;window.__odtok=null;window.__odn=0;
  listHTML('<div class="loading">Sent: '+esc(res.defender)+' defends, '+esc(res.challenger)+' challenges. Waiting for the engine to accept...</div>');
  odStop();window.__odpoll=setInterval(odPoll,15000);setTimeout(odPoll,4000);
 }).catch(function(e){showErr('Launch failed: '+e.message);odBtn();});
}
function odPoll(){
 if(cur!=='odv1'){odStop();return;}
 window.__odn=(window.__odn||0)+1;
 if(!window.__odtok){return rpc('odv1_status',{p_req:window.__odreq}).then(function(s){
  if(!s||s.status==='pending'){if(window.__odn>8){odStop();odBtn();showErr('The engine did not answer the launch. Check Queue and logs.');}else{listHTML('<div class="loading">Waiting for the engine to accept... ('+window.__odn+')</div>');}return;}
  if(s.status==='accepted'&&s.body&&s.body.run_token){window.__odtok=s.body.run_token;window.__odn=0;listHTML('<div class="loading">Accepted &middot; run '+esc(s.body.run_token)+(s.body.panel_expected&&s.body.panel_expected.length?'<br>Panel: '+esc(s.body.panel_expected.map(odEng).join(', ')):'')+'<br><span class="stamp">Live stage progress is in the Queue tab; checking every 15 s.</span></div>');return;}
  odStop();odBtn();var m=(typeof s.body==='string')?s.body:((s.body&&(s.body.message||s.body.error))||s.error||('HTTP '+s.http));
  showErr('The engine refused the launch: '+String(m).slice(0,300));loadOdv1List('');
 }).catch(function(e){});}
 return rpc('odv1_debates').then(function(rows){
  var hit=(rows||[]).find(function(r){return r.run_token===window.__odtok;});
  if(hit){odStop();odBtn();odOpen(hit.id);loadOdv1List('');}
  else if(window.__odn>240){odStop();odBtn();showErr('No result after 60 minutes. Check Queue and debate_checkpoints.');loadOdv1List('');}
  else{
   var baseHtml='<div class="loading">Running &middot; '+esc(window.__odtok)+' &middot; check '+window.__odn+'<br><span class="stamp">checking every 15 s</span></div>';
   return rpc('odv1_live_report',{p_run_token:window.__odtok}).then(function(rep){
    if(cur!=='odv1')return;
    listHTML(baseHtml+(rep&&rep.enabled===true?renderBadTestimonyStudentReportCard(rep):''));
   }).catch(function(){if(cur!=='odv1')return;listHTML(baseHtml);});
  }
 }).catch(function(e){});
}
/* Draft 11 Slice (d) D3: gated plain-language student Bad Testimony Report card (renders nothing when absent or disabled). */
function renderBadTestimonyStudentReportCard(rep){
 if(!rep||rep.enabled!==true)return '';
 var items=Array.isArray(rep.items)?rep.items:[];
 var notes=Array.isArray(rep.reading_notes)?rep.reading_notes:[];
 var body='';
 if(!items.length){
  body='<div class="item"><div class="g"><span class="sub" style="white-space:normal">No bad testimony entries were recorded for this debate.</span></div></div>';
 }else{
  body=items.map(function(it){
   var quoteLine='&ldquo;'+esc(it.quote||'')+'&rdquo; ('+esc(it.side_label||it.side||'')+', Round '+esc(String(it.round_num||''))+')';
   var detail='<span class="ttl" style="white-space:normal">What was said: '+quoteLine+'</span>';
   if(it.stood_without_objection===true){detail+='<span class="sub" style="white-space:normal">Entered by the first reader. The second reader was shown it and did not object.</span>';}
   if(it.disputed){
    detail+='<div class="od-tags"><span class="tag t-gold">DISPUTED</span></div>';
    if(it.glm_reading)detail+='<span class="sub" style="white-space:normal">GLM 5.3 reading: '+esc(it.glm_reading)+'</span>';
    if(it.luna_reading)detail+='<span class="sub" style="white-space:normal">Luna 6 reading: '+esc(it.luna_reading)+'</span>';
    detail+='<span class="sub" style="white-space:normal">What the side did about it: '+esc(it.side_action||'')+'</span>';
    detail+='<span class="sub" style="white-space:normal">What the judges said: '+esc(it.judges_said_line||'none')+'</span>';
    return '<div class="item od-item"><div class="g">'+detail+'</div></div>';
   }
   if(it.answered){
    detail+='<div class="od-tags"><span class="tag t-green">ANSWERED</span></div>';
    detail+='<span class="sub" style="white-space:normal">'+esc(it.second_line||'')+'</span>';
    if(it.response_quote){
     var rl=it.response_round||'prior';
     var ll=it.response_layers_round?(', layers from '+it.response_layers_round):'';
     detail+='<span class="sub" style="white-space:normal">Answer ('+esc(rl+ll)+'): &ldquo;'+esc(it.response_quote)+'&rdquo;</span>';
    }
    if(it.response_carries){
     detail+='<span class="sub" style="white-space:normal">How its layers carry the line: '+esc(it.response_carries)+'</span>';
    }
   }else{
    detail+='<span class="sub" style="white-space:normal">'+esc(it.second_line||'')+'</span>';
    if(it.scripture_line){
     detail+='<span class="sub" style="white-space:normal">What the scripture shows: '+esc(it.scripture_line)+'</span>';
    }
   }
   detail+='<span class="sub" style="white-space:normal">What the side did about it: '+esc(it.side_action||'')+'</span>';
   detail+='<span class="sub" style="white-space:normal">What the judges said: '+esc(it.judges_said_line||'none')+'</span>';
   return '<div class="item od-item"><div class="g">'+detail+'</div></div>';
  }).join('');
 }
 if(notes.length){
  body+='<div class="item"><div class="g"><span class="sub" style="white-space:normal">Reading notices: '+notes.map(function(n){return esc(n);}).join(' &middot; ')+'</span></div></div>';
 }
 var addedL2=Array.isArray(rep.unnumbered_l2_added)?rep.unnumbered_l2_added:[];
 if(addedL2.length){
  body+='<div class="item"><div class="g"><span class="sub" style="white-space:normal">Lexicon entries added for unnumbered [L2] words: '+addedL2.map(function(a){return '['+esc(a.round||'')+'] '+esc(a.side||'')+': '+esc(a.strongs_number||'')+' ('+esc(a.match_method||'')+') : &ldquo;'+esc(a.l2_words||'')+'&rdquo;';}).join(' &middot; ')+'</span></div></div>';
 }
 return '<div class="h2">Bad Testimony Report</div><div class="card">'+body+'</div>';
}
function odOpen(id){
 var sh=document.getElementById('sheet');sh.innerHTML='<div class="loading">Loading transcript...</div>';document.getElementById('ov').classList.add('on');
 rpc('odv1_by_id',{p_id:id}).then(function(d){
  var x='<button class="closeb" onclick="closeSheet()">&times;</button>';
  if(!d||d.error){sh.innerHTML=x+'<p>Not found.</p>';return;}
  var D=odSide(d.defender_engine,d.defender_profile,d.defender_model),C=odSide(d.challenger_engine,d.challenger_profile,d.challenger_model);
  var J=d.judges||[];
  var panelDisp=odPanelDisp(d);
  var step2Split=odOutcomeSplit(J,d.panel_split,d);
  var dssPanel=isDualSelfSupported(d);
  var h=x+'<h3>'+esc(d.topic||'')+'</h3><div class="meta"><span class="tag t-teal">'+esc(D)+' defends</span><span class="tag t-gold">'+esc(C)+' challenges</span><span class="tag '+odTagCls(panelDisp)+'">Panel: '+esc(panelDisp||'?')+(step2Split?' ('+esc(step2Split)+')':'')+'</span>'+(dssPanel?'<span class="tag t-red">ALARM: 0 vs 0 (0 FAILED vs 0 FAILED)</span>':'')+'<span class="tag t-mut">'+esc(odCT(d.created_at))+'</span>'+(d.runtime_sec>0?'<span class="tag t-mut">Runtime: '+esc(odDur(d.runtime_sec))+'</span>':'')+(d.note?'<span class="tag t-red">'+esc(d.note)+'</span>':'')+'</div>';
  h+='<p class="stamp">Every grade on this page shows '+esc(odVSideT(d))+'.</p>';
  /* Summary block: who argued what, who won, how it was judged, when (operator order 2026-10-08). */
  var cOr=d.challenger_profile==='oracle';var dpos=cOr?'the standard reading':"the record's reading",cpos=cOr?"the record's reading":'the standard reading';
  var prof=function(p){return p==='oracle'?'as The Oracle (with the record)':'plain';};
  var won=d.outcome?((/DEFENDER/i.test(d.outcome)?'Defender, '+odRName(d.defender_engine,d.defender_model)+': ':/CHALLENGER/i.test(d.outcome)?'Challenger, '+odRName(d.challenger_engine,d.challenger_model)+': ':'')+d.outcome):'Not decided: the panel did not finish';
  var ctm=function(s){try{return new Date(s).toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});}catch(e){return String(s||'');}};
  var row=function(k,v){return '<div class="item"><div class="g"><span class="sub">'+k+'</span><span class="ttl">'+v+'</span></div></div>';};
  var ksRow=odBrokenKeystones(J),nullRow=odNullKeystones(J);
  h+='<div class="h2">Summary</div><div class="card">'
   +row('Result',esc(won))
   +row('Defender',esc(odRName(d.defender_engine,d.defender_model))+' ('+esc(d.defender_model||'model not recorded')+'), '+prof(d.defender_profile)+', arguing '+esc(dpos))
   +row('Challenger',esc(odRName(d.challenger_engine,d.challenger_model))+' ('+esc(d.challenger_model||'model not recorded')+'), '+prof(d.challenger_profile)+', arguing '+esc(cpos))
   +row('Panel',esc(panelDisp||'not finished')+(step2Split?' ('+esc(step2Split)+')':'')+(J.length?' &middot; '+odJLine(J,d):''))
   +(ksRow?row('KEYSTONE BROKEN',ksRow):'')
   +(nullRow?row('KEYSTONE NULL',nullRow):'')
   +row('Date',esc(ctm(d.created_at))+(d.run_token?' &middot; run '+esc(d.run_token):''))
   +(d.runtime_sec>0?row('Runtime',esc(odDur(d.runtime_sec))):'')
   +'</div>';
  var panelDefWon=/\bDEFENDER\b/i.test(String(panelDisp||''));
  var panelChalWon=/\bCHALLENGER\b/i.test(String(panelDisp||''));
  var panelStandSub=(d.defense_standing||d.challenge_standing)?((d.defense_standing?('DEF '+esc(odFormatStand(d.defense_standing,null,null,null,panelDefWon,false))):'')+(d.defense_standing&&d.challenge_standing?' &middot; ':'')+(d.challenge_standing?('CHAL '+esc(odFormatStand(d.challenge_standing,null,null,null,panelChalWon,false))):'')):'';
  h+='<div class="h2">Judges</div><div class="card"><div class="item"><div class="g"><span class="sub" style="white-space:normal">Every grade on this card shows '+esc(odVSideT(d))+'.</span></div></div>'+J.map(function(j,i){var jw=odJudgeWord(j,d),jdss=isSeatDualSelfSupported(j),ld=odLedgerDetail(j&&j.verdict_raw),defWon=(jw==='DEFENDER WINS'),chalWon=(jw==='CHALLENGER WINS');var subTxt;if(ld){var dKs=odResolveKs(ld.keystone,defWon),cKs=ld.chal_keystone?odResolveKs(ld.chal_keystone,chalWon):'NONE';var dDisp=odFormatStand(ld.def_standing,ld.def_sustained_links,ld.def_total_links,dKs,defWon,true,ld.def_not_challenged_links);var cDisp=odFormatStand(ld.chal_standing,ld.chal_sustained_links,ld.chal_total_links,cKs,chalWon,true,ld.chal_not_challenged_links);subTxt=esc(j.model||'')+'<br>DEF '+esc(dDisp)+' (b='+ld.def_breaks+', u='+ld.def_unfooted+', c='+ld.def_conceded+', nc='+ld.def_narrow_cap+(ld.def_not_answered?', not answered='+ld.def_not_answered:'')+odKsTail(dKs)+')<br>CHAL '+esc(cDisp)+' (b='+ld.chal_breaks+', u='+ld.chal_unfooted+', c='+ld.chal_conceded+', nc='+ld.chal_narrow_cap+(ld.chal_not_answered?', not answered='+ld.chal_not_answered:'')+odKsTail(cKs)+')';}else{var dF=j.defense_standing?odFormatStand(j.defense_standing,null,null,null,defWon,true):'';var cF=j.challenge_standing?odFormatStand(j.challenge_standing,null,null,null,chalWon,true):'';subTxt=esc(j.model||'')+(dF?'<br>DEF '+esc(dF):'')+(cF?'<br>CHAL '+esc(cF):'');}return '<div class="item od-item"><div class="g"><span class="ttl">Panel judge '+(i+1)+' &middot; '+esc(odJName(j.seat,j.model))+'</span><span class="sub" style="white-space:normal">'+subTxt+'</span><div class="od-tags"><span class="tag '+odTagCls(jw)+'">'+esc(jw)+'</span>'+(jdss?'<span class="tag t-red">ALARM: 0 vs 0 (0 FAILED vs 0 FAILED)</span>':'')+'</div></div></div>';}).join('')+(J.length?'':'<div class="item"><div class="g"><span class="ttl">No panel judgments recorded</span></div></div>')+'<div class="item od-item"><div class="g"><span class="ttl">Panel result</span><span class="sub">'+esc(step2Split)+(panelStandSub?' &middot; '+panelStandSub:'')+'</span><div class="od-tags"><span class="tag '+odTagCls(panelDisp)+'">'+esc(panelDisp||'?')+'</span>'+(dssPanel?'<span class="tag t-red">ALARM: 0 vs 0 (0 FAILED vs 0 FAILED)</span>':'')+'</div></div></div></div>';
  h+=turn('Defender &mdash; '+esc(D)+' &middot; Constructive [CR1]','who-def',odSAN(d.def_r1));
  h+=turn('Challenger &mdash; '+esc(C)+' &middot; Constructive [DR1]','who-cha',odSAN(d.cha_r1));
  h+=turn('Defender &mdash; '+esc(D)+' &middot; Rebuttal [CR2]','who-def',odSAN(d.def_r2));
  h+=turn('Challenger &mdash; '+esc(C)+' &middot; Rebuttal [DR2]','who-cha',odSAN(d.cha_r2));
  h+=turn('Defender &mdash; '+esc(D)+' &middot; Link Examination [CR3]','who-def',odSAN(d.def_r3));
  h+=turn('Challenger &mdash; '+esc(C)+' &middot; Link Examination [DR3]','who-cha',odSAN(d.cha_r3));
  if(d.def_r4) h+=turn('Defender &mdash; '+esc(D)+' &middot; Closing Statement [CR4]','who-def',odSAN(d.def_r4));
  if(d.cha_r4) h+=turn('Challenger &mdash; '+esc(C)+' &middot; Closing Statement [DR4]','who-cha',odSAN(d.cha_r4));
  var eiMap=(d.bad_testimony_student_report&&d.bad_testimony_student_report.exit_interviews)||null;
  var fsMap=(d.bad_testimony_student_report&&d.bad_testimony_student_report.first_judging_sheets)||null;
  J.forEach(function(j,i){var eiTxt=(eiMap&&j&&j.seat&&eiMap[j.seat])?('\n\n'+eiMap[j.seat]):'';var fsTxt=(fsMap&&j&&j.seat&&fsMap[j.seat])?('\n\n'+odScoreLines(fsMap[j.seat])):'';h+=turn('Panel judge '+(i+1)+' &mdash; '+esc(odJName(j.seat,j.model))+' &middot; '+esc(odJudgeWord(j,d)),'who-syn',odSAN(odScoreLines(j&&j.verdict_raw)+eiTxt+fsTxt));});
  if(d.bad_testimony_student_report&&d.bad_testimony_student_report.exit_interview_notice){h+=turn('Exit interview','who-syn',odSAN(d.bad_testimony_student_report.exit_interview_notice));}
  if(d.bad_testimony_student_report&&d.bad_testimony_student_report.enabled===true){h+=renderBadTestimonyStudentReportCard(d.bad_testimony_student_report);}
  sh.innerHTML=h;
 }).catch(sheetFail);
}
/* ==== end Any vs Any tab ==== */
