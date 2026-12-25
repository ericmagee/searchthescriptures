for(const f of ['./v.mjs','./v5.mjs']){const V=await import(f);
const rd={CR1:'[L1] John 1:1: "In the beginning was the Word"\n[L2] G3056 word\n[L4] So the thing stands as I say.\n\n**D2. The next claim is a plain fact.**\n[L1] John 1:2: "The same was in the beginning with God."\n[L2] G746 beginning\n[L4] An inference is drawn here.'};
const c=n=>({l1_verse:'x',l2_lexicon:{strong:'NONE',served_gloss_check:'NOT_AT_ISSUE'},l3_support:'x',l4_footing:{tagged_l4:false,lower_layers_shown:n,presupposes_final_answer:false},establishment:'x'});
const e=(q,n)=>({side:'DEFENDER',round:'CR1',opened_round:'CR1',quote:q,class:'CLASS 2',status_at_close:'OPEN',curing_quote:null,card:c(n)});
const v=V.validateCardsDeterministic([e('So the thing stands as I say.',0),e('The next claim is a plain fact.',2),e('An inference is drawn here.',2)],rd,null);
console.log(f,'kept',v.kept.map(k=>k.quote),'rejected',v.rejected.map(r=>r.idx+' '+r.reject_code),'diag',v.diagnostics.map(d=>d.step1_idx+' '+d.code));}
