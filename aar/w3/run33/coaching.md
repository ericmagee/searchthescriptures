# Run 33: engine text sent to the judges, read for coaching (operator order 14:48 CST 12-14, rulings row 854)

Operator, verbatim: "be sure  to check for AG coaching (which is the source of a lot of our issue) ... it replace clear concise RULES with coaching (padding) ... which caused confusion like in the pic.,.. when all it needed to write was: "L4 field length MAX is 130 char.""

Source: debate_checkpoints.checkpoint, run ODV1-mxnljbjg-d32h2xml, each seat's conversation_messages (the engine's user turns and the judge's replies). UNVERIFIED input for W1 and W4. The prompt constants in the engine repo are W4's to print.

## sol (panel_judgments[1]), messages 5 to 8, read whole

FACT 1. The K-L4LEN item sent to sol (message 5) reads, whole:
"K-L4LEN ([L4] line #1): K-L4LEN: [L4] inference is 246 chars (> 130 chars MAX). Keep your own [L1]-[L3] footing and trim ONLY [L4] to <= 130 characters while keeping the trimmed [L4] standing on at least two shown lower layers, with the link from each to the inference."
- This is the wording in the operator's picture. The rule is one clause ("> 130 chars MAX"); the rest is coaching.
- The item does not quote the flagged line. "[L4] line #1" is the only pointer; the judge must guess which of its lines the engine counted as 246 characters.

FACT 2. sol answered it in message 6 ("K-L4LEN -- CORRECTED: ... replace only the overlength inference with: [L4] "The defender derives exclusive maternal descent through its contested no-man conclusion, not the pedigree witnesses." This sentence is under 130 characters.").

FACT 3. The engine then sent (message 7): "FOLLOW-UP (FUM): The items below remained uncured in your cure reply. Provide a direct CURED answer or retract the flagged line." with the item "K-L4LEN ([L4] line #1): no written cure response for K-L4LEN ([L4] line #1)". sol had written one.

