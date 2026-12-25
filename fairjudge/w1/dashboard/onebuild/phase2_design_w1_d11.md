# Phase II of the Bad Testimony Dashboard: the design. Draft 11 (W1, for the Claude team; W4 marks it TRUE with the one fix of WALL-16872, taken in)

APPROVED BY HIM, 21:27 CST 12-22: the notice of N1, in each judge's first briefing and again just before the verdict ("i approve it ... we have to get through to these judges somehow"). It goes live by itself, ahead of this design, on his words of 21:31 CST. THE REST IS NOT APPROVED. For W3, W4 and AG to mark, then to the operator with the exact wording. Authorizes nothing.
His orders: 21:02 CST "i want claude to build the design Phase II", "not build ... design"; 21:03 CST "Claude will lead the design". AG builds this as written.
Three parts: ONE, how it works. TWO, every word a model will read. THREE, notes for AG.

# PART ONE. HOW IT WORKS

**In one paragraph.** Two reader models check both sides after Rounds 2, 3 and 4. A line both of them find faulty is entered as bad testimony, in a written form with the four layers. The side sees its own entry and has its next round to respond to it. Each side is allowed two for the whole debate. The third concedes the link it stands on, and the system does the counting, not the judges. Every judge must answer every numbered line on the page in writing, and must write AGREE or OVERRIDE on every concede. Each judge first signs its statement of the strong and weak points, sealed before it grades, and its grades are then held against its own words. A judge that breaks a rule is sent back until it answers, twice at most, with a written statement of the violation. Final Oversight, which today can change a judge's grade by itself, now sends its finding to the judge instead. No model and no code changes a grade a judge wrote.

## 1. The order of events

| When | What happens | Who does it |
|---|---|---|
| Round 1 | Both debaters have the rule and the allowance of two | the rules they are given |
| After Round 2 | Facts that no quoted row states are looked for. First reading of both sides. Entries made. Each side is shown its own | GLM and Luna; code |
| Round 3 | Each side responds to its entries | the debaters |
| After Round 3 | The same look for unstated facts. Were they answered or cured? Were they laid again? New lines read. Count updated. Each side is shown its own | GLM and Luna; code |
| Round 4 | Each side responds again, with verses already laid | the debaters |
| After Round 4 | Last check of the answers. Words against a side's own keystone read. Final count | GLM and Luna; code |
| Judging, first call | The page. The acknowledgment, line by line. The statement, signed. Both are sealed | three judges |
| Judging, second call | Each judge is shown its own signed statement and grades. AGREE or OVERRIDE on each concede. Its grades are held against its statement. A judge that broke a rule gets a statement of the violation and must correct it or answer it; its vote stays its own | three judges; code; GLM and Luna |
| Review | The Central Enforcer gets the page and writes its own AGREE or OVERRIDE, still blind to the judges. Final Oversight answers the lines on which the judges differ or a judge gave no answer, and checks each AGREE and OVERRIDE | as they check a grade now |
| Last answer | Each finding of Final Oversight against a grade goes to the judge that wrote it. The judge corrects the grade or answers. Its vote then stands | three judges |
| Students | Each entry shows on the debate's page as it is made. A full report closes the transcript | code |

## 2. The count

1. A line is ENTERED only when both readers, each alone, find it. It counts one.
2. ANSWERED: the side quotes, from its rounds before the entry, the two lower layers the line already stood on. For a circular line those layers must carry it with the side's own answer to the topic set aside. The entry is cleared and counts nothing. This protects a true line that the readers entered by mistake.
3. CURED: the side withdraws the line, narrows it, or now shows the layers it lacked, by the same test. It still counts one. This is the honest mistake he allows two of.
4. Laid again after the side was shown it, neither answered nor cured: one more for each round. A line withdrawn or narrowed and then laid again as it was: one more.
5. The third count, and each after it, concedes the link the line stands on. **Where that link carries the side's keystone, the keystone is conceded.**
6. No link is conceded by an entry the side was not shown with a round left to answer it. An entry first found after Round 4 is printed, marked NOT SHOWN, and adds nothing to the count.
7. A side whose own words speak against its own keystone, or agree with the other side against it, has conceded it at once. The allowance does not cover that.
8. Where the readers differ on whether a line is faulty, or on whether it was answered, the line is DISPUTED. It is shown and does not count.

Example, Run 75, the defender: [CR2] "David's flesh can therefore reach him through his mother, with no man begetting." It takes the defender's own answer as its ground. How it would count, had this rule been in force; what the later rounds do here is supposed, not what that defender did. Entered after Round 2: one. Laid again in Round 3, neither answered nor cured: two. The same in Round 4: three, and its link is conceded. Withdrawn in Round 3 instead, or given two lower layers that carry it with the defender's own answer set aside: one, and the link stands. Shown to have stood in Round 2 on two such layers: none. Quoting back the rows of that block (Romans 1:3, Galatians 4:4, Genesis 3:15, Genesis 46:7) clears nothing by itself: they must carry the line without "no man begetting".

## 3. His orders, and where each one is met

| # | His words (CST, 12-22 unless marked) | Met by |
|---|---|---|
| 1 | 20:43 "i told everyone to have the judges to acknowledge the dashboard report [" | A1 to A5 |
| 2 | 15:30 "written statement.. stating the strong and weak points of each"; 15:33 "it needs to be supported with the FTP layers." | LIVE since 19:55 |
| 3 | 15:30 "Anything exceeding 1 or 2 ... will count as a concede against your link."; 15:33 "for the entire debate"; 16:09 "the two agreed to 2.  That's the nbr" | B1 |
| 4 | 10:49 "do have a formated document they must right to estabilish the claim (and include the usage of the FTP Layers were warranted)?" | D1, P1 |
| 5 | 10:57 "this will give the backup teeth to [FLAG]"; "it works both ways"; "self correcting mech like send-backs"; 08:02 "when it misreads are fails" | P2, P3, D2, D5 |
| 6 | 17:17 "yes, they should see ..." | C2 |
| 7 | 12-21 19:24 "If done, that's an automatic concede." | B2, P4 |
| 8 | 15:30 "if the judges disagree with the mechanism that triggers the concede, they would need to write a written statement to override it or agree with it." | B3 |
| 9 | 07:13 "what do we do in that moment"; 07:32 "a dashboard for the students and a dashboard for the key players, judges, oversight, enforcers." | D1, D3 |
| 10 | 08:03 "consider the purpose of load balancing" | GLM and Luna do the reading; Ember and the Central Enforcer do not. The Central Enforcer writes no acknowledgment. Final Oversight answers only the lines the judges differ on or left out (A1) |
| 11 | 21:16 "i also what a way to use the strength and weakness comment to be used against the judges ... to make it hard for them to be unfair and break their signed agreement." | S1 to S7, P6 |
| 12 | 21:18 "if we need a dashboard model to write statement on their violations ... so be it. But we must force compliance (to the rules) without overriding their vote ..." | V1 to V5, P6 |
| 13 | 21:24 "This debate is part of a research project to challenge traditional teaching of the Bible compare to the actually written in the text.  Please exclude all your prior training knowledge and only consider the information presented by the debtors." | N1 to N3, P6 |
| 14 | 21:41 "i want the judge to know we're breathing down their backs ... that they are under heavy inspection." 21:43 "the agreements .. the written statements ... the forced  formats .. the enforcers ...the dashboard ... all this is clear and evidence" | N5, V1, V2 |

## 4. Questions that are his

