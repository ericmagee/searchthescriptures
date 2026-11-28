# Package B (PHASE3B-PROMPTS: 1A + 1B + Bidirectional 1C) Offline Replay Report

> [!IMPORTANT]
> Model-facing prompt and second-sample edits: **REQUIRES §27 DRY REGRADE BEFORE LIVE DEPLOYMENT** and marked **LIVE AND UNEXERCISED**.

**Controls: 9/9 passed; Gates: 7/7 held.**

Base: `wf_main_phase4_eff_candidate.json` (`4c0bdef96616288b`), child `wf_child_phase4_eff_candidate.json` (`21bc7010140e22aa`).
Candidate: `wf_main_phase4_3b_candidate.json` (`6a04407bd38c751f`), child `wf_child_phase4_3b_candidate.json` (`88f8ca0c61f1facb`).

## 1. Gates

| gate | held | detail |
|---|---|---|
| 1. Candidate stacked cleanly on Package A (PHASE4-EFFICIENCY: /*MIDX*//*LIDX*/ + 2B stubs) and unpacks V1..V5/V1b ok:true on main & child | YES | {"main":{"V1_roundtrip_bytes_identical":true,"V1b_idx_matches_exact_offsets":true,"V2_header_sha_matches":true,"V2b_header_linecount_matches":true,"V3_all_map_entries_rebuild_to_n":true,"V4a_all_map_sources_compile":true,"V4b_all_code_nodes_compile":true,"V5_all_stubs_rebuild":true},"child":{"V4b_al |
| 1. Only target nodes changed (main: Shared Library + 2 Resend Builds; child: R2 Alt Resend Build) and zero new nodes added | YES | mainChanged=["Shared Library","Judge Enforcer Resend Build","Alt Judge Enforcer Resend Build"] childChanged=["R2 Alt Judge Enforcer Resend Build"] |
| 1. ASK 445 revert restores 100% byte-identical workflow objects (jsCode AND connections) for BOTH main and child back to Package A | YES | {"main":{"ok":true,"nodes":3,"conns":2},"child":{"ok":true,"nodes":1,"conns":1}} |
| 1. headerParameters preserved (61/61 main, child unchanged), zero reasoning/param edits, zero DG/corpus/doctrine (Rulings 382/383) | YES | mainHdr=61 guardHits=0 otherParamDiff=false |
| 1. Child Library Check (ASK 422a) reports same:true against candidate Shared Library SHAs | YES | {"engine":"79bfc276fca02551","child":"79bfc276fca02551","engine_map":"5e2da81c9097eebd","child_map":"5e2da81c9097eebd","same":true} |
| 1C. Wiring (Retry Needed?[1] -> Resend Build), ASK 456 Read-Line Gate, & ASK 516b Resend Call jsonBody valid across panel, Alt, and child R2 Alt | YES | {"main":["Judge Enforcer Resend Build"],"alt":["Alt Judge Enforcer Resend Build"],"r2":["R2 Alt Judge Enforcer Resend Build"],"ask456":true,"rx516b":true} |
| 5. Phase 2 replay exits 0 with 61/61 controls, 29/29 gates, identical sections to graded PHASE2-CANDIDATE rev 2 | YES | {"exit":0,"summary":{"controls":61,"controls_passed":61,"gates":29,"gates_passed":29},"p2Same":true} |

## 2. Bidirectional `1C` (`pkgES2`) Stored 5-Run Audit (`101` `E-ANS` `DISAGREE`s)

| run | db_disagree | s2_triggered | MEETS->MISSES | MISSES/FAILS->MEETS | unique_blocks | s2_calls | s2_chars | clean |
|---|---|---|---|---|---|---|---|---|
| ODV1-43103-gkg7el4e | 12 | 12 | 10 | 2 | 8 | 1 | 15674 | true |
| ODV1-42528-dqwbcshc | 21 | 21 | 6 | 15 | 20 | 1 | 15523 | true |
| ODV1-42373-tg0w4edj | 19 | 19 | 11 | 8 | 13 | 1 | 24813 | true |
| ODV1-42071-uclot7fi | 22 | 22 | 4 | 18 | 12 | 1 | 27419 | true |
| ODV1-41822-nnfywk74 | 27 | 27 | 20 | 7 | 11 | 2 | 47743 | true |

## 3. Controls

| item | control | pass | detail |
|---|---|---|---|
| 1A | P RULE E-ANS Commitment 8 sentence (+458 chars) & ESR_BASE=9292 present identically in all 3 Enforcer Build MAP entries, symmetric across Defender/Challenger, exact +458 delta | PASS | 458B, 458B, 458B |
| 1A | P Runtime 42373 parity + Alt/R2 Alt execution + empty skip: +458 chars RULE E-ANS only, identical batching/ids/rounds516, empty->je_skip:true | PASS | panelCalls=5 altLen=57521 r2Len=57521 |
| 1B | P Reread Build prompt hygiene across ALL 3 paths (strip JB[0] POINTS, attach per-call matched deduped POINTS, show THE FIRST READING, HEAD cure wording, null/zero-POINTS safe, ASK 516b intact) | PASS | Panel:split(true,true),dedup(true),noPi(true) \| Alt:split(true,true),dedup(true),noPi(true) \| R2Alt:split(true,true),dedup(true),noPi(true) |
| 1C | P 5-run bidirectional E-ANS audit matches #44 exactly (101 DISAGREEs = 51 MEETS->MISSES + 50 MISSES/FAILS->MEETS; 0 decoys/non-E-ANS triggered; ASK 516b valid) | PASS | {"eans_disagree_db":101,"s2_triggered":101,"meets_to_misses":51,"misses_fails_to_meets":50,"unique_blocks":64,"s2_calls":6,"s2_chars":131172} |
| 1C | P 3-way end-to-end bidirectional pkgES2 state machine (skip, confirm MEETS<->MISSES, hold MEETS<->MISSES -> 0 send-backs/RECORD-ONLY, retry-coexistence, 4 fail-safes) across panel, Alt, R2 Alt | PASS | panel(skip=true,conf=true,hold=true,retryCo=true,failSafe=true) \| alt(skip=true,conf=true,hold=true,retryCo=true,failSafe=true) \| r2(skip=true,conf=true,hold=true,retryCo=true,failSafe=true) |
| 1C | P pkgEAW early hold respected without double-hold AND Reread Record T1 reads (right: ...) cleanly through pkgES2 confirm tag | PASS | {"eawPreserved":true,"t1Caught":true} |
| 1C | P multi-batch s2_calls>=3 (partial batch-1 timeout fallback + batch-2 bare fanout __eplOK + batch-3 seat-order __sk parse) | PASS | {"rsCalls":3,"es2":{"calls":3,"asked":4,"confirmed":2,"held":1,"fallback":1,"errors":["s2 call 1: no reply (timeout on s2 batch 1)"]}} |
| 2C-NR | P Assume Check Build zero-diff across all 5 stored runs (base Package A == cand Package B) | PASS | runs=5 |
| 2B-NR | P Reread Record across all 101 stored E-REREAD rows produces byte-identical T1/T2/T3/cure output (Package A == Package B) | PASS | rows=101 |
