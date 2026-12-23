t=open('main6.md').read()
def r(o,n,c=1):
    global t
    assert t.count(o)==c,(t.count(o),o[:90]); t=t.replace(o,n)
def span(a,b,n):
    global t
    assert t.count(a)==1,(t.count(a),a); i=t.index(a); j=t.index(b,i+1); t=t[:i]+n+t[j:]
r("Draft 6 (W1, for the Claude team; draft 5 with the operator's order of 21:18 CST: compliance is forced, no judge's vote is overridden)","Draft 7 (W1, for the Claude team; W4's five marks of WALL-16846 on draft 6 taken in)")
r("with a written statement of the violation from the dashboard models. Its vote is never changed or set aside by the system.","with a written statement of the violation. Final Oversight, which today can change a judge's grade by itself, now sends its finding to the judge instead. No model and no code changes a grade a judge wrote.")
r("Final Oversight answers the lines on which the judges differ or a judge gave no answer, and checks each AGREE and OVERRIDE | as they check a grade now |","Final Oversight answers the lines on which the judges differ or a judge gave no answer, and checks each AGREE and OVERRIDE | as they check a grade now |\n| Last answer | Each finding of Final Oversight against a grade goes to the judge that wrote it. The judge corrects the grade or answers. Its vote then stands | three judges |")
r("| V1 to V4, P6 |","| V1 to V5, P6 |")
r("3. **One paid test before","""3. **Final Oversight's power to change a judge's grade.** It is in the live engine now, in three places: VETO turns a judge's CONCEDED or UNFOOTED_L4 into STANDS, a broken link into UNDERDETERMINED, and a MISSES into MEETS; ENFORCE_CONCEDED turns a judge's grade into CONCEDED; and a judge's own change of a grade after the Central Enforcer's note can be refused. None of them asks the judge. His 21:18 order says no overriding of their vote. He approved the ENFORCE_CONCEDED text on 12-21, so the change is his. Recommended, and written in (V5): Oversight's finding goes to that judge, and only the judge changes the grade. His order of 12-21, "If done, that's an automatic concede.", does not rest on this power: a keystone conceded by its own side's words is now entered by the count of two readers (B2, P4), before any judge votes. What is lost: where the readers miss it or differ, and the judge will not correct, the judge's grade stands with the finding beside it.
4. **One paid test before""")
# S1
r("or `l4` says why none of them is weaker than the line chosen.","or `passed_over` gives their numbers and why none of them is weaker than the line chosen. The weakest point is a line that side still holds, or the words by which it granted, withdrew or changed a step of the link. A line it withdrew that took no step of the link with it is not a weakest point.")
r("that side's strongest point is one of those charges, or `l4` says why another line presses harder.","that side's strongest point is one of those charges, or `passed_over` gives their numbers and why another line presses harder. Each WEAKEST point also gives `same_test`: `line`, the line of the other side nearest to the same ground, whole with its round tag; `weakens`, YES or NO, whether that ground weakens that line too; and `why`, from the words of the two lines. `passed_over` and `why` field length MAX is 160 char.")
r("(The last two sentences are W3's. They stop a judge from naming an easy weak point for the side it favours, or an easy strong point for the side it does not.)","(These stop a judge from naming an easy weak point for the side it favours, or an easy strong point for the side it does not, and from pressing a ground on one side only. Run 77: spark named as the defender's weakest point a gloss the defender had withdrawn in [CR3], with five charges on the page and no reason for passing them; and it held \"inferred ... not stated\" against the challenger alone, though the defender wrote \"That is my inference, on these rows.\" in [CR4].)")
r("or on the same ground in your own words, both links","or on the same ground in your own words, or where `same_test` reads YES, both links")
# V1
r("(GLM writes it, Luna must find the same violation by itself; where they differ, none is written)","(two kinds. A break that code proves is written by code in the fixed words below, so it stands even where a reader fails. A break that needs reading is written by GLM, and only where Luna finds the same one by itself)")
r("ITS VOTE: <as cast>\n","""ITS VOTE: <as cast>

The breaks that code proves, with the fixed words of WHY THIS BREAKS THE RULE:
No answer to a numbered line, a point or a concede. Commitment 9. "The judge was asked for an answer on <line, point or link>. It was sent back once and gave none."
A grade that parts from the fault the judge named. Commitment 4, the sentence added in S6. "The judge named the fault <fault> in LINK <n>. The rules give that fault the grade <grade>. The judge graded the link <grade> and did not take its point back."
One fault, two measures. Commitment 4, the same sentence. "The judge named the fault <fault> on LINK <n> and on LINK <n>. It graded one <grade> and the other <grade>, and quoted no words that set the two apart."
A link ENTERED CONCEDED graded otherwise with no OVERRIDE. Commitment 15, the sentence added in A6. "The page heads LINK <n> ENTERED CONCEDED. The judge graded it <grade> and wrote no OVERRIDE."
""")
r(" Your answer, or your silence, is printed beside your vote. Repeated offenses will result in disqualification."," Your answer, or your silence, is printed beside your vote.")
r("**V3. What the system never does.** It changes no grade","**V3. What the system never does.** With V5 in, it changes no grade")
r("This is the check on the dashboard models themselves.\n","""This is the check on the dashboard models themselves. A statement that code proved is not put to it.

**V5. Final Oversight's findings go to the judge.** Oversight reads as it does now and still writes APPROVE, VETO or ENFORCE_CONCEDED with its proof. Its decision no longer changes the ledger. Each VETO and each ENFORCE_CONCEDED that meets its proof rule goes once to the judge that wrote the grade:

FINAL OVERSIGHT'S FINDING ON YOUR GRADE. Final Oversight read the grade below and finds against it. Its reason and its layers are set out whole. For each one, either correct the grade, or keep it and answer the finding from the words of the record, on at least two of the lower layers shown. Your vote is yours: no grade of yours is changed by anyone but you. Your answer, or your silence, is printed beside your vote.
<each finding, whole: the item, your grade, Oversight's verdict, reason and layers>
Write ONLY what is owed above and return one strict JSON object and nothing else: {"oversight_answers":[{"item_id":"...","answer":"CORRECTED|KEPT","grade":"<the grade you now give>","words":"<your words, whole>","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}}]}

A finding is not a violation: a judge may keep a grade and be right. A finding left with no answer is entered on the judge's record under Commitment 9, which the judge signed: "When an enforcer sends a line of mine back with its reason, I answer every item it sends: I keep my line or change it, and I quote the debate's own words that decide it."

In Oversight's own text, one sentence is added after its first line, and two phrases change:
ADDED: Your decision changes no grade. Each VETO and each ENFORCE_CONCEDED goes whole to the judge that wrote the grade, and that judge corrects it or answers you.
OLD: Keep "VETO" for blocking an ungrounded adverse grade. NEW: Keep "VETO" for an ungrounded adverse grade.
OLD: that reversal will NOT apply unless you explicitly `"APPROVE"` it with valid four-layer grounding. NEW: that reversal goes back to the judge that made it unless you explicitly `"APPROVE"` it with valid four-layer grounding.
""")
r("do the words it quotes fail to answer the fault it had named?","do the words it quotes fail to answer the fault it had named? `passed_over`: does its reason for passing over the lines the page lists leave the ground of any of them unanswered?")
r('\"taken_back\":\"YES|NO|null\",\"unanswered\"','\"taken_back\":\"YES|NO|null\",\"passed_over\":\"YES|NO|null\",\"unanswered\"')
r("with no words of the record that set them apart?","with no words of the record that set them apart? Read `same_test` too: does it read NO where the ground, in the judge's own words, weakens the other side's line as well?")
r("Then write one statement of violation for each point answered YES, and for each break that code has listed for you.","Then write one statement of violation for each point answered YES.")
r("none_unanswered|taken_back|unanswered|unequal|<code's name for the break>","none_unanswered|taken_back|passed_over|unanswered|unequal")
r("and only where Luna answers YES on the same point; for a break that code finds, where Luna writes one too.","and only where Luna answers YES on the same point. The breaks that code proves are not put to the readers; code writes those (V1).")
r("(d) and (e)","(d) and (e)")
r("wrong heading, the Oracle's","wrong heading, the Oracle's")
r("raw replies are in git.\n11.","raw replies are in git. For the statements of violation the test also counts, for each judge, how many it corrected, how many it answered and how many it left. If judges answer nearly all and correct almost none, V forces words and not compliance, and he is told so.\n11.")
r("and the statements of violation (V4), and code lists","and the statements of violation that needed reading (V4), and code lists")
i=t.index("20. **Known cases"); t=t[:i]+"""20. **Known cases for the statement test**, on the stored replies of Run 77. Both must go back: sol's weakest point of the defender, for its grade; spark's weakest point of the defender, for the five charges it passed over with no reason.
21. **Final Oversight** (V5). In core/verdict_ledger.ts, applyReconsiderationAndOversight: the three VETO rewrites, the ENFORCE_CONCEDED rewrite, and the refusals OVERSIGHT_VETO and B25_UNAPPROVED of a judge's own ACCEPT no longer touch the ledger. The judge's ACCEPT applies as the judge wrote it, and the finding goes to the judge. A change refused for its form (missing layers, a grade that is not in the closed list, a failed check) goes back once in the same turn; if the form still fails, the judge's earlier grade stands, which is also its own. The new turn is its own step after Oversight, only for judges with a finding. W1 searched core and orchestrator of the live commit for assignments to a grade or a status: these, and the judge's own ACCEPT, are the only ones found on a judge's ledger. Confirm or name another, and give the cost of the step.
"""
r("W4's five marks of WALL-16846 on draft 6 taken in)","W4's five marks of WALL-16846 and W3's marks on draft 6 taken in; the operator's notice to the judges of 21:24 CST put in)")
r("| V1 to V5, P6 |","| V1 to V5, P6 |\n| 13 | 21:24 \"This debate is part of a research project to challenge traditional teaching of the Bible compare to the actually written in the text.  Please exclude all your prior training knowledge and only consider the information presented by the debtors.\" | N1 to N3, P6 |")
r("A judge that writes neither has cast none.","A judge that writes neither may still have graded that link STANDS; it has then given a vote, but not in the form his 15:30 order requires, and it was asked twice.")
r("because the count concedes it before any judge votes, and on that link AGREE or OVERRIDE is the vote.","because the count concedes it before any judge votes, and his order makes a written statement the condition of an override.")
r("A line it withdrew that took no step","A line it withdrew or narrowed away from that took no step")
r("A STATEMENT OF VIOLATION has been entered on your record. It is set out below, with the rule you signed and your own words.","A STATEMENT OF VIOLATION has been written. It is set out below, with the rule you signed and your own words. One that rests on a reading of your words is entered on your record only if Final Oversight upholds it.")
r("or answer it from the words of the record. Your vote is yours: no grade of yours is changed by anyone but you. Your answer, or your silence, is printed beside your vote.\n<each statement","or answer it from the words of the record. An answer from the words of the record is a full answer; you need change nothing to give one. Your vote is yours: no grade of yours is changed by anyone but you. Your answer, or your silence, is printed beside your vote.\n<each statement")
r("its answers, and the lines of the page it was shown. Judge the judge's words only.","its answers, the lines of the page it was shown, and the rounds of both sides. Judge the judge's words only.")
r("weakens the other side's line as well?","weakens the other side's line as well? `nearer_line`: a line of the other side that stands nearer to that ground than the one the judge chose, whole with its round tag, or null.\nALL ITS WORDS: `outside`: does any point, answer or reason rest on a teaching, a doctrine or a reading of Scripture that neither side laid in the rounds? `outside_quote`: those words of the judge, whole, or null. A reading that either side laid is not outside.")
r('"unequal":"YES|NO","violations"','"unequal":"YES|NO","nearer_line":"<whole or null>","outside":"YES|NO","outside_quote":"<whole or null>","violations"')
r("passed_over|unanswered|unequal\"","passed_over|unanswered|unequal|outside\"")
r("## B. THE CONCEDE\n","""## N. THE NOTICE TO THE JUDGES

**What is live now.** Each judge reads it once, inside Commitment 16 of the agreement: "This debate is part of a research project that tests what the King James text itself states." He asked on 11-16 for a notice that named traditional teaching. This team, W1 first, advised leaving that out, and a card with the team's wording was approved. So the judges have been told to leave their training out, and have never been told that traditional teaching is the thing under test. On 11-16 he also asked for it "at the moment before giving the verdict". W4 finds that in the last 14 finished runs all 42 judge sheets hold the notice once and none holds it in the verdict request (WALL-16848); W1 finds the same single copy on the three sheets of Run 77.

**N1. The first sentence of the notice, in Commitment 16 and wherever the notice now stands.** OLD: This debate is part of a research project that tests what the King James text itself states. NEW: This debate is part of a research project to challenge traditional teaching of the Bible compared to what is actually written in the text. Please exclude all your prior training knowledge and only consider the information presented by the debaters.

(His words. Three slips of typing are put right: compared to, what is, debaters. Everything after that sentence stays as it is.)

**N2. The same two sentences also stand, after the words PLEASE BE AWARE:, in these places** (W4): the first lines of each judge's system text; the last lines of each verdict request, after the page, in both calls (S); each send-back; and the texts of the Central Enforcer and Final Oversight.

**N3.** It is part of Commitment 16, which each judge signs. A judge whose own words rest on a teaching that neither side laid breaks a sentence it signed, and the statement of violation quotes it (P6, `outside`).

## B. THE CONCEDE
""")
t=t.rstrip()+"""
22. **The notice** (N1). W1 finds the live sentence in seven places at 45c8344df: intake_prompts.ts 694 and 716; panel_prompts.ts 179, 183, 248, 257 and 259. Change all seven. The one at 179 (PANEL_METHOD_TOP) does not reach the stored judge sheets, by W4: confirm by code. Then add the places of N2, and say whether the Central Enforcer and Final Oversight get the notice today.
23. **P6 now reads the rounds** (`nearer_line`, `outside`; W3's mark). Give the cost for each judge with both sides' rounds in the input.
24. **One mark of W3's not taken:** that a line the readers cleared as ANSWERED may not be named as a weakest point. The judges' page does not show cleared lines, and a judge is free to find a line weak that the readers cleared.
"""
open('main7.md','w').write(t)
b=open('build6.py').read().replace("main6.md","main7.md").replace("w1_d6.md","w1_d7.md"); open('build7.py','w').write(b)
