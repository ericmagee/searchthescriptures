const PALL=["deepseek","openai","gemini","grok","mimo","openrouter","anthropic","qwen","meta"];
const PB=$('Panel Build').first().json;
const out=[];const nonce=(()=>{let z='';for(let i=0;i<4;i++)z+=Math.random().toString(36).slice(2,10);return 'ppj-'+$execution.id+'-'+z;})();  const t0=Date.now();
for(const k of [1,2,3]){const jd=(PB.judges||[])[k-1]||{};const ix=k===1?jd.jidx0:jd.jidx;const provider=PALL[ix]||jd.fam;
 if(!provider||PALL.indexOf(provider)<0)throw new Error('FAIL-CLOSED: pkgPPJ judge '+k+' route index '+ix+' has no provider');
 out.push({json:{ppj_slot:k,ppj_provider:provider,seat:jd.seat,api_model:PB.judges[k-1].api_model,run_token:PB.run_token,conv_id:"odv1-" + $execution.id,ppj_nonce:nonce,ppj_t0:t0}});}
return out;