import json
P=[]
def add(part,old,new,why): P.append({"part":part,"old":old,"new":new,"why":why})
add("05.0",
 'never write that "virgin" is kept at the conception. On Matthew 1:20 or Luke 1:35, lay the womb/conception witnesses first',
 'never write that "virgin" is kept at the conception. When Genesis 24:43 or Genesis 24:16 is pressed for the sign\'s word, lay in the same answer the rows that name the damsel and tell what follows the well, each quoted whole: Genesis 24:15 and Genesis 24:45 (Rebekah came out, came forth), Genesis 24:67 (she became his wife), Genesis 25:21 and Romans 9:10 (she conceived); lay them in round 3 so they are available in your close, and keep them in your close. On Matthew 1:20 or Luke 1:35, lay the womb/conception witnesses first',
 "Repair 1a text in Init with Guards (live, word for word)")
add("05.0",
 '(including Luke 1:36-37)." (b) The defender\'s rules gain',
 '(including Luke 1:36-37). When a press turns on the order of events, quote every row of the order in the one answer, in the order the text tells them, before the [L4]. On Matthew 1:18 or Matthew 1:25 that is Matthew 1:18, Matthew 1:24 and Matthew 1:25 together. An answer on "of the Holy Ghost" or "of the Spirit" (Matthew 1:18, Matthew 1:20, John 3:6) carries both sides in the one answer: the spirit-side by its row, and the flesh by its row, "made of the seed of David according to the flesh" (Romans 1:3). Where you agree with a sense the opponent states, the same answer says what that sense leaves standing in your link, with its row." (b) The defender\'s rules gain',
 "Repairs 2a and 3a text in Init with Guards (live, word for word)")
add("05.0",
 "  - Size: the Init with Guards code 37,448 to 38,718 characters; text (a) is carried in every Oracle prompt, text (b) only in the Oracle's prompt as defender.",
 "  - Size: the Init with Guards code 37,448 to 38,718 characters; text (a) is carried in every Oracle prompt, text (b) only in the Oracle's prompt as defender. Revision 46 (Wall 14431, Repairs 1a, 2a and 3a) added to (a) the Genesis 24 sentence and the four sentences after \"Luke 1:36-37\": Init with Guards 42,190 to 43,217 characters.",
 "size and provenance pointer for the two text changes")
add("06.0",
 'so the close round needs no new verses." The last sentence was added in Revision 41 (Package 5, item 4e of Wall 14161).',
 'so the close round needs no new verses. COMPLETE CONTRASTS AND SERVED WITNESSES. Whenever a link or answer rests on a two-sided contrast or paired witness, state both halves completely here in Round 3 (never defer the paired half to Close), and lay every directly answering verse from your served sights now so it is available in Close." The sentence "Lay your full verse ..." was added in Revision 41 (Package 5, item 4e of Wall 14161); the COMPLETE CONTRASTS text in Revision 46 (Wall 14431, Repair 1a; D3 Build 29,815 to 30,112 characters).',
 "D3 Build Oracle text (live, word for word)")
add("06.0",
 'synthesize the rows already named in rounds 1 to 3 directly against the challenger\'s link-round reply." The last sentence was added in Revision 41 (Package 5, item 4e of Wall 14161), after run 45081\'s close repeated round 3 sentences.',
 'synthesize the rows already named in rounds 1 to 3 directly against the challenger\'s link-round reply. CLOSE COMPLETENESS AND DISCIPLINE. (1) Answer every challenger Round 3 link rebuttal in this close, even if the challenger omitted that link from its Round 2 premise list, and deploy every directly answering verse already named in rounds 1 to 3 from your served sights. (2) Keep all linked sequence or context verses together inside the same closing answer block rather than splitting paired verses across separate blocks." The sentence "Do not repeat ..." was added in Revision 41 (Package 5, item 4e of Wall 14161), after run 45081\'s close repeated round 3 sentences; the CLOSE COMPLETENESS text in Revision 46 (Wall 14431, Repairs 1a and 2a; D4 Build 56,514 to 56,962 characters with the Repair 1b list change, §11 ASK 628).',
 "D4 Build Oracle text (live, word for word; item 3 cut per Wall 14444 F2)")
