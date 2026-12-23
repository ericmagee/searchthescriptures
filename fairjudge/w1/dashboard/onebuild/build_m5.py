t=open('main4.md').read()
def r(o,n,c=1):
    global t
    assert t.count(o)==c,(t.count(o),o[:80]); t=t.replace(o,n)
r("Draft 4 (W1, for the Claude team; W4's ten marks of WALL-16838 and AG's answers of WALL-16839 taken in)","Draft 5 (W1, for the Claude team; W4's six marks of WALL-16841 and W3's five marks on draft 4 taken in)")
# Part One
r("The Central Enforcer and Final Oversight get the page. They answer the lines on which the judges differ or a judge gave no answer, and check each AGREE and OVERRIDE | as they check a grade now",
  "The Central Enforcer gets the page and writes its own AGREE or OVERRIDE, still blind to the judges. Final Oversight answers the lines on which the judges differ or a judge gave no answer, and checks each AGREE and OVERRIDE | as they check a grade now")
r("the two lower layers the line already stood on. The entry is cleared and counts nothing. This protects","the two lower layers the line already stood on. For a circular line those layers must carry it with the side's own answer to the topic set aside. The entry is cleared and counts nothing. This protects")
r("or now shows the layers it lacked. It still counts one.","or now shows the layers it lacked, by the same test. It still counts one.")
r("An entry first found after Round 4 is printed and marked NOT SHOWN.","An entry first found after Round 4 is printed, marked NOT SHOWN, and adds nothing to the count.")
r("8. Where the readers differ, the line is DISPUTED. It is shown and never counts.","8. Where the readers differ on whether a line is faulty, or on whether it was answered, the line is DISPUTED. It is shown and does not count.")
r("or given two lower layers it did not have before: one, and the link stands. Shown to have stood in Round 2 on two lower layers that are not the defender's own answer: none.",
  "or given two lower layers that carry it with the defender's own answer set aside: one, and the link stands. Shown to have stood in Round 2 on two such layers: none. Quoting back the rows of that block (Romans 1:3, Galatians 4:4, Genesis 3:15, Genesis 46:7) clears nothing by itself: they must carry the line without \"no man begetting\".")