FACT 4. sol answered again in message 8 ("CURED -- K-L4LEN ([L4] line #1): Replace the flagged inference only ... -- [L4] "The defender's exclusive maternal descent borrows its disputed no-man conclusion rather than its pedigree witnesses." The replacement [L4] is 113 characters.").

FACT 5. The seat was removed: removed_reason "live cure item uncured [K-L4LEN]". sol had given CHALLENGER WINS (the Oracle). A seat that cured the item twice was evicted on it. (AG owns the K-L4LEN false positive at Walls 15696, 15697.)

COACHING AND PADDING in the fixed text around the items (messages 5 and 7; the same block is sent each time):
1. "a substantive [L4] position/inference sentence on [L1] (130 characters MAX -- one crisp sentence, NEVER a multi-sentence paragraph)". Rule: 130 characters MAX. Coaching: "substantive", "one crisp sentence, NEVER a multi-sentence paragraph".
2. The book's L4 sentences are sent twice in one message, in the head and again in the foot under "TRAINING-KNOWLEDGE BAN": "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. ... A tension between two texts is not harmonized; it is held."
3. The head is one unbroken paragraph that mixes four rules (count agreement, the witness definition, the four-layer proof, the L4 length) with a list in brackets of eleven line kinds. The length rule sits inside a parenthesis inside that paragraph.
4. The follow-up repeats the whole head and foot to carry one line.

Not coaching, but to note: the enforcer's own items carry a verdict word in the label, "ENFORCER (right: DOES NOT FOLLOW)" and "ENFORCER (right: UNDERDETERMINED)". Operator 20:24 CST 12-09: "that's the enforcer enforcing debate rules. Not tell a judge how to vote." For W1 and W4 to weigh.

## The other four seats: every short engine turn read whole (spark 5, 11; chatgpt 5, 9; opus 9, 13, 17; glm54 5, 9, 13). The long item lists (spark 7, 9; chatgpt 7; opus 5, 7, 11, 15; glm54 7, 11) are NOT READ.

A. ONE RULE, FIVE WORDINGS. The 130 limit reaches a judge in five different sentences in this one run:
1. Head of every send-back: "a substantive [L4] position/inference sentence on [L1] (130 characters MAX -- one crisp sentence, NEVER a multi-sentence paragraph)".
2. K-L4LEN item (sol, glm54): "[L4] inference is 307 chars (> 130 chars MAX). Keep your own [L1]-[L3] footing and trim ONLY [L4] to <= 130 characters while keeping the trimmed [L4] standing on at least two shown lower layers, with the link from each to the inference."
3. Retry item (opus 13; glm54 9, 13): "[L4] exceeds 130-character maximum (241 chars); tighten to one crisp sentence <= 130 chars".
4. Retry head (glm54 9): "For any item marked (KEEP format cap trim ONLY), KEEP your exact substantive grade ... unchanged and trim ONLY the mechanical cap ([L3] <= 6 distinct supporting KJV verses and/or [L4] <= 130 characters) -- do NOT flip your grade over a length or verse-count cap."
5. The operator's rule: "L4 field length MAX is 130 char." None of the four above is that sentence.

B. A LENGTH FAULT IS LABELLED AS A PROOF FAULT. glm54 message 9, item S4: "Send-Back KEEP rejected: kept judge line lacks substantive four-layer proof (E-4L): ENFORCER HELD (E-4L: lacks substantive [L1]+[L3]+[L4] from quoted record): [L4] exceeds 130-character maximum (131 chars)". The line was ONE character over. The judge is told three times in one item that its proof lacks substance, and only at the end that the fault is length. Same shape on S1 (133), S8 (136), S11 (133), S18 (132), and opus G1 (241).

C. A RULE THE JUDGE WAS NEVER GIVEN IN THE HEAD: "[L4] absent or under 6 words" (glm54 9: S3, S13, S14). The head says only "substantive". A six-word floor is enforced and not stated as a rule.

D. UNDEFINED WORDS USED AS FAULTS: "[L4] jumps to a verdict without stating a substantive reasoning step from the quoted layer words (N1)" (opus 9: S2, S3, S14); "[L4] restates the evidentiary bar rather than proving a substantive inference from the layers" (glm54 13: G1). "Substantive" is the test and has no stated measure. (AG Wall 15696 A5 owns the N1 quote-strip false positive on opus.)

E. EXAMPLE PHRASES HANDED TO THE JUDGE: "the line does not state what the record leaves open (for example: "the record leaves open whether ...", "both readings agree with ...")" (spark 11, chatgpt 9, glm54 9 twice). The stored judgments then carry that phrase: glm54's seven collision lines each end "the record leaves open whether ..." or "the record leaves ... open". The engine supplied the words of an UNDERDETERMINED ground; a judge can clear the item by copying them. For W1 and W4: this is coaching that bears on the verdict, not only on form.

F. RETRY HEAD IS ONE 70-WORD SENTENCE of instruction for a one-line fault: "MECHANICAL FORMAT RETRY (GATE): Your previous GATE reply had deterministic validator format error(s) on the item(s) listed below. Keep your own substantive verdict and position unchanged; fix ONLY the mechanical format/layer error reported verbatim below and resend ONLY those GATE: <id> line(s) in exact GATE: <id> || KEEP | CHANGE TO: <line> || <reason> format (all other passing items are already preserved)." Then a second form of the training ban: "Suspend all outside training knowledge; cite ONLY 1611 KJV verses and exact words placed in the debate record." (the send-back foot says it a different way).

G. ITEMS THAT POINT AT NOTHING: K-L4LEN gives "[L4] line #1" and no quote (sol, glm54). opus 9: "S10: SEND-BACK KEEP rejected on E-LAY (routed to Gate E-LAY)" for S10 to S13, with no fault stated at all.

H. THE COST IN THIS RUN, from the stored fields: sol removed on K-L4LEN after curing it twice (CHALLENGER WINS lost); glm54 removed "gate uncured (E-APPLY S12, S13; E-4L)" where G2 to G4 are length faults (CHALLENGER WINS lost); opus sent three retries (9, 13, 17), one for length. Two of the two seats that gave the Oracle the win were removed on these items.

CHARACTER COUNTS (python len, run 14:5x CST): the enforcer's own [L4] lines in sol's and chatgpt's items are 128, 130, 122; sol's two cured lines are 116 each (sol wrote "113").