add("06.0",
 "Setting `ply_resend: true` re-enables PLY-driven re-calls.\n- LAYER POINTS ALONE",
 "Setting `ply_resend: true` re-enables PLY-driven re-calls.\n- REQUIRED VERSES IN AN ANSWER BLOCK (Revision 46, Wall 14431 Repairs 2c and 3c; list only; `PLY.checkReq`, LIB 3909; `D3B Build` and `D4B Build`, Oracle debates only): `PLY.checkReq` reads each ANSWER block of the Oracle's round and lists a block whose heading verse a rule names when the block's lines that are not [L4] lines, and its quotations, lack a verse the rule requires. Rule 2c (`D4B Build`): a block headed Matthew 1:18 or Matthew 1:25 requires Matthew 1:18, Matthew 1:24 and Matthew 1:25. Rule 3c (`D3B Build` and `D4B Build`): a block headed Matthew 1:18, Matthew 1:20 or John 3:6 requires Romans 1:3. The items are stored as `req_list`, `req_list_count` and `req_bundles` on the item, on a pass and on a re-call; they re-call no round and are not put in the note (`PLY.noteReq` is not called), and the why carries \"Repair 2c/3c list-only telemetry (<n> item(s), resend=false)\" (\"Repair 3c\" on `D3B`) or, after another telemetry why, \"; Repair 2c/3c list-only (<n>)\". An ANSWER heading in the form \"ANSWER: In <ref>\" is read as an ANSWER heading (`PLY.HEAD`, LIB 3888; `PRESSL.answered`, LIB 3855), and `PLY.blocks` ends a block at a line that opens GAPS:, UNSUPPORTED-L4 PREMISES (with or without CHALLENGER'S) or \"- **D<n>.\" (LIB 3897). Status: live and UNEXERCISED until a run.\n- LAYER POINTS ALONE",
 "2c/3c list-only (Rev 46 v2), PLY.HEAD and PLY.blocks changes")
add("06.0",
 "Round 1 has no sheet of cited verses; the Oracle seat's round 1 gets the verses its served rows name.",
 "Round 1 has no sheet of cited verses; the Oracle seat's round 1 gets the verses its served rows name. When the defender is the Oracle and Genesis 24:16 or Genesis 24:43 is on the sheet planned at `C2B Extract` (the D3 sheet) or at `C3B Extract` and `C3G Extract` (the D4 sheet), that sheet also carries Genesis 24:15, Genesis 24:45 and Genesis 24:67 (Revision 46, Wall 14431 Repair 1a; `SHEET.req` and `SHEET.plan` with the `oracle` option, LIB 3623, 3624, 3630, 3670 and 3713).",
 "Genesis 24 verse sheet rows")
add("11.1",
 'On a re-call D4B\'s output carries press_open, and its why reads "<n> barred sentence(s); <n> layer point(s); <n> pressed verse(s) with no ANSWER line"; with no re-call the item carries no press_open.',
 'D4B\'s output carries press_open on a re-call and, since Revision 46, on a pass; on a re-call its why reads "<n> barred sentence(s); <n> layer point(s); <n> pressed verse(s) with no ANSWER line; <n> required-verse list item(s) (list-only); <n> pressed verse(s) short of their layers". Since Revision 46 (Wall 14431 Repair 1b; `PRESSL.r3Replies`, `pressedWithR3` and `openWithR3`, LIB 3856) the lists of D4 Build and D4B Build also take, for the Oracle defender, the verses of the challenger\'s round 3 replies: each verse on an [L1] or [L3] line under a Footing heading of that round, and each verse on an [L1] or [L3] line under a MEANS [CR3] line that the Oracle did not itself press in its round 3; references are compared with \"Psalm\" read as \"Psalms\". The D4B note reads \"under PRESSED WITH or link-round replies\"; the D4 Build sentence of item 2 still reads \"under PRESSED WITH\" over the longer list.',
 "Repair 1b press list; why string as live")
add("11.1",
 "It counts nothing, removes no seat and changes no grade (ruling 428). Status: still TRIAL; K-SU rows are shown by runs.",
 "Status: K-SU rows are shown by runs. Since Revision 46 (Wall 14431 Repair 2b) the item on a WHICH HOLDS line or a collision line graded LINK BROKEN is K-SU, LIVE (§9, LIVE AND TRIAL), and on a KEYSTONE, RESULT or ANSWER CHECK line it is K-SU-AC, TRIAL, which counts nothing, removes no seat and changes no grade (ruling 428); its AUDIT v35 mark names the rule and LIVE or \"TRIAL, list only\". On both passes of K-SU the sentence \"The answer [<round>] reads them together.\" names a round only when that round holds the other verse of the sentence by reference or by six running words (`mlsHasComp`, LIB 2277); otherwise the item reads \"Read with its full sentence in the KJV.\", and on the ASK 534 pass it is now raised when the rounds read together name the other verse though no one round holds it.",
 "K-SU LIVE / K-SU-AC TRIAL; mlsHasComp attribution")
add("09.0",
 '| K-SU | (TRIAL, list only, as K-ML) a FORCED line, or a line holding "LINK BROKEN",',
 '| K-SU | (LIVE; silence on it does not count, as K-ML) a FORCED line, or a line holding "LINK BROKEN",',
 "K-SU status")