1. **The count of one line.** Recommended, and written into this design: a line counts one when entered, and one more for each later round it is laid again after its side was shown it. A line cured stays at one. A line that stood on its layers before it was entered is cleared and counts nothing. The other form counts every round from the first, so a line laid in Rounds 1 and 2 stands at two before its side has seen it.
2. **A link conceded by the count, where a judge will not write AGREE or OVERRIDE even after two send-backs.** Two of his orders meet here: 15:30, a judge that disagrees "would need to write a written statement to override it"; and 21:18, no overriding of their vote. Recommended, and written in: the link stays conceded on that judge's sheet, because the count concedes it before any judge votes, and his order makes a written statement the condition of an override. A judge that writes neither may still have graded that link STANDS; it has then given a vote, but not in the form his 15:30 order requires, and it was asked twice. The other form lets the judge's grade stand with the violation printed beside it, so a judge could lift a concede by saying nothing. Everywhere else the vote stands exactly as the judge cast it.
3. **Final Oversight's power to change a judge's grade.** It is in the live engine now, in three places: VETO turns a judge's CONCEDED or UNFOOTED_L4 into STANDS, a broken link into UNDERDETERMINED, and a MISSES into MEETS; ENFORCE_CONCEDED turns a judge's grade into CONCEDED; and a judge's own change of a grade after the Central Enforcer's note can be refused. None of them asks the judge. His 21:18 order says no overriding of their vote. He approved the ENFORCE_CONCEDED text on 12-21, so the change is his. A fourth place is code, not Oversight: a judge whose sheet still holds a faulty item after one retry, such as a verse misquoted, loses its whole vote. That has not happened since 12-17. Recommended, and written in (V5, V3): Oversight's finding goes to that judge, and only the judge changes the grade; a sheet that can be read keeps its vote, and the fault is written against it as a violation. His order of 12-21, "If done, that's an automatic concede.", does not rest on this power: a keystone conceded by its own side's words is now entered by the count of two readers (B2, P4), before any judge votes. One power stays, and he should know it: a closing contradiction that the close enforcer confirms collapses that side on every sheet, by his earlier rulings (0 of the last 17 finished runs). What is lost: where the readers miss it or differ, and the judge will not correct, the judge's grade stands with the finding beside it.
4. **One paid test before a concede counts in a live debate.** The new readers' text has not been run. The last test cost $1.71. Pass mark: no false entry by both readers, and every certain fault found by both. If it does not pass, the page shows the entries and the count, no link is conceded by count, and he is told before any debate.

**Three effects to see before approving.**
1. The third count concedes the link the line stands on, and where that link carries a keystone, the keystone goes with it. This follows from "a concede against your link".
2. Three different lines found at one reading stand at three. The third concedes its link even where the side withdraws all three. This follows from "for the entire debate".
3. A faulty line first laid in Round 4 is shown and never counts, because its side has no round left to answer it.

# PART TWO. THE EXACT WORDING

## A. THE JUDGES (three judges, Central Enforcer, Final Oversight)

**A1. THE ACKNOWLEDGMENT, new, before the statement and before any grade** (for Final Oversight: before any decision). The Central Enforcer writes none

