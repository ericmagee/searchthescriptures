# Part 09.1, revision for Revision 17: notes to draft 1

Draft: part_09.1_r17_draft1.md, 68 lines, 57,213 characters, md5 d4d14a9df64a0ad1ed4dd081d0b3e4c3. Stored form (one leading line break, no trailing one): 57,214, md5 5ef94c3f693c404332a7c42af5d1ef81.
Base: live part 09.1 version 414, md5 e66debd9, 52,197 (= part_09.1_draft3.md 5bf2935b, 52,196, after the leading line break).
Built by build_09.1_r17_draft1.py: each change is an asserted single replacement on a numbered line of the base, plus two inserted lines. No other line differs from version 414.
Source of every changed sentence: the Revision 17 library as live (main 5ad08982), read at the candidate commit a1a684a5 (candidate/rev17_stacked/, patch of 57 operations; library lines 0-based as in W4's map manual1201/w4/rev17_lib_diff_map.txt). I read the operations as a word-level diff, not the running engine. Every sentence below is therefore for W4's code check.

## A. Changes (line numbers are lines of the base file)

R1. Line 12 (E-KSC). The sentence "A premise entry never counts" is replaced: a counted premise entry now counts link n when the premise's link is n, by the count line itself or else by the [DR2] list of UNSUPPORTED-[L4] PREMISES; the item and its cure name "LINK n" or "Premise p (LINK n)". Source: LIB 2041 (counts), with 2768, 2773, 2776 (Send Back Record).
R2. Line 37 (GROUND). The derived RESULT line is taken out of the sentence: the send-back apply derives a KEYSTONE line only and writes no RESULT line of its own. Source: LIB 1493, 1494, 1496 (__rsShift removed; 627 characters cut to 59).
R3. Line 44 (answer forms and RESULT), six replacements:
  (a) a colon may follow KEEP; the colon after CHANGE TO may be left out; a KEEP may carry its reason. Source: LIB 312, 313, 1531, 2770 to 2773, 2845.
  (b) dash-form KEEP and dash-form RETRACTED with a reason are read; JSON replies are read from reasoning, then reason, then answer; a CHANGE TO that only points to a line takes the reply's one matching line. Source: LIB 1754, 1756 (gdsDash2024), 1757, 1759, 1760 (gateRead2024), 2514, 2906, 2907, 2773.
  (c) a RESULT change that cannot be read is an ENGINE RECORD ONLY audit line, not sent back, not counted; the apply writes no RESULT line; every gated seat's written RESULT is compared with the derived one and RESULT DIFFERS raised when they differ; counting unchanged. Source: LIB 1478, 1493 to 1501, 1748, 1824, 1825.
  (d) "forced line" or "replacement forced line" after the pair is read with a RETRACTED change. Source: LIB 1424, 1426.
  (e) pkgPS: a premise is also taken as named when the same reply turns the ANSWER CHECK of its verse to MEETS and the count line moves it from COUNTED to SPARED. Source: LIB 1438 (255 to 1,375 characters).
R4. Line 45 (gate). The parenthesis on the mid-gate re-check against the accumulated gate map is removed (the code it described is gone, LIB 1493 to 1496). The Gate Build note on an E-GATE M item beside a NOT APPLIED premise-scope item is added, quoted. Source: LIB 2398.
R5. New line after 45, "RESULT DIFFERS AT THE GATE": one RESULT DIFFERS item per seat; a KEEP cures it, with the recorded reason; the sentence shown to the judge in Gate Build and Late Gate Build; a KEEP cures no other gate item by this rule; a newly raised RESULT DIFFERS goes to the late gate; the shift rule. Source: LIB 1824, 1825, 1833, 1837, 2396, 3482, 3486.
R6. Line 48: "Three kinds" becomes "Four kinds". New line after 51: kind 4, KEYSTONE CONSISTENCY (key SCK KSC Dn), with the item text and the rule that it is not raised for a seat whose E-KSC item was left uncured at the send-back. Line 53: "kinds 1 and 3" becomes "kinds 1, 3 and 4". Source: LIB 3858 (SCK624, 4,620 to 9,035 characters), 3947, 3950.

## B. For W4 (code check; answer TRUE, FALSE with the live words, or NOT CHECKED)

W4-1. R3(a): do the live readers accept "KEEP:" and "CHANGE TO" with no colon, at the send-back and at the gate alike? May the words CHANGE TO themselves be left out in any form other than bare "|| RETRACTED:"?
W4-2. R2: does the derived KEYSTONE line still end with " -- GROUND: ..." after Revision 17, and is it true that no code path of sbApply2024 now writes a RESULT line?
W4-3. R1: how does a premise get its link from the count line itself, and is the fallback the challenger's [DR2] list exactly as written? Does the cure text name "Premise p (LINK n)"?
W4-4. R3(b): does a dash-form KEEP carry a FORM NOTE, as the draft says of "each answer so read"? Is the JSON reading the same at Send Back Record, the gate reader and Send Back Build?
W4-5. R3(b): the pointer phrases in the draft are four examples. Are they the live list, or is the live list longer?
W4-6. R3(c): the two quoted record strings and the audit line form `[AUDIT v37: ENGINE RECORD ONLY -- SEAT: <seat> ...; not sent back, not counted.]`: exact?
W4-7. R3(e): is "named" in pkgPS as the draft states it (same reply; E-ANS change, or a gate change on an E-GATE item whose ANSWER CHECK read MISSES or FAILS; premise presses that verse; COUNTED to SPARED)?
W4-8. R4: the Gate Build note is quoted from the patch. Exact in the live node text, and under exactly that condition?
W4-9. R5: the KEEP record string, the prompt sentence, and the shift rule wording (LIB 1824, 1825, 1837): exact? Is "A KEEP cures no other gate item by this rule" true?
W4-10. R6: the kind 4 item text, the ", the last declared link" condition, and the no-double-count rule: exact? Does kind 4 run at both the gate and the late gate?
W4-11. Line 53 as changed: is kind 4 in the same class as kinds 1 and 3 there?

## C. For W1 (status and grade)

C1. Every new sentence carries "Status: live and UNEXERCISED until a run." where it stands as its own entry (R5, R6). The sentences folded into lines 12, 37, 44, 45 sit under those lines' existing status words. If run 44109 exercises any of them, the status changes before a card.
C2. No provenance, date, revision number or operator name is in the body. "ruling 428" in R5 is a rule reference of the kind the part already carries.
C3. The prompt sentence in R5 is the wording of Wall 13189 to 13194 (M1).

## D. Not checked

N1. The Send Back prompt lines against the "CHANGE:" reader (W4: NOT CHECKED on Revision 16; unchanged here).
N2. F1 to F6 and G1 of part_09.1_notes_draft3.md are carried. G1 (line 44) is met in part by R3; W4 to say whether any of it remains.
N3. Nothing in this draft is shown by a run.

## E. Revision 17 lines outside this part (a home part is owed later)

LIB 458, 459 (K-UNX head reading); 890 (count STOP words FOOTING, RULING, FLOATING L4); 1500, 1501 (audit line); 1641, 2471 (merge matches gate rows by "(E-APPLY sid)"); 2906, 2907 (Send Back Build JSON reading; gatePromptText2024); 3497 (pkgLAY wording "is missing required layer(s):"); 3882 (Panel Tokens roll-up); 689, 695, 701 (cure readers call cureUnwrap first: part 09.0 revision, next).
