# Revision 45 manual upkeep, draft 2 (W1)

Changes from draft 1 (W3 grade 4d38b6cf): F1, 09.0 pair 2 names all fifteen LIVE rules of ENF_STATUS (LIB 513 and 514); F2, the 09.8 entry carries no commit, Wall number, grade or readback; those go in the engine_manual_log row.
Engine_manual_log content for each part written: "Revision 45 upkeep (Trims A, C and D; package v2 commit 35076a3a, W1 PASS Wall 14394; live Main bd392e5a, W4 readback MATCH Wall 14396). Drafted by W1; graded by W3. Pairs file aar/w1/rev45_manual/pairs_rev45_d2.json."
W3's NOT CHECKED items, measured by W1 on the candidate against live Rev 44: 12 nodes changed (parameters only); 23 LIB lines changed; MAP entries Cure Build, Alternate Cure Build, R2 Alternate Cure Build gained 515 to 519 and no MAP entry lost a line.

## Part 02.0 (base md5 9e1ac33f32b22977655f3fb6253e9a95, 4151 chars)

### 02.0 pair 1
OLD:

> `accept_probe`, `cure_trial_resend`, `e_one_enabled`, `engine_service_url`, `lazy_accept`, `ply_resend`,

NEW:

> `accept_probe`, `assume_enforce`, `cure_trial_resend`, `e_one_enabled`, `engine_service_url`, `layb_resend`, `lazy_accept`, `ply_resend`,

## Part 03.0 (base md5 3d8656362732842178ee4843e27185a8, 7526 chars)

### 03.0 pair 1
OLD:

> `cure_trial_resend` is false unless sent true (when it is not true, `Panel Cure Needed?` calls a cure only for an item outside the trial-rule list, and records the skipped items);

NEW:

> `cure_trial_resend` is false unless sent true (when it is not true, `Panel Cure Needed?` calls a cure only for an item outside the trial-rule list, every cure call (panel, single judge, alternate and second alternate) asks only the LIVE and silent items and is not made when there are none, and the skipped items are recorded; Revision 45 Trim A, §9); `layb_resend` is false unless sent true (when it is not true, layer points alone re-call no round in the seven B Build nodes: the round passes as "pkgLAYB telemetry only (layb_resend=false)"; Revision 45 Trim C, §6); `assume_enforce` is false unless sent true (when it is not true, E-ASSUME is record-only: nothing is sent back and no seat is removed for it; Revision 45 Trim D2, §9);

## Part 06.0 (base md5 6ae43cb71c4320db8e421e17f75a76a2, 26660 chars)

### 06.0 pair 1
OLD:

> `BAR.check`, `LAY.check`, and `ASK 628` (missing close `ANSWER` lines on `D4B`) still trigger re-call as before. Setting `ply_resend: true` re-enables PLY-driven re-calls.

NEW:

> `BAR.check` and `ASK 628` (missing close `ANSWER` lines on `D4B`) still trigger re-call as before; `LAY.check` does so only when `layb_resend` is true (Revision 45, next entry). Setting `ply_resend: true` re-enables PLY-driven re-calls.
> - LAYER POINTS ALONE RE-CALL NO ROUND (Revision 45 Trim C; `layb_resend`, default `false`; `C1B Build`, `D2B Build`, `C2B Build`, `D3B Build`, `C3B Build`, `D4B Build`, `C4B Build`): each of the seven B Build nodes still runs `LAY.check` and stores `lay_check`. When `Init Seats.layb_resend !== true` and layer points are the round's only finding, the round passes with the why "pkgLAYB telemetry only (layb_resend=false)" and is not re-called. A round re-called for another cause (barred sentences; PIN on `C2B`; pressed verses with no ANSWER line on `D4B`; PLY on `D3B` and `D4B` when `ply_resend` is true) is re-called as before, and its note still carries the LAY note and its why the layer count. Setting `layb_resend: true` restores the layer re-call. Status: live and UNEXERCISED until a run.

## Part 09.0 (base md5 c9ef744a7722da490f3fde3d794449b6, 47049 chars)

### 09.0 pair 1
OLD:

> - A PANEL SEAT WITH ONLY TRIAL ITEMS GETS NO CURE CALL (`cure_trial_resend`, Init Seats; Panel Cure Needed?, Panel Cure Build 1 to 3, Panel Cure Normalize 1 to 3, Panel Cure Check): unless the run sends `cure_trial_resend:true`, Panel Cure Needed? goes on only when some panel seat holds an item of a rule that is not TRIAL, and Panel Cure Build makes no cure call for a panel seat that holds no LIVE item and no silent item: the skip reads "trial-only items (0 enforced K- defects; cure_trial_resend=false)", with `trial_only_skip` set and each item marked `trial_skipped`. Panel Cure Normalize gives each such item UNCURED, and Panel Cure Check writes a cure row for it whose reason begins "TRIAL rule (skipped LLM cure under cure_trial_resend=false; it removes no seat)". The single judge and the alternates are asked either way. With `cure_trial_resend:true` the TRIAL-only items are asked. Status: live and UNEXERCISED until a run.

NEW:

> - NO CURE CALL ASKS A TRIAL ITEM (`cure_trial_resend`, Init Seats; widened from the panel to every cure path by Revision 45 Trim A; Panel Cure Needed?, Panel Cure Build 1 to 3, Cure Build, Alternate Cure Build and the child's R2 Alternate Cure Build, their Cure Normalize nodes, Panel Cure Check, Cure Check and the two Alternate Merge Seat nodes): unless the run sends `cure_trial_resend:true`, Panel Cure Needed? goes on only when some panel seat holds an item of a rule that is not TRIAL. Each cure builder (panel, single judge, alternate, second alternate) marks every item that is neither LIVE nor silent `trial_skipped` and puts only the LIVE and silent items in the cure ask and its quoted lines; the cure carries `trial_stripped` when an item was left out. A seat that holds no LIVE item and no silent item gets no cure call: the skip reads "trial-only items (0 enforced K- defects; cure_trial_resend=false)", with `trial_only_skip` and `trial_stripped` set. Cure Normalize and the alternate Cure Normalize nodes carry `trial_stripped` onto the reply (LIB 2000 and 2002 today). The cure reader gives each such item UNCURED with "skipped LLM cure under cure_trial_resend=false (0 enforced K- defects)" (LIB 1056), the follow-up (fumAsk2024, LIB 1956 and 1957) does not ask about it, and its cure row's reason begins "TRIAL rule (skipped LLM cure under cure_trial_resend=false; it removes no seat)". A skipped item is not silent and adds nothing to `drv_uncured`. With `cure_trial_resend:true` every item is asked, as before Revision 45. Status: live and UNEXERCISED until a run.

### 09.0 pair 2
OLD:

> LIVE: an uncured item counts in `drv_uncured`. TRIAL: the item is sent in the cure, answered and logged; an uncured TRIAL item removes no seat. SILENCE COUNTS: an item of any rule, TRIAL included, that gets no written response at all counts in `drv_uncured` like a LIVE item;

NEW:

> Since Revision 45 (Trim D) K-W and K-CMT are TRIAL; the rules `ENF_STATUS` marks LIVE are K-B, K-C, K-CON, K-F, K-G1, K-G3, K-G4, K-G6, K-G7, K-G8, K-N, K-S, K-S3, K-SC and K-V, and a rule it does not name counts as LIVE. LIVE: an uncured item counts in `drv_uncured`. TRIAL: the item is logged, and sent in the cure only when the run sends `cure_trial_resend:true` (NO CURE CALL ASKS A TRIAL ITEM, above); an uncured TRIAL item removes no seat. SILENCE COUNTS: an item of any rule, TRIAL included, that is asked and gets no written response at all counts in `drv_uncured` like a LIVE item (a TRIAL item the cure did not ask is not silent);

## Part 09.1 (base md5 c1f851037bab567d72a0bd0575c02592, 65275 chars)

### 09.1 pair 1
OLD:

> One call to the enforcer model (RS.enforcer; sol62, §10) reads every panel judge's K-W and K-S3 answer.

NEW:

> One call to the enforcer model (RS.enforcer; sol62, §10) reads every panel judge's K-S3 answer. Since Revision 45 (Trim D) Enforcer Build takes only K-S3 rows (with none it skips: "no K-S3 item was asked (K-W is TRIAL)"), and the alternates' check (eakHas2024 and the rows of LIB 3208, Alt and R2 Alt Judge Enforcer Build) reads K-S3 only, so the K-W forms below are not read while K-W is TRIAL.

## Part 09.3 (base md5 55cc5bbd0d3a268f06f28f6d6efafce8, 49402 chars)

### 09.3 pair 1
OLD:

> Today this is no longer a trial: E-ASSUME is ENFORCED (pkgACX, ASK 531).

NEW:

> From ASK 531 to Revision 45 E-ASSUME was ENFORCED (pkgACX). Since Revision 45 (Trim D2) it is record-only unless the run sends `assume_enforce:true`: Assume Check still runs, and Assume Check Record writes each item "ITEM (TRIAL)" with "RECORD-ONLY TRIAL (pkgACX, Rev 45 Trim D2): nothing is sent back and no seat is removed."; Send Back Build adds no E-ASSUME item (LIB 3564), and no AUDIT v65 line is written or counted (LIB 3565). With `assume_enforce:true` and the M524 marker the ENFORCED path that follows runs as before.

## Part 11.1 (base md5 b5b089d2cc78f814321c3c0cc4f96e30, 59904 chars)

### 11.1 pair 1
OLD:

> Changes 5a (RANGE) and 5b (pkgBKC, same fact) are included.

NEW:

> Changes 5a (RANGE) and 5b (pkgBKC, same fact) are included. Since Revision 45 (Trim D2) the item is sent back only when the run sends `assume_enforce:true` (§9, ASSUMPTION CHARGE CHECK).

### 11.1 pair 2
OLD:

> Status: the layer send-back is shown by runs (the D3B and D4B why reads "<n> layer point(s)").

NEW:

> Status: the layer send-back is shown by runs (the D3B and D4B why reads "<n> layer point(s)"). Since Revision 45 (Trim C) layer points alone re-call no round unless the run sends `layb_resend:true` (§6).

## Part 11.2 (base md5 1e7d95cb132a5fc6d4c81ce853eb1e0c, 16664 chars)

### 11.2 pair 1
OLD:

> resends the round when there is a layer point even if no barred sentence was found,

NEW:

> resends the round when there is a layer point even if no barred sentence was found (since Revision 45, only when the run sends `layb_resend:true`; §6),

## Part 09.8 (base md5 5eedb4b5f2eb5fe4759d5b758a095a6a, 35004 chars)

### 09.8 pair 1
OLD:

>     - Limits: TRIAL, record-only: it counts nothing and removes no seat; a pair named only as background is still read if it is of the keystone's own D. Status today: no stored judgment carries the third finding: not shown by a run.

NEW:

>     - Limits: TRIAL, record-only: it counts nothing and removes no seat; a pair named only as background is still read if it is of the keystone's own D. Status today: no stored judgment carries the third finding: not shown by a run.
>   - REVISION 45, TRIMS A, C AND D (Revision 45; Init Seats, Panel Cure Needed?, Enforcer Build, the seven B Build nodes, Assume Check Record and the Shared Library; Trim B was not made, so Close Enforcer Build is unchanged):
>     - What changed: three run flags in Init Seats, each false unless sent true: `cure_trial_resend` (Trim A, widened), `layb_resend` (Trim C, new) and `assume_enforce` (Trim D2, new). True restores the behaviour before Revision 45 for that run.
>     - Trim A: no cure call asks a TRIAL item, on every cure path (§9, NO CURE CALL ASKS A TRIAL ITEM).
>     - Trim C: layer points alone re-call no round in the seven B Build nodes (§6, LAYER POINTS ALONE RE-CALL NO ROUND).
>     - Trim D1: K-W and K-CMT are TRIAL in `ENF_STATUS` (LIB 514); their AUDIT v30, v31 and v33 marks (LIB 2215, 2237 and 2244) read "TRIAL rule: recorded only; ... it removes no seat"; Panel Cure Needed? lists both among the trial rules; Enforcer Build and the alternates' enforcer check read K-S3 only (§9, LIVE AND TRIAL and THE ENFORCER).
>     - Trim D2: E-ASSUME is record-only unless `assume_enforce` is true (§9, ASSUMPTION CHARGE CHECK); the gate stands at LIB 2784, 2788, 2803, 2929, 2947, 3564 and 3565 and in Assume Check Record.
>     - Scope: 12 engine nodes, 23 library lines, and the MAP entries of Cure Build, Alternate Cure Build and R2 Alternate Cure Build now load LIB 515 to 519; no connection change; the child unchanged. Library sha bf39932f99f46a2c.
>     - Why: cost. Trim B (no LLM call at the Close Enforcer) was not made, because the closing-contradiction breaks it would have stopped counting are found only by that call.
>     - Status: live and UNEXERCISED until a run.