add("09.0",
 "| the line graded on the whole sentence (naming the other verse or quoting six running words of it), or the line withdrawn |",
 "| the line graded on the whole sentence (naming the other verse or quoting six running words of it), or the line withdrawn |\n| K-SU-AC | (TRIAL, list only, as K-ML; Revision 46) the K-SU reading of a verse that a KEYSTONE, RESULT or ANSWER CHECK line names apart from its sentence (§11, ASK 534 rev 2); the same reading on a WHICH HOLDS line or a collision line graded LINK BROKEN is K-SU | as K-SU |\n| K-FCR3 | (TRIAL, list only; silence on it does not count, as K-ML; Revision 46, Wall 14431 item 3b) a FORCED line that quotes a side's round 3 ([CR3] or [DR3]) while that side's round 4 holds an ANSWER block on the line's GROUND verse, or on a verse its quotation names, whose ANSWER line names the same link (D<n> or C<n>, or LINK <n>); mark \"[AUDIT v49: FORCED QUOTES <round 3> WHILE <round 4> ANSWERS (K-FCR3; TRIAL, list only) -- <pair> -- <verse>]\" | the line graded from the round 4 answer (RESTATED:), or NOT HELD with why the round 3 words stand; either is recorded CURED |",
 "new rows K-SU-AC and K-FCR3")
add("09.0",
 "a retraction on a link that only K-ML, K-SU or K-RUD items name is recorded and not applied",
 "a retraction on a link that only K-ML, K-SU-AC, K-FCR3 or K-RUD items name is recorded and not applied (a K-SU item's retraction is applied since Revision 46)",
 "__mlsT LIB 1311 and __ap LIB 1212")
add("09.0",
 "Since Revision 45 (Trim D) K-W and K-CMT are TRIAL; the rules `ENF_STATUS` marks LIVE are K-B, K-C, K-CON, K-F, K-G1, K-G3, K-G4, K-G6, K-G7, K-G8, K-N, K-S, K-S3, K-SC and K-V,",
 "Since Revision 45 (Trim D) K-W and K-CMT are TRIAL; since Revision 46 K-SU is LIVE and K-SU-AC and K-FCR3 are TRIAL (LIB 514); the rules `ENF_STATUS` marks LIVE are K-B, K-C, K-CON, K-F, K-G1, K-G3, K-G4, K-G6, K-G7, K-G8, K-N, K-S, K-S3, K-SC, K-SU and K-V,",
 "ENF_STATUS LIB 514")
add("09.0",
 '"both agree", "disputed by neither", "charged by nobody", "the wording is uncontested" and like forms; the charge-words test still reads that line; Revision 44, BUG-45417-6);',
 '"both agree", "disputed by neither", "charged by nobody", "the wording is uncontested" and like forms; since Revision 46 (BUG-45606-4) also "neither charge disputes" or "contests", a line that ends "words and glosses are not" or "the lexical facts are not", a line that ends with its, their or the force or inference "is contested", and a line that quotes a side\'s "I grant" or "I agree" after "defense:" or "challenger:" and closes it with a round tag; the charge-words test still reads that line; Revision 44, BUG-45417-6);',
 "Build Save Body __scAgr")
add("09.0",
 "quotes of verses the run did not read, quotes that are not verse quotes and other versions named are listed only (NOT CHECKED)",
 "quotes of verses the run did not read, quotes that are not verse quotes and other versions named are listed only (NOT CHECKED); since Revision 46 (BUG-45606-4, LIB 2266) a quotation mark right after a reference that closes a quotation already open on the line, or is followed by \"--\" or \"fits\", opens no quote, and a quote that holds \" -- \", a label (WORD:, ANSWER:, MEANS:, MEETS:, FAILS:, RULE:, CLAIM:, APPLIED:) or \"fits [L<n>]\" is not read as a verse quote",
 "K-KJV kkjvPairs")
add("09.1",
 "Each quotation of 3 or more words in the enforcer's sentence must stand, piece by piece and in order, in a round, the judge's line, or a verse read this run;",
 "Each quotation of 3 or more words in the enforcer's sentence must stand, piece by piece and in order, in a round, the judge's line, a verse read this run, or, since Revision 46 (BUG-45606-1; `ECW.extractPI`, LIB 3496 and 3457), a POINTS AT ISSUE entry of the judges sent to the enforcer in that call: the lines under \"THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL\" in the call's request, or else its \"AT ISSUE:\" clauses, read from the reasoning string when the text is a JSON object;",
 "ECW AT ISSUE")
add("09.1",
 "(Revision 44, BUG-45417-3, LIB 1477; why: run 45417, minimax4 judgment 1336 and grok judgment 1337);",
 "(Revision 44, BUG-45417-3, LIB 1477; why: run 45417, minimax4 judgment 1336 and grok judgment 1337); a RULING card whose subject names `LINK <k>` or `(D<k>)` or `(C<k>)` is matched on link k before its Premise number, and a challenger card matches a collision line in either order, `D<i> vs C<j>` or `C<j> vs D<i>` (Revision 46, BUG-45606-2, LIB 1477; why: run 45606, qwen4max judgment 1338);",
 "pkgRCD 6.4e")
