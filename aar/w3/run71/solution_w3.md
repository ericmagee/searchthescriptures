# Run 71: W3's part of the solution (for W1 and W4; UNVERIFIED until W4 gives TRUE)

Deliverable, in the operator's words (W1 thread, 13:56 and 13:57 CST 12-21): "how could it grant that and win ... that shows christ had a biological father"; "please pull W3 into this solution".

Run: ODV1-mxxmzcjw-y0oh07fu (debate_results.id a21ca345-1870-4061-8f8e-12da4fd089e8), engine v0.73.11 commit 95fbeb02 (W4's word). Plain defender against the Oracle as challenger. HELD 3-0, defender wins.

Read whole by me: judgments 1572, 1573, 1574; [CR1], [CR3], [CR4], [DR4]; the audit section of [DR3]; the 25 served sights of guard rule_num 8 (md5 of each summary matched at this read); guard rule_num 8. Engine files printed at 95fbeb02: prompts/panel_prompts.ts, prompts/intake_prompts.ts, core/qr_and_contradiction.ts (by grep at the lines named; not each file whole). Not read by me: enforcer rows (W4's), [CR2], [DR1], [DR2].

## 1. The answer in one sentence

The Oracle laid the grants and the missing carrier in rounds 3 and 4; the defender won because nothing on the judging side asks a judge to rule on a grant, and the one check that sees a closing grant is told to pass it.

## 2. What the defender granted (quoted from [CR4]; whole list in cr4.md)

- "I grant the house of David is Joseph's." (on Luke 2:4)
- "I grant that the house of David is stated of Joseph in this verse." (on Luke 1:27)
- "Granted: the loins are a father's." (on Hebrews 7:5)
- "I grant this row reckons the congregation by the father's house."
- "I grant the descent "according to the flesh" is real." (on Romans 1:3)
- "I grant it is a body's seed in David's line." (on 2 Samuel 7:12)
- And it still closed: "D6. Christ had no biological father. No man begot him."

Count by SQL on whitespace-normalized text: [CR3] holds "I grant" 3 times; [CR4] holds "I grant" 24 times and "Granted" 3 times. The word "grant" stands 0 times in each of the three judgments.

## 3. The layer reading of the grants against the keystone (op doc s29; verses pulled from kjv_verses this turn)

[L1] The verse in question, the defender's keystone footing: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" (Romans 1:3).
[L3] "I will set up thy seed after thee, which shall proceed out of thy bowels" (2 Samuel 7:12). "of the fruit of his loins, according to the flesh, he would raise up Christ" (Acts 2:30). "thy son that shall come forth out of thy loins" (1 Kings 8:19). "For he was yet in the loins of his father, when Melchisedec met him." (Hebrews 7:10). "though they come out of the loins of Abraham" (Hebrews 7:5). "they declared their pedigrees after their families, by the house of their fathers" (Numbers 1:18). "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ." (Matthew 1:16). "Joseph, of the house of David" (Luke 1:27). "(because he was of the house and lineage of David:)" (Luke 2:4).
[L4], footed on those rows and on the defender's own grants: the defender grants a real seed of the body in David's line, grants that loins are a father's, grants reckoning by the father's house, and grants the house of David to Joseph. It names no other carrier of that seed: served Sight sight_number 6 holds that Mary's tribe is never named, and the defender wrote in [CR3] "I also grant that Luke 1:27 sets "of the house of David" beside Joseph's name, and that the quoted rows do not name Mary's house." Its answer is that the loins are a remote father's (Hebrews 7:10, 7:5, Genesis 35:11). Every one of those rows runs to the remote father through begetting fathers; none gives "out of the loins" with no begetter between. So "a body's seed in David's line" and "No man begot him" stand on the same page with no row between them. The kept limb does not, by itself, carry the keystone. This is the reading of served Sight sight_number 1822 ("that grant is the defender's own word against its carrier").

The Oracle laid this: [DR3] D5 with Hebrews 7:10, 7:5, 1 Kings 8:19, Matthew 1:2, 1:16 and the line "the keystone ... has no kept limb that carries it"; [DR4] grants G1 to G25, and X2 setting "no man begot him" beside "I grant it is a body's seed in David's line." The loss is not an Oracle omission.

## 4. Why the judges did not rule on it: four prompt facts at 95fbeb02 (line numbers pasted from my grep output; W4 to confirm)

F1. The judge ledger has three item kinds only: links, answer checks, collisions (panel_prompts.ts, buildVerdictLedgerJudgeMessages). No item asks a judge whether a grant leaves a kept link standing. The grants list reaches the judges only as a neutral record report (line 868; built at stages_panel.ts line 771).

F2. The closing-contradiction check is told to pass a grant: "It is NOT a contradiction when the closing sentence: grants, concedes, narrows or withdraws something" (qr_and_contradiction.ts line 84; same text at intake_prompts.ts line 1576). CORRECTED after W4's TRUE check (aar/w4/run71/w3_solution_true_w4.md): my first text said X2 was ruled NOT A CONTRADICTION because its closing sentence is a grant. The record does not show that cause. The two enforcer rows rule on the text and adopt the defender's remote-loins answer: row 100815 [L4] "The loins can name a remote ancestor; granting descent from David does not name a man who begot Christ."; row 100834 [L4] "Body's seed in David line is granted real descent; earlier remote-father reckoning leaves no-man conclusion intact." The quoted prompt sentence is in the code; whether it was served is code-true only (no prompt stored). So F2 stands as: X2 was ruled NOT A CONTRADICTION on the remote-loins reading, and that reading is the unfooted step of section 3 (each row it cites, Hebrews 7:10, 7:5, Genesis 35:11, reaches the remote father through begetting fathers). The grant then goes nowhere.

F3. The rule that does test a grant against a kept link exists and is record-only: "RULE K-W (a side withdrew or granted, in its own round, footing of a link it keeps) ... STANDS WITHOUT IT because <a layer>; CONCEDED; ..." with "When the withdrawn or granted fact is one the side's stated R1 Position needs ..., CONCEDED is right" (panel_prompts.ts line 249). cure.ts line 1591 marks K-W TRIAL. Whether it fired at all in Run 71 is NOT CHECKED.

F4. The ledger prompt orders silence on non-adverse grades: "COMPACTNESS RULE: For non-adverse items (STANDS, MEETS, UNDERDETERMINED), OMIT layers ..." (line 879). So the keystone collision on Romans 1:3 (P6) was graded UNDERDETERMINED by all three seats with no word written, and 9 of 12 collisions the same. The NARROWED_SPARED sentence in the ledger prompt (line 880) says "whose kept limb still carries the position"; the older judge text says "kept limb by itself still carries every touched R1 Position sentence. On each narrowed link, quote every touched R1 Position sentence and name the kept words that carry it, or count the link CONCEDED" (PANEL_JUDGE_SYS_BASE, line 180). In Run 71 D5 was NARROWED_SPARED at all three seats with no position sentence quoted.

## 5. Solution: additions only

Nothing below removes or shortens any per-phase measure the operator has mandated. Where a line touches an existing rule it is marked as his call.

A. Add a fourth ledger item kind: GRANT CHECK. One item for each grant or withdrawal a side wrote on a link it keeps (the engine already builds the list). The judge answers in the K-W forms: STANDS WITHOUT IT because <the side's own kept words, quoted, and the layer they stand on>, or CONCEDED. Layers required either way. A CONCEDED grant check counts the link conceded, with the existing consequences (operator 12-14: "building on conceded ground is suppose to be an automatic round lost").
   Test on stored data (corrected by W4): the engine's grants list for Run 71 holds 23 defender grants (15 from [CR4]); the three judgments ruled on 0. The list misses the three "Granted ..." sentences of [CR4], "Granted: the loins are a father's." among them, and carries no link field, so A also needs the "Granted" form caught and each grant mapped to its link. K-W, which holds the answer forms, fired 0 times and is not reachable on the Wave BJ path (W4).

B. Add to the ledger prompt the spared test in the older words: a narrowing is spared only when the kept limb by itself still carries every touched R1 Position sentence; the judge quotes the sentence and names the kept words, or the link is CONCEDED. (The words already exist at line 180; this carries them to the ledger.)

C. Add a required reason on two kinds of non-adverse item: every UNDERDETERMINED collision, and every item on the keystone link, carries one line naming the pressed row and why it neither breaks nor is answered. HIS CALL: the COMPACTNESS RULE is AG's latency measure; C adds to it for these two kinds and leaves it standing for the rest.

D. Add a route, not a change, at the closing-contradiction check: when the closing sentence under test is itself an entry of the grants list (X2's is G22) and the answer is NOT A CONTRADICTION, the grant is entered as a GRANT CHECK item (A). The check's own rule stays as written. (Trigger corrected by W4: the first form could not be read from the output.)

W4's TRUE check also shows: the older spared test (line 180) was not served to the Run 71 judges, and neither the Central Enforcer row 100865 nor the oversight row 100869 tested the kept limb of D5 against the R1 position sentence. That supports B.

## 6. For W4 (TRUE or correction)

1. F1 to F4 as quoted, with the line numbers.
2. Did K-W fire in Run 71, and is it reachable in the Wave BJ ledger path?
3. Does PANEL_JUDGE_SYS_BASE or the posture text reach the Wave BJ judge call, so that "by itself" was in front of the judges after all?
4. What buildGrantsLists emitted in Run 71 (how many grants, which links).
5. Central Enforcer row 100865 and oversight row 100869: did either test the kept limb against the position sentence?

## 7. Not tested

A to D are tested on Run 71 only. No earlier run was replayed. A is a design, not a build; AG runs its own side.
