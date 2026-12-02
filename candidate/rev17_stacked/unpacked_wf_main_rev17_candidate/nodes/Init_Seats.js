const j0=$input.first().json;const AGR=(j0&&j0.acc&&Array.isArray(j0.acc.seats))?j0.acc:null;const j=AGR?j0.src:j0;const b=(j&&j.body&&typeof j.body==='object')?j.body:j;
const RG=(b.regrade_run_token===undefined||b.regrade_run_token===null)?null:String(b.regrade_run_token).trim();
if(RG!==null&&!/^ODV1-\d+-[a-z0-9]{8}$/.test(RG))throw new Error('ORACLE_DEBATE_V1 Init refused: regrade_run_token "'+RG+'" is not an ODV1 run token.');
const DRY=b.regrade_dry===true;const RB=(b.rulebook===undefined||b.rulebook===null)?'current':String(b.rulebook).trim().toLowerCase();
const TOK=RG||('ODV1-'+String($execution.id)+'-'+Math.random().toString(36).slice(2,10));const RT=' run_token='+TOK;
$execution.customData.set('run_token',TOK);$execution.customData.set('variant','ORACLE_DEBATE_V1');if(RG)$execution.customData.set('regrade','true');if(DRY){$execution.customData.set('dry','true');$execution.customData.set('rulebook',RB);}
const fail=m=>{throw new Error('ORACLE_DEBATE_V1 Init refused: '+m+RT);};
if(b.regrade_dry!==undefined&&b.regrade_dry!==null&&typeof b.regrade_dry!=='boolean')fail('regrade_dry must be true or false.');
if(DRY&&!RG)fail('regrade_dry needs regrade_run_token.');
if(RB!=='current'&&RB!=='draft'&&RB!=='chain')fail('rulebook "'+RB+'" is not current, draft or chain.');
if(RB!=='current'&&!DRY)fail('the '+RB+' rulebook runs only in a dry regrade.');
if(b.topic===undefined||b.topic===null||String(b.topic).trim()==='')fail('topic missing or empty.');
const ENG={claude:{fam:'openrouter',mc:'claude_synthesis'},chatgpt:{fam:'openrouter',mc:'chatgpt'},gemini:{fam:'openrouter',mc:'gemini'},grok:{fam:'openrouter',mc:'grok'},mimo:{fam:'openrouter',mc:'mimo'},opus:{fam:'openrouter',mc:'opus'},  glm:{fam:'openrouter',mc:'glm'},qwen4max:{fam:'qwen',mc:'qwen4max'},spark:{fam:'meta',mc:'spark'},sol62:{fam:'openrouter',mc:'sol62'},deepseek:{fam:'deepseek',mc:'deepseek_debate'},hydrogen:{fam:'openrouter',mc:'hydrogen'},neon:{fam:'openrouter',mc:'neon'}}; /* ASK 623: Gemini 4 Hydrogen and Gemini 4 Neon debate; the key equals the seat name, so FAM_PANEL and the DB lookups find the debater */
const seat=k=>{const s=b[k];if(!s||typeof s!=='object')fail(k+' seat missing; expected {engine, profile}.');
 const e=String(s.engine||'').trim().toLowerCase();const p=String(s.profile||'').trim().toLowerCase();
 if(!ENG[e])fail(k+' engine "'+e+'" is not one of ['+Object.keys(ENG).join(', ')+'].');
 if(p!=='oracle'&&p!=='plain')fail(k+' profile "'+p+'" is neither oracle nor plain.');
 return {engine:e,profile:p,fam:ENG[e].fam,mc_seat:ENG[e].mc};};
