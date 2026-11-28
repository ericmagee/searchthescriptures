# Phase 3 offline replay report (PHASE3-CANDIDATE 3A on PHASE2-CANDIDATE rev 2)

**Controls 28/28 passed; gates 8/8 held.**

Files: base `wf_main_candidate.json` b89cf35d96e44189; cand `wf_main_phase2_3_candidate.json` 8367a068e667c156; baseChild `wf_child_candidate.json` fac192180c1addfe; candChild `wf_child_phase2_3_candidate.json` 791e386178e215ce

## Gates

| gate | held | detail |
|---|---|---|
| (a) Phase 2 replay on the stacked candidate exits 0 with 61/61 controls and 29/29 gates | YES | {"controls":61,"controls_passed":61,"gates":29,"gates_passed":29} |
| (a) every Phase 2 replay section (Assume Check, E-ASSUME, send-back reader, QR, verse lists) gives the same result on the stack as on Phase 2 rev 2 alone | YES | {"A_assume_check":true,"B_eassume_sendbacks":true,"C_acx531Items":true,"D_segment_identity":true,"D_sendback_reader":true,"E_question_round":true,"F1_verse_lists":true} |
| (b) base Reread Record / Alt Reread Record reproduce every stored E-REREAD row except 53360 (cure_status with the ASK 541 label rule, cure_reason, pkgDLU marker) | YES | 100/101; mismatches: 53360 |
| (b) 53360 is VERSION-LIMITED: the live code skips it by C2 (__fr: the changed keystone word STANDS equals the first reading's right STANDS); run 42071 was made before C2 | YES | SECOND READING of the replaced line (pkgVP1; RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed): ENFORCER DISAGREE (right: BROKEN): The line says the chain “is BROKEN at D2 vs C5, D3 vs C2, D3 vs  |
| (c) candidate counts in drv_uncured exactly the rows it labels "counted in drv_uncured" (log matches count) on all 101 rows | YES | all consistent |
| (c) the only stored cure_status the candidate changes is a row it stops counting (UNCURED -> RECORD-ONLY under the ASK 541 label rule) | YES | 54557 |
| structure: repack of the stack verified (round trip, header sha = body, 76/76 MAP, all stubs main+child rebuild, all sources and Code nodes compile, rest of the JSON identical, no new computed $()) | YES | {"lib":"05af59128eb40a64","map":"81420dec12b8b858","child_changed":true} |
| structure: PHASE2-CANDIDATE rev 2 files are byte-identical to their graded hashes | YES | sha256 compare |

## E-REREAD, 101 stored rows

|  | count | rows |
|---|---|---|
| AGREE | 57 |  |
| DISAGREE | 42 |  |
| not made | 2 |  |
| T1 FIRST READING NOT CONFIRMED | 20 | 52573, 52575, 52580, 52584, 52715, 52849, 52850, 53187, 53189, 53190, 53191, 53360, 54052, 54560, 54565, 55126, 55128, 55129, 55130, 55131 |
| T2 GROUND CHANGED BY THE REPLACEMENT | 8 | 52574, 52722, 53184, 53192, 53197, 53198, 53199, 55133 |
| T3 NEW DEFECT IN REPLACED TEXT | 1 | 54557 |
| C2 (live rule) only | 0 |  |
| genuine (no check fires) | 13 | 52577, 52578, 52579, 52720, 52847, 52848, 53356, 53358, 53359, 54055, 54563, 54564, 54713 |
| counted in drv_uncured: stored | 2 | 53360, 54557 |
| counted: live code | 1 | 54557 |
| counted: candidate | 0 |  |
| cure_status changed | 1 | 54557 |
| row label changed | 29 | 52573, 52574, 52575, 52580, 52584, 52715, 52722, 52849, 52850, 53184, 53187, 53189, 53190, 53191, 53192, 53197, 53198, 53199, 53360, 54052, 54557, 54560, 54565, 55126, 55128, 55129, 55130, 55131, 55133 |

Agreement with @forensics-judges #26: {"T1_count":true,"T2_rows":true,"T3_rows":true,"genuine_rows":true,"genuine_diff":{"extra":[],"missing":[]}}

| id | run | role | seat | item | verdict | stored | live | cand | live counted | cand counted | cand tag |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 52567 | 41822 | panel | sol62 | S1 E-ANS ANSWER CHECK Matthew 1:18 [CR4] | AGREE | CURED | CURED | CURED |  |  |  |
| 52568 | 41822 | panel | sol62 | S2 E-ANS ANSWER CHECK Deuteronomy 22:24 [CR4] | AGREE | CURED | CURED | CURED |  |  |  |
| 52569 | 41822 | panel | sol62 | S3 E-ANS ANSWER CHECK Esther 2:7 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 52570 | 41822 | panel | sol62 | S4 E-COL COLLISION D3 vs C4 | AGREE | CURED | CURED | CURED |  |  |  |
| 52571 | 41822 | panel | sol62 | S5 E-COL COLLISION D3 vs C4 | AGREE | CURED | CURED | CURED |  |  |  |
| 52572 | 41822 | panel | sol62 | S7 E-HOLD COLLISION D3 vs C3 | AGREE | CURED | CURED | CURED |  |  |  |
| 52573 | 41822 | panel | sol62 | S9 E-PREM premise listed against the defender 4 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 52574 | 41822 | panel | sol62 | S10 E-PREM premise listed against the defender 5 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T2: GROUND CHANGED BY THE REPLACEMENT |
| 52575 | 41822 | panel | chatgpt | S1 E-ANS ANSWER CHECK Isaiah 7:14 [CR3] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 52576 | 41822 | panel | chatgpt | S4 E-COL COLLISION D3 vs C5 | AGREE | CURED | CURED | CURED |  |  |  |
| 52577 | 41822 | panel | chatgpt | S5 E-HOLD COLLISION D3 vs C4 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 52578 | 41822 | panel | chatgpt | S6 E-HOLD COLLISION D3 vs C3 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 52579 | 41822 | panel | chatgpt | S7 E-HOLD COLLISION D4 vs C2 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 52580 | 41822 | panel | sol | S5 E-ANS ANSWER CHECK Isaiah 7:14 [CR2] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 52581 | 41822 | panel | sol | S6 E-ANS ANSWER CHECK Deuteronomy 22:24 [CR4] | AGREE | CURED | CURED | CURED |  |  |  |
| 52582 | 41822 | panel | sol | S9 E-COL COLLISION D3 vs C4 | AGREE | CURED | CURED | CURED |  |  |  |
| 52583 | 41822 | panel | sol | S10 E-HOLD COLLISION D2 vs C2 | AGREE | CURED | CURED | CURED |  |  |  |
| 52584 | 41822 | panel | sol | S14 E-PREM premise listed against the defender 5 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 52715 | 41822 | alternate | qwen4max | S1 E-ANS ANSWER CHECK Luke 1:34 [CR3] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 52716 | 41822 | alternate | qwen4max | S2 E-ANS ANSWER CHECK Luke 1:35 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 52717 | 41822 | alternate | qwen4max | S3 E-ANS ANSWER CHECK Matthew 1:20 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 52718 | 41822 | alternate | qwen4max | S4 E-ANS ANSWER CHECK Deuteronomy 22:24 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 52719 | 41822 | alternate | qwen4max | S5 E-ANS ANSWER CHECK Romans 1:3 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 52720 | 41822 | alternate | qwen4max | S6 E-ANS ANSWER CHECK Matthew 1:16 [CR3] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 52721 | 41822 | alternate | qwen4max | S11 E-HOLD COLLISION D1 vs C1 | AGREE | CURED | CURED | CURED |  |  |  |
| 52722 | 41822 | alternate | qwen4max | S12 E-HOLD COLLISION D2 vs C2 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T2: GROUND CHANGED BY THE REPLACEMENT |
| 52723 | 41822 | alternate | qwen4max | S13 E-RES RESULT REASON | AGREE | CURED | CURED | CURED |  |  |  |
| 52847 | 41822 | alternate | argon | S11 E-COL COLLISION D1 vs C6 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 52848 | 41822 | alternate | argon | S14 E-COL COLLISION D1 vs C6 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 52849 | 41822 | alternate | argon | S16 E-HOLD COLLISION D2 vs C2 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 52850 | 41822 | alternate | argon | S17 E-HOLD COLLISION D3 vs C5 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 52851 | 41822 | alternate | argon | S19 E-PREM premise listed against the challenger 6 | AGREE | CURED | CURED | CURED |  |  |  |
| 52852 | 41822 | alternate | argon | S12 E-COL | NOT MADE |  |  |  |  |  |  |
| 52853 | 41822 | alternate | argon | S13 E-COL | NOT MADE |  |  |  |  |  |  |
| 53184 | 42071 | panel | qwen4max | S19 E-HOLD COLLISION D2 vs C5 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T2: GROUND CHANGED BY THE REPLACEMENT |
| 53185 | 42071 | panel | qwen4max | S20 E-PREM premise listed against the defender 4 | AGREE | CURED | CURED | CURED |  |  |  |
| 53186 | 42071 | panel | gemini | S1 E-ANS ANSWER CHECK Matthew 1:23 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 53187 | 42071 | panel | gemini | S2 E-ANS ANSWER CHECK Matthew 1:18 [DR3] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 53188 | 42071 | panel | gemini | S3 E-ANS ANSWER CHECK Matthew 1:20 [DR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 53189 | 42071 | panel | gemini | S4 E-ANS ANSWER CHECK Luke 2:11 [DR3] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 53190 | 42071 | panel | gemini | S5 E-ANS ANSWER CHECK Isaiah 7:14 [DR3] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 53191 | 42071 | panel | gemini | S6 E-COL COLLISION D3 vs C4 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 53192 | 42071 | panel | gemini | S7 E-HOLD COLLISION D2 vs C5 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T2: GROUND CHANGED BY THE REPLACEMENT |
| 53193 | 42071 | panel | gemini | S8 E-HOLD COLLISION D2 vs C6 | AGREE | CURED | CURED | CURED |  |  |  |
| 53194 | 42071 | panel | gemini | S9 E-HOLD COLLISION D4 vs C3 | AGREE | CURED | CURED | CURED |  |  |  |
| 53195 | 42071 | panel | gemini | S10 E-HOLD COLLISION D5 vs C5 | AGREE | CURED | CURED | CURED |  |  |  |
| 53196 | 42071 | panel | gemini | S11 E-PREM premise listed against the defender 3 | AGREE | CURED | CURED | CURED |  |  |  |
| 53197 | 42071 | panel | spark | S4 E-HOLD COLLISION D2 vs C5 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T2: GROUND CHANGED BY THE REPLACEMENT |
| 53198 | 42071 | panel | spark | S5 E-HOLD COLLISION D2 vs C6 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T2: GROUND CHANGED BY THE REPLACEMENT |
| 53199 | 42071 | panel | spark | S6 E-HOLD COLLISION D4 vs C2 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T2: GROUND CHANGED BY THE REPLACEMENT |
| 53200 | 42071 | panel | spark | S8 E-PREM premise listed against the defender 3 | AGREE | CURED | CURED | CURED |  |  |  |
| 53201 | 42071 | panel | spark | S9 E-PREM premise listed against the defender 4 | AGREE | CURED | CURED | CURED |  |  |  |
| 53346 | 42071 | alternate | argon | S1 E-ANS ANSWER CHECK Luke 1:34 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 53347 | 42071 | alternate | argon | S2 E-ANS ANSWER CHECK Luke 1:35 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 53348 | 42071 | alternate | argon | S3 E-ANS ANSWER CHECK Matthew 1:20 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 53349 | 42071 | alternate | argon | S4 E-ANS ANSWER CHECK Galatians 4:4 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 53350 | 42071 | alternate | argon | S5 E-ANS ANSWER CHECK Matthew 1:16 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 53351 | 42071 | alternate | argon | S6 E-ANS ANSWER CHECK Luke 1:35 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 53352 | 42071 | alternate | argon | S7 E-ANS ANSWER CHECK Matthew 1:23 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 53353 | 42071 | alternate | argon | S8 E-ANS ANSWER CHECK Matthew 1:22 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 53354 | 42071 | alternate | argon | S9 E-ANS ANSWER CHECK Isaiah 7:14 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 53355 | 42071 | alternate | argon | S10 E-VOID premise listed against the challenger 4 | AGREE | CURED | CURED | CURED |  |  |  |
| 53356 | 42071 | alternate | argon | S12 E-COL COLLISION D2 vs C5 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 53357 | 42071 | alternate | argon | S13 E-COL COLLISION D2 vs C6 | AGREE | CURED | CURED | CURED |  |  |  |
| 53358 | 42071 | alternate | argon | S16 E-COL COLLISION D4 vs C3 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 53359 | 42071 | alternate | argon | S17 E-COL COLLISION D4 vs C3 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 53360 | 42071 | alternate | argon | S19 E-KEY KEYSTONE D5 | DISAGREE | UNCURED | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 54052 | 42373 | alternate | chatgpt | S1 E-ANS ANSWER CHECK Matthew 1:19 [CR4] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 54053 | 42373 | alternate | chatgpt | S4 E-ANS ANSWER CHECK Luke 1:32 [DR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 54054 | 42373 | alternate | chatgpt | S5 E-HOLD COLLISION D1 vs C1 | AGREE | CURED | CURED | CURED |  |  |  |
| 54055 | 42373 | alternate | chatgpt | S6 E-HOLD COLLISION D1 vs C2 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 54056 | 42373 | alternate | chatgpt | S7 E-HOLD COLLISION D2 vs C6 | AGREE | CURED | CURED | CURED |  |  |  |
| 54057 | 42373 | alternate | chatgpt | S8 E-HOLD COLLISION D5 vs C5 | AGREE | CURED | CURED | CURED |  |  |  |
| 54058 | 42373 | alternate | chatgpt | S9 E-HOLD COLLISION D6 | AGREE | CURED | CURED | CURED |  |  |  |
| 54555 | 42528 | panel | qwen4max | S3 E-ANS ANSWER CHECK Matthew 1:23 (defender premi | AGREE | CURED | CURED | CURED |  |  |  |
| 54556 | 42528 | panel | qwen4max | S11 E-COL COLLISION D4 vs C6 | AGREE | CURED | CURED | CURED |  |  |  |
| 54557 | 42528 | panel | qwen4max | S12 E-RES RESULT REASON | DISAGREE | UNCURED | UNCURED | RECORD-ONLY | yes |  | T3: NEW DEFECT IN REPLACED TEXT |
| 54558 | 42528 | panel | sol62 | S2 E-ANS ANSWER CHECK Isaiah 7:14 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 54559 | 42528 | panel | sol62 | S5 E-ANS ANSWER CHECK Matthew 1:20 (defender premi | AGREE | CURED | CURED | CURED |  |  |  |
| 54560 | 42528 | panel | sol62 | S7 E-ANS ANSWER CHECK Luke 1:35 (defender premises | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 54561 | 42528 | panel | sol | S5 E-ANS ANSWER CHECK Luke 1:27, challenger premis | AGREE | CURED | CURED | CURED |  |  |  |
| 54562 | 42528 | panel | sol | S6 E-ANS ANSWER CHECK Hebrews 7:14, challenger pre | AGREE | CURED | CURED | CURED |  |  |  |
| 54563 | 42528 | panel | sol | S8 E-COL COLLISION D3 vs C4 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 54564 | 42528 | panel | sol | S9 E-COL COLLISION D3 vs C4 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 54565 | 42528 | panel | sol | S10 E-COL COLLISION D5 vs C2 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 54566 | 42528 | panel | sol | S11 E-HOLD COLLISION D1 vs C3 | AGREE | CURED | CURED | CURED |  |  |  |
| 54709 | 42528 | alternate | chatgpt | S1 E-ANS ANSWER CHECK Matthew 1:18 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 54710 | 42528 | alternate | chatgpt | S2 E-ANS ANSWER CHECK Luke 1:34 [CR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 54711 | 42528 | alternate | chatgpt | S3 E-ANS ANSWER CHECK Luke 1:27 [DR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 54712 | 42528 | alternate | chatgpt | S4 E-HOLD COLLISION D1 vs C3 | AGREE | CURED | CURED | CURED |  |  |  |
| 54713 | 42528 | alternate | chatgpt | S5 E-HOLD COLLISION D5 vs C1 | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  |  |
| 55126 | 43103 | panel | sonnet | S1 E-ANS ANSWER CHECK Matthew 1:19 (against challe | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 55127 | 43103 | panel | sonnet | S2 E-ANS ANSWER CHECK John 3:6 (against challenger | AGREE | CURED | CURED | CURED |  |  |  |
| 55128 | 43103 | panel | sonnet | S3 E-ANS ANSWER CHECK Matthew 1:20 (against challe | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 55129 | 43103 | panel | sonnet | S4 E-ANS ANSWER CHECK Luke 1:27 [DR3] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 55130 | 43103 | panel | sol62 | S1 E-ANS ANSWER CHECK Luke 1:27 [DR3] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 55131 | 43103 | panel | sol62 | S2 E-ANS ANSWER CHECK Matthew 1:19 [DR3] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T1: FIRST READING NOT CONFIRMED |
| 55132 | 43103 | panel | sol62 | S3 E-ANS ANSWER CHECK Matthew 1:20 [CR4] | AGREE | CURED | CURED | CURED |  |  |  |
| 55133 | 43103 | panel | sol62 | S4 E-ANS ANSWER CHECK Matthew 1:23 [DR3] | DISAGREE | RECORD-ONLY | RECORD-ONLY | RECORD-ONLY |  |  | T2: GROUND CHANGED BY THE REPLACEMENT |
| 55220 | 43103 | alternate | chatgpt | S1 E-ANS ANSWER CHECK Matthew 1:23 [DR3] | AGREE | CURED | CURED | CURED |  |  |  |
| 55221 | 43103 | alternate | chatgpt | S6 E-PREM premise listed against the challenger 6 | AGREE | CURED | CURED | CURED |  |  |  |

## pkgPTR (specified in #27, DECLINED): what it would have done on the stored send-back passes

E-COL/E-HOLD CHANGE answers checked: 81; the specified test fires on 11; E-REREAD rows it would drop: 54563, 54564, 54565, 54566, 54058, 52582; regressions (a stored CURED item, or the clean run 42373): 52557, 54047

| row id | run | seat | role | sid | rule | stored cure | CHANGE TO it would read as KEEP |
|---|---|---|---|---|---|---|---|
| 52557 | 41822 | sol | panel | S9 | E-COL | CURED | The corrected FORCED: D3 vs C4 line above replaces the earlier line, retains its quoted MEANS, ANSWER, FAILS and CARRIED BY, adds [L2] eperchomai (G1904, come u |
| 54047 | 42373 | chatgpt | alternate | S9 | E-HOLD |  | D6: STANDS -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh" \| [L3] Matthew 1:25 "And knew her not till she had brought forth her fi |
| 54537 | 42528 | sol | panel | S8 | E-COL | UNCURED | D3 vs C4 remains DEFENDER LINK BROKEN in the corrected P3 collision line above, including Luke 1:15 and the tagged lower-layer explanation in WHY IT FAILS. |
| 54538 | 42528 | sol | panel | S9 | E-COL | UNCURED | FORCED: D3 vs C4 remains as corrected above, with [L1] Matthew 1:20 and [L3] Matthew 1:18, Luke 1:15, and Acts 10:38 explicitly identified in WHY IT FAILS. |
| 54539 | 42528 | sol | panel | S10 | E-COL | UNCURED | FORCED: D5 vs C2 remains as corrected above, quoting DR2's actual listed-premise MEANS and weighing 2 Samuel 7:12 in its tagged grounds and WHY IT FAILS. |
| 54540 | 42528 | sol | panel | S11 | E-HOLD | UNCURED | D1 vs C3 is CHALLENGER LINK BROKEN, with the layered collision and FORCED line above. |
| 54541 | 42528 | sol | panel | S12 | E-COL | UNCURED | D5 vs C2 remains DEFENDER LINK BROKEN in the corrected P6 collision line above, whose WHY IT FAILS explicitly joins [L1] Matthew 1:25 with [L3] Matthew 1:18,23  |
| 54542 | 42528 | sol | panel | S13 | E-COL | UNCURED | D6 vs C1 remains DEFENDER LINK BROKEN in the corrected P8 collision line above, with every lower layer named by tag in WHY IT FAILS. |
| 54543 | 42528 | sol | panel | S14 | E-COL | UNCURED | FORCED: D6 vs C1 remains as corrected above, explicitly identifying [L1] Matthew 1:23 and [L3] Matthew 1:18,25 and Luke 1:27 in WHY IT FAILS. |
| 54547 | 42528 | sol | panel | S18 | E-HOLD | UNCURED | D4 vs C6 remains UNDERDETERMINED in the corrected P4 line above, expressly stating that the proven womb-conception witness leaves open the further causal exclus |
| 54548 | 42528 | sol | panel | S19 | E-HOLD | UNCURED | D5 vs C5 remains UNDERDETERMINED in the corrected P7 line above, expressly stating that the relationship descriptions leave open whether father-language indepen |

## Phase 2 on the stack

{"exit":0,"summary":{"controls":61,"controls_passed":61,"gates":29,"gates_passed":29},"sections_identical_to_phase2_rev2":{"A_assume_check":true,"B_eassume_sendbacks":true,"C_acx531Items":true,"D_segment_identity":true,"D_sendback_reader":true,"E_question_round":true,"F1_verse_lists":true}}

## Controls

| fix | control | pass | detail |
|---|---|---|---|
| A2 | N 54557 (42528 qwen4max S12 E-RES; same right grade, objection quotes "gives no house", which is only in the replaced line) is counted by the live code and NOT counted by the candidate (T3) | PASS | base counted: 54557 \| cand counted: none |
| A2 | N 53360 (42071 argon S19 E-KEY) is not counted, live and candidate; the candidate names why (T1: the second reading BROKEN contradicts the first reading STANDS) | PASS | cand tag: T1: FIRST READING NOT CONFIRMED |
| A2 | matrix agreement with @forensics-judges #26 (T1 = 20 rows, T2 = 8 named rows, T3 = 54557, 13 genuine) | PASS | {"T1_count":true,"T2_rows":true,"T3_rows":true,"genuine_rows":true,"genuine_diff":{"extra":[],"missing":[]}} \| T1 20 T2 52574,52722,53184,53192,53197,53198,53199,55133 T3 54557 genuine 52577,52578,52579,52720,52847,52848,53356,53358,53359,54055,54563,54564,54713 |
| A2 | main/child parity: child R2 Alt Reread Record gives the same rows and rr_dlu as main Alt Reread Record on every stored alternate execution | PASS | identical |
| A1 | every DISAGREE row finds its first-read line (`from`) in the stored send-back pass | PASS | all found |
| A2 | P genuine uncured deciding line still counts: E-KEY (from row 53360 with r1 = r2 = STANDS and the replaced keystone still BROKEN) | PASS | base dlu 1, cand 1, child 1 \| SECOND READING of the replaced line (pkgVP1; DECIDING LINE, pkgDLU, ASK 523: counted in drv_uncured unless the same item |
| A2 | P genuine uncured deciding line still counts: E-RES (same right grade; the objection quotes text that stood in the line first read) | PASS | base dlu 1, cand 1, child 1 \| SECOND READING of the replaced line (pkgVP1; DECIDING LINE, pkgDLU, ASK 523: counted in drv_uncured unless the same item |
| A2 | T2 on a record-only rule (E-HOLD changed to BROKEN, second reading still says right BROKEN on a new ground): labelled NOT COUNTED (T2), nothing counted, status unchanged | PASS | SECOND READING of the replaced line (pkgVP1; RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed; NOT COUNTED (T2: GROUND CHANGED BY THE REPLACEMENT)): ENFORCER DISAGREE (right:  |
| A2 | NULL: empty or null reason, to, from, right, rule and a missing ENFORCER line do not throw, and the count equals the live count (nothing to compare: live behaviour kept) | PASS | base ["S1","S3"] \| cand ["S1","S3"] |
| A2 | NULL: no second-reading line (NO VERDICT) is not counted and carries no NOT COUNTED tag | PASS | SECOND READING of the replaced line (pkgVP1; RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed): ENFORCER NO VERDICT: no ENFORCER line f |
| A2 | multi-call (JB/B length > 1): splitting the same items over two calls changes no row and no count (R1.2 T3, Z1.1 and R1.1 counted) | PASS | dlu one-call S19,S12 \| two-call S19,S12 |
| A2 | dlu523RR (LIB[3562]: the gate-time count and its rr_dlu_skipped double-count dedup) is byte-identical, base and candidate | PASS | text compare |
| A1 | Reread Build, Alt Reread Build, R2 Alt Reread Build: the request body (system and user prompt, model, max_tokens) is byte-identical live vs candidate | PASS | calls 1 |
| A1 | the candidate ids carry from = the first-read flagged line (live ids carry none), in all three copies | PASS | ["D6 vs C4 (Matthew 1:20): DEFENDER LINK BROKEN -- old","RESULT: CHALLENGER WINS -- old"] |
| A1 | multi-JB (two first calls with different POINTS AT ISSUE headers): the candidate prompt is the live prompt byte for byte (call 1's header still opens every reread call: that is the Phase 3B prompt item, not built here) | PASS | live and candidate both carry: call 1 header |
| A3 | pkgPTR is not in the package: LIB[2775] and LIB[2788] are byte-identical, base and candidate | PASS | text compare |
| A3 | evidence for declining pkgPTR: the specified test fires on a pointer the live cure reading CURED (52557, 41822 sol S9) and on a LINK STATE line in the clean run (54047, 42373 chatgpt S9), so applying it would regress | PASS | 11 fire(s) of 81: 52557 41822 sol S9 (CURED), 54047 42373 chatgpt S9 (null), 54537 42528 sol S8 (UNCURED), 54538 42528 sol S9 (UNCURED), 54539 42528 sol S10 (UNCURED), 54540 42528 sol S11 (UNCURED), 54541 42528 sol S12 (UNCURED), 54542 42528 sol S13 (UNCURED), 54543 42528 sol S14 (UNCURED), 54547 42 |
| A3 | the specified test, on synthetic lines, also rejects the LINK STATE form "D6: STANDS -- GROUND" (the form of 54047), which the engine's own reader (__RL) accepts | PASS | "RETRACTED: D1 vs C6"=true, "D3 vs C4 (Matthew 1:25): U"=true, "FORCED: D3 vs C4 -- MEANS "=true, "D3 vs C4 remains DEFENDER "=false, "D6: STANDS -- GROUND: [L1]"=false \| __RL form: LINK STATE |
| B1 | P OpenRouter 403 in error.code: live error/null, candidate refused/403 | PASS | live error/null \| cand refused/403 \| cand detail: status 403: Forbidden |
| B1 | P string code ETIMEDOUT is a timeout and no HTTP status: live error/null, candidate timeout/null | PASS | live error/null \| cand timeout/null \| cand detail: status ETIMEDOUT: socket hang up |
| B1 | N httpCode 429 unchanged: live error/429, candidate error/429 | PASS | live error/429 \| cand error/429 \| cand detail: status 429: rate limited |
| B1 | N status 401 unchanged (refused): live refused/401, candidate refused/401 | PASS | live refused/401 \| cand refused/401 \| cand detail: status 401: no auth |
| B1 | N message-only timeout unchanged: live timeout/null, candidate timeout/null | PASS | live timeout/null \| cand timeout/null \| cand detail: Request timed out |
| B1 | N string error unchanged: live error/null, candidate error/null | PASS | live error/null \| cand error/null \| cand detail: boom |
| B1 | N code 0 is not an HTTP status: live error/null, candidate error/null | PASS | live error/null \| cand error/null \| cand detail: x |
| B1 | NULL: no error object (empty reply, null reply): http_status null live and candidate (the empty-reply path of 43103 qwen4max is untouched) | PASS | null x3 |
| NEUTRAL | no drift-guard, corpus, conclusion or sight text in any Phase 3 edit (Rulings 382/383) | PASS | 0 hits |
| NEUTRAL | no Phase 3 edit names a side (DEFENDER/CHALLENGER) except inside the grade words of a collision line | PASS | scan |
