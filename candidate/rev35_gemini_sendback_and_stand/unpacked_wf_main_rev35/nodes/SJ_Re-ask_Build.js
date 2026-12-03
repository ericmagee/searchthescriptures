const E=$input.first().json;const B=$('Build Independent Verdict').first().json;
let answer='';try{answer=String($('Verdict Normalizer').first().json.choices[0].message.content||'');}catch(e){answer='';}
const miss=[];if(!E.verdict_tag||E.verdict_tag==='UNKNOWN')miss.push('no verdict (HELD, PARTIAL or BROKEN)');
const noCP=E.audit_prompt==='ODV1-A2'&&/COLLISION MAP: NO COLLISION POINTS SECTION/.test(String(E.independent_verdict_raw||''));if(noCP)miss.push('no COLLISION POINTS section');
if(E.audit_prompt==='ODV1-A2'){if(!E.defender_chain_mark)miss.push('no DEFENDER CHAIN MARK line');if(!E.challenger_chain_mark)miss.push('no CHALLENGER CHAIN MARK line');}
const full=!E.verdict_tag||E.verdict_tag==='UNKNOWN'||noCP;const mode=full?'full':'marks';
const ask=full?('Your reply above cannot be read as a judgment: it has '+miss.join('; ')+'. A verdict is required; "cannot determine" is not an answer the record can hold. '
 +'Grade from the rounds and the reports you were given, and write your complete judgment again from the start, in exactly the form the first message asks for, with every required line, '
 +'ending with the DEFENDER CHAIN MARK and CHALLENGER CHAIN MARK lines. Where the record leaves a point open, grade it under the rules and say so on that line.')
 :('Your judgment above has '+miss.join('; ')+'. Write only the missing line'+(miss.length===1?'':'s')+', each on its own line, in exactly the form the first message asks for: '
 +'"DEFENDER CHAIN MARK: <FOOTED|STRAINED|SLACK> -- <one clause naming the load-bearing link that decides the mark>." and "CHALLENGER CHAIN MARK: <FOOTED|STRAINED|SLACK> -- <one clause naming the load-bearing link that decides the mark>." '
 +'Do not repeat or change anything else in your judgment.');
const vb=B.verdictBody;const msgs=(vb.messages||[]).concat([{role:'assistant',content:answer.trim()?answer:'(no reply)'},{role:'user',content:ask}]);
return [{json:{...B,verdictBody:{...vb,messages:msgs},sjr:{mode,miss,head:answer.replace(/\s+/g,' ').trim().slice(0,200),ask}}}];