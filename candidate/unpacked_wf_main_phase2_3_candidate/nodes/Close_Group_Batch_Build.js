 
const out=[];for(const [t,n,s] of [["C","Close Enforcer Build","cec_skip"],["S","Assume Check Build","acx_skip"]]){let a=[];try{a=$(n).all().map(x=>x.json);}catch(e){a=[];}a.filter(j=>j&&j[s]!==true).forEach((j,k)=>out.push({json:{bt:t,k}}));}
if(false){$('Close Enforcer Build'),$('Assume Check Build');}
return out.length?out:[{json:{bt_skip:true}}];