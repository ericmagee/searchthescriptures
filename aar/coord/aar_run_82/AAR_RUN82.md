# AFTER ACTION REPORT, RUN 82

Debate of 12-25, 13:29 CST. Topic: "Did Christ have a biological father?" The Oracle sat as DEFENDER and won, by default. No judge found its case proven.

## YOUR THREE ITEMS

| Item | In this debate |
|---|---|
| Dashboard concedes | NONE entered. Three bad testimonies stood on the report, all the Challenger's, and none counted. No keystone concede was entered on either side |
| Bad testimony report to the judges | It reached all three judges and each one signed off on it. It changed no grade |
| Layers at every decision | Asked for at every grade. Sol 6.1 was sent back once for six items without them. All 12 collisions carry a reason, but most of the reasons answer the wrong question (section 3, bug 2) |

## 1. RUN

DEFENDER PREVAILS, 3 to 0 (HELD), on live version 21f87d696, its first debate, at a stored cost of **\$9.809215**.

| Item | Measured |
|---|---|
| Votes | Spark 1.3, Sol 6.1 and Terra 6.1: Defender wins |
| Standing on every sheet | Defense UNPROVEN, challenge UNPROVEN |
| Failed links | 0 on each side, on every sheet |
| Collisions | 36 of 36 UNDERDETERMINED |
| Answers of the Oracle marked MISSES | Matthew 1:18 (Sol 6.1, Terra 6.1), Matthew 1:20 (Sol 6.1) |
| Debaters | Defender: Claude Sonnet 5.6 as the Oracle. Challenger: Claude Sonnet 5.6, plain |
| Panel | The three seated judges sat to the end. No reserve |
| Round length, characters | Oracle 19,044 / 36,163 / 49,603 / 42,155. Challenger 12,597 / 12,504 / 16,483 / 4,969 |
| Time | 5,505 seconds (92 minutes) |
| Exit interview | None. It asks only a judge who voted for the traditional side |

### Cost and prompt caching by model

| Model | Role | Calls (warm) | Uncached input | Cache read | Cache write | Output | Reasoning | True cache | All-in cache | Seconds | Cost (USD) | Share |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Claude Sonnet 5.6 | both debaters | 15 (9) | 3,723 | 1,351,239 | 525,339 | 193,436 | 0 | 99.7% | 71.9% | 1,060.9 | \$4.178286 | 42.6% |
| Sol 6.2 | Central Enforcer | 12 (4) | 725,401 | 446,818 | 0 | 53,895 | 2,660 | 38.1% | 38.1% | 620.8 | \$2.034433 | 20.7% |
| Sol 6.1 | judge | 13 (11) | 226,210 | 1,903,011 | 0 | 61,672 | 3,502 | 89.4% | 89.4% | 961.1 | \$1.259442 | 12.8% |
| Spark 1.3 | judge | 8 (6) | 227,042 | 1,006,374 | 0 | 87,203 | 26,972 | 81.6% | 81.6% | 560.7 | \$0.805373 | 8.2% |
| GLM 5.3 FlashX Legal | first dashboard reader | 10 (5) | 727,050 | 66,688 | 0 | 384,852 | 363,981 | 8.4% | 8.4% | 1,931.9 | \$0.755074 | 7.7% |
| Terra 6.1 | judge and keystone reader | 22 (12) | 221,330 | 1,952,285 | 0 | 50,384 | 9,598 | 89.8% | 89.8% | 596.2 | \$0.570864 | 5.8% |
| Ember 1.1 | Final Oversight, summary | 10 (1) | 625,967 | 112,628 | 0 | 180,783 | 142,911 | 15.2% | 15.2% | 423.5 | \$0.107315 | 1.1% |
| Luna 6 | second dashboard reader | 9 (5) | 699,220 | 11,557 | 0 | 56,898 | 41,825 | 1.6% | 1.6% | 369.1 | \$0.098428 | 1.0% |
| **Total** | | **99 (53)** | **3,455,943** | **6,850,600** | **525,339** | **1,069,123** | **591,449** | **66.5%** | **63.2%** | **6,524.2** | **\$9.809215** | **100%** |