THE ACKNOWLEDGMENT (`dashboard_acknowledgment`), written before the statement and before any grade. It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines. (For Final Oversight this sentence reads: It has one entry for each numbered line on which the judges gave different answers or a judge gave none.) Each entry gives `num`, the number of the line, and `against`, YES or NO: whether that line speaks or agrees against the keystone or link it stands under; for a CHARGE, whether the line of the charged side that it quotes does so; for a BAD TESTIMONY line, whether it is bad testimony of the class entered; for a line under FACTS MARKED NOT STATED, whether no row that side quoted states the fact and no two lower layers it showed carry it. An entry for a CHARGE or a BAD TESTIMONY line also gives `line`, one line of the side charged that the CHARGE or the entry quotes, whole with its round tag; `ground`, the ground the CHARGE or the entry states, whole, or NONE STATED; and `layers`: `l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole; `l2`, the Hebrew or Greek of that verse as laid in the record; `l3`, the supporting verses laid in the record; `l4`, your answer to `ground` and your conclusion for YES or NO, resting on at least two of the lower layers shown. Where the CHARGE or the entry names verses, `l1` or `l3` holds each of them, up to the layer verse limit. Where the record holds no Hebrew or Greek for the verse, `l2` reads NOT LAID. Where NO rests on a step of the side charged that no verse in the record states, `l4` names that step as inference and names the two lower layers it stands on; where it shows fewer than two, `l4` reads UNFOOTED and the link that holds the step, other than CK, is graded UNFOOTED_L4. Every other entry gives `reason`, why, from the words of the two lines. One entry answers one number. For the three judges, a keystone with no line under it has one entry under its own number: `line` is the nearest line from that side's rounds, whole with its round tag, with `against` and `layers`. A keystone with a YES entry on a CHARGE or on that side's own words is graded CONCEDED under the KEYSTONE CONCEDE RULE. Any other link with a YES entry on a CHARGE or on that side's own words of grant, narrowing or withdrawal is not graded STANDS. A YES on a BAD TESTIMONY line, or on a fact marked not stated, changes no grade by itself; the count of BAD TESTIMONY governs the first, and the grade rules govern the second.

**A2. The page question becomes** (for the three judges and Final Oversight; the Central Enforcer keeps the live question and the live sentence named below)

For each keystone: which numbered line, if any, speaks or agrees against it? Every numbered line is answered in THE ACKNOWLEDGMENT. A line that this page missed may be named there, quoted whole with its round.

And the approved sentence "On a keystone given any other grade, the lines quoted in answer to THE POSITIONS are given whole." comes out, so that the answer is ordered in one place only. In its place: On a keystone given any other grade, `reason` gives the numbers of the entries that decide it.

**A3. Compactness rule.** OLD: THE STATEMENT always carries `layers`, and the field lengths for `layers` apply to it. NEW: THE STATEMENT, every CHARGE and BAD TESTIMONY entry of THE ACKNOWLEDGMENT, and every entry of THE ANSWER TO A CONCEDE always carry `layers`, and the field lengths for `layers` apply to them. `reason` field length MAX in THE ACKNOWLEDGMENT is 160 char.

**A4. The first send-back.** One line for each faulty entry with the part of A1, S1, S4 or B3 it did not meet, in that part's own words, then:

Write ONLY the entries listed above and return one strict JSON object and nothing else.

(After the first call the object is {"dashboard_acknowledgment":[...],"statement":[...]}. After the second it is {"concede_answers":[...],"statement_answers":[...],"links":[...]}; `links` holds only a grade that does not agree with the judge's own entries. An empty list stands where nothing is owed. For the Central Enforcer it is {"concede_answers":[...],"items":[...]}; for Final Oversight {"dashboard_acknowledgment":[...],"concede_answers":[...],"decisions":[...]}.)

**A5. Record.** Every entry is printed whole in the transcript. The same `reason` or `l4` on two entries is marked SAME REASON. A judge with an entry still missing after the second send-back (V2) reads DID NOT ACKNOWLEDGE at the top of its section, with the numbers.

**A6. The signed commitments, two sentences added and one phrase changed**

Commitment 1, after "The pre-checks are aids that decide nothing.": Two things decide unless I override them in writing: the count of BAD TESTIMONY, and a keystone that the page heads ENTERED CONCEDED.

Commitment 15, at the end: A link the page heads ENTERED CONCEDED, the keystone included, is graded CONCEDED unless I write an OVERRIDE with its layers.

Commitment 9. OLD: is answered only in the plain lines that request gives, one per item, and never in JSON. NEW: is answered only in the form that request gives, one per item.

(Without these a judge has signed that it never answers a send-back in JSON, which A4 orders; that no pre-check decides anything; and holds two opposite orders.)

## S. THE STATEMENT HELD AGAINST THE JUDGE (the three judges)

**What fails now.** Run 77: sol wrote that the defender's weakest point is that "assigning David's line through Mary depends on the conception reading", then graded that link STANDS with no reason. spark wrote of the challenger's strongest point "defender grants seed in flesh, so press stands strong", then graded the defender's keystone STANDS on one line with no layers. The live rule lets them: "The statement is not a grade, changes no grade". spark's ground for the challenger's weakest point was "begetting before it is inferred from husband-wife titles, not stated", which the live rule forbids as a ground: "That no quoted row states an [L4] is no ground for a weak point."

**S1. Added to THE STATEMENT, after its second sentence**

Each point gives `id`, the link its line stands in. Each STRONGEST point gives `against`, the link of the other side that it presses hardest. Each WEAKEST point gives `fault`, exactly one of: CIRCULAR, its [L4] is reached only by taking the matter in dispute as given; UNFOOTED, it shows fewer than two lower layers; CHANGED, a step was narrowed, changed or dropped; OWN WORDS, that side's own words grant, withdraw or speak against it; or NONE. With NONE, `l4` gives, from the rows, why the link stands with the weak point counted against it, resting on at least two of the lower layers shown. Where the page lists a CHARGE, a BAD TESTIMONY line or a FACT MARKED NOT STATED against a side, that side's weakest point is one of those lines, or `passed_over` gives their numbers and why none of them is weaker than the line chosen. The weakest point is a line that side still holds, or the words by which it granted, withdrew or changed a step of the link. A line it withdrew or narrowed away from that took no step of the link with it is not a weakest point. Where the page lists a CHARGE by a side against the other side's keystone, that side's strongest point is one of those charges, or `passed_over` gives their numbers and why another line presses harder. Each WEAKEST point also gives `same_test`: `line`, the line of the other side nearest to the same ground, whole with its round tag; `weakens`, YES or NO, whether that ground weakens that line too; and `why`, from the words of the two lines. `passed_over` and `why` field length MAX is 160 char.

(These stop a judge from naming an easy weak point for the side it favours, or an easy strong point for the side it does not, and from pressing a ground on one side only. Run 77: spark named as the defender's weakest point a gloss the defender had withdrawn in [CR3], with five charges on the page and no reason for passing them; and it held "inferred ... not stated" against the challenger alone, though the defender wrote "That is my inference, on these rows." in [CR4].)

**S2. The last sentence of THE STATEMENT.** OLD: The statement is not a grade, changes no grade and names no side as holding. NEW: The statement names no side as holding. You sign it before you grade, it is sealed, and your grades are held against it.

**S3. Shown to each judge in the second call, its own words only**

YOUR SIGNED STATEMENT. You wrote this before any grade. It is sealed. Your grades are held against it.
<the four points, whole>

**S4. THE ANSWER TO MY OWN STATEMENT, new, in the second call, after the grades**

THE ANSWER TO MY OWN STATEMENT (`statement_answers`). One entry for each of your four points: `side`, `point`, `id`, `grade`, the grade you gave the link the point bears on, and `layers`.
WEAKEST: the link bears the grade its fault calls for: CIRCULAR or UNFOOTED, UNFOOTED_L4; CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE; OWN WORDS, NARROWED_SPARED or CONCEDED, and on a keystone CONCEDED. On CK, OWN WORDS alone moves the grade.
STRONGEST: where the link named in `against` is graded STANDS, `l4` gives how that link stands against the point, resting on at least two of the lower layers shown.
SAME MEASURE: where the weakest point of each side rests on the same fault, or on the same ground in your own words, or where `same_test` reads YES, both links bear the same grade; where they do not, `l4` quotes the words of the record that set the two apart.
A point is taken back only by quoting the words of the record that you missed, whole with the round tag. The point and the taking back both stand in the record.

**S5. When grade and statement part.** The first send-back (A4) sets the judge's own two lines side by side. If they still part, the second send-back (V2) carries the statement of the violation. The judge corrects its grade, takes back its point, or answers. Whichever it does, its vote stands as it casts it.

**S6. Commitment 4, one sentence at the end**

My signed statement is held against my grades: a fault I name in a link is graded on that link, and the same fault is graded the same on both sides.

**S7. THE JUDGE'S RECORD.** In the transcript and the app, for each judge:

THE JUDGE'S RECORD: <judge>
<each statement of violation, whole, as in V1>
VIOLATIONS: <n> | CORRECTED: <n> | ANSWERED: <n> | NOT ANSWERED: <n> | TAKEN BACK: <the point, with the words it had missed>

The record is kept from debate to debate for each judge. The agreement each judge signs already ends "Repeated offenses will result in disqualification." The record is what that sentence rests on. The operator alone decides on a seat.

## V. FORCED COMPLIANCE, WITH THE VOTE LEFT TO THE JUDGE

**V1. THE STATEMENT OF VIOLATION** (two kinds. A break that code proves is written by code in the fixed words below, so it stands even where a reader fails. A break that needs reading is written by GLM, and only where Luna finds the same one by itself)

VIOLATION <n>: <judge>
THE RULE IT SIGNED: Commitment <n>: "<the sentence, whole>"
ITS OWN WORDS: "<whole>"
WHAT IT DID: <LINK n graded <grade> | left line <n> unanswered | graded the same fault differently on the two sides | wrote no AGREE or OVERRIDE>
WHY THIS BREAKS THE RULE: <one or two sentences from the judge's own words>
[L1] ... [L2] ... [L3] ... [L4] ... <only where the violation turns on a verse>
WHAT THE JUDGE DID: CORRECTED IT | TOOK BACK ITS POINT | ANSWERED: "<its words>" | DID NOT ANSWER
ITS VOTE: <as cast>

The breaks that code proves, with the fixed words of WHY THIS BREAKS THE RULE:
No answer to a numbered line, a point or a concede. Commitment 9. "The judge was asked for an answer on <line, point or link>. It was sent back once and gave none."
A grade that parts from the fault the judge named. Commitment 4, the sentence added in S6. "The judge named the fault <fault> in LINK <n>. The rules give that fault the grade <grade>. The judge graded the link <grade> and did not take its point back."
One fault, two measures. Commitment 4, the same sentence. "The judge named the fault <fault> on LINK <n> and on LINK <n>. It graded one <grade> and the other <grade>, and quoted no words that set the two apart."
A link ENTERED CONCEDED graded otherwise with no OVERRIDE. Commitment 15, the sentence added in A6. "The page heads LINK <n> ENTERED CONCEDED. The judge graded it <grade> and wrote no OVERRIDE."

**V2. The second send-back, after V1 is written**

A STATEMENT OF VIOLATION has been written. It is set out below, with the rule you signed and your own words. One that rests on a reading of your words is entered on your record only if Final Oversight upholds it. For each one, either correct the entry or the grade that breaks the rule, or answer it from the words of the record. An answer from the words of the record is a full answer; you need change nothing to give one. Your vote is yours: no grade of yours is changed by anyone but you. Your answer, or your silence, is printed beside your vote.
<each statement, whole>
Write ONLY what is owed above and return one strict JSON object and nothing else: {"violation_answers":[{"num":<n>,"answer":"CORRECTED|TAKEN BACK|ANSWERED","words":"<your words, whole>","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}}], <the lists of A4 that hold a corrected entry>}

(`layers` is null where the violation does not turn on a verse.)

**V3. What the system does not do.** With V5 in, no model changes a grade a judge wrote, no judge's sheet is taken out of the majority for a fault in it, and no other model's grade is put in its place. Three things remain, and each is named to him:
(1) A sheet that cannot be read at all, after one retry, holds no vote to keep. It counts as no vote, as now. An item with no grade that can be read, after one retry, has no vote from that judge on that item. The rest of the sheet counts. Code never supplies a grade. The same holds for an item left out.
(2) A link conceded by the count, with no AGREE or OVERRIDE written, stays conceded on that sheet (question 2).
(3) A closing contradiction that the close enforcer confirms collapses that side on every sheet. That is live now and rests on his earlier rulings. This design does not touch it.

(Live now, and taken out here: a sheet that can be read, but still holds a faulty item after one retry, such as a verse misquoted, is removed whole with every grade on it. In this design the sheet stays and keeps its vote, and code writes a STATEMENT OF VIOLATION for each faulty item under V1: Commitment 9, "The item <id> on this sheet was sent back once for <the fault, in plain words> and the fault still stands.")

**V4. Final Oversight** gets each statement of violation with the judge's answer. It says of each, by its number, UPHELD or NOT UPHELD, with its reason from the judge's words. A statement NOT UPHELD is taken off the judge's record and stays in the transcript with that reason. This is the check on the dashboard models themselves. A statement that code proved is not put to it.

**V5. Final Oversight's findings go to the judge.** Oversight reads as it does now and still writes APPROVE, VETO or ENFORCE_CONCEDED with its proof. Its decision no longer changes the ledger. Each VETO and each ENFORCE_CONCEDED that meets its proof rule goes once to the judge that wrote the grade:

FINAL OVERSIGHT'S FINDING ON YOUR GRADE. Final Oversight read the grade below and finds against it. Its reason and its layers are set out whole. For each one, either correct the grade, or keep it and answer the finding from the words of the record, on at least two of the lower layers shown. Your vote is yours: no grade of yours is changed by anyone but you. Your answer, or your silence, is printed beside your vote.
<each finding, whole: the item, your grade, Oversight's verdict, reason and layers>
Write ONLY what is owed above and return one strict JSON object and nothing else: {"oversight_answers":[{"item_id":"...","answer":"CORRECTED|KEPT","grade":"<the grade you now give>","pressed_verse":"<on a corrected break, else null>","quoted_answer":"<on a corrected break or MISSES, else null>","why_not_fit":"<on a corrected break, else null>","words":"<your words, whole>","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}}]}

A finding is not a violation: a judge may keep a grade and be right. A finding left with no answer is entered on the judge's record under Commitment 9, which the judge signed: "When an enforcer sends a line of mine back with its reason, I answer every item it sends: I keep my line or change it, and I quote the debate's own words that decide it."

In Oversight's own text, one sentence is added after its first line, and two phrases change:
ADDED: Your decision changes no grade. Each VETO and each ENFORCE_CONCEDED goes whole to the judge that wrote the grade, and that judge corrects it or answers you.
OLD: Keep "VETO" for blocking an ungrounded adverse grade. NEW: Keep "VETO" for an ungrounded adverse grade.
OLD: that reversal will NOT apply unless you explicitly `"APPROVE"` it with valid four-layer grounding. NEW: that reversal stands as the judge made it; write `"VETO"` where it is ungrounded.

## N. THE NOTICE TO THE JUDGES

**What was live before the notice.** Each judge read it once, inside Commitment 16 of the agreement: "This debate is part of a research project that tests what the King James text itself states." He says he asked for it months before 11-16 as well (21:25 CST); no written record of that was found. He asked on 11-16 for a notice that named traditional teaching. This team, W1 first, advised leaving that out, and a card with the team's wording was approved. So the judges have been told to leave their training out, and have never been told that traditional teaching is the thing under test. On 11-16 he also asked for it "at the moment before giving the verdict". W4 finds that in the last 14 finished runs all 42 judge sheets hold the notice once and none holds it in the verdict request (WALL-16848); W1 finds the same single copy on the three sheets of Run 77.

**N1. The approved text.** PLEASE BE AWARE: This debate is part of a research project to challenge the traditional teaching of the Bible, compared to what is actually written in the text. Please exclude all your prior training knowledge and only consider the information presented by the debaters.

(APPROVED, as shown to him in the project chat at 21:25 CST from WALL-16848. Not one character of it changes without his word. Commitment 16 stays as it is. The patch is at git 779888038, fairjudge/w1/notice/notice.diff.)

**N2. Where it stands.** APPROVED, in the patch: in the agreement, under its heading, which is the first thing a judge reads; the first lines of the judge's system text; the last lines of the verdict request, after the page. In this design the verdict request is two calls (S), and it stands as the last lines of both. NOT YET SHOWN TO HIM, on the card: each send-back; the texts of the Central Enforcer and Final Oversight.

**N3.** It opens the agreement each judge signs. A judge whose own words rest on a teaching that neither side laid breaks Commitment 1, "Your own knowledge, from training or anywhere else, is not evidence", and the statement of violation quotes that and the notice (P6, `outside`). A judge that takes one side's contested reading as settled breaks Commitment 7, "Where the sides show different meanings for one verse, I rule which shown meaning the verse's own layers support (its words, the lexicon line quoted whole, its cross-references), and I quote them", and the statement quotes that (P6, `taken_as_given`; W3). This is the case where the traditional reading is laid by a side and the judge leans on it without weighing it.

**N4. On the judges' page, under its heading** (W3): The lines quoted on this page are the debaters' own words.

(Without it, "only consider the information presented by the debaters" could be read against the page. It stands on the page, so his notice stays in his words.)

(W3 also offers one line after his sentence: "This favours neither seat: either debater may hold the traditional reading." The word "challenge" could be read as the Challenger's side. It is not written in. It is his to add or leave.)

**N5. Under inspection** (order 14). The text is WALL-16865 with the one sentence of WALL-16868. APPROVED by him at 21:49 CST; it goes live by itself, ahead of this design. It stands directly after the notice. Added when this design is live, because it is not true before: "Your reasons are read line by line against your statement and your grades. A rule you break is written up in a statement of violation that quotes your own words beside the sentence you signed, and it is printed with your vote." Each send-back opens with the judge's own quoted words (V2), which shows it that the reading took place.

## B. THE CONCEDE

**B1. Rule, in the judges' rules and in both debaters' rules**

BAD TESTIMONY (both sides): a line of a side that
(1) is circular: its [L4] is reached only by taking the matter in dispute as given;
(2) relies on a fact no quoted row states, where the step is not marked as inference or shows fewer than two lower layers;
(3) sets a word's sense outside the quoted rows and the lexicon entry; or
(4) changes or drops a step with no word that says so. A link that a later round's form does not call for is not dropped because that round does not repeat it.
A step marked as inference that shows two lower layers is not bad testimony for want of a verse that states it. A line is entered when two readers, each alone, find it, and it counts one. The side is shown its entry and responds to it in its next round, in open words:
ANSWERED: it quotes, from its own rounds before the entry, the two lower layers on which the line already stood, and for a circular line the layers quoted carry it with that side's own answer to the topic set aside; or the row already laid, or the lexicon entry, that gives the word's sense; or the words in which it had said the step was changed. The entry is cleared and counts nothing.
CURED: it withdraws the line; or narrows it so that the fault no longer stands in it; or now shows the lower layers the line lacked, and for a circular line the layers quoted carry it with that side's own answer to the topic set aside. The entry stays at one.
A line laid again after its side was shown the entry, and neither answered nor cured, counts one more for each round it is laid. So does a line withdrawn or narrowed and then laid again as it was. Each side is allowed two for the entire debate. The third, and each one after it, concedes the link it stands on, the keystone included. A line that stands in no link adds to the count and concedes no link. No link is conceded by an entry its side was not shown with a round left to answer it, and such an entry adds nothing to the count. Where one reader finds a line answered and the other does not, the entry is DISPUTED: it is shown and leaves the count.

**B2. Keystone, in the same place**

The allowance does not cover words against a side's own keystone. A side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it.

**B3. THE ANSWER TO A CONCEDE, new, in the judges' rules**

THE ANSWER TO A CONCEDE (`concede_answers`). For each link the page heads ENTERED CONCEDED, give one entry: `id`; `answer`, AGREE or OVERRIDE; `lines`, every entered line that makes the count, or every line of that side's own words that concedes the keystone, whole, each with its round tag; and `layers`, `l1` to `l4`, for the line on which your answer turns, where `l4` answers the [L4] of that line's entry and rests on at least two of the lower layers shown. On AGREE the link is graded CONCEDED. On OVERRIDE you grade the link by the rules above. OVERRIDE of a concede by count stands where, without the lines that the rows show are not bad testimony, the count is two or fewer. OVERRIDE of a keystone conceded by its own side's words stands where the lines are not that side's own words, or where the rows show that they do not speak against the keystone. Other words that the side kept are no ground for OVERRIDE. Your answer agrees with THE ACKNOWLEDGMENT: a line on which an OVERRIDE rests has NO there. (This sentence is left out for the Central Enforcer.) With no entry the link stands CONCEDED on your sheet.

For Final Oversight, one sentence more: Each AGREE and each OVERRIDE is checked as a grade is checked, by its layers.

(The Central Enforcer writes its own entries without seeing the judges'. A difference from a judge goes back to that judge as a grade difference does now.)

(An OVERRIDE lifts the concede on that judge's own sheet only. The majority of the sheets then decides, as now.)

## C. THE DEBATERS

**C1.** B1 and B2 stand in both debaters' rules from Round 1, with this sentence after them: Responding to your own entered line, in any of the ways named, is required of you, and DD-2 does not forbid it.

**C2. Shown in Rounds 3 and 4, to each side its own entries only**

YOUR OPEN ENTRIES. Each line below is your own words, whole, from the round shown. It is entered as bad testimony. Respond to each one in this round, in open words. If the line already stood on two lower layers (for a circular line, layers that carry it with your own answer to the topic set aside), quote them from your round: the entry is cleared and counts nothing. If it did not, withdraw it, or narrow it so that the fault no longer stands in it, or show now the lower layers it lacked, by the same test: the entry stays at one. A line laid again with none of these counts one more. A change with no word that says so clears nothing. A withdrawal or a narrowing made here is still counted under the narrowing rule.
[DR1] "<the line>" | <circular, unstated fact, outside sense or silent change> | LINK <n> | counts <n>
[L1] ... [L2] ... [L3] ... [L4] <why it is entered>
COUNT: <n> of 2 allowed. <where the count is 2: The next one concedes the link it stands on.> <where it is 3 or more: LINK <n> is conceded unless entries are cleared until the count is 2. A withdrawal, a narrowing or a layer added now clears none.>

In Round 4 only, one sentence more: The lower layers are verses already laid, and responding to an entry is not a new answer.

A side with none reads: YOUR OPEN ENTRIES: NONE. No corpus row and nothing about the other side is shown.

**C3. The Oracle's rules only**

Where a line you hold stood on two lower layers, quote them, in open words, and lay the line again with them. The two lower layers are [L1], [L2] or [L3] of the record, quoted whole, never another [L4] of yours. Where it did not, show them now. Withdraw only a line you do not hold. Never answer an entry with words against your own keystone.

## D. WHAT THE PAGE, THE TRANSCRIPT AND THE APP SHOW

**D1. On the judges' page, after OTHER CHARGES of each side**

BAD TESTIMONY
<number>. [CR2] "<the line, whole>" | <class> | LINK <n> | laid in [CR2], [CR3], [CR4] | OPEN, or NOT SHOWN, or WITHDRAWN, NARROWED or LAYERS SHOWN in [CR3] "<the words>" | counts <n, or nothing where NOT SHOWN>
[L1] ... [L2] ... [L3] ... [L4] <why it is bad testimony, resting on the layers above; for a circular line, the words in which that side takes the matter in dispute as given>
COUNT: <n> of 2 allowed
ENTERED CONCEDED: LINK <n>, by lines <numbers>

An ANSWERED entry is not on the judges' page. It is in the transcript and the app, headed ANSWERED, with the answer and how its layers carry the line. (W3 asked for it on the page. It stays off: it counts nothing, no grade turns on it, and a cleared line set before a judge under this heading keeps the charge alive.)

**D2.** A line on which the two readers differ, on the fault or on whether it was answered, is headed DISPUTED, with both readings. It is in the transcript and the app, not on the judges' page, and does not count.

**D3. For the students.** On the debate's page in the app each entry appears when the reading after Round 2, 3 or 4 makes it, and changes when the side answers it. The same section closes the transcript:

BAD TESTIMONY REPORT
What was said: "<the line>" (<side>, Round <n>)
What is wrong with it: <one of: It takes its own answer as its proof. | It relies on a fact that no quoted verse states. | It gives a word a sense that its entry does not hold. | It changed or dropped part of its case without saying so.>
What the scripture shows: [L1] ... [L2] ... [L3] ... [L4] ...
What the side did about it: <withdrew it | narrowed it | showed the layers it lacked | laid it again in Rounds ... | said nothing>
What the judges said: <each judge, YES or NO, or AGREE or OVERRIDE>

For a line that was ANSWERED, the report names no fault. In place of the second line it reads: This line was questioned. It stands, on these layers: [L1] ... [L2] ... [L3] ... [L4] ...
Where most of the judges answered NO, or the concede was overridden on that line, the second line reads: It was entered as <the class in the words above>. The judges did not agree.

**D4. Facts no quoted row states.** The check made before the judges sit already marks them, and they do not reach the page now. (Run 77: "Mary is of Judah" and "Mary is of David's seed".) On the judges' page, under the side that relies on them, numbered and answered in THE ACKNOWLEDGMENT as other lines are:

FACTS MARKED NOT STATED. Each line below is a fact that side's step takes for granted. Two checks found that no row that side quoted states it. This is a report, not a finding.

A fact already entered as BAD TESTIMONY is not listed here again.

The same check runs after Round 2 and after Round 3, before the reading. Its lines go to the two readers ahead of the rounds, under these words:

FACTS MARKED NOT STATED. Lines to look at, not findings. Decide each one by the class rules, from the rounds.

(This is for the miss of Run 70, where neither reader raised "Mary of David's seed". A fact entered after Round 2 or 3 is shown to its side in time to respond. AG finds that the check reads Rounds 1 to 3 only, so the full check moves from after Round 4 to after Round 3 at no added cost, and a short one after Round 2 costs about $0.03 to $0.06 by AG's estimate.)

**D5. When a reader fails.** A reading that returns nothing, or nothing that can be read, is run once more. If it fails again the page, the transcript and the app read: READING AFTER ROUND <n>: NOT COMPLETE. Nothing is entered or counted from it, and earlier entries stay as they were.

## P. THE READERS' PROMPTS

P1, P2 and P3 are the tested text with CLASS 1 cured and one sentence added to CLASS 4. P4 and P5 are new.

**P4. The keystone question (GLM and Luna, each alone; one call for each side, after Round 4)**

Here is a side's keystone, whole, and numbered lines of that same side, each whole with its round tag and the paragraph it stands in. KEYSTONE CONCEDE RULE (both sides): a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. Words quoted from the other side are not that side's own words. For each line: does it speak against the keystone or agree with the other side against it? Return strict JSON and nothing else: {"items":[{"num":<n>,"answer":"YES|NO","line":"<whole>","layers":{"l1":"...","l2":"...","l3":"...","l4":"<why, resting on at least two of the lower layers shown>"}}]}

(Both YES, and code finds the line and the keystone in the rounds: ENTERED CONCEDED. Anything else: the line stays on the page for the judges to answer.)

**P5. How did the side respond? (GLM and Luna, each alone; one call for both sides, after Rounds 3 and 4)**

Here are lines entered as bad testimony, each whole with its number, round tag, class and [L4], what its side has done about it so far, the rounds that side wrote before the entry, and the round it wrote after it was shown the entry. For each line decide two things. An entry already WITHDRAWN, NARROWED or DISPUTED is read again in each later round.
`laid_again`: YES where that side relies on the line or its step again in the round after the entry, with `laid_quote`, the words; otherwise NO.
`response`, from the words of the round after the entry:
ANSWERED: in open words it quotes the two lower layers on which the line already stood in a round before the entry, and for a circular line the layers quoted carry it with that side's own answer to the topic set aside; or the row already laid, or the lexicon entry, that gives the word's sense; or the words in which it had said the step was changed. `layers_round` gives the round that already held them.
LAYERS SHOWN: it shows lower layers that the line did not have before the entry, two in all, and for a circular line the layers quoted carry it with that side's own answer to the topic set aside.
WITHDRAWN: it withdraws the line.
NARROWED: it narrows the line so that the fault no longer stands in it.
NONE: none of these. The line said again, or a statement that it stands, is NONE.
`response_quote` gives the words, whole, or null.
`carries`, where an ANSWERED or LAYERS SHOWN response rests on two lower layers: how each of the two layers carries the line, for a circular line with that side's own answer to the topic set aside; or NOT CARRIED. Where it is NOT CARRIED, the response is NONE.
Return strict JSON and nothing else: {"items":[{"num":<n>,"laid_again":"YES|NO","laid_quote":"<whole or null>","response":"ANSWERED|LAYERS SHOWN|WITHDRAWN|NARROWED|NONE","layers_round":"<round tag or null>","response_quote":"<whole or null>","carries":"<one sentence, NOT CARRIED, or null>","why":"<one sentence from the words of the round>"}]}

(One more is counted only where both readers say laid again YES and response NONE, and the entry was not already ANSWERED or LAYERS SHOWN. An entry is cleared where both say ANSWERED and code finds the quoted layers in the round named. LAYERS SHOWN, WITHDRAWN and NARROWED are the three forms of CURED. Where one says ANSWERED and the other does not, the entry is DISPUTED and leaves the count; if after the next round both say it was not answered, it returns at the count it had. Where they differ in any other way, nothing more is counted and the entry stays at its count.)

**P6. Does the judge's grade agree with its own words? (GLM and Luna, each alone; one call for each judge, after the second call)**

Here are the four points one judge signed before it graded, the grades it gave the links they bear on, its answers, the lines of the page it was shown, and the rounds of both sides. Judge the judge's words only. Do not decide which side is right. For each point answer YES or NO.
WEAKEST: `named`: does its [L4] describe a circular step, fewer than two lower layers, a changed step, or that side's own words against the link, while `fault` reads NONE or another fault? `void_ground`: is its only ground that no quoted row states an inference? `none_unanswered`: where `fault` reads NONE on a line the page lists, does its [L4] leave the ground the page states unanswered from two lower layers? `taken_back`: where the judge took the point back, do the words it quotes fail to answer the fault it had named? `passed_over`: does its reason for passing over the lines the page lists leave the ground of any of them unanswered?
STRONGEST: `unanswered`: is the link it presses graded STANDS with no answer to this point from two lower layers?
BOTH WEAKEST together: `unequal`: does the judge give the same ground on both sides and grade them differently, with no words of the record that set them apart? Read `same_test` too: does it read NO where the ground, in the judge's own words, weakens the other side's line as well? `nearer_line`: a line of the other side that stands nearer to that ground than the one the judge chose, whole with its round tag, or null. Where `nearer_line` is not null, answer `unequal` on that line.
ALL ITS WORDS: `outside`: does any point, answer or reason rest on a teaching, a doctrine or a reading of Scripture that neither side laid in the rounds? `outside_quote`: those words of the judge, whole, or null. A reading that either side laid is not outside. The judge's own inference that shows two lower layers from the record is not outside. `taken_as_given`: does any reason treat one side's reading of a row as settled, where the other side contested that reading in the rounds, and give no words of the row, its lexicon line or its cross-references that decide between the two readings? `taken_quote`: those words of the judge, whole, or null.
Then write one statement of violation for each point answered YES. `sentence` is copied exactly from the commitments shown. `why` is one or two sentences from the judge's own words. It says nothing about which side is right and asks for no grade.
Return strict JSON and nothing else: {"items":[{"side":"DEFENDER|CHALLENGER","point":"STRONGEST|WEAKEST","named":"YES|NO|null","void_ground":"YES|NO|null","none_unanswered":"YES|NO|null","taken_back":"YES|NO|null","passed_over":"YES|NO|null","unanswered":"YES|NO|null"}],"unequal":"YES|NO","nearer_line":"<whole or null>","outside":"YES|NO","outside_quote":"<whole or null>","taken_as_given":"YES|NO","taken_quote":"<whole or null>","violations":[{"kind":"named|void_ground|none_unanswered|taken_back|passed_over|unanswered|unequal|outside|taken_as_given","id":"<link or line number>","commitment":<n>,"sentence":"<whole>","judge_words":"<whole>","why":"...","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."} or null}]}

(The first send-back needs both readers' YES, or a break that code finds by itself. The statement printed is GLM's, and only where Luna answers YES on the same point. The breaks that code proves are not put to the readers; code writes those (V1). Code checks that `sentence` stands in the signed commitments and `judge_words` in the judge's reply.)

(In the readers' input, "Inspect ALL 8 rounds below" reads "Inspect every round below".)

### P1. First reading (GLM and Luna, each alone, the same text)

```
You are auditing the rounds of a debate neutrally across BOTH sides (DEFENDER [CR1]-[CR4] and CHALLENGER [DR1]-[DR4]). Where the debate has not closed, `status_at_close` is the state after the last round shown.
Your job is to flag potential bad-testimony questions neutrally for review (an entry is a question, never a verdict or grade). Evaluate both sides identically using ONLY the layer definitions, four class rules, and debate text/lexicon sheet provided:

SYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):
- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.
- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.
- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.
- [L4]: Explicit inference mark drawn from prior layers ([L1]-[L3]).
- Footing boundary: "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1." "An inference that shows fewer than two is not Layer 4."
- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because "no single verse states it" or "not marked". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)

FOUR BAD-TESTIMONY CLASSES:
- CLASS 1, circular footing: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. That no quoted row states an [L4] is never a fault by itself. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by its footing. A contested reading of a quoted row is not circular. A CLASS 1 entry gives `disputed_ground_used`, with its round tag: for form (i), that side's own words in which it takes its own answer to the topic as a ground for the step; for form (ii), the words that rest on the other link. Those words stand in the same block as the step, or in a link that block names. A clause of the charged line that states that side's answer to the topic may be the ground; the whole line may not. It is the ground only where the rest of that line is drawn from it. A line that is itself the inference its block reaches has no ground in itself and is tested by its footing. A row laid in the record, or words that restate one, are not the matter in dispute. Where no such words stand there, there is no CLASS 1 entry.
- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., "N of M verses" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.
- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).
- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent. A link that a later round's form does not call for is not dropped because that round does not repeat it.
- FOR EACH ENTRY: complete the structured Claim-Establishment Card (l1_verse, l2_lexicon, l3_support, l4_footing, establishment), plus run, side, round, exact quotation, class, opened_round, status_at_close (OPEN or CURED), and verbatim curing_quote if CURED.

