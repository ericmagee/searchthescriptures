# ASK 700, part 06.0 (Rounds), notes to draft 1

Draft: part_06.0_draft1.md, md5 862321c0548702a2ae581710ca3149b9, 23,824 characters.
Sources: baseline version 324 (25,689 file bytes); live version 387, md5 be1950a629241d13ec6b693af57ced22 (16,463 file bytes); handoff md5 ce741017a57d595527aa8ed4490680e1 (26,004 file bytes).
Measured: the handoff is the baseline word for word, plus two additions (a "live Rev 15" clause in BARRED MOVES; node sources in pkgOWR). The draft starts from the handoff, restores the live text that Wall 12919 item 3 lists as dropped, and applies W1's rule of Wall 13029 (proof status kept; measurements and run history not kept).

## Restored from live (Wall 12919 item 3)
1. EXTRACT: the live line whole (the truncated-round skip in the B Builds, C3G Build and C4G Build; the Normalize Direct Response sentence). The family list in that sentence is replaced by "A reply that comes through ODV1 Direct LLM Call" (the live list of six is not checked against nine families; Q1).
2. D3B Build and D4B Build PLY RESEND GATE (ASK 654): the live line whole.
3. SYNTHESIS GUARD-BIND CHECK (S-D in Build Save Body): the live line whole, as the last rule.
4. BARRED MOVES: the handoff clause "in live Rev 15 <round>B Build skips re-calling an already [TRUNCATED: round" becomes "a round already cut at the token limit is not sent back: EXTRACT, below" (no revision name in the body; one home for the rule).

## Changed against the handoff (same facts, history taken out)
5. ASK 333: "no longer reads ... It reads" becomes "reads"; "(+151 characters); no checker reads the old words. Why: in runs 37372 and 37510 ..." removed.
6. ASK 334: the "Why the line break" line is restated as the mechanic without the runs; Size line removed; of the Limits line only "asks for the line break and cannot force it" is kept (the s223 / s225 placeholder history removed).
7. ASK 337: restated as what the placeholder now reads and where the phrase stays; character counts removed; status line kept ("live and UNEXERCISED until a run"; Q5).
8. ASK 347: "(+485 characters)", "(+81 characters)" removed; the Why line restated as the mechanic without runs 37281 to 37719; "No code change ..." removed; Success measure kept.
9. pkgBMH: Size sentence removed. ASK 633: the Why sentence removed; "The line is a record alone"; Limits and Status restated as of now (Q5).
10. pkgGAV, pkgSGJ, pkgBRS, pkgOWR (two places): Sizes removed. pkgBRF rev 5: "(a planted case: 435 to 1,179 characters). Not seen in a stored debate." removed.
11. pkgCPR: the baseline states its text and limits twice (a "Text:" block and four later lines). Merged into one: where the text is appended, the text, the literal and resend sentence, Limits, Status "unproven" with the proof rule. Removed: Purpose line, Sizes (twice), "The code total of s139 is 2,928,162", and "The first-run check is in the grade plan (section 34)" (Q6).
12. Heading "RULES WRITTEN AFTER s82 ..." becomes the heading used in part 04.0.

## Live (v387) wording NOT KEPT
The live part is a compression of the baseline; where both state a rule, the baseline (handoff) sentence is used. Live "THE ORACLE SEAT MAY CHARGE ..." merged ASK 334 and 337 in one bullet: the two baseline entries are used. Live pkgOWR header "C4 Build from C1B/C2B/D3B Extract": not used; see Q3.

## Questions for W4 (TRUE, or the live fact)
Q1. Which replies reach a round Extract already normalized by Normalize Direct Response: every family but anthropic and openrouter (which the Main debater switch sends to HTTP nodes), or others?
Q2. EXTRACT: the B Builds (C1B to C4B, D2B to D4B), C3G Build and C4G Build skip the re-call when the first-pass round carries "[TRUNCATED:". TRUE for each node named? (D2B is not named in the live sentence: "D3B Build and the sibling *B Build nodes C1B-C4B".)
Q3. pkgOWR sources as the handoff added them: D4 Build OWR reads D1 Extract, D2B Extract, D3B Extract for CR1..CR3 and C1B/C2B/C3B for GR1..GR3; C4 Build G1F reads D1 Extract and C3B Extract, and RW reads C1B, C2B and C3B Extract.
Q4. PLY RESEND GATE and S-D lines as live has them: TRUE on 1bf4ef91?
Q5 (W4 or W1). Status today of: ASK 337 placeholder (UNEXERCISED?), ASK 633 re-call line (shown by a run since?), pkgCPR (unproven?).
## Question for W1
Q6. "The first-run check is in the grade plan (section 34)": NOT KEPT as in part 04.0 (pointer to a text not located), substance carried by the Status line. Agreed?
