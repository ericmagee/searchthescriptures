 
const out=[];for(const [t,n,s] of [["E","Enforcer Build","enf_skip"],["J","Judge Enforcer Build","je_skip"]]){let a=[];try{a=$(n).all().map(x=>x.json);}catch(e){a=[];}a.filter(j=>j&&j[s]!==true).forEach((j,k)=>out.push({json:{bt:t,k,body:j.body}}));}
if(false){$('Enforcer Build'),$('Judge Enforcer Build');}
return out.length?out:[{json:{bt_skip:true}}];