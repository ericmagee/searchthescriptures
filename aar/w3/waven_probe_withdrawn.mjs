import { checkKTally } from './supabase/functions/debate-engine-ts/core/cure.ts';
import { applyCureReplyEdits } from './supabase/functions/debate-engine-ts/core/panel_cure_audit.ts';
const mk = (colLines, tally) => ['COLLISION POINTS:', ...colLines, 'ROUND TALLY:', ...tally].join('\n');
const cases = {
 A_bare_withdrawn_split: mk(['D1 vs C1 (Matthew 1:25): WITHDRAWN -- GROUND: x -- POINT: P1','D2 vs C2 (Luke 1:34): STANDS -- GROUND: y -- POINT: P2'], ['P1 (D1 vs C1): SPLIT','P2 (D2 vs C2): SPLIT','TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 2','FINAL: DEFENDER']),
 B_withdrawn_after_witness_STANDS: mk(['D1 vs C1 (Matthew 1:25): WITHDRAWN AFTER AN UNANSWERED WITNESS -- STANDS -- GROUND: x -- POINT: P1','D2 vs C2 (Luke 1:34): STANDS -- GROUND: y -- POINT: P2'], ['P1 (D1 vs C1): SPLIT','P2 (D2 vs C2): SPLIT','TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 2','FINAL: DEFENDER']),
 C_withdrawn_after_witness_CLB: mk(['D1 vs C1 (Matthew 1:25): WITHDRAWN AFTER AN UNANSWERED WITNESS -- CHALLENGER LINK BROKEN -- GROUND: x -- POINT: P1','D2 vs C2 (Luke 1:34): STANDS -- GROUND: y -- POINT: P2'], ['P1 (D1 vs C1): DEFENDER','P2 (D2 vs C2): SPLIT','TALLY TOTAL: DEFENDER 1 | CHALLENGER 0 | SPLIT 1','FINAL: DEFENDER']),
};
for (const [k,t] of Object.entries(cases)) { const r = checkKTally(t,{allowMissingForLegacy:false}); console.log(k, 'ok=',r.ok, r.violations.map(v=>v.code+': '+v.why).join(' || ')); }
const extra = {
 D_wauw_STANDS_tally_SPLIT_ok: mk(['D1 vs C1 (Matthew 1:25): WITHDRAWN AFTER AN UNANSWERED WITNESS -- STANDS -- GROUND: x -- POINT: P1','D2 vs C2 (Luke 1:34): STANDS -- GROUND: y -- POINT: P2'], ['P1 (D1 vs C1): SPLIT','P2 (D2 vs C2): SPLIT','TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 2','FINAL: DEFENDER']),
 E_wauw_DLB_tally_SPLIT_bad: mk(['D1 vs C1 (Matthew 1:25): WITHDRAWN AFTER AN UNANSWERED WITNESS -- DEFENDER LINK BROKEN -- GROUND: x -- POINT: P1','D2 vs C2 (Luke 1:34): STANDS -- GROUND: y -- POINT: P2'], ['P1 (D1 vs C1): SPLIT','P2 (D2 vs C2): SPLIT','TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 2','FINAL: DEFENDER']),
 F_bare_withdrawn_CHALLENGER: mk(['D1 vs C1 (Matthew 1:25): WITHDRAWN -- GROUND: x -- POINT: P1','D2 vs C2 (Luke 1:34): STANDS -- GROUND: y -- POINT: P2'], ['P1 (D1 vs C1): CHALLENGER','P2 (D2 vs C2): SPLIT','TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 1','FINAL: DEFENDER']),
};
for (const [k,t] of Object.entries(extra)) { const r = checkKTally(t,{allowMissingForLegacy:false}); console.log(k, 'ok=',r.ok, r.violations.map(v=>v.code+': '+v.why).join(' || ')); }
