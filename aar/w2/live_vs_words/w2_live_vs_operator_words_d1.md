# Live changes compared with the operator's exact words, W2 (seat 32), draft 1

Order: operator, 14:31 CST 2026-12-24, through the coordinator. Items: section L of the coordinator's note.
Live code read: aa997d7e1. His words: read from the rulings table and project memory, word for word.
Reading only. No paid call, no change to live. W3's file was not opened before this one was filed.
Limits: no seat reads the switch settings; ON and OFF stand on W1's, AG's and the coordinator's posts. "No words found" means not found in the rulings table (rows of seats 33, 34, 36 for 12-16 to 12-24), the project memory files and the coordinator's stored note. I did not read the list of cards in the project chat.
Built by me: only the unfinished sheet (item 21). AG built all the others.

## A. DOES NOT MATCH, OR NOT IN FULL (5)

1. AUTOMATIC CONCEDE ON A KEYSTONE (a09c258b0). NOT IN FULL.
   His words: "automatical concede is still what the fuck i ordered" (05:44 CST 12-23); "the automatic concede is the whole point" (07:51 CST 12-23).
   Live text shown to the judges: "A side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it."
   Live code: the concede is entered only when two readings of Terra 6.1 both find that the line grants a row of the other side's keystone AND tie it to a fact on a named person's house, tribe or line that no quoted row states. A side with no such fact is never asked the question. The readers also answer "does this line speak against the keystone", but the code does not use that answer. The older path, which entered on that answer from both dashboard readers, does not run while this one is ON.
   So: automatic for one kind of concede, not for a side's plain words against its own keystone. There it is left to each judge.
   What does match: the judge must write AGREE or OVERRIDE with layers, and with no valid answer the concede stands (his 15:30 CST 12-22 words, "they would need to write a written statement to override it or agree with it").
   Solution to weigh: count for free, on the stored replies, how often both readings answered YES to the unused question, by side and by run. Then the team decides on entering on it.

2. JUDGES' LAYERS ON EVERY DECISION (2a06a400b). NOT IN FULL.
   His words: "Layers should be pushed everywhere a judge, enforcer or Dashboard admin makes a decision" (10:41 CST 12-23); "layers show intent and forces correction" (22:08 CST 12-23); card of 22:36 CST 12-23: "Judge again, then do not count it".
   Live: every decision is asked for with layers, and missing ones are sent back once. After that the grade still counts, because the switch for the consequence he chose is OFF.
   Solution: already built. The spare judge fix (e6b6c8647, passed by W4) goes live first, then the test of that switch.

3. LAYERS FOR THE ENFORCERS AND DASHBOARD READERS (b6bb9430f), with Luna's statement on an entry it passes (B15). NOT IN FULL.
   His words: the same 10:41 words; "this is just updating prompts" (18:25 CST 12-23); "requiring all claims to be backed by layers" (20:26 CST 12-23).
   Live: asked for at the places named in the rule. Left out, they are only recorded ("A decision without layers is recorded as a violation."); the consequence switch is OFF. Twelve other enforcer calls neither ask for the link from each layer nor test it. The Close Enforcer's links stand in code (words approved by his 07:29 CST 12-24 card), switch OFF.
   Matches: the two keystone readings, where leaving layers out blocks the entry since 08:20 CST 12-24.
   Solution: already on the one list (S2, S6 and the twelve places).

4. THE ADMIN'S ENTRY STANDS UNLESS THE BACKUP OBJECTS (9457ae581). NARROWER THAN HIS WORDS.
   His words: "i agree, if the counter part doesn't object   it's a go." (07:42 CST 12-23), then the card "Wait for the test" (07:59).
   Live: true only for a word's sense set outside the rows (CLASS 3). Circular steps need both readers; he settled that by card at 13:41 CST 12-24 ("Keep both readers for now"). Unstated facts (CLASS 2) and silent changes (CLASS 4) also need both, and I found no word of his for that. The narrowing was told him 14:37 and 15:35 CST 12-23.
   Solution: the link question test for CLASS 2, then CLASS 4, as on the one list.

5. THE LAYER RULE IN THE WORDS OF THE BOOK (17e96334c). NOT IN FULL.
   His words, on the sentence "the block stating the [L4] shows fewer than two prior layers ([L1]-[L3]) that count": "is flat out wrong... chapter 2 and 3 should explain clearly... why do you need to rewrite it" (21:38 CST 12-23).
   Live, matching: the layer rule served to judges, enforcers and readers holds the Chapter 2 sentences word for word (his card 07:44 CST 12-24).
   Live, not matching: the test for failing a link as UNFOOTED still reads "(a) the block stating the [L4] exhibits fewer than two prior layers ([L1]-[L3]) for it". It is served to all three judges, the Central Enforcer and Final Oversight (prompts/panel_prompts.ts 1093). This is nearly the sentence he called wrong. The corrected text, with the book's words, stands beside it with its switch OFF (COMMIT12_GROUND_A_DRAFT5). It also omits the link from each layer to the inference, which the book requires.
   The same rewritten form stands in the bad testimony rule ("shows fewer than two lower layers") and in the debaters' locked file ("exhibits fewer than two prior layers floats free"), which is not touched without his word.
   Solution: already built. It waits for its paid test (S5 on the one list).

