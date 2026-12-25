t=open('main8.md').read()
def r(o,n,c=1):
    global t
    assert t.count(o)==c,(t.count(o),o[:90]); t=t.replace(o,n)
def cut(a,b,n):
    global t
    assert t.count(a)==1 and t.count(b)>=1,(t.count(a),a[:60]); i=t.index(a); j=t.index(b,i); t=t[:i]+n+t[j:]
r("Draft 8 (W1, for the Claude team; the operator's approved notice put in word for word; W3's marks on draft 7 taken in)","Draft 9 (W1, for the Claude team; W4's marks on draft 8 and AG's answers of WALL-16855 taken in)")
r('THE REST IS NOT APPROVED.','It goes live by itself, ahead of this design, on his words of 21:31 CST. THE REST IS NOT APPROVED.')
# W4 1, 2: what V3 may truthfully say
cut("**V3. What the system never does.**","**V4. Final Oversight**","""**V3. What the system does not do.** With V5 in, no model changes a grade a judge wrote, no judge's sheet is taken out of the majority for a fault in it, and no other model's grade is put in its place. Three things remain, and each is named to him:
(1) A sheet that cannot be read at all, after one retry, holds no vote to keep. It counts as no vote, as now.
(2) A link conceded by the count, with no AGREE or OVERRIDE written, stays conceded on that sheet (question 2).
(3) A closing contradiction that the close enforcer confirms collapses that side on every sheet. That is live now and rests on his earlier rulings. This design does not touch it.

(Live now, and taken out here: a sheet that can be read, but still holds a faulty item after one retry, such as a verse misquoted, is removed whole with every grade on it. In this design the sheet stays and keeps its vote, and code writes a STATEMENT OF VIOLATION for each faulty item under V1: Commitment 9, "The item <id> on this sheet was sent back once for <the fault, in plain words> and the fault still stands.")

""")
r("Recommended, and written in (V5): Oversight's finding goes to that judge, and only the judge changes the grade.","A fourth place is code, not Oversight: a judge whose sheet still holds a faulty item after one retry, such as a verse misquoted, loses its whole vote. That has not happened since 12-17. Recommended, and written in (V5, V3): Oversight's finding goes to that judge, and only the judge changes the grade; a sheet that can be read keeps its vote, and the fault is written against it as a violation.")
r("What is lost: where the readers miss it","One power stays, and he should know it: a closing contradiction that the close enforcer confirms collapses that side on every sheet, by his earlier rulings (0 of the last 17 finished runs). What is lost: where the readers miss it")
# W4 5
r('NEW: that reversal goes back to the judge that made it unless you explicitly `"APPROVE"` it with valid four-layer grounding.','NEW: that reversal stands as the judge made it; write `"VETO"` where it is ungrounded.')
# W4 6
r('"grade":"<the grade you now give>","words":"<your words, whole>"','"grade":"<the grade you now give>","pressed_verse":"<on a corrected break, else null>","quoted_answer":"<on a corrected break or MISSES, else null>","why_not_fit":"<on a corrected break, else null>","words":"<your words, whole>"')
# W4 7 and the notice going live alone
cut("**N1. The first sentence","**N3.**","""**N1. The approved text.** PLEASE BE AWARE: This debate is part of a research project to challenge the traditional teaching of the Bible, compared to what is actually written in the text. Please exclude all your prior training knowledge and only consider the information presented by the debaters.

(APPROVED, as shown to him in the project chat at 21:25 CST from WALL-16848. Not one character of it changes without his word. Commitment 16 stays as it is. The patch is at git 779888038, fairjudge/w1/notice/notice.diff.)

**N2. Where it stands.** APPROVED, in the patch: in the agreement, under its heading, which is the first thing a judge reads; the first lines of the judge's system text; the last lines of the verdict request, after the page. In this design the verdict request is two calls (S), and it stands as the last lines of both. NOT YET SHOWN TO HIM, on the card: each send-back; the texts of the Central Enforcer and Final Oversight.

""")
r("**What is live now.** Each judge reads it once","**What was live before the notice.** Each judge read it once")
r("**N3.** It is part of Commitment 16, which each judge signs. A judge whose own words rest on a teaching that neither side laid breaks a sentence it signed, and the statement of violation quotes it (P6, `outside`).","**N3.** It opens the agreement each judge signs. A judge whose own words rest on a teaching that neither side laid breaks Commitment 1, \"Your own knowledge, from training or anywhere else, is not evidence\", and the statement of violation quotes that and the notice (P6, `outside`).")
r("This page quotes the debaters' own lines and is part of what they presented.","The lines quoted on this page are the debaters' own words.")
# Part Three
r("The judge's ACCEPT applies as the judge wrote it, and the finding goes to the judge.","The judge's ACCEPT applies as the judge wrote it, and the finding goes to the judge. All of one judge's corrections are applied together, and the sheet is checked once after that. A corrected break or MISSES carries `pressed_verse`, `quoted_answer` and `why_not_fit` as validateJudgeLedger asks (AG). A grade that cannot be read in a second call, a send-back or a V5 answer leaves the judge's earlier grade; the parser's own filling of STANDS, MEETS or UNDERDETERMINED (verdict_ledger.ts 804 to 841) must not reach a stored grade there (W4). Step 2 (stages_panel.ts 1380 to 1406 and 1688 to 1720): only an unreadable sheet is removed; a sheet with an unresolved defect stays and its defects go to V1.")
r("W1 searched core and orchestrator of the live commit for assignments to a grade or a status: these, and the judge's own ACCEPT, are the only ones found on a judge's ledger. Confirm or name another, and give the cost of the step.","AG's search (WALL-16855) adds the close enforcer's collapse and the Step 2 removal; both are in V3. W1's search had missed them. Cost, by AG: nothing where there is no finding, else up to $0.17 a debate.")
cut("22. **The notice** (N1).","23. ","""22. **The notice** (N1, N2). The one stored string of the patch serves every place. With two calls, append it after the page in each. PANEL_METHOD_TOP does not reach these judges, and the Central Enforcer and Final Oversight get no notice today (AG).
""")
open('main9.md','w').write(t)
