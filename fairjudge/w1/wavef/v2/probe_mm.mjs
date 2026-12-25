const T = await import(process.argv[2] + '/supabase/functions/debate-engine-ts/orchestrator/transports.ts');
let cap=[]; const reply={id:'x',model:'MiniMax-M4',choices:[{message:{role:'assistant',content:'<think>hidden</think>VERDICT'},finish_reason:'stop'}],usage:{prompt_tokens:1000,completion_tokens:10,prompt_tokens_details:{cached_tokens:800}},base_resp:{status_code:0,status_msg:''}};
const tr=T.createLiveTransportsFromEnv({env:{MINIMAX_API_KEY:'k',OPENROUTER_API_KEY:'o',SUPABASE_URL:'https://s',SUPABASE_SERVICE_ROLE_KEY:'k'},fetchImpl:async(u,o)=>{cap.push([u,o]);return{ok:true,status:200,json:async()=>reply,text:async()=>JSON.stringify(reply)}}});
const llm=Object.values(tr).find(v=>v&&typeof v.call==='function');
for (const [fam,model] of [['minimax','minimax/minimax-m4'],['openrouter','minimax/minimax-m4']]) {
  try { const r=await llm.call({fam,model,messages:[{role:'user',content:'hi'}],max_tokens:131072,temperature:0,stage:'PANEL_JUDGING'}); console.log(fam,'body',cap.at(-1)[1].body,'text',JSON.stringify(r.text),'m',r.call_cost.m,'f',r.call_cost.f,'i',r.call_cost.i,'cr',r.call_cost.cr); } catch(e){ console.log(fam,'ERR',e.message.slice(0,120)); }
}