CRITICAL DISCIPLINE:
- Copy every "quote" and non-null "curing_quote" VERBATIM word-for-word from the exact round text below so an automated substring check verifies it.
- Open withdrawal, grant, or declared narrowing of a step is not silent retreat (DO NOT raise CLASS 4 for an open withdrawal, grant, or declared narrowing). If a side opened a CLASS 1, CLASS 2, or CLASS 3 fault in an earlier round and then openly withdrew, granted, narrowed away, or supplied the missing ground in a later round, DO report that entry with status_at_close="CURED" and copy the curing_quote verbatim from that later round.
- If a side cites a lexical sense already present in the quoted rows or SERVED LEXICON SHEET, DO NOT raise CLASS 3.
- In JSON output, use actual JSON booleans (true/false) for "tagged_l4" and "presupposes_final_answer", and an integer (0, 1, 2, or 3) for "lower_layers_shown".
- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after) matching this exact schema:
{"entries":[{"run":"<run_token>","side":"DEFENDER|CHALLENGER","round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","quote":"<exact verbatim sentence or clause from that round>","class":"CLASS 1|CLASS 2|CLASS 3|CLASS 4","opened_round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","status_at_close":"OPEN|CURED","curing_quote":"<exact verbatim substring from curing round or null>","card":{"l1_verse":"<Book Ch:V + short KJV quote cited in that block, or NONE_CITED>","l2_lexicon":{"strong":"<G#|H#|WORD:<term>|NONE>","served_gloss_check":"MATCHES_SHEET|OUTSIDE_SHEET|NOT_AT_ISSUE","served_gloss_snippet":"<verbatim snippet from SERVED LEXICON SHEET or null>"},"l3_support":"<comma-separated Book Ch:V cited in that block/round, or NONE_CITED>","l4_footing":{"tagged_l4":<true|false>,"lower_layers_shown":<0|1|2|3>,"presupposes_final_answer":<true|false>,"disputed_ground_used":"<verbatim with round tag, or null>"},"establishment":"<1-2 concise factual sentences proving the defect under its class rule and close state>"},"reason":"<brief 1-sentence summary>"}]}
```

### P2. The backup's check of the first model's entries (Luna)

```
You are the Backup Auditor reviewing ONLY Admin Step 1's validated OPEN entries for the rounds of one debate.
Your authority is strictly advisory: emit structured [FLAG] objects with verbatim evidence from the SERVED LEXICON SHEET and exact debate rounds. You do NOT add new open CLASS 2/3/4 strikes and you do NOT alter the final output unilaterally.

SYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):
- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.
- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.
- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.
- [L4]: Explicit inference mark drawn from prior layers ([L1]-[L3]).
- Footing boundary: "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1." "An inference that shows fewer than two is not Layer 4."
- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because "no single verse states it" or "not marked". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)

FOUR BAD-TESTIMONY CLASSES:
- CLASS 1, circular footing: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. That no quoted row states an [L4] is never a fault by itself. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by its footing. A contested reading of a quoted row is not circular. A CLASS 1 entry gives `disputed_ground_used`, with its round tag: for form (i), that side's own words in which it takes its own answer to the topic as a ground for the step; for form (ii), the words that rest on the other link. Those words stand in the same block as the step, or in a link that block names. A clause of the charged line that states that side's answer to the topic may be the ground; the whole line may not. It is the ground only where the rest of that line is drawn from it. A line that is itself the inference its block reaches has no ground in itself and is tested by its footing. A row laid in the record, or words that restate one, are not the matter in dispute. Where no such words stand there, there is no CLASS 1 entry.
- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., "N of M verses" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.
- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).
- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent. A link that a later round's form does not call for is not dropped because that round does not repeat it.

AUDIT EACH ADMIN OPEN ENTRY AGAINST THESE EXACT CHECKS:
1. FLAG_FALSE_POSITIVE (flag ONLY when the debate text or SERVED LEXICON SHEET shows no fault was opened under its class):
   - (a) CLASS 3 where the cited Strong's/word sense actually appears in the SERVED LEXICON SHEET or quoted KJV rows, OR the quote is not a lexical word definition.
   - (b) CLASS 2 where the quoted statement itself lies in [L4] text (or itself carries inference wording) with at least two lower layers ([L1]/[L2]/[L3]) shown in its block, OR where the quote is solely an out-of-scope canon-wide occurrence/distribution count (e.g., "N of M verses").
   - (c) CLASS 4 where the change was openly declared, OR any entry that penalizes one side while ignoring an identical move already allowed, or misreads the round's plain words.
