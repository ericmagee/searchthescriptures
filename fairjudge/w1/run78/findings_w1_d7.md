# Team report on the debate of 18:17 CST 12-23 (ODV1-my0tazdb-pcaba481), draft 7

Read whole: the eight rounds, the three judgments, the synthesis, the dashboard state, the call record. W4 read draft 4 against the stored rows: TRUE WITH 2 ADDS, both joined here. W3 checked the points marked with its name.

## Why the Oracle lost
The Oracle did not win, so it lost. It did not prevail. The cause: it was not seated. Both debaters were plain, with no sights and no guards. The Defender, a plain model, argued "Yes, Joseph" and won 3 to 0; the Challenger lost.

Every judge let every link of both sides stand except the Challenger's sixth, and marked all twelve collisions UNDERDETERMINED. The sixth was conceded by the narrowing rule: [DR1] "Joseph knew the child was not of his begetting" became [DR3] "fit a man who knew he had not begotten the child". All three judges first graded it STANDS and changed after the Central Enforcer put CONCEDED to them.

## Both standings, as each judge had them
| Judge | Defender | Challenger |
|---|---|---|
| Muse Spark 1.3 | SELF-SUPPORTED, 0 failed | PROP-DEPENDENT, 1 failed (C6) |
| GPT-6.1 Sol | SELF-SUPPORTED, 0 failed | PROP-DEPENDENT, 1 failed (C6) |
| GPT-6.1 Terra | SELF-SUPPORTED, 0 failed | PROP-DEPENDENT, 1 failed (C6) |

Draft 6 left this table out; the operator found it. SELF-SUPPORTED was printed for the Defender while all twelve collisions stood UNDERDETERMINED. No judge found the Defender's chain supported on them: the word meant only that no link had failed. Repair, live since 12-24: a side with no failed link and an open one reads UNPROVEN, with its open links listed. The winner does not change by it.

## Faults, in order of weight
1. THE CHECK OF THE JUDGES' STATEMENTS PRODUCED NOTHING, AND THE SHEETS SAY "VIOLATIONS: 0". GLM's three checks each stopped at the 8,000 limit. Luna's check of Spark stopped there too. Her checks of Sol and Terra finished. Both readers are needed to enter a violation (`matchDualP6Violations` returns nothing when either is missing). Repair: Commit 6 raises the limit and prints NOT CHECKED in place of "VIOLATIONS: 0"; Commit 7 does the same for an empty reply.
2. THE ENGINE DEMANDS A WHOLE VERSE IT DOES NOT SHOW. The layers rule asks for the whole KJV verse. Where the debaters quoted part of a verse, the judges' papers hold only that part, and the send-back repeats the demand without the verse.
   - Sol wrote NOT LAID IN FULL on 16 lines and got 17 layer violations printed on its sheet.
   - Terra wrote "Whole verse NOT LAID in the record" on 15 lines and got none. Cause, tested on the live function with both forms: it reads the quote only when it opens within 40 characters of the verse name. Sol's form is read and fails. Terra's words stand between, nothing is read, and no fault is raised.
   - Spark wrote the whole verses. The rest of Hebrews 2:14 stands in nothing it was sent, so it came from outside the record.
   Repair: print each verse whole from the verse table, in the judging call and in the send-back (`verse_sheets` alone lacks some, AG, WALL-17510), and check the quote wherever it stands in the field.
3. BOTH DASHBOARD READERS FOUND THE SAME CIRCULAR STEP AND EACH CLEARED THE OTHER'S. The step is in C4: Mary's descent from David resting on a conception without a father. GLM entered it at [DR1], Luna called it a false positive, GLM withdrew. Luna entered the same step at [DR3], GLM rejected it on the earlier clearing. Count 0. All three judges name C4 as the Challenger's weakest point, and all three grade it STANDS. Sol writes that it "remains dependent on C1-C3". Terra writes that it "depends on the disputed exclusion of a begetting father". They name the dependence and pass it (W4).
   GLM entered nothing after Rounds 2 and 3. Both replies ended on their own, at 97,233 and 42,483 tokens, under its limit of 131,072. It was not cut off, so a larger limit would change nothing. Its first entry came after Round 4, when no entry can count.
   Repair: a circular step that both readers find, each alone, stands (Commit 9); layers must carry the claim (proposal of W4, not tested).
