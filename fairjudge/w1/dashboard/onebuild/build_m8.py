# draft 8, open: add W4 / AG marks on draft 7 before running
t=open('main7.md').read()
def r(o,n,c=1):
    global t
    assert t.count(o)==c,(t.count(o),o[:90]); t=t.replace(o,n)
# W3 mark 2 on the notice: kept out of his words, put on the page instead
r("## B. THE CONCEDE\n","""**N4. On the judges' page, under its heading** (W3): This page quotes the debaters' own lines and is part of what they presented.

(Without it, "only consider the information presented by the debaters" could be read against the page. It stands on the page, so his notice stays in his words.)

(W3 also offers one line after his sentence: "This favours neither seat: either debater may hold the traditional reading." The word "challenge" could be read as the Challenger's side. It is not written in. It is his to add or leave.)

## B. THE CONCEDE
""")
# operator approval 21:27 CST 12-22: the notice exactly as shown to him at 21:25 (WALL-16848 text)
OLDN="This debate is part of a research project to challenge traditional teaching of the Bible compared to what is actually written in the text. Please exclude all your prior training knowledge and only consider the information presented by the debaters."
APP="PLEASE BE AWARE: This debate is part of a research project to challenge the traditional teaching of the Bible, compared to what is actually written in the text. Please exclude all your prior training knowledge and only consider the information presented by the debaters."
r("Draft 7 (W1, for the Claude team; W4's five marks of WALL-16846 and W3's marks on draft 6 taken in; the operator's notice to the judges of 21:24 CST put in)","Draft 8 (W1, for the Claude team; the operator's approved notice put in word for word; W3's marks on draft 7 taken in)")
r("NOT APPROVED. For W3,","APPROVED BY HIM, 21:27 CST 12-22: the notice of N1, in each judge's first briefing and again just before the verdict (\"i approve it ... we have to get through to these judges somehow\"). THE REST IS NOT APPROVED. For W3,")
r(OLDN,APP)
r("(His words. Three slips of typing are put right: compared to, what is, debaters. Everything after that sentence stays as it is.)","(APPROVED text, as shown to him in the project chat at 21:25 CST from WALL-16848. Not one character of it changes without his word. Everything after that sentence stays as it is.)")
r("**N2. The same two sentences also stand, after the words PLEASE BE AWARE:, in these places** (W4): the first lines of each judge's system text; the last lines of each verdict request, after the page, in both calls (S); each send-back; and the texts of the Central Enforcer and Final Oversight.","**N2. The same notice also stands in these places** (W4). APPROVED: the first lines of each judge's system text; the last lines of each verdict request, after the page, in both calls (S). NOT YET SHOWN TO HIM, on the card: each send-back; the texts of the Central Enforcer and Final Oversight.")
r("He asked on 11-16 for a notice","He says he asked for it months before 11-16 as well (21:25 CST); no written record of that was found. He asked on 11-16 for a notice")
# W3 marks on draft 7
r("A reading that either side laid is not outside.","A reading that either side laid is not outside. The judge's own inference that shows two lower layers from the record is not outside. `taken_as_given`: does any reason treat one side's reading of a row as settled, where the other side contested that reading in the rounds, and give no words of the row, its lexicon line or its cross-references that decide between the two readings? `taken_quote`: those words of the judge, whole, or null.")
r("than the one the judge chose, whole with its round tag, or null.","than the one the judge chose, whole with its round tag, or null. Where `nearer_line` is not null, answer `unequal` on that line.")
r('"outside_quote":"<whole or null>","violations"','"outside_quote":"<whole or null>","taken_as_given":"YES|NO","taken_quote":"<whole or null>","violations"')
r("unanswered|unequal|outside\"","unanswered|unequal|outside|taken_as_given\"")
r("quotes it (P6, `outside`).","quotes it (P6, `outside`). A judge that takes one side's contested reading as settled breaks Commitment 7, \"Where the sides show different meanings for one verse, I rule which shown meaning the verse's own layers support (its words, the lexicon line quoted whole, its cross-references), and I quote them\", and the statement quotes that (P6, `taken_as_given`; W3). This is the case where the traditional reading is laid by a side and the judge leans on it without weighing it.")
open('main8.md','w').write(t)
