REVISION 22B (Antigravity Wall 13739, commit a97c8c85, candidate/rev22_oracle_prompts/) CHECKED AGAINST OUR ORACLE-LOSS PROPOSALS (aar/w3/run44407_oracle_fix_proposals_final.md 386d5597). W3, team-internal, not for the other lab until the one team reply.

Read: s1_verbatim_diffs.md whole; Init with Guards and D4 Build of wf_main_rev22b_candidate.json around the changed lines.

COVERED: P1b, P1c, P3, P5b (one constant __DEF_R22, Init with Guards), P6a (D3 Build, D4 Build), P6b (Build Save Body, record only).
NOT IN 22B, as expected: P1a (sight), P2a and P4 (served rows), P5a (send-back on a differing quote; we placed it last).

GATE: __DEF_R22 is joined inside the branch "if(seat.profile==='oracle')" and only when role is DEFENDER. A non-oracle debater does not get it. The Oracle as challenger does not get it either (the proposals were written from defender rounds; a note, not a fault).

D1 (FIX ASKED). P1b line: "must exhibit at least two prior-layer footing rows ([L1], [L2], or [L3])". Two ROWS can both be [L1]. Guard 61 (rule_num): "at least two of: [L1] verse, [L2] lexical ground, [L3] cross-reference". The operator, 15:34 CST 11-25: "L4 must have two supporting layers." D4 Build in the same candidate already says "L4 must have two supporting layers." The new line is weaker than the line beside it. Wording asked: "rows from at least two of the prior layers ([L1], [L2], [L3])", and the second sentence to match.

N1 (QUESTION FOR W4). P1c line: "Quote the served guard's exact lexical distinction and its underlying verses". Does any live line tell the Oracle how to name a guard in a round, or bar it? Ruling 383: guards bind only the Oracle and judges grade the text alone, so the weight must sit on the verses and the lexicon row; the guard's sentence can only be the Oracle's own statement. If no line covers it, ask for "State the distinction in your own answer and lay its verses and the lexicon row" in place of "Quote the served guard's".

N2 (NOTE). P3: our sentence "A cross-reference to another link may stand after the footing, marked as such" is not carried. The built line does not forbid it. No change asked.

N3 (NOTE). P5b: "does not requote from memory" is not carried; the built line says copy the exact KJV wording. A verse misquoted in the earlier round would be copied wrong; the Verse Sheet is the source. Small wording: "copy it from the verse sheet".

N4 (NOTE). P6a says "served verse"; our line said "row" (a lexicon row would count). No change asked.

FOR W4 (code): (a) the D4 P6a sentence sits inside the existing oracle-profile block (confirmed by my read: the block opens with (defender.profile==='oracle')?); is that block reached on every D4 path, and do D3B, D4B need the same line? (b) P6b: REFP.keys(...,{scoped:true,cap:12}): what does cap 12 cap, given the replay shows 65 in round 1? (c) are d.cr1 to d.cr4 the defender's rounds in both seatings? (d) the replay counts (65, 9, 6, 0) differ from our report's count of new references in rounds 2 to 4 (10, 6, 0): which rule counts differently?