## B. MATCHES (9)

6. TWO STRIKES, OWN ENTRIES SHOWN, AGREE OR OVERRIDE (29bf724e6). "the two agreed to 2.  That's the nbr" (16:09 CST 12-22); "yes, they should see ..." (17:17). Live: "Each side is allowed two for the entire debate. The third, and each one after it, concedes the link it stands on, the keystone included." An answered entry is cleared, a disputed one leaves the count, and one shown with no round left counts nothing. These are team additions under "your team can modify that any way you want to make it more effective" (15:30).
7. POSTURE FOR LUNA AND GLM (479866c80, 7af7dada2). "GLM and Luna get strict instructions, the same as the other models have ... Fill  the gap with what we expect from them." (10:14 CST 12-23). Live: a signed posture with the training ban and a part "WHAT IS EXPECTED OF YOU". The two Terra readings sign it too.
8. COMPREHENSION LINE (f44f651a6, ccb0a7cec). "This is more about comprehension than word counting." Live for the judges, Central Enforcer, Reconsideration, Final Oversight, GLM, Luna, the Terra readings, debaters, writer, temporary statements and exit interview. NOT in the Close Enforcer, grants list, closing contradiction check, synthesis enforcer and factual appeal. He named GLM, Luna, the judges and enforcers; if "tell the modes" (07:40 CST 12-23) means every model, those five are missing.
9. TEMPORARY STATEMENTS AND 240 CHARACTERS (ca8bd44da). "place those statements (error messages) where they are temporarily needed" (10:35 CST 12-23); "all 3 approved" (10:54); card "Every Layer 4 a judge writes" (10:56). Live on Hebrews 7:14, Numbers 1:2 and 1:18, only where the judge gave no layers. Team addition: also on UNDERDETERMINED. No end date is set. The 130 lines I found belong to enforcers and readers.
10. ACKNOWLEDGMENT (a8057f9f4). "have the judges to acknowledge the dashboard report" (20:43 CST 12-22); "force compliance (to the rules) without overriding their vote" (21:18). Live: Final Oversight's finding goes to the judge, who decides; code changes no grade on it. The entered concede (items 1 and 6) is the one thing that stands without the judge, by his order.
11. INSPECTION WARNING (09388583e). "under heavy inspection" (21:41 CST 12-22). Live, with his spelling corrected.
12. POSTURE FOR BOTH DEBATERS AND THE WRITER (c5728d487). "posture and prompts" (10:08 CST 12-23); card "Yes, same words for both sides" (18:09). Live: the same seven commitments for both.
13. EXIT INTERVIEW (ca2b23df5). His two questions (10:27 CST 12-23), ordered 19:19. Live: both questions, spelling corrected, Hebrews 7:14 named, no vote changed. Team addition: if the winning side cannot be read, all seated judges are asked.
14. STANDING WORDS (d22cc7e2e, 1bde2e38d, f86cd43b6). "stop judges from giving SELF-SUPPORTED to the defender ... all 3 models here ignorned prop-dependent" (22:41 CST 12-23). Live: SELF-SUPPORTED only with no failed and no open link; one failed link is PROP-DEPENDENT; two, or a broken keystone, is COLLAPSED. LIMIT: with no failed link and something open the word is UNPROVEN, the team's word, not his; and no winner changes.

## C. NO WORDS OF HIS FOUND FOR THE CHANGE ITSELF (6)
Each rests on his general words: "implement whatever the two teams agree upon ... and test when ready" (09:35 CST 12-23) and "What's working. let move it to live and test there" (14:28 CST 12-23).

15. Fixes A to H (inside f44f651a6), word sheet repair and lost readings (f86d6a594, 304a74b2f).
16. A word named without its number is looked up (ee51f6ae9, 398f58c17).
17. Commit 6 (50a755ed8): reply limit, NOT CHECKED warning, whole verses printed for the judges, call costs, stored replies.
18. NOT LAID no longer counts as a layer (the layer count, A25). It follows Chapter 2 ("at least two of the lower layers, shown").
19. NO VERSE form and link test repair (0200a359b), clean-up of keystone and layer prints (985e2dbfb, 83557ad64).
20. A reader's catch no longer lost in the layer count (2ed33be71).

## D. SETTLED BY HIS OWN CARDS
21. UNFINISHED SHEET. Send-back (061a228cc, AG) and not counted after it (aa997d7e1, BUILT BY ME, so W3 or W4 must check this line): cards "Ask once more, then do not count it" (12:53 CST 12-24), "Yes, put it live, switch off" (14:04), "Yes, turn it on" (14:13). MATCHES.

