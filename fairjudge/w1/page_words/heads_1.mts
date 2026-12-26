import * as RA from '/dev/shm/live/vercel-dashboard/engine/core/round_audit.ts';
import * as RS from '/dev/shm/live/vercel-dashboard/engine/core/recon_shown.ts';
import * as VL from '/dev/shm/live/vercel-dashboard/engine/core/verdict_ledger.ts';
const H='ANSWER: Matthew 1:23 -- D3 --\n';
const A=`[L1] Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us."\n[L2] parthenos (G3933) "a maiden".\n[L3] Isaiah 7:14 "Therefore the Lord himself shall give you a sign".\n[L4] FIRSTBLOCK the word agrees with D3.\n`;
const J='"Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife: And knew her not till she had brought forth her firstborn son: and he called his name JESUS."';
const B=`[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."\n[L2] ginosko (G1097) to know.\n[L3] Matthew 1:18 "Now the birth of Jesus Christ was on this wise"; Matthew 1:24-25 ${J}\n[L4] SECONDBLOCK the withholding begins at the taking.\n`;
const T=`[L1] Matthew 1:18 "Now the birth of Jesus Christ was on this wise"\n[L2] gennesis.\n[L3] Genesis 4:1 "And Adam knew Eve his wife".\n[L4] THIRDBLOCK the act.\n`;
const S={one_head:H+A+'\n'+B+'\n'+T, same_head_again:H+A+'\n'+H+B+'\n'+H+T, own_head:H+A+'\nANSWER: Matthew 1:25 -- D3 --\n'+B+'\n'+H+T};
for(const [k,t] of Object.entries(S)){
 const rounds={CR1:'',DR1:'',CR2:'',DR2:'',CR3:t+'\nLINK 4: SUPPORTED\n[L1] Luke 2:4 "x"',DR3:'',CR4:t,DR4:''};
 const bl=RS.answerBlocks(rounds as any,'DEFENDER' as any,'Matthew 1:23').filter(b=>b.round==='CR3').map(b=>['FIRST','SECOND','THIRD'].filter(w=>b.text.includes(w+'BLOCK')).join('+'));
 const ex=VL.extractAnswerBlocksForVerse(rounds,'DEFENDER' as any,'Matthew 1:23').join('\n');
 console.log(k,'| print to judge, blocks:',JSON.stringify(bl),'| extract holds:',['FIRST','SECOND','THIRD'].filter(w=>ex.includes(w+'BLOCK')).join('+'),'| joined check faults:',RA.checkMatt12425JoinedSentence(t).length,'| ply blocks',RA.parsePlyAnswerBlocks(t).length,'| together lines',RA.answersByVerse(t).map(b=>b.together.length).join(','));
}