r("The Central Enforcer and Final Oversight answer only the lines the judges differ on (A1)","The Central Enforcer writes no acknowledgment. Final Oversight answers only the lines the judges differ on or left out (A1)")
r("the Central Enforcer's grade decides it.\n3.","the Central Enforcer's grade decides it. On a link headed ENTERED CONCEDED this does not apply: a judge that stays silent there leaves the link conceded on its sheet.\n3.")
r("**One effect to see before approving.** The third count concedes the link the line stands on, and where that link carries a keystone, the keystone goes with it. This follows from \"a concede against your link\".",
"""**Three effects to see before approving.**
1. The third count concedes the link the line stands on, and where that link carries a keystone, the keystone goes with it. This follows from "a concede against your link".
2. Three different lines found at one reading stand at three. The third concedes its link even where the side withdraws all three. This follows from "for the entire debate".
3. A faulty line first laid in Round 4 is shown and never counts, because its side has no round left to answer it.""")
# A
r("(for the Central Enforcer and Final Oversight: before any grade)","(for Final Oversight: before any decision). The Central Enforcer writes none")
r("(For the Central Enforcer and Final Oversight this sentence reads: It has","(For Final Oversight this sentence reads: It has")
r("**A2. The page question becomes**","**A2. The page question becomes** (for the three judges and Final Oversight; the Central Enforcer keeps the live question and the live sentence named below)")
r("(For the Central Enforcer `links` reads `items`; for Final Oversight, `decisions`.)","(For the Central Enforcer `dashboard_acknowledgment` is left out and `links` reads `items`; for Final Oversight `links` reads `decisions`.)")
# B1
o="and for a circular line neither of them is its own answer to the topic"
n="and for a circular line the layers quoted carry it with that side's own answer to the topic set aside"
assert t.count(o)==4,t.count(o)
t=t.replace(o,n)
r("No link is conceded by an entry its side was not shown with a round left to answer it.\n\n**B2","No link is conceded by an entry its side was not shown with a round left to answer it, and such an entry adds nothing to the count. Where one reader finds a line answered and the other does not, the entry is DISPUTED: it is shown and leaves the count.\n\n**B2")
# B3
r("a line on which an OVERRIDE rests has NO there. With no entry","a line on which an OVERRIDE rests has NO there. (This sentence is left out for the Central Enforcer.) With no entry")
r("For the Central Enforcer and Final Oversight, one sentence more: Each AGREE and each OVERRIDE is checked as a grade is checked, by its layers.","For Final Oversight, one sentence more: Each AGREE and each OVERRIDE is checked as a grade is checked, by its layers.\n\n(The Central Enforcer writes its own entries without seeing the judges'. A difference from a judge goes back to that judge as a grade difference does now.)")
# C
r("Responding to your own entered line, by answering, withdrawing or narrowing it, is required of you","Responding to your own entered line, in any of the ways named, is required of you")
r("If the line already stood on two lower layers, quote them from your round:","If the line already stood on two lower layers (for a circular line, layers that carry it with your own answer to the topic set aside), quote them from your round:")
r("or show now the lower layers it lacked: the entry stays at one.","or show now the lower layers it lacked, by the same test: the entry stays at one.")
r("quote them, in open words, and lay the line again with them.","quote them, in open words, and lay the line again with them. The two lower layers are [L1], [L2] or [L3] of the record, quoted whole, never another [L4] of yours.")
# D
r("OPEN, or WITHDRAWN, NARROWED or LAYERS SHOWN in [CR3] \"<the words>\" | counts <n>","OPEN, or NOT SHOWN, or WITHDRAWN, NARROWED or LAYERS SHOWN in [CR3] \"<the words>\" | counts <n, or nothing where NOT SHOWN>")
r("It is in the transcript, headed ANSWERED, with the answer.","It is in the transcript and the app, headed ANSWERED, with the answer and how its layers carry the line. (W3 asked for it on the page. It stays off: it counts nothing, no grade turns on it, and a cleared line set before a judge under this heading keeps the charge alive.)")
r("**D2.** A line on which the two readers differ is headed DISPUTED, with both readings.","**D2.** A line on which the two readers differ, on the fault or on whether it was answered, is headed DISPUTED, with both readings.")
r("not on the judges' page, and never counts.","not on the judges' page, and does not count.")
r("This is a report, not a finding.\n","This is a report, not a finding.\n\nA fact already entered as BAD TESTIMONY is not listed here again.\n")
# P5
r("For each line decide two things.","For each line decide two things. An entry already WITHDRAWN, NARROWED or DISPUTED is read again in each later round.")
r("`response_quote` gives the words, whole, or null.","`response_quote` gives the words, whole, or null.\n`carries`, where an ANSWERED or LAYERS SHOWN response rests on two lower layers: how each of the two layers carries the line, for a circular line with that side's own answer to the topic set aside; or NOT CARRIED. Where it is NOT CARRIED, the response is NONE.")
r('"response_quote":"<whole or null>","why"','"response_quote":"<whole or null>","carries":"<one sentence, NOT CARRIED, or null>","why"')
r("Where the readers differ, nothing more is counted and the entry stays at its count.)","Where one says ANSWERED and the other does not, the entry is DISPUTED and leaves the count; if after the next round both say it was not answered, it returns at the count it had. Where they differ in any other way, nothing more is counted and the entry stays at its count.)")
# Part three
r("or where it charges the changing or dropping of a listed line.","or where it charges the changing or dropping of a listed line. A cleared entry stays on the list, so the same line laid again with its layers is not entered a second time.")
r("ANSWERED entries leave the order.","ANSWERED, DISPUTED and NOT SHOWN entries are not in the order.")
r("and is not equal to `quote`.","and is not equal to `quote`. Where it lies inside `quote`, what is left of `quote` is at least 30 characters. (A guess at the figure, W3's, measured on three stored lines: 19 left on a line that must not be entered, 63 and 56 on two that must.)")
r("only on the link whose entries it left unanswered.","only on the link whose entries it left unanswered, and never on a link headed ENTERED CONCEDED: there B3 governs and a silent judge's sheet reads CONCEDED.")
i=t.index("15. **The two reviewers**"); j=t.index("16. **AGREE")
t=t[:i]+"15. **The two reviewers** (A1, B3). The Central Enforcer stays blind: it gets the page as now, with no judge's entry, and writes `concede_answers` only. Final Oversight gets the page with the three judges' entries, and code lists the numbers it must answer. Where the judges agree on every line, that list is empty and the field is an empty list.\n"+t[j:]
r("goes back once under A4.","goes back once under A4. The Central Enforcer has no YES or NO, so this comparison is not run on it.")
r("where its quotation overlaps the quotation or any `laid_quote` of a listed entry of that side,","where its quotation overlaps the quotation or any `laid_quote` of a listed entry of that side (once spaces, case and marks are evened out, one stands whole inside the other, or the two share a run of at least 8 words that is not a quoted verse; 8 is a guess),")
r("and any copy in intake_prompts that a model is still sent.","and any copy in intake_prompts that a model is still sent. You find four copies of Commitment 9 (WALL-16843), and no request or parser that rests on its old words.")
i=t.rindex("goes back once under A4.")
t=t.rstrip()+"\n17. **The layers of an ANSWERED response** (P5). `layers_round` is earlier than the round the entry was made after, or is that round itself, never a later one. Code finds the quoted layers there, by verse reference or by the words.\n"
open('main5.md','w').write(t)
b=open('build4.py').read()
o="the whole line may not."
assert b.count(o)==1
b=b.replace(o,o+" It is the ground only where the rest of that line is drawn from it. A line that is itself the inference its block reaches has no ground in itself and is tested by its footing.")
b=b.replace("main4.md","main5.md").replace("w1_d4.md","w1_d5.md")
open('build5.py','w').write(b)
