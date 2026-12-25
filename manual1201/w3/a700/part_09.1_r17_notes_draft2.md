# Part 09.1, revision for Revision 17: notes to draft 2

Draft: part_09.1_r17_draft2.md, 68 lines, 58,738 characters, md5 598ca86e26ef569d7f0a874fbff34ad7. Stored form (one leading line break, no trailing one): 58,739, md5 256f37dee430f1e7f7c81ae33c516856.
Base: draft 1 (d4d14a9d, 57,213). Built by build_09.1_r17_draft2.py: nine asserted single replacements on lines 44, 45, 46 and 53 of draft 1. No other line differs from draft 1. The notes to draft 1 (b7e100d2) still describe R1 to R6.
Source: W4's code check Wall 13240, accepted by W1 in Wall 13241; statuses from W1's Wall 13237 and 13239.

## A. Changes

D1 (W4-1), line 44. "a KEEP may be followed by its reason" is replaced: the word TO may be left out ("CHANGE <line>", "CHANGE: <line>"), at the send-back, at the gate and in the dash form; in the || form a reason after KEEP is read only from a third || field.
D2 (W4-4), line 44. Send Back Build no longer "the same way": it parses the trimmed text as JSON, no code fence stripped, no cut on a parse failure; reasoning, then reason, then answer; else plain text.
D3 (W4-5), line 44. The pointer sentence is now send-back only and carries the live list of LIB 2773.
D4 (W1 13237), line 44. Status sentence added: RESULT DIFFERS raised from a send-back change shown by a run; the no-change trigger, the ENGINE RECORD ONLY lines and "(tie rule)" live and UNEXERCISED.
D5 (W4-7), line 44. Two sentences added: the bracket round sets the side; the two tests for "presses that verse".
D6 (W4-8), line 45. "on the same side or not" and "(not Late Gate Build)" added to the note's condition.
D7 (W4-9), line 46. The KEEP record quote now ends "(ruling 428, WALL-13194)". Status replaced: the gate KEEP shown by a run (three times, W1 13239), with the seat removed for another uncured item after it; the late-gate KEEP and the shift rule live and UNEXERCISED.
D8 (W4-10), line 53. "left uncured at the send-back" is narrowed to the AUDIT v48 tag or a non-CHANGE answer.

## B. For W4 (TRUE, FALSE with the live words, or NOT CHECKED)

B1. D3: is the word between "replacement" and "line" optional (so "the replacement line above" matches), and do "above" and "below" both follow each of specified, set out, stated, written, shown, corrected?
B2. D2: "a text that does not parse is read as plain text" stands for the __tx reading. Right?
B3. D1: the "SENDBACK Sn: KEEP|KEPT|CHANGE|CHANGED -- why" line (pkgSBC, LIB 2773) is not named in this part. Should it be?

## C. For W1

C1. D7 status: W1 13237 did not rule on the shift rule. I wrote it live and UNEXERCISED. Confirm or correct.
C2. D7 quotes "WALL-13194" because the live record string holds it. It is a quotation of the engine's words, not provenance of the manual.
C3. Kind 4 (line 53) and the Gate Build note (line 45) keep "live and UNEXERCISED" or the line's existing status words. W4's run report may change that: W4-f of Wall 13243 asks what the two E-SCK send-backs of run 44109 were.

## D. Not checked

N1 of draft 1 (the "CHANGE:" reader against the Send Back prompt lines) and the G1 remainder: W4 NOT CHECKED in 13240. They are outside the nine changes.