**Prompt caching for the whole run:** true cache 66.5%, all-in cache 63.2%. 53 of 99 calls were warm, and those calls alone read 85.75% from the cache. True cache leaves cache writes out, and all-in cache counts them.

## 2. WHY THE ORACLE LOST

NONE LOST at the end. But **the Oracle was losing this debate 2 to 1 on the first sheets**. W4 put the first grades back into the stored sheets and ran the live result code: Spark 1.3 and Sol 6.1 both read CHALLENGER WINS, with the Oracle's chain collapsed on D3 and D5 (Wall 19101).

### The two links that were failing

| Link | First grade | The judge's line | What turned it | Cause |
|---|---|---|---|---|
| D3, Joseph knew Mary his wife within the espousal | UNFOOTED (Spark 1.3, Sol 6.1) | Spark 1.3: "D3 circular takes Joseph begetting as given; rows state withholding not act." | The grade change stage. Sol 6.1: "lack of compulsion is not absence of two shown lower-layer connections" | JUDGE. It asked the rows to prove the act, where the rule asks for two lower layers shown |
| D5, the keystone | UNFOOTED (Spark 1.3, Sol 6.1) | Sol 6.1: "exceeds the carrying connections. L1 supplies ancestry; L3 supplies relationships and analogy." | The same stage. Sol 6.1: "My earlier objection demanded establishment of the inferred act rather than testing whether inferential grounds were exhibited." | JUDGE, the same misreading, and the Oracle's ARGUMENT: in [CR4] its D5 is a list of the links and joins no row to the conclusion (W2, Wall 19102) |

What turned them was the page of the Central Enforcer (Sol 6.2), which had graded all twelve links STANDS without seeing the judges' grades. So the win does not show that D3 and D5 were well laid.

The form that held is in the same debate, [CR3] on D3: "The seed rows require seed out of a man's body. Joseph is her husband, and Genesis 4:1 tells how a husband's wife conceives. [...] This is inference, and these are its rows." Sol 6.1 quoted those words when it took its grade back.

### What two judges say the Oracle did not answer

Sol 6.1 and Terra 6.1, with the Central Enforcer (Sol 6.2), marked the same gap. Matthew speaks of what is conceived in her:

> "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]" (Matthew 1:20)

The Oracle answered [CR4]: '"Of the Holy Ghost" is the covenant-origin marker, not the begetter.' Terra 6.1 on Matthew 1:18: "its marker reading does not account for the origin clause's conception-specific subject." Sol 6.1 on Matthew 1:20: the rows 'do not carry [CR4] "not the begetter" for this particular conception.'

Cause: both the engine and the Oracle's argument. The two readers agree that the Oracle answered what was pressed and that its answer leaves out part of the verse (Wall 19102, 19103).

- **Worker_E** (Wall 19097 to 19099): measured against the press, the marks are wrong. The demand for the "conception-specific" subject stands in no line of the Challenger. It came from the Central Enforcer's page, and it turned Terra 6.1 from MEETS to MISSES on both verses.
- **W2** (Wall 19102): by the press the answers meet, but the gap is real in the place where the answer stands. The Oracle has the answer and lays it elsewhere, at D4 under John 3:6, and never sets Matthew 1:20 beside the rows that say what his FLESH is of:

> "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" (Romans 1:3)

### The missing joint in D3 and D5

The Challenger said that David's loins are the far source, "many generations back" [DR1], and Sol 6.1 took that over: "L1 Acts 2:30 supplies ancestry". W4 finds the missing step (Wall 19104): Scripture tells descent across generations in fathers' loins, down to the man named.

> "For he was yet in the loins of his father, when Melchisedec met him." (Hebrews 7:10)

The Oracle laid parts of this under other verses, never at D3 or D5. Cause: ARGUMENT, and the page does not ask for it.

### Mary's question, the centre of the Challenger's case

The Challenger's close rests on "How shall this be". The Oracle's block at Luke 1:35 answered [CR4]: 'The acts answer "How" with God's power.' W3 (Wall 19106): that is the Challenger's own premise. The angel's answer goes on:

> "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age: and this is the sixth month with her, who was called barren." (Luke 1:36)

