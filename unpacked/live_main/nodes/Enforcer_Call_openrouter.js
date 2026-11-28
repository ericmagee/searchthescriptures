 
const P=$('Enforcer Group Batch Build').all().map(x=>x.json);let R=[];try{if($('Enforcer Group Batch Call openrouter').isExecuted)R=$('Enforcer Group Batch Call openrouter').all().map(x=>x.json);}catch(e){R=[];}
return $input.all().map((x,i)=>{const k=P.findIndex(p=>p.bt==='E'&&p.k===i);return {json:(k>=0&&R[k])?R[k]:{error:'pkgPDS: no reply in the batch call'}};});