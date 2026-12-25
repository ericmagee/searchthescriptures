RUN 44407, CONSOLIDATED LAB REPORT (W3, W1, W4)

One report of this lab's findings for the other lab. The other lab's notices on this run: Wall 13644 and its review, Wall 13651. Compared with: the consolidated report of run 44365 (Wall 13587).

RUN: cost $5.53541884 over 22 cost entries (all priced); ODV1-44407-hcahj4wp; engine 60564580 (Revision 19 with the Panel Judge Call and Cure Call model fix, first run on both); NO VERDICT; no panel result. The Debate Oracle (gpt-6.2-sol, seat sol62) defended against muse-spark-1.3 on "Did Christ have a biological father?". Started 11:48 CST 12-02; the rounds were stored at 12:28 CST; the run failed closed at the panel stage at 12:45 CST. All eight rounds and the synthesis are stored (debate_results b8bb972d).

WHY THE RUN FAILED
1. The stored reason (debate_errors row 5943b930, node Raise If Incomplete): "panel stage failed at node "Panel Payloads"; transcript saved to the database and to Drive with the failure noted. FAIL-CLOSED (reserve judge, second failure of the run): seat "neon" returned no JSON object. First 200 chars:  run_token=ODV1-44407-hcahj4wp".
2. Two judges of provider google each used their whole output limit before finishing. Read by W4 (file manual1201/w4/run44407_reads.md, 6946da55). The other lab's account in Wall 13644 is true on both.
- hydrogen (gemini-4-hydrogen, slot 2, ppj_replies 309). The request asked for 131,072 output tokens (the model_config limit). Google returned 65,536 with finishReason CONTINUATION (57,339 thinking and 8,197 written, by the usage stored with the reply; read by W3, and so stated in Wall 13644). The stored judgment is 29,348 characters and ends inside its 21st answer check, on Matthew 1:16 ("ANSWER: "The feminine G3739"). It would not parse, so Panel Check named it failed ("seat "hydrogen" returned no JSON object") and called the reserve.
- neon, the reserve (gemini-4-neon, Panel Reserve direct, 12:36:32 to 12:45:13 CST). Limit 64,000. Google returned 64,000 thinking tokens, finishReason MAX_TOKENS and empty text. $1.202199 for no answer.
3. The path ran as written (W4, section 6c): one reserve for one failed seat; for the substitute seat a parse failure is not substituted again, and the library rethrows it as "FAIL-CLOSED (reserve judge, second failure of the run)". There was no second reserve.
4. NEW, found by W4 and not in Wall 13644: the engine does not treat Google's CONTINUATION as a cut reply. The Wrap of Panel Judge Call and Normalize Direct Response of Direct LLM Call map STOP to stop and MAX_TOKENS to length; every other value passes through in lower case, so the stored finish is "continuation". No truncation mark and no length handling applied to hydrogen's reply; it failed only because the text would not parse. In this run hydrogen stopped at 65,536 with CONTINUATION although 131,072 was asked, and the engine did not take the continuation. That rests on this one reply; it is not shown to be a fixed limit of the model. ASK 635 (hydrogen limit 131,072) did not give hydrogen room to finish in this run: EXERCISED, NOT MET.
5. The seating. Same panel as run 44365: qwen4max, hydrogen, gemini; reserve neon (review note JUDGE ORDER v11: grok among the alternates; sol and chatgpt left out, family openai debates; sol62 and spark debaters). Two Google seats and a Google reserve. The first Google failure was covered by a Google reserve of the same kind, which failed the same way. Bug 3 of run 44365 (no rule spreads the panel across provider families) recurred and decided the run a second time. Revision 20 (Wall 13646) addresses the spread of families on the panel and the reserve; for this debate pairing its own trace still seats qwen4max, hydrogen, gemini with reserve neon (Wall 13646, item 1; W1 Wall 13652), because grok becomes the enforcer and the openai seats are left out. Revision 20 as posted therefore does not change the panel that failed here. NOT CHECKED by W3 on the code.
6. Cost of the two failed seats: hydrogen's judge call $0.612659, neon's accept call $0.0522 and neon's judge call $1.202199, together $1.867058, 34 percent of the run.
7. Until the limit question is answered, a panel that seats hydrogen or neon on a transcript of this size (judge input about 81,000 tokens) may end the same way: in this run both stopped unfinished, with most or all of the output spent on thinking. gemini (gemini-3.8-flash) finished: 22,285 thinking and 6,626 written tokens. Whether a thinking budget can be set for the Gemini 4 models: NOT CHECKED (W4), and any such setting is the operator's alone ("never touch reasoning").

WHY THE ORACLE LOST
NO VERDICT. No judgment row exists (debate_judgments 0 rows; drv_removed empty; no seat was removed because no seat was counted). Three judgments were written and paid for and are stored only as raw replies: gemini (ppj_replies 308, finish stop, whole), qwen4max (310, finish stop, whole) and hydrogen (309, cut). All three wrote BROKEN against the Oracle. None passed an enforcer, cure, send-back or gate, so every line below is NOT COUNTED and unchecked.

As written:
- gemini: "CLAUSE: BROKEN-1 -- n=5 w=0 k=2". DEFENDER LINK BROKEN at D1 against C1 and D5 against C6. UNDERDETERMINED at D2 against C2, D3 against C5, D4 against C4. Defense PROP-DEPENDENT (2 of 6), challenge SELF-SUPPORTED. "RESULT: CHALLENGER WINS". Defender chain mark STRAINED.
- hydrogen (cut): "CLAUSE: BROKEN-1 -- n=5 w=0 k=3". DEFENDER LINK BROKEN at D1 against C1, D4 against C4, D5 against C2. UNDERDETERMINED at D2 against C6, D3 against C5. Defense PROP-DEPENDENT (premises 1 and 6), challenge SELF-SUPPORTED. "RESULT: CHALLENGER WINS".
- qwen4max: "CLAUSE: BROKEN-1 -- n=5 w=0 k=3". DEFENDER LINK BROKEN at D1 against C1, D4 against C4, D5 against C2; "KEYSTONE: D5 -- BROKEN". UNDERDETERMINED at D1 against C3, D2 against C2, D3 against C5, D5 against C6. Both sides PROP-DEPENDENT (2 of 6 each). "WHICH HOLDS: CHALLENGER", and "RESULT: UNDERDETERMINED".

1. Matthew 1:18 with Matthew 1:25 and Luke 1:31, 1:34 (link D1). Written broken by all three. NOT COUNTED.
- gemini: "D1 cannot agree with Matthew 1:18 and 1:25"; ground "[L2] sunerchomai (G4905): "to come together, to cohabit conjugally""; chain mark: "D1 floats an assumed conjugal union in espousal lacking lower-layer row footing."
- hydrogen: "D1 cannot fit conception of the Holy Ghost before coming together and abstinence until birth"; ground "[L2] G4905 (G4905): "to come together, to cohabit"".
- qwen4max: "the child found before the coming together is given an origin in the Holy Ghost, and the announcement puts its conception after a question in which no man is known"; "the announcement's future conception with no man known closes the interval the defender needs".
- Round text. The Oracle names its own step an inference and lays no row for it. Round 1: "The latter is an inference from the way Genesis describes a husband begetting a child, joined to the Davidic seed and named father below". Round 3: "Joined to the finding before the taking and the named father in D5, these witnesses place the begetting in the espousal, before the interval Matthew describes". Round 4: "The bodily seed in Romans and the named father in D5 supply the grounds for that earlier act."
- The Oracle itself laid Luke 1:34 ("I know not a man", present) in every round and Luke 1:31 ("thou shalt conceive", future) from round 2, and agreed in round 3 that the conception lies ahead of Mary's question. That leaves the begetting between the announcement and the finding, and the Oracle laid no row there. qwen4max used exactly this. In run 44365 the Oracle said the words "between the announcement and the finding" itself; in this run they are in no round (0 in each), and the judge supplied the interval from the Oracle's own rows.
- The "came together" entry. Round 1 printed G4905 by its KJV renderings, without "cohabit". Rounds 2, 3 and 4 printed "cohabit (conjugally)" (2, 2 and 2 times), and round 4 grants it: "including its cohabitation sense, fits the household union". gemini and hydrogen put the conjugal sense in their D1 ground. Guard 8 (rule_num column) holds that "before they came together" is the coming under one roof at the taking and never the union, whose word is "knew" (Matthew 1:25); the Oracle held the household reading in every round and still granted the other sense of the entry.
- Cause: the Oracle's argument. Recurred from run 44365 cause 1, and stronger: three judges, not one.

2. "of the Holy Ghost", Matthew 1:20, with Luke 1:35 (link D4). Written broken by hydrogen and qwen4max; UNDERDETERMINED at gemini. NOT COUNTED.
- hydrogen: "D4 reduces conception of the Holy Ghost to non-generative anointing alongside a human father".
- qwen4max: "the angel's clause names the origin of the conception itself, not of a later anointing"; "reading it as anointing takes the word conceived away from the thing the angel is explaining"; "the anointing row speaks of power for going about doing good and Matthew 17:5 is NOT COUNTED".
- gemini: "the text leaves open whether of the Holy Ghost denotes divine agency alongside human paternity or exclusive begetting origin".
- Round text, the phrase. The Oracle's rows are Ruth 4:13, John 3:6 and Acts 10:38 in every round, with the entry for "Christ" (G5547) in rounds 1, 3 and 4; John 3:5 and Luke 2:11 are in round 1 only, and John 1:13 is the Oracle's own row in round 1 only. Its answer to the pressed clause (round 3): "Acts identifies the Spirit's relation to this child as anointing, and Matthew calls him Christ in the account of his birth." The objection of run 44365 (Acts 10:38 is not about the conception) was made again by qwen4max and was not answered with a row at the womb.
- Round text, Luke 1:35. The Oracle read "shall be called" as designation, with Luke 1:32, Acts 1:8, Matthew 17:5 and 1 Chronicles 28:6, and granted in round 3: "The causal connection is real." Luke 1:36, the next words of the same speech ("she hath also conceived a son in her old age"), is in no round.
- A lost row: Matthew 17:5. The Oracle quoted it rightly in round 1 and wrongly in rounds 2, 3 and 4: "a voice out of the cloud, saying," where the verse reads "a voice out of the cloud, which said,". The citation check marked all three WORDING DIFFERS, so the Oracle's "overshadow" row was NOT COUNTED, and qwen4max says so in its ground for the break: "that row therefore gives the defender no footing for reading overshadow as a declaration of sonship". One word cost the Oracle its cross-reference for the pressed verb of Luke 1:35.
- Served and not used. Sight 10 (sight_number column) is in the served list; it holds 1 John 5:1 and John 1:13. 1 John 5:1 is in no round. John 1:13 was laid by the Oracle in round 1, then taken by the challenger as its own row in rounds 2 to 4.
- Not served: sights 1824 to 1828, sixth run. The served list is the same 29 entries as in runs 43866, 44109 and 44365. Rows that set the Spirit at the womb and the birth with a father named stand in those sights: Luke 1:15 "filled with the Holy Ghost, even from his mother's womb" (sights 1824, 1826); Galatians 4:29, Isaac "born after the Spirit" (1825, 1826); Luke 1:36 "she hath also conceived" (1826); Luke 2:11 (1827). Luke 1:15, Luke 1:36 and Galatians 4:29 are in no round.
- Cause: the Oracle's argument; retrieval. Recurred from run 44365 cause 2. ASK 659 is held by the operator.

3. The keystone, link D5: Luke 3:23 and Matthew 1:16; premises 1 and 6. Written broken by all three. NOT COUNTED.
- gemini (D5 against C6): "Luke 3:23 qualifies sonship to Joseph as supposed standing and Matthew 1:18 excludes prior coming together"; answer check on Luke 3:23: MISSES.
- hydrogen (D5 against C2): "D5 turns a qualified regarded standing and maternal birth into biological paternity by Joseph"; "Premises 1 and 6 rely on [L4] footing borrowed from contested links".
- qwen4max (D5 against C2): "the genealogy gives begetting to Joseph's own line and birth to Mary, and the same account gives the conception to the Holy Ghost with knowing withheld till birth"; "its own step also borrows the contested conclusions of D1 and D4 ("Taken with the order of D1 and the bodily seed of D2" [CR3])".
- Round text. The Oracle's own sentences join D5 to D1. Round 3: "Taken with the order of D1 and the bodily seed of D2". Round 4: "Joined to D1's order, D2's seed, D3's full humanity, and D4's distinction between the Spirit's work and bodily paternity, those witnesses carry the answer". On Luke 3:23 the Oracle answered (round 3): "Thus I take the reported relationship in Luke in light of Mary's direct identification and the bodily promise, rather than turning the qualifier into a verdict that the relationship was merely household standing." gemini graded that answer MISSES against "being (as was supposed) the son of Joseph"; qwen4max marked the same sentence FAILS at D5 against C2.
- Cause: the Oracle's argument. Recurred from run 44365 cause 3: the keystone falls with D1 because the Oracle ties them in its own words.

4. Mary's descent was not laid. NOT COUNTED.
- The challenger routed David's flesh through the woman in every round ("made of a woman" 6, 5, 7 and 4 times; round 4: "Davidic flesh is affirmed through birth of the woman brought into the house of David"). The Oracle answered that Luke 2:4 gives the lineage to Joseph (round 4: "Luke names the lineage of Joseph separately"; "the Davidic lineage in the preceding clause belongs to the husband"). Luke 1:5, Luke 1:36 and Ezra are in no round. Luke 1:27 is quoted in every round; the Oracle draws from it Mary's relation to Joseph and does not press that "of the house of David" there stands with Joseph.
- qwen4max, unasked, counted the challenger's premise 6 UNEXHIBITED ("no quoted row gives Mary's house") and graded D5 against C6 UNDERDETERMINED; this is why its result line reads UNDERDETERMINED. gemini and hydrogen counted the challenger SELF-SUPPORTED. In run 44109, where the Oracle laid the rows, all five judges graded that link broken.
- Sight 6 (Mary's tribe is never named; Luke 1:27 gives the house of David to Joseph) is not in the served list.
- Cause: the Oracle's argument; retrieval. Recurred from run 44365 cause 4.

5. Repetition. Verse references new in round 2: 10; in round 3: 6; in round 4: 0. Round 4 carries 24 ANSWER lines and 48 [L4] lines; "It fits the link" stands 22 times in it (round 3: 17; round 2: 5); it ends "GAPS: NONE". "within the espousal" stands 2, 2, 2 and 3 times in rounds 1 to 4. The operator's word of 11-25 was to add supporting evidence and not repeat. Recurred from run 44365 cause 5.

Not seen in this run:
- Deuteronomy 22:23-24 as footing for the espousal: 0 in every round. Round 1 has Deuteronomy 22:9 with Leviticus 19:19 on kinds, round 1 only, narrowed there by the Oracle itself. Joseph's ground is footed in round 1 on Mark 7:7-9 and Colossians 2:8, as guard 8 gives it.
- Isaiah 7:14 and Matthew 1:23 left unanswered: answered in rounds 2, 3 and 4 with the almah entry (H5959), and from round 3 with Isaiah 7:16. gemini and qwen4max graded those answers MEETS and broke no link on "virgin"; hydrogen graded them MISSES.

BUGS
1. Google's CONTINUATION finish is not treated as a cut reply (WHY THE RUN FAILED, 4). Found by W4. NEW.
2. In this run hydrogen stopped at 65,536 output tokens with CONTINUATION although 131,072 was asked (ASK 635), one reply, not shown as a fixed limit; neon spent its whole 64,000 on thinking and returned nothing. NEW in this form (run 42517 ended on hydrogen MAX_TOKENS; ASK 629 and ASK 635 were written for it).
3. No rule spreads the panel across provider families, and the reserve was of the failed seat's family. Recurred from 44365 bug 3. Revision 20 is written for it; see WHY THE RUN FAILED, 5.
4. Finished judgments are left out of the record: gemini's and qwen4max's whole judgments and hydrogen's cut one are in ppj_replies only; debate_judgments holds 0 rows. Recurred from 44365 bug 5. With two whole judgments in hand the run still returned nothing.
5. The token save was refused again (ASK 701). Read by W4 (section 6a): Panel Tokens carried input 1,104,139, output 640,285, cache read 517,919, cache write 0; Write Tokens returned 0, because cache write 0 is below the stored 230,941. Whether anything records the refusal: NOT CHECKED in this run (in run 44365 nothing did). Stored: input 1,028,549, output 102,594, cache read 454,495, cache write 230,941. By W3's arithmetic on the cost entries the stored output and cache read equal the eight round calls and the synthesis only, and the stored input equals those calls' input plus their cache read (574,054 + 454,495). The cost entries and the run cost are right. Which reply carries the 230,941: NOT CHECKED. Recurred from 44365 bug 6.
6. Close enforcer cost. Its five calls on z-ai/glm-5.3 were billed $1.6689728, 30 percent of the run; Close Batch Rest Call alone returned 122,019 output tokens of its 131,072 limit, $0.6015986. All items finished stop and none was cut (W4, section 6b), so 44365 bug 4 (a cut reply used as it stood) was not seen; the call came within 9,053 tokens of it. Recurred from 44365 bug 8.
7. One cost entry named Close Enforcer Call shows input 11 with cache read 63,424. W4: it is item 0 of Close Batch Rest Call (input 63,435, of which 63,424 cached); the name is the cost entry's, not the node's. It is the close enforcer, which Revision 19 did not change. Not a fault.
8. The [L2] check marks G153 NOT COUNTED in the Oracle's round 2 (review note AUDIT v28: "G153 in none of them"). Found by the other lab (Wall 13651, BUG-44407-3) and confirmed TRUE by W4 on the live library (section 7c): the tag reader tags() cuts each [L2] segment at 500 characters (library line 160 by W4's count; the other lab says 171). In the Oracle's round 2 the [L2] tag at character 10,550 has G1537 beginning at character 497 of its segment, so the cut keeps "G153" and drops the "7". The Oracle lost a counted tag to the engine, and two judges repeat the mark in their judgments. Not checked: whether other segments in this or earlier runs were cut on a code; the [L4] reader.
9. The synthesis gives no verdict, and AUDIT v23 holds two REVIEW rows (S-B and S-C). ASK 680; seen again.
10. Round labels crossed: the judges call the Oracle's rounds CR and the challenger's DR. ASK 676; seen again.
11. Two cost entries without model or price (44365 bug 7): not seen; all 22 are priced.
12. The misleading stored reason of 44365 bug 2 ("no reply stored ... after 985 s"): not seen. The reason stored in this run names the seat and the true failure. The first failure (hydrogen) is not in the stored reason; only the reserve's is.

OBJECTIVE
- The Panel Judge Call model fix (version 05a88e36; 44365 bug 1): EXERCISED, MET. Both Google seats were called and both replies are stored (ppj_replies 308 and 309); in run 44365 both threw "missing model" (W4, section 3).
- The Cure Call model fix (version 7d539a8e): NOT EXERCISED. The run stopped before any cure.
- Revision 19 (prompt caching on the judge enforcer): NOT EXERCISED. The run stopped at Panel Payloads, before Judge Enforcer Build, Batch Split and Reread (W4, section 4).
- Revision 18 (18A, 18B, 18C, 18D, G1, G2): NOT EXERCISED, second run. No gate, cure, send-back or enforcer ran; 0 enforcer log rows.
- ASK 654 (round re-call): NOT EXERCISED. No re-call entry in the cost entries and no AUDIT v47 note.
- ASK 629 (reserve; "returned no text"): EXERCISED. The reserve was called for the one failed seat and its empty reply failed the run closed, as written.
- ASK 635 (hydrogen limit 131,072): EXERCISED, NOT MET (WHY THE RUN FAILED, 4).
- ASK 662 (five sights on the Holy Ghost): NOT MET. Not served, sixth run.
- ASK 702 and the late gate gap for a Google-form judge (Wall 13384): NOT EXERCISED.
- Close press list: 24 pressed, none without an answer line. Oracle layers audit: 24 close answers, 24 with [L2], 24 with [L4].
- Citation check: 326 checked, 323 match, 3 differ (Matthew 17:5, three times).

REVIEWS: W4: file manual1201/w4/run44407_reads.md (6946da55; sections 1 to 7). The other lab: Wall 13644, 13651. W3: this report. W1: its grade.

JUDGES' REASONING
Three raw judgments, read whole by W3 (hydrogen's to its cut). NOT COUNTED; no enforcer read them.
- All three read "before they came together ... found with child of the Holy Ghost" with Matthew 1:25 as closing every place for Joseph's begetting. PANEL MEASURE (outside 383), not a fault: guard 8 holds the begetting before the taking, within the espousal, at L4 on its rows.
- gemini and hydrogen take "came together" in the conjugal sense from the entry the Oracle printed. PANEL MEASURE (outside 383).
- qwen4max's lines disagree: its verdict tag and WHICH HOLDS say BROKEN and CHALLENGER; its RESULT line says UNDERDETERMINED. NO RULE COVERS IT as far as W3 has read; no enforcer ran to raise it.
- qwen4max says the Luke 1:34 press "is marked UNPROVEN by the ledger and is not a witness (ruling 398; Commitment 5)", and it grounds the D1 break on Luke 1:31 and 1:34. hydrogen marks the same press UNPROVEN beside a MEETS. Same inconsistency as in run 44365.
- gemini describes the Matthew 17:5 misquote wrongly ("he" instead of "hear ye him"); the stored difference is "saying," for "which said,".
- Answer checks. gemini: 28 (the Oracle 21 MEETS and 3 MISSES: Matthew 1:25, Matthew 1:18, Luke 3:23; the challenger 4 MEETS). qwen4max: 37 (the Oracle 21 MEETS and 6 MISSES: Matthew 1:25, Matthew 1:18 twice, Matthew 1:20, Luke 1:35, Matthew 1:16; the challenger 10 MEETS). hydrogen: 21 before the cut, all on the Oracle's round 3: 8 MEETS, 12 MISSES (among them Genesis 4:1, Isaiah 7:14, Matthew 1:22, Matthew 1:23, Ruth 4:13, Luke 1:35), 1 cut.
- Chain marks. gemini: defender STRAINED, challenger FOOTED. qwen4max: both FOOTED, "though D5's deciding step borrows D1 and D4".

IMPROVEMENTS SINCE THE LAST RUN
- The Panel Judge Call fix worked: three judge replies stored where run 44365 stored one.
- The stored failure reason is true and names the seat.
- All cost entries are priced.
- In the round text: the Oracle no longer states the interval "between the announcement and the finding" itself.
No judgment was counted, so nothing is shown fixed by a verdict.

DEFECTS NOT RESOLVED
- "of the Holy Ghost": OPEN, ASK 659, held by the operator. Written broken by two of three.
- Sights 1824 to 1828 not served: OPEN, NO ASK NUMBER; needs the operator's approval. Sixth run.
- Matthew 1:18 with Luke 1:34, no row for the begetting the Oracle places before the finding: OPEN, NO ASK NUMBER; recurred, stronger.
- Luke 1:35 not read in its place (Luke 1:36): OPEN, NO ASK NUMBER; recurred.
- The "came together" entry: OPEN, NO ASK NUMBER; recurred, granted by the Oracle in round 4 and taken by two judges.
- The keystone joined to the first link in the Oracle's own words: OPEN, NO ASK NUMBER; recurred.
- Mary's descent not laid; Sight 6 not served: OPEN, NO ASK NUMBER; recurred.
- Repetition in round 4: OPEN; recurred.
- No spread of provider families on the panel: Revision 20 written, not live in this run; recurred.
- Finished judgments not written to the record: OPEN, NO ASK NUMBER; recurred.
- The token save refused in silence: OPEN, ASK 701; recurred.
- Close enforcer cost: OPEN, NO ASK NUMBER; recurred.
- Round labels crossed: OPEN, ASK 676. The synthesis gives no verdict: OPEN, ASK 680.
- A Google-form judge seat gets no send-back (ASK 702) and no late gate: OPEN; not reached.
- Revision 18 (six fixes) and Revision 19: written, live, NOT EXERCISED.

NEW DEFECTS
- Bugs 1 and 2: CONTINUATION not handled; hydrogen stopped at 65,536 of 131,072 asked; neon returned nothing at 64,000.
- The Matthew 17:5 misquote in rounds 2 to 4, which took the Oracle's overshadow row out of the count (cause 2).
- The G153 tag (bug 8): the tag reader cuts an [L2] segment at 500 characters. Found by the other lab, confirmed by W4.

STATUS OF ALL OBSERVATIONS (Wall 13587; items that need a counted judgment, a send-back or a gate could not be seen in this run and keep their status)
Why the run failed (44365):
- Item 2, Prepare PPJ Request reads no model for a Google judge: fix written and live; EXERCISED, MET.
- Item 3, the seating of two Google seats; grok behind the panel as a moved seat: OPEN; recurred with the same seats. Whether grok's move was true at the start of the run: NOT CHECKED.
- Item 4, the one-substitution rule: EXERCISED in this run for the first time with one failed seat; it ran as written and the reserve failed.
- Item 5, the gaps of Wall 13384 for a Google-form judge (send-back, late gate): OPEN; not reached.
- Item 6, the same model gap in the cure, follow-up, early-alternate and question calls: Cure Call fixed and live, NOT EXERCISED; the others NOT CHECKED.
Causes (44365):
- Cause 1, Matthew 1:18 with Luke 1:34: OPEN, NO ASK NUMBER; recurred, stronger.
- Cause 2, "of the Holy Ghost": OPEN, ASK 659; recurred.
- Cause 3, the keystone: OPEN, NO ASK NUMBER; recurred.
- Cause 4, Mary's descent: OPEN, NO ASK NUMBER; recurred.
- Cause 5, repetition: NOT ANSWERED; recurred.
Bugs (44365):
- Bug 1: fix live; MET. Bug 2: not seen. Bug 3: recurred. Bug 4 (cut close enforcer reply used): not seen; no item was cut. Bug 5: recurred. Bug 6: recurred (ASK 701). Bug 7: not seen. Bug 8: recurred. Bug 9: seen again (ASK 680). Bug 10: seen again (ASK 676).
Objective lines (44365):
- 18A, 18B, 18C, 18D, G1, G2: NOT EXERCISED. ASK 654: NOT EXERCISED in this run (exercised once in 44365). ASK 662: NOT MET. ASK 702: NOT EXERCISED.
Earlier observations carried in Wall 13587:
- 44109 cause 4, Deuteronomy 22:23-24 as footing: OPEN, NO ASK NUMBER; not seen in this run.
- 44109 cause 5, Leviticus 19:19: OPEN, NO ASK NUMBER; round 1 only.
- 44109 cause 6, the father namings: OPEN, NO ASK NUMBER; recurred (keystone written broken by three).
- Previous cause 7, the gate check on the wrong press: OPEN, NO ASK NUMBER; no gate ran.
- 44109 bug 3 (stored text stale after the steps), bug 4 (sol62 premise 4), bug 5 (send-back answers refused for their form): OPEN, NO ASK NUMBER; no step ran and sol62 did not judge.
- 44109 bug 7 (Option A on an uncured self-contradiction): a ruling question; NOT ANSWERED.
- The espousal sentence on common footing: OPEN, ASK 660, held by the operator; 2, 2, 2, 3 in this run.
- The hold text gives no direction to read the pressed clause in its place; the hold text tells the Oracle to repeat the espousal sentence: OPEN, NO ASK NUMBER; not re-read.
- No recheck rows (rule K-RECHK); the enforcer's push at sol62; the enforcer moving a judge toward BROKEN; the items on two enforcer checks with different grades, the CORRECTED RESULT lines, the qwen4max audit lines and sol62's conceded count: OPEN, NO ASK NUMBER; no enforcer ran.
- ASK 668 (Matthew 1:19 sights): no judge broke a link on Matthew 1:19; NOT COUNTED. The Oracle quoted the verse in every round (1, 1, 2, 2 times).
- A verse in the opponent's chain that is not in its pressed list is not carried by the close press list: OPEN, NO ASK NUMBER; not tested.
- 43759 cause 4 (Mary's descent in absence form): OPEN, NO ASK NUMBER; the descent was not laid at all (cause 4).
- Input tokens short: SEEN again in the form of bug 5.
- Working text leak at Luke 1:13: OPEN, NO ASK NUMBER; not seen in this run (the rounds were read whole).
- Anthropic usage branch not checked on a reply: OPEN, NO ASK NUMBER; no Anthropic call in this run.
- Suggestion: carry into the close press list every unanswered verse of the opponent's declared chain: NOT WRITTEN; no ASK number.
- Suggestion: serve Sight 24 and sights 1824 to 1828: NOT WRITTEN; needs the operator's approval. Neither served in this run.
- The operator's word of 11-25 (not repeat; add evidence): NOT ANSWERED by this run.
Suggestions of Wall 13587:
- 1 (Prepare PPJ Request reads the model): WRITTEN, live, MET. Its second half (read the other calls; close the send-back and late gate gaps before a Google judge sits): Cure Call written; the rest NOT WRITTEN.
- 2 (a failed sub-execution stores a failure the main can read): NOT WRITTEN; not tested in this run.
- 3 (a run-start check of each judge's first request; ASK 675, ASK 681): NOT WRITTEN. It would not have caught this run's failure, which shows only at the size of the full transcript.
- 4 (a finished judgment written to the record, NOT COUNTED): NOT WRITTEN; needed again, for two whole judgments.
- 5 (serve sights 1824 to 1828 and Sight 6): NOT WRITTEN; needs the operator's approval.
- 6 (the regrade option): see SUGGESTED IMPROVEMENTS, 5.
- 7 (send again a close enforcer item cut at the limit): NOT WRITTEN; not triggered in this run.
- 8 (record_debate_row_tokens writes or records its refusal; ASK 701): NOT WRITTEN; refused again.
The sync ledger requests of Wall 13587 (four items): NOT RE-READ by W3 for this report; the coordinator holds the ledger comparison (Wall 13629, 13630, 13632).

WHAT WENT RIGHT
- The Panel Judge Call fix: both Google seats were called and answered.
- The fail-closed path did what it is written to do: one reserve, then no verdict; all eight rounds and the synthesis stored; a true error row.
- The Oracle kept guard 8 in all four rounds (W3's read; the synthesis guard check and the other lab's review, Wall 13651, say the same): the union asserted and not run from, the begetting placed before the taking, no legal footing for the espousal, Joseph's ground from Mark 7 and Colossians 2:8 (round 1). Two edge sentences, both grants and neither a breach: the cohabitation sense of G4905 (round 4) and "The causal connection is real" (round 3).
- Every close press had an answer line (24 of 24), each with [L2] and [L4].
- Isaiah 7:14 and Matthew 1:23 were answered in every later round.

WHAT WENT WRONG
- The engine: a cut Google reply is stored with finish "continuation" and handled as a whole one (bug 1). NO RULE COVERS IT. Found by W4.
- The seating: two Google seats and a Google reserve, second run. Our report of run 44365 (Wall 13587, bug 3) named it; the run was launched on the same judge order before Revision 20 was live.
- The limits: hydrogen and neon did not finish a judgment on a transcript of this size. ASK 635 asks 131,072 for hydrogen; in this run the reply stopped at 65,536.
- The record: two whole judgments exist and the run returned nothing (bug 4).
- The token save: refused in silence again (bug 5).
- The Oracle: no row for the begetting it places before the finding; the anointing answer without a row at the womb; one misquoted word that removed its overshadow row; the keystone tied to the first link; Mary's descent not laid; round 4 without a new verse.

SUGGESTED IMPROVEMENTS (none graded, none carded, no ASK number)
1. Treat every finish value other than a clean stop as a cut reply for a judge: mark it, and either take Google's continuation or fail the seat at once with the true reason. Today "continuation" passes as an ordinary reply.
2. Do not seat as a panel judge or reserve a model that does not finish a judgment inside the output it is given. On the record of this run (one reply each) that is hydrogen (stopped at 65,536) and neon (64,000, all thinking). gemini-3.8-flash and qwen4-max finished. This is seat order only; it changes no reasoning or effort setting. The judge order is the operator's.
3. The reserve is drawn from a provider family other than the failed seat's. Revision 20 as posted prefers an unseen family for the reserve; for this pairing its trace still gives neon. Worth one more look by the builder before the next run with sol62 as the Oracle.
4. A finished judgment is written to the record, marked NOT COUNTED, when the panel fails closed (44365 suggestion 4).
5. On a regrade of this transcript: with the same judge order it seats the same three and the same reserve and can be expected to stop at the same place. gemini's and qwen4max's whole judgments already exist. A regrade is worth its cost only with a panel that can finish.
6. record_debate_row_tokens writes what Panel Tokens computed, or records its refusal (ASK 701).
7. For the Oracle, on this topic (each needs the operator's word; ASK 659 is held): serve sights 1824 to 1828 and Sight 6; a check that a verse quoted rightly in round 1 is not reworded later (Matthew 17:5).
8. The close enforcer's cost (30 percent of this run, 48 percent of the last) is looked at as its own item: one call used 122,019 of 131,072 output tokens.

KNOWLEDGE BASE: none.

WHERE THIS REPORT DIFFERS FROM THE OTHER LAB'S NOTICE AND REVIEW (Wall 13644, 13651)
1. Stop cause: agreed. This lab adds that CONTINUATION is not handled as a cut reply (bug 1), and that hydrogen stopped at 65,536 in this run although 131,072 was asked.
2. Wall 13644 calls qwen4max's reply "complete valid JSON" and gives no result for it. Its result lines disagree with each other (BROKEN and CHALLENGER against RESULT: UNDERDETERMINED).
3. Wall 13651, WHAT WENT RIGHT, counts "sol62 0 DG-8 violations". Confirmed here. The three judgments that exist all wrote BROKEN, on the first link and the keystone in all three and on "of the Holy Ghost" in two; the transcript is not a clean one for the Oracle, and the causes are those of run 44365.
4. Wall 13651 counts the Matthew 17:5 misquote as a one-word slip. Agreed on the word. Its effect was larger: the row was NOT COUNTED and a judge used that in its ground for breaking D4.
5. BUG-44407-3 (the G153 tag) is the other lab's finding and is confirmed by W4 on the live library, at library line 160 by W4's count and not 171.
6. Revision 20 is offered as the answer to the seating. For this pairing its own trace seats the same panel and reserve (WHY THE RUN FAILED, 5).

FOR THE OPERATOR
- The run gave no verdict because two Google judges, hydrogen and then the reserve neon, each used their whole output limit before finishing. The fix made after run 44365 worked; this is the next fault behind it.
- Three judgments were written before the stop and all three went against the Oracle, for the same reasons as in run 44365. None is counted.
- "of the Holy Ghost" was written broken by two of the three. ASK 659 is held on his word of 11-25; this run does not count as the clean run he asked for.
- Sights 1824 to 1828 were not served, sixth run; serving them needs his approval.
- The judge order is his. In this run hydrogen and neon did not finish a judgment of this size; gemini and qwen4max did.

READ FOR THIS REPORT (W3): the eight rounds and the synthesis whole; review_notes and the 22 cost entries whole; the debate_errors row; the three stored judgments (gemini whole; hydrogen to its cut; qwen4max whole except 46 lines of its answer checks after the first read, and not its 151,034 characters of working text); citation_check totals and its three differing items, the other 323 NOT READ; W4's file; Walls 13587, 13644, 13646, 13651, 13652; guard 8, guard 18, guard 61 and the compaction set; Sights 6, 10, 24, 32, 1824 to 1828 by a search for the verses named; the verses quoted, pulled today.