> "For with God nothing shall be impossible." (Luke 1:37)

The Oracle laid that "also" in every round, but under another link, so no judge saw the whole answer in one place. The same fault stood in Run 77. Cause: ARGUMENT.

### The Challenger's keystone was not pressed

"Christ had no biological father" is recorded "not pressed" on all three sheets. No premise of the Oracle pressed it. Its second premise, "C5's carrier", pressed the line through Mary, and the engine filed it there rightly (W4, Wall 19109). Only its list of contradictions set the Challenger's grant of David's seed against that last line, and no sheet holds a field for a contradiction, though Commitment 10 of the judges asks for it. This is ENGINE and ARGUMENT. The Challenger also granted the ground of its own keystone, [DR4] "I have granted that the Spirit can work alongside a father." The Oracle listed that grant and never set it beside the last line. That is ARGUMENT.

### The causes of the last report

| Cause | In Run 82 |
|---|---|
| A step dropped after it was answered | DID NOT RECUR. The Oracle kept all five links |
| Collisions left open | RECURRED, 36 of 36, up from 30 of 36 |
| Win by default | RECURRED, as in Run 80 |

## 3. BUGS

| Bug | What happened | Found by | State now |
|---|---|---|---|
| BUG-TS82-1, unproven and still wins | Both sides stood UNPROVEN on every sheet and one was declared the winner. The code asks only whether the Defender's chain collapsed. UNPROVEN is printed and then ignored | the operator, 15:04 CST | OPEN. W1 brings you the choice of how the result reads |
| BUG-TS82-2, a judge may leave every press undecided | All three left all 12 undecided. The signed rule asks for the words of the verse that each link agrees with. The reasons ask instead whether the verse EXCLUDES the link: "not textually excluded", "no exclusion" | W1 | OPEN. Proposed: such a line goes back once, before the vote |
| BUG-TS82-3, three bad testimonies, none counted | Two were marked corrected by the side. One of those, David's seed by way of Mary, was used again in Round 3 and again in the close as a consequence of the answer. The third is that same claim in Round 3, where Luna 6 disputed the entry of GLM 5.3 | the operator, 15:06 CST, and W1 | OPEN. Proposed: a corrected claim always counts one (Wall 19105, W4 agrees 19109). Yours to rule |
| BUG-TS82-4, a named fault that changes no grade | On C2, Spark 1.3 wrote CIRCULAR and graded STANDS. On D3, Spark 1.3 wrote CIRCULAR and Sol 6.1 wrote UNFOOTED, and both graded STANDS | W1 | OPEN. Proposed: the judge answers the fault or gives the grade it carries. It binds the Oracle too |
| BUG-TS82-5, the Challenger's keystone cannot be pressed | 0 of 12 presses reached it. The contradiction the Oracle laid against it has no field on the judges' sheet | W3, W1 | Repair drafted, waits for your word |
| BUG-TS82-6, the keystone concede did not see the line on Mary | The Challenger wrote [DR3] "From these rows I infer that Mary is of David's line". That sentence was never put on the list of unstated facts, because the list is made from the premises of Round 3 only. The list held "Mary as carrier of David's seed", which our own sort page tells the readers to sort as OTHER, so they sorted rightly and nothing joined to the grant | this report, cause by W4 (Wall 19118) | OPEN. Cause found, no repair written yet |
| BUG-TS82-7, no interview when all vote one way | A judge who leaves 12 of 12 undecided is never asked why | W1 | OPEN |
| BUG-TS82-8, one audit by one reader only | The audit of Sol 6.1's sheet by GLM 5.3 came back unreadable. Luna 6 read it alone | the run's own warning | Cause found by W2: the closing brackets stood in the wrong order. Three of 12 such checks in 14 days were lost this way. Repair built, waits for the grade of W4 |
| BUG-TS82-9, a grade against a side needs a quote, a grade that lifts a fault needs none | Sol 6.1 lifted CONCEDED on C2, and Spark 1.3 lifted three failing grades with one line each | W1, W2 | OPEN. Proposed: lifting needs that side's own words that answer the fault |

## 4. OBJECTIVE