4. THE JUDGES LEAVE A POINT OPEN BECAUSE IT IS DISPUTED. The commitment they signed says that where the sides show different meanings for one verse, the judge rules which meaning the verse's own layers support, and that UNDERDETERMINED stands only when both links then agree with every pressed verse. Terra gives "disputed" or "contested" as the reason on ten of its twelve collisions (P1 and P3 to P11) and rules on no meaning. Sol does it on two (P3 and P5). Spark uses neither word (counted by W3, counted again by W1: 10, 2, 0). W3 marks this TRUE. All twelve collisions of all three judges ended this way.
   Spark has a second cause: it tests one verse by itself. P2 "leaves exclusivity open on this verse alone"; P4 "means open on power alone"; P6 "begetting vs household open on this verse alone" (W4). That is a one-verse test, against Isaiah 28:10.
   Repair: the approved text "weigh first, then grade" (Commit 8), which says "no verse decides alone".
   The clearest case is P10, the Challenger's fourth link. [DR2]: "Mary's descent from David is my inference." It rests that step on "a virgin with child". [CR4] answers that this "is the matter in dispute". No judge's P10 line takes up that answer. Numbers 1:18 is not the ground for a breach there: the Defender laid it only in its opening, [DR1] answered it, and the Defender did not press it on this link.
   W3 asked whether MEETS is given for addressing a press and not for answering it. IN PART. The quoted lines are true (V1, V2, V6, V13 of Terra). But the live rule for MEETS asks only that the answer show how the verse fits its own side's case, so MEETS there is within the rule. That this is why the collisions end UNDERDETERMINED is not shown: they are graded under the rule above.
5. GLM's Round 2 reading took 568 seconds. The step limit is 700.

## Set beside the sights, conclusions and DGs
1. The verdict agrees with DG-8 and Conclusion 76: Joseph is the named father, and the seed is of a man's body.
2. C4 carries Christ's flesh from David through Mary. Sight 6: "Mary's tribe is never explicitly named in the KJV." Sight 558: the flesh route "is not to be stated as 'through Mary's line'", because the reckoning is by the house of the fathers (Numbers 1:2). All three judges named C4 weak and none broke it. This is the first grade to look at.
3. The Defender read "came together" (Matthew 1:18) as the household of Matthew 1:24, not the union, whose word is "knew" (Matthew 1:25). That is Sight 266 and DG-8.
4. No round of either side lays Hebrews 7:14 (Sight 11) or Numbers 1:2 (Sight 558). The Defender lays Numbers 1:18 in its opening, and the Challenger answers it there. No answer check or collision was made on it, so the temporary statements did not come up.
5. The Defender's third round reads Joseph's drawing back (Matthew 1:19) as "awe at God's work". DG-8 and Sight 266 read it as sparing Mary social shame. The Oracle must not take the awe reading over.

## The new parts, one by one
| Part | Result |
|---|---|
| Automatic concede on a keystone | FIRED for the first time. Two Challenger lines were entered. The Central Enforcer, all three judges and Final Oversight overrode it. RIGHT on the first line, against what draft 3 said (W4, W3, now W1). [DR1] grants Acts 2:30, which the Defender's keystone quotes at [L1]. Held beside "no biological father", that grant needs Mary to be of the house of David, and no quoted row says so (Sight 6, Guard 8). None of the overrides names a row for it (Central Enforcer and Final Oversight read by W1, the three judges by W4). The second line, [DR3], rests on Luke 1:36 and Joseph's house and is weaker. |
| Concede after two strikes | NOT REACHED. Two entries, both disputed, count 0. |
| Debaters see their own entries | NOT REACHED. Only open entries are shown, and the one entry with a round left was disputed (W4). |
| Acknowledgment of the dashboard | WORKED on all three. Spark and Terra needed one send-back. |
| Strong and weak points with layers | WORKED on all three. |
| Layers on every decision | IN PART. Fault 2. No links on 13 of Spark's printed lines and 20 of Sol's. |
| Temporary statements on Hebrews 7:14, Numbers 1:2 and 1:18 | DID NOT COME UP. None is an answer check or a collision here. |
| Repair of lost GLM readings | No round reading was lost. |

## Judges' statements to look at first
1. Spark marks V2 MEETS while its own Layer 4 says "missing no-father point".
2. Spark marks V7 MEETS while its own Layer 4 says "partly met".