add("09.8",
 "    - Judge Contradiction Record now holds the other-side's-words test of the entry above (ASK 325 and ASK 590) as Close Enforcer Record holds it,",
 "    - Check C (Revision 46, BUG-45606-3, Wall 14431 Repair 4): after Checks A and B and before the two-check pairing, a CONFIRMED row becomes \"NOT CONFIRMED (already stated in R2/R3, not a closing reversal)\", with the note \"the CLOSING claim already stood in <round> (Check C)\", when its CLOSING quotation (the part after its last \"-- SUPPORTS:\", three words or more) already stands in the same side's round 2 or round 3, whole, or without its trailing verse references, or with its verse references taken out (each form six words and 20 characters or more). Lines of those rounds that quote the other side, or that open \"The challenger\" or \"The defender\" with writes, says, claims, argues or presses and a round tag, are not searched. Shown offline on the 135 stored rows: three rows drop (41510, 68021, 68045); 41736, 42071 and 45137 keep their confirmed rows.\n    - Judge Contradiction Record now holds the other-side's-words test of the entry above (ASK 325 and ASK 590) as Close Enforcer Record holds it,",
 "Check C")
add("09.8",
 "    - Why: cost. Trim B (no LLM call at the Close Enforcer) was not made, because the closing-contradiction breaks it would have stopped counting are found only by that call.\n    - Status: live and UNEXERCISED until a run.\n",
 "    - Why: cost. Trim B (no LLM call at the Close Enforcer) was not made, because the closing-contradiction breaks it would have stopped counting are found only by that call.\n    - Status: live and UNEXERCISED until a run.\n  - REVISION 46, THE FOUR ORACLE LOSS REPAIRS OF RUN 45606 AND BUGS 45606-1 TO 4 (Revision 46; Init with Guards, D3 Build, D4 Build, D3B Build, D4B Build, Build Save Body, Close Enforcer Record, Judge Contradiction Record and the Shared Library):\n    - Cause 1 (Repairs 1a and 1b): the Oracle's text on the Genesis 24 rows and the COMPLETE CONTRASTS and CLOSE COMPLETENESS texts (§5, THE ORACLE SEAT LAYS THE SERVED SIGHTS; §6, REPEATED-PRESS FRESHNESS and NO NEW VERSES IN CLOSE); the Genesis 24 verse sheet rows (§6, VERSE SHEET); the challenger's round 3 replies in the close press list (§11, ASK 628).\n    - Cause 2 (Repairs 2a, 2b and 2c): the order-of-events text (§5); K-SU LIVE on WHICH HOLDS and collision lines, K-SU-AC TRIAL (§9, LIVE AND TRIAL; §11, ASK 534 rev 2); rule 2c, list only (§6, REQUIRED VERSES IN AN ANSWER BLOCK).\n    - Cause 3 (Repairs 3a and 3c, item 3b): the both-sides text on \"of the Holy Ghost\" (§5); rule 3c, list only (§6); K-FCR3, TRIAL (§9).\n    - Cause 4 (Repair 4, BUG-45606-3): Check C (above).\n    - Bugs: BUG-45606-1 (§9, the CARRIED BY gate), BUG-45606-2 (§9, pkgRCD), BUG-45606-4 (§9, S-C and K-KJV).\n    - Scope: 9 engine nodes, 28 library lines, no connection change, the child unchanged. Library sha c107b164cf2883bf, 3,953 lines.\n    - Why: run 45606 (Wall 14431).\n    - Limits: rules 2c and 3c re-call no round; in the replay of the 125 stored Oracle rounds 3 and 4, 34 of 72 rule 3c items on Matthew 1:18 stood on answers with no Spirit argument (Wall 14447).\n    - Status: live and UNEXERCISED until a run.\n",
 "09.8 revision entry")
add("11.1",
 "(K-SU; Shared Library line 2277, both copies; TRIAL, list only)",
 "(K-SU and K-SU-AC; Shared Library line 2277, both copies)",
 "W3 F1: heading no longer TRIAL")
add("09.0",
 "SILENCE COUNTS: an item of any rule, TRIAL included,",
 "SILENCE COUNTS: an item of any rule except K-ML, K-SU, K-SU-AC, K-FCR3, K-RUD and K-GLS (`enfSilent`, LIB 517), TRIAL included,",
 "W3 F2: live enfSilent exclusions")
json.dump(P,open("fairjudge/w1/r46m/r46_upkeep_d2.json","w"),ensure_ascii=False,indent=1)
print(len(P))