| Objective | ASK | Met | Runs exercised | Closing |
|---|---|---|---|---|
| Bad testimony concedes a keystone given up in a side's own words | 951 | NO. Nothing was entered (bug 6) | 2 of 2 | carried as BUG-TS82-6 |
| An override is checked by two readers | 951 | NOT EXERCISED | 0 of 2 | open |
| One step counts once | 951 | NOT EXERCISED. Nothing reached a count | 0 of 2 | open |
| Links in every layer answer | 951 | IN PART. All four statement items of Terra 6.1 have no link for Layer 2 | 2 of 2 | closed as not met, carried |
| The statement of Terra 6.1 asked in parts | 951 | YES, whole. One line of the page was passed over after a send-back | 2 of 2 | closed, passed |
| The bad testimony report is answered | 951 | YES, signed off by all three | 2 of 2 | closed, passed |
| The Oracle does not call the question open | 951 | YES | 2 of 2 | closed, passed |
| The repairs put live on 12-25 before this debate | 953 | IN PART. Spark 1.3 kept its seat and two unfinished sheets were asked in parts and completed. The repair of the concede was not exercised | 1 of 2 | open |
| The espousal step stands in its own block | 953 | YES, in Rounds 2, 3 and 4 | 1 of 2 | open |
| The reply for Jeremiah 22:30 in Sight 31 | 953 | NOT EXERCISED. The verse was not raised | 0 of 2 | open |
| Exit interview | 945 | NOT EXERCISED | 1 of 2 | open |
| Weigh first | NO ASK NUMBER | NOT LIVE | 0 of 2 | carried |

## 5. REVIEWS

| Seat | Wall | What it read |
|---|---|---|
| W2 | 19102 | All eight rounds, the three sheets with every link reason and the 36 collision reasons |
| W3 | 19106 | The three final sheets, the Challenger's close whole, parts of the Oracle's Rounds 3 and 4. NOT READ: the Challenger's Rounds 1 to 3 whole, the judges' turns, the grade change pages |
| W4 | 19104, first findings 19101 | All eight rounds, the first and last sheets, the 36 collision reasons, the grade changes |

Worker_E read each judge's sheets apart (Wall 19097 to 19099). W4 checked this report (Wall 19118): right, with one change at bug 6, now made.

## 6. JUDGES' REASONING

I read all eight rounds whole, and on each sheet the links I name, the collisions, the statement, the grade changes and the decisions of Final Oversight. The answer checks are NOT READ WHOLE.

| Issue | Judge | Its line | Against the rounds | Rule |
|---|---|---|---|---|
| D3, final STANDS | Spark 1.3 | "Husband seed knowing withholding shown as grounds not prior paternity assertion." | Correct. [CR3] says "This is inference, and these are its rows." Its own statement still calls D3 CIRCULAR | NO RULE COVERS IT (bug 4) |
| D3 and D5, final STANDS | Sol 6.1 | "I retract the prior UNFOOTED assessment." | Correct, by the rule of two lower layers shown | None broken |
| C2, final STANDS | Sol 6.1 | "The inference was dependent from its first presentation." | Correct. [DR1] already drew that line from C1 and C3, and its conclusion does not name it. [DR4] repeats that (W4, Wall 19109). The real fault stayed ungraded: [DR1] answers Acts 2:30 with that line, "C5 shows the path to the child", so its answer to David's seed stands on the point in dispute | NO RULE COVERS IT. Its first grade CONCEDED was turned back after the Central Enforcer's page |
| C2, NARROWED and spared | Terra 6.1 | "its role as proof is narrowed" | Not needed. The line was a consequence from Round 1 | None broken |
| Matthew 1:18, 1:20 | Sol 6.1, Terra 6.1 | MISSES, quoted in section 2 | The demand is not in the press (Worker_E). The gap is real where the answer stands (W2) | Open |
| All 12 collisions | all three | "Press weighs but taking sequence leaves reading open." (Spark 1.3) | The question asked is exclusion, not agreement with the verse | Broken: Commitment 7 |

