# Phase 3B — proposals that change text a model reads (NOT BUILT)

Nothing here is in `candidate/patch_phase3.json`. These items change the text a judge or the enforcer reads, so under §27 offline replay over stored rows cannot verify them. Each one needs the operator's approval and a §27 dry regrade on stored text before it can be built. All are symmetric, and none adds drift-guard, corpus or doctrinal text (Rulings 382/383).

| # | Item | Where | Source | Why it is not in 3A |
|---|---|---|---|---|
| 1 | Give each reread call its own POINTS AT ISSUE entries. Today call 1's header is reused in every reread call: `Reread Build` takes `RULES` from the first `Judge Enforcer Build` call. | `Reread Build`, `Alt Reread Build`, child `R2 Alt Reread Build` | forensics-code #27 A.1; forensics-judges #26 (hygiene: it does not explain the flips) | It changes the reread prompt. The 3A control "multi-JB" shows the candidate prompt is byte-identical to live, so the reuse remains. |
| 2 | Show the reread the first reading's defect reason. | Same three nodes (`text` / `HEAD`) | #27 A.2 | It changes the reread prompt. The `from` and `reason` metadata are carried in 3A, but they are not shown to the model. |
| 3 | Add the fact test (Commitment 8, already in `Panel Build`'s ANSWER CHECK) to RULE E-ANS. A DISAGREE on a MISSES that names a fact must quote the rows that give that fact. | `Judge Enforcer Build` RULE E-ANS (LIB[3192]) and its Alt / R2 Alt copies | forensics-judges #26 §3 (23 of 45 overturned Defender MISSES lines name a missing fact; 1 of 45 enforcer reasons engages it); #27 C.1 | It changes the enforcer prompt. |
| 4 | Take a second enforcer sample before sending an E-ANS MISSES-vs-MEETS item back, and send only when the two agree. | Judge Enforcer path (extra calls) | #26 §4; #27 C.2 | It needs new model calls and routing. Stability is not correctness, so it needs a dry regrade. |
| 5 | Cap reasoning for anthropic alternates (for example `reasoning: {effort:'medium'}` or a token cap) after the sonnet alternate used 64,000 / 58,162 reasoning tokens with `finish_reason length` on a 175k prompt (42528 rows 54606, 54719). | `__orc` LIB[3260] or `Alternate Build` LIB[3303] | #27 B.2 | It is an operator decision on the cap (ASK 385 reasoning guard). It changes judge requests and cannot be verified on stored rows. |
| 6 | E-COL counter-row weighing step | `Panel Build` / `Judge Enforcer Build` | #26 §3.2; #27 C.3 | Deferred by both specs, because the send-back loop already cures these where the reader works. |

Policy items, not code: the G3/G4/G5 alternate pool sizing is an operator roster decision (#26 §5, #27 B.3) to revisit after Phase 2 runs live. The decision on class-C non-compliance is to keep it record-only (#26 §2).