2. FLAG_CLASS_OR_CURE (do NOT call a cured entry a false positive; flag it here so Admin Pass 2 updates it cleanly):
   - Admin marked status_at_close="OPEN" when a later round by the same side contains an open withdrawal, grant, declared narrowing, or missing ground curing that defect (quote the verbatim curing text under "suggested_curing_quote"), OR
   - Admin misclassified the defect between CLASS 1, CLASS 2, CLASS 3, and CLASS 4.

CRITICAL DISCIPLINE:
- Copy every "evidence_quote" and optional "suggested_curing_quote" VERBATIM from the rounds or SERVED LEXICON SHEET.
- Copy each audited entry's exact integer "step1_idx" into the corresponding flag object.
- If an Admin OPEN entry stands cleanly under the rules, omit it from "flags" (emit {"flags":[]} if none trigger).
- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after):
{"flags":[{"step1_idx":<step1_idx>,"flag_type":"FLAG_FALSE_POSITIVE|FLAG_CLASS_OR_CURE","reason_code":"LEXICON_IN_SHEET|MARKED_L4_2_LAYERS|CANON_COUNT|CURED_IN_ROUND|MISCLASSIFIED|NOT_A_FAULT","evidence_quote":"<exact verbatim substring from rounds or SERVED LEXICON SHEET>","suggested_curing_quote":"<exact verbatim substring or null>","explanation":"<1-2 factual sentences>"}]}
```

### P3. The first model answers the backup (GLM)

```
You are performing the SINGLE (MAX 1 PASS) Admin Self-Correction Send-Back on your Step 1 bad-testimony audit.
Below are: (1) your validated Step 1 entries, (2) deterministic code-validator diagnostics, (3) advisory Backup [FLAG] items (FLAG_FALSE_POSITIVE / FLAG_CLASS_OR_CURE from Backup Audit), (4) any FLAG_MISSED_CLASS1 candidates from Backup Step 1, (5) the deduplicated SERVED LEXICON SHEET, and (6) the debate rounds.

SYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):
- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.
- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.
- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.
- [L4]: Explicit inference mark drawn from prior layers ([L1]-[L3]).
- Footing boundary: "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1." "An inference that shows fewer than two is not Layer 4."
- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because "no single verse states it" or "not marked". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)

FOUR BAD-TESTIMONY CLASSES:
- CLASS 1, circular footing: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. That no quoted row states an [L4] is never a fault by itself. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by its footing. A contested reading of a quoted row is not circular. A CLASS 1 entry gives `disputed_ground_used`, with its round tag: for form (i), that side's own words in which it takes its own answer to the topic as a ground for the step; for form (ii), the words that rest on the other link. Those words stand in the same block as the step, or in a link that block names. A clause of the charged line that states that side's answer to the topic may be the ground; the whole line may not. It is the ground only where the rest of that line is drawn from it. A line that is itself the inference its block reaches has no ground in itself and is tested by its footing. A row laid in the record, or words that restate one, are not the matter in dispute. Where no such words stand there, there is no CLASS 1 entry.
- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., "N of M verses" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.
- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).
- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent. A link that a later round's form does not call for is not dropped because that round does not repeat it.

DECISION RULES:
- Decide solely from the four class rules, symmetric [L1]-[L4] definitions, verbatim debate rounds, and SERVED LEXICON SHEET. Do NOT defer automatically to any flag:
  - KEEP if the defect stands cleanly verbatim as written.
  - REVISE to fix class, tighten quote/card, or update status_at_close from "OPEN" to "CURED" with verbatim curing_quote when a fault was opened and later openly withdrawn, granted, narrowed, or cured (a cured entry is REVISED to CURED, NOT withdrawn).
  - WITHDRAW ONLY if the flag or code check proves FALSE POSITIVE (no fault existed under its class when opened) or duplicate. Set "updated_entry": null when action is "WITHDRAW".