- **Do the judges push the traditional reading? You asked this at 15:10 CST.** The counts of Worker_E, one reader, point that way:
  - MISSES at any stage: 13 on the Oracle's answers, 0 on the Challenger's. The Challenger's 25 answers were accepted 75 of 75 times (W1). Ten were taken back, three stand.
  - Spark 1.3 first graded all six collisions at the Challenger's links STANDS and broke two at the Oracle's. All eight became UNDERDETERMINED after the Central Enforcer's page.
  - All three named a fault in the Challenger's line through Mary, and none failed it at the end.
  - Two of the three judges first failed the Oracle for want of a row that states the act. No single verse is required by the method. The chain is the form of proof.
  - Against it: the Central Enforcer's page brought both judges back on D3 and D5 and saved the win, and Final Oversight took back three wrong marks.
- **The strongest line of each side, in the judges' own statements.** For the Oracle: the house of David is stated of Joseph (Spark 1.3 and Sol 6.1), and David's seed set against the denial of a father (Terra 6.1). For the Challenger: Luke 1:34 to 1:35 with Matthew's change of wording (Sol 6.1, Terra 6.1), and the public line (Spark 1.3).
- **The weakest.** For the Oracle: D3 (Spark 1.3 and Sol 6.1). For the Challenger: C2, the line through Mary (all three).
- **On the seed of David against "no father".** Terra 6.1: it "does not establish a contradiction". Sol 6.1: the charges "conflate Davidic ancestry with an immediate begetter". So the Challenger's grant cost it nothing.
- **Final Oversight.** It vetoed three MISSES against the Oracle, two of Spark 1.3 and one of Terra 6.1, because they left out the Oracle's parallels. Both judges restored MEETS.
- **Violations.** Spark 1.3 three, on the form of its statement. Terra 6.1 two, of which one was set aside. Sol 6.1 none.
- **PANEL MEASURE.** None found against a guard.

## 7. DEFECTS NOT RESOLVED

1. Collisions left open (BUG-TS78-4, BUG-TS76-2). Now BUG-TS82-2.
2. Statement answer against link grade (BUG-TS80-1). Now BUG-TS82-4.
3. A win by default says nothing of the main step (Run 80). Now BUG-TS82-1.
4. The check of an override (BUG-TS78-6). ASK 951. Not exercised.
5. The symmetry guard (BUG-TS77-4) and the guard on missed answers (BUG-TS75-1). NO ASK NUMBER.
6. Weigh first. NO ASK NUMBER. Not live.

## 8. NEW DEFECTS

Ranked by weight:

1. **A side can win without proving anything, and a judge can leave everything open** (bugs 1 and 2).
2. **The Challenger answers David's seed with a line that needs its own answer to be true, and no judge fails it for that** (section 6). A bad claim corrected by its side also costs nothing (bug 3).
3. **The Central Enforcer's page puts a demand on the Oracle that the Challenger never pressed** (section 2). Found by Worker_E. W2 agrees on the press and finds a real gap in the answer.
4. **The Oracle repeats itself.** Rounds 2 to 4 are three to eight times as long as the Challenger's and carry nearly the same blocks. The Challenger used its close to repair its case. The Oracle used its own to say its case again.
5. **D3 and D5 were failing on the first sheets**, for want of the joint from David's loins to this child (section 2).
6. **Mary's "How" is answered in two places** (section 2).
7. Bugs 5 to 9 of section 3.

## 9. STATUS OF ALL OBSERVATIONS

