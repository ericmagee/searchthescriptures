// phase25 WS-10 inline case, live and Rev 3
import {S} from '../hf16/lib.ts';
const r:any={CR2:'It is feminine, and its antecedent is Mary. I grant this.',DR3:'I conceded in [DR3] that my link does not rest on the signet.',DR4:['## OPPONENT\'S GRANTS','**G1** [CR2] "It is feminine, and its antecedent is Mary. I grant this."','SUPPORTS: Link 1.'].join('\n')};
const s='The challenger\'s [DR4] "OPPONENT\'S GRANTS" quotes the defender: *"It is feminine, and its antecedent is Mary. I grant this."* (G1). The challenger itself marks G5 as supporting no link: *"I conceded in [DR3] that my link does not rest on the signet."*';
for(const d of ['hf15r2','hf16r3'])console.log(d,JSON.stringify((await import(S+d+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts') as any).extractSynthesisGiveGroundClaims(s,r),null,1));
