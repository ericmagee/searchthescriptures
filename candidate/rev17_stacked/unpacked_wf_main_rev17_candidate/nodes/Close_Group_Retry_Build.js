 
const P=$('Close Group Batch Build').all().map(x=>x.json);const R=$input.all().map(x=>x.json);const out=[];
const __RB=((bt,k)=>{const n=bt==='C'?'Close Enforcer Build':'Assume Check Build';const s=bt==='C'?'cec_skip':'acx_skip';const a=$(n).all().map(x=>x.json).filter(j=>j&&j[s]!==true);const j=a[k];if(!j)return undefined;if(j.body)return j.body;if(j.copy===2&&a[k-1]&&a[k-1].side===j.side&&a[k-1].body)return Object.assign({},a[k-1].body,{temperature:j.temperature});return undefined;});R.forEach((r,i)=>{const __b=P[i]?(P[i].body||__RB(P[i].bt,P[i].k)):undefined;if(r&&r.error&&P[i]&&__b)out.push({json:{rt:i,body:__b}});}); /* ASK 611 */
if(false){$('Close Group Batch Build');}
return out.length?out:[{json:{rt_skip:true}}];