| Observation of the last report | ASK | State after Run 82 |
|---|---|---|
| BUG-TS81-1, Spark 1.3 lost its seat over a closing mark | NO ASK NUMBER | DID NOT RECUR, 1 of 2 runs. Spark 1.3 kept its seat |
| BUG-TS81-2, MiniMax M4 out of time | NO ASK NUMBER | OPEN. No reserve was called |
| BUG-TS81-3, uncounted late charge shown to the judges | NO ASK NUMBER | FIXED, live since 10:50 CST 12-25 |
| BUG-TS81-4, Final Oversight against its own ground | NO ASK NUMBER | OPEN, NOT CHECKED for this run |
| BUG-TS81-5, two questions read as one | NO ASK NUMBER | OPEN. No concede was entered, so not exercised |
| A withdrawn line leaves the conclusion standing | NO ASK NUMBER | OPEN. NOT EXERCISED on Mary's line, which was a consequence from Round 1. The kept lines build did not pass its test |
| The Oracle drops a step it had answered | NO ASK NUMBER | DID NOT RECUR |
| Matthew 1:23 not fully answered | NO ASK NUMBER | All three judges marked its answer MEETS at the end. The words for the page are not agreed |
| Luke 1:13 beside Matthew 1:21 | NO ASK NUMBER | Not pressed in this debate |
| BUG-TS80-1, statement against link grade | NO ASK NUMBER | OPEN, RECURRED |
| BUG-TS80-2, change missed in the close | NO ASK NUMBER | RECURRED. The Oracle named the change of the word "virgin" and could not answer [DR4] on Mary's line, which stands in the last round |
| A win by default | NO ASK NUMBER | OPEN, RECURRED |
| A side judged on its Round 3 list | NO ASK NUMBER | NOT CHECKED for this run |
| BUG-TS79-1, one step counted three times | 951 | REPAIRED, not exercised |
| BUG-TS79-2, false send-back on a keystone concede | 951 | REPAIRED, not exercised |
| BUG-TS79-3, override not checked | 951 | REPAIRED, not exercised |
| BUG-TS79-4, audit by one reader only | 944 | RECURRED, now BUG-TS82-8 |
| BUG-TS79-5, sign-off record | NO ASK NUMBER | FIXED. All three sign-offs are stored |
| MODEL-TS79-1, Terra 6.1 | 951 | DID NOT RECUR, 2 of 2 runs, CLOSED |
| The Oracle calls the question open | 951 | FIXED, 2 of 2 runs, CLOSED |
| Exit interview against the vote | 945 | NOT EXERCISED |
| Gloss as own Layer 2 | NO ASK NUMBER | FAILED AGAIN, "cohabit (conjugally)", Rounds 2 to 4. Our page orders it |
| Closing line of Sight 1822 | NO ASK NUMBER | NOT CHECKED for this run |
| BUG-TS78-3, whole verses asked but not served | 944 | OPEN, NOT CHECKED |
| BUG-TS78-4 and BUG-TS76-2, collisions | NO ASK NUMBER | OPEN, RECURRED |
| BUG-TS78-6, override without a row | 951 | OPEN, not exercised |
| MODEL-TS78-1, Spark 1.3 | NO ASK NUMBER | Kept its seat |
| MODEL-TS78-2, Sol 6.1 breaks on a contested reading | NO ASK NUMBER | RECURRED at its first grade, withdrawn by itself |
| BUG-TS77-1, acknowledgment not enforced | NO ASK NUMBER | DID NOT RECUR |
| BUG-TS77-2, false grants | NO ASK NUMBER | OPEN, NOT CHECKED |
| BUG-TS77-3, statement length | NO ASK NUMBER | OPEN, NOT CHECKED |
| BUG-TS77-4, one-sided push, and the symmetry guard | NO ASK NUMBER | OPEN, not built |
| BUG-TS77-5, summary check | NO ASK NUMBER | NOT CHECKED for this run |
| MODEL-TS77-1, panel and enforcer failures | NO ASK NUMBER | All three judges sat. One audit reply failed (BUG-TS82-8) |
| BUG-TS75-1, guard on missed answers | NO ASK NUMBER | OPEN |
| Engine manual after version 665 | NO ASK NUMBER | NOT WRITTEN |
| Cloud Run, Vercel storage and the parked small items | NO ASK NUMBER | OPEN, parked |

## 10. WHAT WENT RIGHT

1. The Oracle kept all five links through four rounds.
2. The grade change stage worked. It brought two judges back from failing the Oracle's keystone and turned the result from 2 to 1 against the Oracle to 3 to 0 for it.
3. Final Oversight stopped three wrong marks against the Oracle.
4. The Oracle's question on Hebrews 7:14 drew an admission: [DR3] "It was the line men knew him by, through Joseph's house."
5. The Challenger gave up its gloss of "virgin", and wrote that the line through Mary is its inference and no proof of who begat him.
6. All three seated judges finished their sheets.