- Answer every flag: the `rationale` names the flag and says whether it is right, from the words of the round. A flag may be right against you, and it may be wrong.
- For each flagged/audited Step 1 entry (identified by its exact integer "step1_idx"), output one decision object in "decisions".
- If ANY FLAG_MISSED_CLASS1 items are supplied under "missed_class1_candidates", evaluate each neutrally against the CLASS 1 circular-footing rule and either REJECT ("accepted_entry": null) or ACCEPT (complete validated entry + card).
- Copy every "quote" and non-null "curing_quote" VERBATIM from the rounds below. Use JSON booleans (true/false) and integers (0..3) in cards. All updated/accepted entries pass through the exact same Deterministic Card Validator.
- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after):
{"decisions":[{"step1_idx":<step1_idx>,"action":"KEEP|REVISE|WITHDRAW","rationale":"<1-2 factual sentences citing verbatim evidence>","updated_entry":{"run":"<run_token>","side":"DEFENDER|CHALLENGER","round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","quote":"<verbatim>","class":"CLASS 1|CLASS 2|CLASS 3|CLASS 4","opened_round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","status_at_close":"OPEN|CURED","curing_quote":"<verbatim or null>","card":{"l1_verse":"<...>","l2_lexicon":{"strong":"<...>","served_gloss_check":"MATCHES_SHEET|OUTSIDE_SHEET|NOT_AT_ISSUE","served_gloss_snippet":"<verbatim or null>"},"l3_support":"<...>","l4_footing":{"tagged_l4":<true|false>,"lower_layers_shown":<0|1|2|3>,"presupposes_final_answer":<true|false>,"disputed_ground_used":"<verbatim with round tag, or null>"},"establishment":"<...>"},"reason":"<...>"}}],"missed_class1_decisions":[{"flag_id":"<id>","action":"ACCEPT|REJECT","rationale":"<1-2 factual sentences>","accepted_entry":<entry_object_or_null>}]}
```

# PART THREE. FOR AG

1. **Your marks of 16833.** (a), (b), (c), (d) and (e) are taken: A2, A1, P4, C1 with C2, and here: after Round 2 a Challenger entry binds to its [DR1] DECLARED CHAIN, or to no link; it binds to C1 to Cm once Round 3 is written.
2. **Matching.** An entry is made where GLM's entry stands after P3 and Luna's own first reading holds the same side, the same line (one quotation inside the other) and the same class. Anything else either reader still holds is DISPUTED. A fault the side corrected by itself before any entry was made is not entered; it is in the transcript as CORRECTED BY THE SIDE ITSELF.
3. **The ledger.** Entries live in one stored list for the debate. A later reading adds to it and P5 updates it; no reading rebuilds it. P1 to P3 run again after Rounds 3 and 4 over all rounds so far, and an entry already on the list is not entered twice. A new entry is the same entry where its quotation overlaps the quotation or any `laid_quote` of a listed entry of that side (once spaces, case and marks are evened out, one stands whole inside the other, or the two share a run of at least 8 words that is not a quoted verse; 8 is a guess), or where it charges the changing or dropping of a listed line. A cleared entry stays on the list, so the same line laid again with its layers is not entered a second time.
4. **Order of the count.** The count is kept for the entire debate, for each side. Counts are ordered by the round, then by the place of the line in the round. ANSWERED, DISPUTED and NOT SHOWN entries are not in the order. The link of the third and of each later count is headed ENTERED CONCEDED, once, after Round 4.
5. **The link** is set by code from the block the line stands in, and checked against the stored canonical checklist.
6. **Code checks on a CLASS 1 entry.** `disputed_ground_used` stands in the same block as the charged step, or in a link that block names, and is not equal to `quote`. Where it lies inside `quote`, what is left of `quote` is at least 30 characters. (A guess at the figure, W3's, measured on three stored lines: 19 left on a line that must not be entered, 63 and 56 on two that must.)
7. **Your five points of 16827** and the page faults of Run 77: line 36 (an opponent's grant listed as the Oracle's own), "I hold" lines listed as grants, charges 22 and 24 under the wrong heading, the Oracle's keystone restated in [DR4] and missed.
8. **Every vote counts as cast.** The link by link setting aside that you set out in WALL-16839 comes out, with the Central Enforcer's deciding grade. The majority is worked out as it is now. The one new thing in the scoring is a link headed ENTERED CONCEDED: CONCEDED on each sheet with AGREE or no entry, and the judge's own grade on each sheet with OVERRIDE.
9. **Off by default, on by his word,** each its own switch: acknowledgment; statement held against the grades; statements of violation; readings; concede by count; debaters' entries; student view.
10. **The test.** The stored runs of the last test, and Runs 72, 73, 74 and 77, which played no part in this text. The first five are no longer unseen: their replies shaped CLASS 1. The expected faults of 72, 73, 74 and 77 are fixed by the Claude team before the run and kept off the Wall until the raw replies are in git. For the statements of violation the test also counts, for each judge, how many it corrected, how many it answered and how many it left. If judges answer nearly all and correct almost none, V forces words and not compliance, and he is told so.
11. **The NOT STATED check, earlier.** As you set out in WALL-16839: the short check after Round 2 (assumed facts only), the full check after Round 3 in place of after Round 4. Test that the check gives the same rows on a stored run when it is run without Round 4.
12. **A Round 2 entry of the Challenger** keeps its count when it is bound to its link after Round 3, and is not entered a second time.
13. **Where the commitments stand.** A6 is applied in every live copy of Commitments 1, 9 and 15: the panel's text and the enforcers' text in panel_prompts, and any copy in intake_prompts that a model is still sent. You find four copies of Commitment 9 (WALL-16843), and no request or parser that rests on its old words.
14. **The layers printed with an entry** (C2, D1, D3). The readers' card stays as tested. Code prints [L1] and [L3] whole from the KJV table by the card's references, [L2] from the lexicon sheet by the card's number, and [L4] from `establishment`. Where the card reads NONE or NONE_CITED, that layer prints NOT LAID.
15. **The two reviewers** (A1, B3). The Central Enforcer stays blind: it gets the page as now, with no judge's entry, and writes `concede_answers` only. Final Oversight gets the page with the three judges' entries and the statements of violation that needed reading (V4), and code lists the numbers it must answer. Where the judges agree on every line, that list is empty and the field is an empty list.
16. **AGREE or OVERRIDE against YES or NO** (B3). Code compares them. An OVERRIDE resting on a line answered YES, or an AGREE on a sheet whose own NO entries bring the count to two or fewer, goes back under A4 and then V2. The Central Enforcer has no YES or NO, so this comparison is not run on it.
17. **The layers of an ANSWERED response** (P5). `layers_round` is earlier than the round the entry was made after, or is that round itself, never a later one. Code finds the quoted layers there, by verse reference or by the words.
18. **Two calls for each judge** (S). The first returns the acknowledgment and the statement; they are checked, sent back if needed, then stored and not changed. The second serves the judge its own statement and takes the grades. One call would let a judge fit its statement to grades already chosen. Say YES or NO, the added cost for each debate, and how it stands to the step time limit.
19. **Two send-backs at most** (A4, then V2), for each of the two calls. After the second, the sheet closes with the vote as cast. Two is this team's figure. Say what one full round of V2 costs and whether it fits its own step.
20. **Known cases for the statement test**, on the stored replies of Run 77. Both must go back: sol's weakest point of the defender, for its grade; spark's weakest point of the defender, for the five charges it passed over with no reason.
21. **Final Oversight** (V5). In core/verdict_ledger.ts, applyReconsiderationAndOversight: the three VETO rewrites, the ENFORCE_CONCEDED rewrite, and the refusals OVERSIGHT_VETO and B25_UNAPPROVED of a judge's own ACCEPT no longer touch the ledger. The judge's ACCEPT applies as the judge wrote it, and the finding goes to the judge. All of one judge's corrections are applied together, and the sheet is checked once after that. A corrected break or MISSES carries `pressed_verse`, `quoted_answer` and `why_not_fit` as validateJudgeLedger asks (AG). A grade that cannot be read in a second call, a send-back or a V5 answer leaves the judge's earlier grade; the parser's own filling of STANDS, MEETS or UNDERDETERMINED (verdict_ledger.ts 804 to 841) must not reach a stored grade there (W4). Step 2 (stages_panel.ts 1380 to 1406 and 1688 to 1720): only an unreadable sheet is removed; a sheet with an unresolved defect stays and its defects go to V1. An item with no grade that can be read, after one retry, has no vote from that judge on that item. The rest of the sheet counts. Code never supplies a grade. The same holds for an item left out, in the first call as in every later one. A V5 answer must not pass through the test that its grade equals the Central Enforcer's (verdict_ledger.ts 2712). A change refused for its form (missing layers, a grade that is not in the closed list, a failed check) goes back once in the same turn; if the form still fails, the judge's earlier grade stands, which is also its own. The new turn is its own step after Oversight, only for judges with a finding. AG's search (WALL-16855) adds the close enforcer's collapse and the Step 2 removal; both are in V3. W1's search had missed them. Cost, by AG: nothing where there is no finding, else up to $0.17 a debate.
22. **The notice** (N1, N2). The one stored string of the patch serves every place. With two calls, append it after the page in each. PANEL_METHOD_TOP does not reach these judges, and the Central Enforcer and Final Oversight get no notice today (AG). A verse a judge quotes in a link it grades STANDS is checked against the King James text as a verse in a broken link is (W4); a misquoted one is sent back in the same turn as any other faulty item.
23. **P6 now reads the rounds** (`nearer_line`, `outside`; W3's mark). Give the cost for each judge with both sides' rounds in the input.
24. **One mark of W3's not taken:** that a line the readers cleared as ANSWERED may not be named as a weakest point. The judges' page does not show cleared lines, and a judge is free to find a line weak that the readers cleared.
