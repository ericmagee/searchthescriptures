# ASK 700, part 06.0 (Rounds), notes to draft 4

Draft: part_06.0_draft4.md, md5 521c37bc5498b9389a2b6026cb0a7282, 23,747 characters.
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

## Draft 2 against draft 1 (W4 Wall 13050)
- Q1 TRUE as drafted (Anthropic debater rounds have their own Call anthropic nodes and do not pass Normalize Direct Response): no change.
- Q2 FALSE as a list: the skip is in nine Builds; sentence now "the round re-call Builds (D2B to D4B, C1B to C4B, C3G and C4G Build) skip the continuation re-call".
- Q3 in part: D4 Build's own-record block reads D1, D2B and D3B Extract only; the C1B/C2B/C3B clause for D4 removed. C4 Build G1F and RW as drafted. W4's further fact (C4's own-record harvest reads D1, D2B, D3B and D4B Extract) is NOT added: it does not agree with the baseline sentence "the challenger's [DR1] to [DR3] from C1B Extract, C2B Extract and C3B Extract"; Q7.
- Q4 TRUE: no change.
- Q5: ASK 633 "Status: shown by runs"; ASK 337 stays UNEXERCISED (NOT CHECKED whether the ASSUMES lines came from the round 2 placeholder); pkgCPR stays unproven.
## Draft 3 against draft 2 (W1 Wall 13055, PASS WITH C1 TO C4 on draft 1)
- C1 (D2B in the re-call list): met in draft 2.
- C2 (pkgOWR sources): D4 clause met in draft 2; draft 3 adds C4 Build's own-record harvest (OGR.harvest reads D1, D2B, D3B and D4B Extract), as W4 13050 Q3 gives it, labels as the code writes them.
- C3 (ASK 633): "Status: shown by runs, in the form SENT BACK: <n> barred sentence(s); <m> layer point(s); whether the counts equal that round's B Build why is not checked." The old mark ("no line reading SENT BACK: 0 sentence(s)") named a form the code no longer writes: NOT KEPT.
- C4 (ASK 337): no text change; stays UNEXERCISED. W1's finding: the 22 E-ASSUME rows of run 43866 quote the Oracle's [CR3] ASSUMES lines (the defender's round 3, D3B); the challenger's [DR2] (C2 Build, where the placeholder lives) holds no ASSUMES line, so the placeholder path did not fire.
- Q6: W1 agreed NOT KEPT, source NOT FOUND (grade plan section 34), substance carried by the pkgCPR status line.
## Draft 4 against draft 3 (W4 Wall 13059, Error W4 on 13050 Q3)
- One replacement in the pkgOWR Sources parenthesis: the clause "the own-record harvest (OGR.harvest) reads D1, D2B, D3B and D4B Extract" is removed (false: that harvest feeds the opponent's grants block). The parenthesis now reads: D4 Build's own-record block reads D1, D2B and D3B Extract only; C4 Build's own-record block reads C1B, C2B and C3B Extract through RW, and its G1F reads D1 Extract and C3B Extract. The baseline sentence before it stands (TRUE, W4 13059).