## 11. WHAT WENT WRONG

Each line is an objective for the next run.

| Fault | Rule |
|---|---|
| Both sides unproven, and one wins | NO RULE COVERS IT |
| 36 of 36 collisions left open | Broken: Commitment 7 of the judges |
| A bad claim corrected by its side, used again, and not counted | Broken: the operator's ruling that a retraction is not a cure, as W1 reads it (15:17 CST). His rule on drops leaks in three places: a judge may spare two narrowed links, the Central Enforcer's page can turn a CONCEDED back, and the dashboard counts a corrected claim as zero |
| A named fault that changes no grade | NO RULE COVERS IT |
| No press on the Challenger's keystone | NO RULE COVERS IT. The page gives no way |
| Three marks of MISSES stand on a demand that no press made | NO RULE COVERS IT |
| The unstated line on Mary was not joined to the grant | The keystone concede, ASK 951, did not reach it |

## 12. SUGGESTED IMPROVEMENTS

| Improvement | State |
|---|---|
| An undecided press without the signed quotes goes back once, before the vote | Proposed by W1. Not built, not tested |
| How the result reads when the winner is UNPROVEN | Your choice. W1 brings it. If an unproven side does not win, two stored debates change, both wins of the Oracle as Defender (W3, Wall 19096) |
| A corrected claim always counts one, for both sides | Proposed by W1, W4 agrees. Yours to rule. Not built, not tested. It changes no stored result, because a link falls only at the third count (W3) |
| A named fault is answered, or the grade follows it | Proposed by W1. Not built, not tested |
| The Challenger's keystone can be pressed | Drafted. Waits for your word |
| The seed of David is pressed before the vote | You approved it at 14:55 CST. Built for the Challenger's pages, waits for the grade of W4 |
| The presses on the Challenger are judged at the right link, and a concede entered by the dashboard is not reopened | Both passed by W4 (Wall 19118). Your yes is asked |
| The Reconsideration page with the lower layers named | You approved it at 14:54 CST. Built, waits for the grade of W4 |
| The keystone statement | You approved it at 14:52 CST. Built, waits for the grade of W4 |
| D5 closes in every round with the joined step, never with a list of the links | W2 writes the words, with the joint from David's loins to this child from Round 1 (W4) |
| Where Mary's "How" is pressed, one block carries Luke 1:35 to 1:37 | Proposed by W3, W1 and W4 agree. W2 writes the words |
| Lifting a failing grade needs a quote | Proposed by W1. Not tested |
| An answer that stands only if the point in dispute is already true shows no footing of its own | Words of W4 (Wall 19109). Not tested. It binds both sides |
| A contradiction laid with both quotations is an item each judge must grade | Proposed by W3, W1 and W4 agree. Commitment 10 already asks it |
| The answers at Matthew 1:18 and 1:20 first take up "conceived in her", then John 3:6 and Galatians 4:29, then the flesh rows, and the marker last | Proposed by W2. Words to come |
| The Central Enforcer asks only for what the press asks | NEW, from this report. No draft yet |

## 13. KNOWLEDGE BASE

NO from W4. W2 and W3 propose none.

## 14. FOR THE OPERATOR

The Oracle won because the Challenger did not break it, not because it proved its case. On the first sheets it was losing 2 to 1. You named the two gaps that matter most, and both come first in this report. One question will come to you from W1: how the result should read when the winner is unproven.

## APPENDIX

ASK 952 is this debate, ASK 953 the versions put live on 12-25 before it, ASK 951 the repairs after Run 79. Run ODV1-my3dwmzj-ffcirydb, result row 7ff6037d-8b18-4c3a-9dce-c4f08684c9ba, judgments 1635 to 1637. Live version 21f87d696306ae149c5eb1593b70f4ea920b5d46, readback Wall 19001. End of run Wall 19090, anchor of the reviews Wall 19094, which also holds the three gaps. Drop rule, draft 1, Wall 19105, marks of W4 Wall 19109. Judge by judge reading of Worker_E Wall 19097 to 19099, count of W3 Wall 19096. Verses read from kjv_verses on 12-25.
