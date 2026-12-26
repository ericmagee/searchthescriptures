import * as RA from '/dev/shm/live/vercel-dashboard/engine/core/round_audit.ts';
const H='ANSWER: Luke 1:34 -- D3 --\n';
const A='[L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"\n[L2] ginosko (G1097).\n[L3] Luke 1:35 "a"; Judges 13:3 "b"; 2 Kings 4:16 "c"; Luke 1:13 "d"; Luke 1:31 "e"\n[L4] x.\n';
const B='[L1] Luke 1:35 "The Holy Ghost shall come upon thee"\n[L2] eperchomai (G1904).\n[L3] Luke 1:36 "f"; Luke 1:37 "g"; Genesis 18:14 "h"\n[L4] y.\n';
const ids=[1826,32,31,1822,2,46] as any;
for(const [k,t] of Object.entries({one_head:H+A+'\n'+B,same_again:H+A+'\n'+H+B,own_head:H+A+'\nANSWER: Luke 1:35 -- D3 --\n'+B})) console.log(k,JSON.stringify(RA.checkSight1826Luke134(t,ids)));
const h='ANSWER: Matthew 1:18 -- D3 --\n', a='[L1] Matthew 1:18 "Now the birth"\n[L2] x\n[L3] Acts 1:6 "z"\n[L4] w.\n', b='[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."\n[L3] Matthew 1:24-25 "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife: And knew her not till she had brought forth her firstborn son: and he called his name JESUS."\n[L4] v.\n';
for(const [k,t] of Object.entries({one_head:h+a+'\n'+b,same_again:h+a+'\n'+h+b,none:h+a})) console.log('joined',k,RA.checkMatt12425JoinedSentence(t).length);