if([b.defender,b.challenger].some(x=>x&&typeof x==='object'&&/minimax/i.test(String(x.engine||''))))fail('MiniMax never debates (BB-6997): its models are the permanent alternates.');
if([b.defender,b.challenger].some(x=>x&&typeof x==='object'&&/deepseek/i.test(String(x.engine||''))))fail('DeepSeek never debates (operator 21:24 CST 11-18): DeepSeek is out of debating, judging and the panel.');
const D=seat('defender');const C=seat('challenger');
if(D.profile==='oracle'&&C.profile==='oracle')fail('both seats as The Oracle; BB-4671 rules what each seat argues for one Oracle seat or none, not two.');
const REC="the record's reading",STD='the standard reading';
const dpos=(C.profile==='oracle')?STD:REC;const cpos=(C.profile==='oracle')?REC:STD;
const __JO=(()=>{let j=null;try{j=$('Judge Order Read').first().json;}catch(e){}const ok=a=>Array.isArray(a)&&a.every(x=>typeof x==='string'&&x);if(!j||!ok(j.panel)||!ok(j.alternate)||j.panel.length<3)throw new Error('JUDGE ORDER: the order table could not be read (the read node gave no usable order); no call was made.');return j;})();
const ORDER0=__JO.panel.concat(__JO.alternate); /* ASK 591: the order is the table odv1_judge_order */        
if(!AGR)throw new Error('ORACLE_DEBATE_V1 Init refused: the judges\' agreement did not run (Accept Final).'+RT);
const __AOK=new Set(AGR.seats.filter(x=>x.placed).map(x=>x.seat));const __AASKED=new Set(AGR.seats.map(x=>x.seat));
const AGREE_OUT=ORDER0.filter(s=>__AASKED.has(s)&&!__AOK.has(s));
const __DROP={};const __d=(s,r)=>{if(!(s in __DROP))__DROP[s]=r;return false;};  
const ORDER=ORDER0.filter(s=>!__AASKED.has(s)||__AOK.has(s)||__d(s,'did not accept the posture'));
const seated={};seated[D.engine]=true;seated[C.engine]=true;
const NOT_PANEL=['deepseek','qwen'];const FAM_PANEL={chatgpt:'openai',sol:'openai',sol62:'openai',luna:'openai',grok:'xai',gemini:'google',hydrogen:'google',neon:'google'/* ASK 623 */,argon:'google',spark:'meta',ember:'meta',ernie:'baidu',sonnet:'anthropic',claude:'anthropic',opus:'anthropic',glm:'zhipu',qwen:'qwen',qwen4max:'qwen',glm_legal:'zhipu',hy4:'tencent',hy4_flash:'tencent'};  const dfam=[FAM_PANEL[D.engine],FAM_PANEL[C.engine]].filter(Boolean);const __BOTHC=FAM_PANEL[D.engine]==='anthropic'&&FAM_PANEL[C.engine]==='anthropic';  
const free=ORDER.filter(s=>!seated[s]||__d(s,'is a debater'));
const JFL_MOVED=(()=>{try{return new Set($('Accept Models').all().map(i=>i.json).filter(x=>x&&x.seat&&x.jfl_move===true).map(x=>x.seat));}catch(e){return new Set();}})();
const __MN601=m=>String(m||'').trim().toLowerCase().replace(/^anthropic\//,'').replace(/\./g,'-'); /* ASK 601: model match (trim, lower-case, drop anthropic/, . to -) */
const __AMR601=(()=>{const R={};try{$('Accept Models').all().forEach(i=>{const x=i.json;if(x&&x.seat&&x.api_model)R[x.seat]=String(x.api_model);});}catch(e){}return R;})();const __DM601=[D.mc_seat,C.mc_seat].map(k=>__AMR601[k]).filter(Boolean).map(__MN601);const __SAMEM=s=>{const m=__AMR601[s];return (m&&__DM601.indexOf(__MN601(m))>=0)?m:null;}; /* ASK 601: a judge never runs a debater's model */
const pfree0=free.filter(s=>(NOT_PANEL.indexOf(s)<0||__d(s,'not a panel seat'))&&(!(FAM_PANEL[s]&&dfam.indexOf(FAM_PANEL[s])>=0&&!(FAM_PANEL[s]==='anthropic'&&__BOTHC))||__d(s,'family '+FAM_PANEL[s]+' debates in this debate'))&&(!__SAMEM(s)||__d(s,'runs the same model as a debater ('+__SAMEM(s)+')')));const __ALT=__JO.alternate.slice(); /* ASK 591 */          const pfree=pfree0.filter(s=>!JFL_MOVED.has(s)&&__ALT.indexOf(s)<0).concat(pfree0.filter(s=>JFL_MOVED.has(s)&&__ALT.indexOf(s)<0)).concat(pfree0.filter(s=>__ALT.indexOf(s)>=0));    const panel_order=pfree.slice(0,3);
if(panel_order.length!==3)fail('NOT GRADED: the derived panel is '+panel_order.length+' seat(s) ['+panel_order.join(', ')+']; the roster is exactly three'+(AGREE_OUT.length?' (did not accept the posture: '+AGREE_OUT.join(', ')+')':'')+'.');
const panel_expected=panel_order.slice().sort();
const JUDGE_TIME_REMOVED=['qwen'];
const panel_reserve=pfree.slice(3).find(s=>JUDGE_TIME_REMOVED.indexOf(s)<0&&!JFL_MOVED.has(s))||null; /* ASK 629: the reserve is the first seat after the panel that is neither time-removed nor JFL-moved */
const TFS=(b.test_fail_seat===undefined||b.test_fail_seat===null||b.test_fail_seat==='')?null:String(b.test_fail_seat).trim().toLowerCase();
['test_fail_reserve','test_no_fallback'].forEach(k=>{if(b[k]!==undefined&&b[k]!==null&&typeof b[k]!=='boolean')fail(k+' must be true or false.');});
const TFR=b.test_fail_reserve===true;const TNF=b.test_no_fallback===true;
if((TFS!==null||TFR||TNF)&&!DRY)fail('test_fail_seat, test_fail_reserve and test_no_fallback run only in a dry regrade.');
if(TFS!==null&&panel_order.indexOf(TFS)===-1)fail('test_fail_seat "'+TFS+'" is not one of the panel ['+panel_order.join(', ')+'].');
if((TFR||TNF)&&TFS===null)fail('test_fail_reserve and test_no_fallback need test_fail_seat.');
const ALT_MODELS={alt_minimax31:{api_model:'minimax/minimax-m3.1-flash',family:'minimax',max_tokens:64000},alt_minimax3:{api_model:'minimax/minimax-m3',family:'minimax',max_tokens:64000}};
const __DBFAM=p=>{p=String(p||'').trim().toLowerCase();return p==='google'?'gemini':(p==='xai'||p==='x-ai')?'grok':p==='xiaomi'?'mimo':(p==='openai'||p==='anthropic'||p==='deepseek'||p==='qwen'||p==='meta')?p:'openrouter';};
const __MPROV={};try{$('Accept Models').all().forEach(i=>{const x=i.json;if(x&&x.seat)__MPROV[x.seat]=__DBFAM(x.provider);});}catch(e){}
const JFAM_I=new Proxy(__MPROV,{get:(t,k)=>k in t?t[k]:'openrouter'});  
panel_order.forEach(s=>__d(s,'sits on the panel'));
const ALT_ORDER=pfree.slice(3).filter(        s=>((Boolean(JFAM_I[s])&&JFAM_I[s]!=='deepseek')||__d(s,'not a judge seat'))&&(s!=='mimo'||__d(s,'mimo is never an alternate'))&&(JUDGE_TIME_REMOVED.indexOf(s)<0||__d(s,'removed for judge time')));
const ALT_DROPPED=__ALT.filter(s=>s in __DROP).map(s=>({seat:s,family:FAM_PANEL[s]||null,reason:__DROP[s]})); const SEAT_LEFT_OUT=[...new Set(ORDER0)].filter(s=>panel_order.indexOf(s)<0&&s!==panel_reserve&&ALT_ORDER.indexOf(s)<0).map(s=>({seat:s,reason:__DROP[s]})); /* ASK 646: each order seat not seated (a seat in both lists once), with the reason its filter recorded in __DROP: the agreement filter, the debater filter, the panel filter, or the alternate filter */  
const QA=(b.qualify_alternate===undefined||b.qualify_alternate===null||b.qualify_alternate==='')?null:String(b.qualify_alternate).trim().toLowerCase();
if(QA!==null)fail('qualify_alternate is refused: MiniMax is out of debating, judging and the panel (operator 21:24 CST 11-18).');
if(QA!==null&&!Object.keys(ALT_MODELS).some(k=>ALT_MODELS[k].api_model===QA))fail('qualify_alternate "'+QA+'" is not one of ['+Object.keys(ALT_MODELS).map(k=>ALT_MODELS[k].api_model).join(', ')+'].');
const FO=(b.fence_override_id===undefined||b.fence_override_id===null||b.fence_override_id==='')?null:String(b.fence_override_id).trim();
if(FO!==null&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(FO))fail('fence_override_id "'+FO.slice(0,60)+'" is not an override id.');
['posture','accept_probe','shadow_dual_run'].forEach(k=>{if(b[k]!==undefined&&b[k]!==null&&typeof b[k]!=='boolean')fail(k+' must be true or false.');});
if(b.question_trial!==undefined&&b.question_trial!==null&&typeof b.question_trial!=='boolean')fail('question_trial must be true or false.');if(b.qr_follow!==undefined&&b.qr_follow!==null&&typeof b.qr_follow!=='boolean')fail('qr_follow must be true or false.');/* ASK 588: the question round runs live (operator 23:36 CST 11-23); the dry-only gate of ruling 413's trial is removed */
const PPO=true,PAP=false;if(b.accept_probe===true)fail('accept_probe is retired: the agreement runs on every debate (posture v5).');
$execution.customData.set('posture_accept',AGR.seats.map(x=>x.seat+':'+x.status).join(','));
const q=(b.queue_id===undefined||b.queue_id===null)?null:b.queue_id;
$execution.customData.set('defender',D.engine+'/'+D.profile);$execution.customData.set('challenger',C.engine+'/'+C.profile);
return [{json:{run_token:TOK,variant:'ORACLE_DEBATE_V1',judge_order:{version:__JO.version,panel:__JO.panel,alternate:__JO.alternate},topic:b.topic,defender:D,challenger:C,dpos,cpos,panel_order,panel_expected,panel_reserve,test_fail_seat:TFS,test_fail_reserve:TFR,test_no_fallback:TNF,alt_order:ALT_ORDER,alt_models:ALT_MODELS,alt_dropped:ALT_DROPPED,seat_left_out:SEAT_LEFT_OUT /* ASK 646 */,qualify_alternate:QA,single_judge:(free.filter(s=>s!=='sonnet'&&JUDGE_TIME_REMOVED.indexOf(s)<0&&!(FAM_PANEL[s]&&dfam.indexOf(FAM_PANEL[s])>=0))[0]||null),  agreement_out:AGREE_OUT,jfl_moved:[...JFL_MOVED],queue_id:q,fence_override_id:FO,regrade:!!RG,dry:DRY,rulebook:RB,...(PPO?{posture:true}:{}),...(PAP?{accept_probe:true}:{}),...((b.question_trial===true||b.qr_enabled===true)?{question_trial:true,qr_enabled:true}:{question_trial:false,qr_enabled:false}),...(((b.question_trial===true||b.qr_enabled===true)&&b.qr_follow===true)?{qr_follow:true}:{qr_follow:false}),ply_resend:(b.ply_resend===true),cure_trial_resend:(b.cure_trial_resend===true),lazy_accept:(b.lazy_accept!==false),reread_enabled:(b.reread_enabled===true),e_one_enabled:(b.e_one_enabled===true) /* ASK 588 D7: the follow-up pass runs with the round unless qr_follow:false is sent */ /* ASK 588: on by default on a fresh run; off when question_trial:false is sent; a regrade runs it only when question_trial:true is sent */,...(b.shadow_dual_run===true?{shadow_dual_run:true}:{}),...(b.shadow_log_ok===true?{shadow_log_ok:true}:{}),...(typeof b.engine_service_url==='string'&&b.engine_service_url.trim()?{engine_service_url:b.engine_service_url.trim()}:{}),sd:new Date().toISOString().split('T')[0],t0:new Date().toISOString()}}];