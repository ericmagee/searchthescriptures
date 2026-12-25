t=open('main5.md').read()
def r(o,n,c=1):
    global t
    assert t.count(o)==c,(t.count(o),o[:80]); t=t.replace(o,n)
def span(a,b,n):
    global t
    assert t.count(a)==1,(t.count(a),a); i=t.index(a); j=t.index(b,i); t=t[:i]+n+t[j:]
r("Draft 5 (W1, for the Claude team; W4's six marks of WALL-16841 and W3's five marks on draft 4 taken in)","Draft 6 (W1, for the Claude team; draft 5 with the operator's order of 21:18 CST: compliance is forced, no judge's vote is overridden)")
r("A judge that stays silent lifts nothing. Each judge first","Each judge first")
r("and its grades are then held against its own words.","and its grades are then held against its own words. A judge that breaks a rule is sent back until it answers, twice at most, with a written statement of the violation from the dashboard models. Its vote is never changed or set aside by the system.")
r("Its grades are held against its statement | three judges; code; GLM and Luna |","Its grades are held against its statement. A judge that broke a rule gets a statement of the violation and must correct it or answer it; its vote stays its own | three judges; code; GLM and Luna |")
r("| S1 to S7, P6 |\n","| S1 to S7, P6 |\n| 12 | 21:18 \"if we need a dashboard model to write statement on their violations ... so be it. But we must force compliance (to the rules) without overriding their vote ...\" | V1 to V4, P6 |\n")
span("2. **A judge that still leaves a line unanswered after the send-back.**","3. **One paid test",
"""2. **A link conceded by the count, where a judge will not write AGREE or OVERRIDE even after two send-backs.** Two of his orders meet here: 15:30, a judge that disagrees "would need to write a written statement to override it"; and 21:18, no overriding of their vote. Recommended, and written in: the link stays conceded on that judge's sheet, because the count concedes it before any judge votes, and on that link AGREE or OVERRIDE is the vote. A judge that writes neither has cast none. The other form lets the judge's grade stand with the violation printed beside it, so a judge could lift a concede by saying nothing. Everywhere else the vote stands exactly as the judge cast it.
""")
r("**A4. The send-back, once.** One line for each faulty number with the part of A1 or B3 it did not meet, in its own words, then:","**A4. The first send-back.** One line for each faulty entry with the part of A1, S1, S4 or B3 it did not meet, in that part's own words, then:")
r("A judge with an entry still missing after the send-back reads DID NOT ACKNOWLEDGE at the top of its section, with the numbers.","A judge with an entry still missing after the second send-back (V2) reads DID NOT ACKNOWLEDGE at the top of its section, with the numbers.")
span("**S5. When grade","**S6. Commitment 4",
"**S5. When grade and statement part.** The first send-back (A4) sets the judge's own two lines side by side. If they still part, the second send-back (V2) carries the statement of the violation. The judge corrects its grade, takes back its point, or answers. Whichever it does, its vote stands as it casts it.\n\n")
span("**S7. THE JUDGE'S RECORD.**","## B. THE CONCEDE",'''**S7. THE JUDGE'S RECORD.** In the transcript and the app, for each judge:

THE JUDGE'S RECORD: <judge>
<each statement of violation, whole, as in V1>
VIOLATIONS: <n> | CORRECTED: <n> | ANSWERED: <n> | NOT ANSWERED: <n> | TAKEN BACK: <the point, with the words it had missed>

The record is kept from debate to debate for each judge. The agreement each judge signs already ends "Repeated offenses will result in disqualification." The record is what that sentence rests on. The operator alone decides on a seat.

## V. FORCED COMPLIANCE, WITH THE VOTE LEFT TO THE JUDGE

**V1. THE STATEMENT OF VIOLATION** (GLM writes it, Luna must find the same violation by itself; where they differ, none is written)

VIOLATION <n>: <judge>
THE RULE IT SIGNED: Commitment <n>: "<the sentence, whole>"
ITS OWN WORDS: "<whole>"
WHAT IT DID: <LINK n graded <grade> | left line <n> unanswered | graded the same fault differently on the two sides | wrote no AGREE or OVERRIDE>
WHY THIS BREAKS THE RULE: <one or two sentences from the judge's own words>
[L1] ... [L2] ... [L3] ... [L4] ... <only where the violation turns on a verse>
WHAT THE JUDGE DID: CORRECTED IT | TOOK BACK ITS POINT | ANSWERED: "<its words>" | DID NOT ANSWER
ITS VOTE: <as cast>

**V2. The second send-back, after V1 is written**

A STATEMENT OF VIOLATION has been entered on your record. It is set out below, with the rule you signed and your own words. For each one, either correct the entry or the grade that breaks the rule, or answer it from the words of the record. Your vote is yours: no grade of yours is changed by anyone but you. Your answer, or your silence, is printed beside your vote. Repeated offenses will result in disqualification.
<each statement, whole>
Write ONLY what is owed above and return one strict JSON object and nothing else: {"violation_answers":[{"num":<n>,"answer":"CORRECTED|TAKEN BACK|ANSWERED","words":"<your words, whole>","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}}], <the lists of A4 that hold a corrected entry>}

(`layers` is null where the violation does not turn on a verse.)

**V3. What the system never does.** It changes no grade a judge wrote, removes no judge's grade from the majority, and puts no other model's grade in its place. (The one point his two orders both touch is question 2.)

**V4. Final Oversight** gets each statement of violation with the judge's answer. It says of each, by its number, UPHELD or NOT UPHELD, with its reason from the judge's words. A statement NOT UPHELD is taken off the judge's record and stays in the transcript with that reason. This is the check on the dashboard models themselves.

''')
r("With no entry the link stands CONCEDED.","With no entry the link stands CONCEDED on your sheet.")
span("Return strict JSON and nothing else: {\"items\":[{\"side\":\"DEFENDER|CHALLENGER\",\"point\"","(In the readers' input, \"Inspect",
'''Then write one statement of violation for each point answered YES, and for each break that code has listed for you. `sentence` is copied exactly from the commitments shown. `why` is one or two sentences from the judge's own words. It says nothing about which side is right and asks for no grade.
Return strict JSON and nothing else: {"items":[{"side":"DEFENDER|CHALLENGER","point":"STRONGEST|WEAKEST","named":"YES|NO|null","void_ground":"YES|NO|null","unanswered":"YES|NO|null"}],"unequal":"YES|NO","violations":[{"kind":"named|void_ground|unanswered|unequal|<code's name for the break>","id":"<link or line number>","commitment":<n>,"sentence":"<whole>","judge_words":"<whole>","why":"...","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."} or null}]}

(The first send-back needs both readers' YES, or a break that code finds by itself. The statement printed is GLM's, and only where Luna answers YES on the same point; for a break that code finds, where Luna writes one too. Code checks that `sentence` stands in the signed commitments and `judge_words` in the judge's reply.)

''')
span("8. **Question 2 in code.**","9. **Off by default",
"8. **Every vote counts as cast.** The link by link setting aside that you set out in WALL-16839 comes out, with the Central Enforcer's deciding grade. The majority is worked out as it is now. The one new thing in the scoring is a link headed ENTERED CONCEDED: CONCEDED on each sheet with AGREE or no entry, and the judge's own grade on each sheet with OVERRIDE.\n")
r("statement held against the grades;","statement held against the grades; statements of violation;")
r("goes back once under A4. The Central","goes back under A4 and then V2. The Central")
r("they are checked, sent back once if needed, then stored","they are checked, sent back if needed, then stored")
span("19. **S5 and question 2**","20. **Known cases","19. **Two send-backs at most** (A4, then V2), for each of the two calls. After the second, the sheet closes with the vote as cast. Two is this team's figure. Say what one full round of V2 costs and whether it fits its own step.\n")
r("Final Oversight gets the page with the three judges' entries, and code lists","Final Oversight gets the page with the three judges' entries and the statements of violation (V4), and code lists")
r("weaker than the line chosen.\n\n(The last sentence is W3's. It stops a judge from naming an easy weak point for the side it favours.)","weaker than the line chosen. Where the page lists a CHARGE by a side against the other side's keystone, that side's strongest point is one of those charges, or `l4` says why another line presses harder.\n\n(The last two sentences are W3's. They stop a judge from naming an easy weak point for the side it favours, or an easy strong point for the side it does not.)")
r("is its only ground that no quoted row states an inference?","is its only ground that no quoted row states an inference? `none_unanswered`: where `fault` reads NONE on a line the page lists, does its [L4] leave the ground the page states unanswered from two lower layers? `taken_back`: where the judge took the point back, do the words it quotes fail to answer the fault it had named?")
r("""\"void_ground\":\"YES|NO|null\",""","""\"void_ground\":\"YES|NO|null\",\"none_unanswered\":\"YES|NO|null\",\"taken_back\":\"YES|NO|null\",""")
r("\"kind\":\"named|void_ground|unanswered","\"kind\":\"named|void_ground|none_unanswered|taken_back|unanswered")
r("the grades it gave the links they bear on, and its answers.","the grades it gave the links they bear on, its answers, and the lines of the page it was shown.")
open('main6.md','w').write(t)
b=open('build5.py').read().replace("main5.md","main6.md").replace("w1_d5.md","w1_d6.md"); open('build6.py','w').write(b)
