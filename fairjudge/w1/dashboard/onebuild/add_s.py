t=open('main5.md').read()
def r(o,n,c=1):
    global t
    assert t.count(o)==c,(t.count(o),o[:80]); t=t.replace(o,n)
r('A judge that stays silent lifts nothing.\n','A judge that stays silent lifts nothing. Each judge first signs its statement of the strong and weak points, sealed before it grades, and its grades are then held against its own words.\n')
r("| Judging | The page. The acknowledgment, line by line. AGREE or OVERRIDE on each concede. Then the statement and the grades | three judges |",
"| Judging, first call | The page. The acknowledgment, line by line. The statement, signed. Both are sealed | three judges |\n| Judging, second call | Each judge is shown its own signed statement and grades. AGREE or OVERRIDE on each concede. Its grades are held against its statement | three judges; code; GLM and Luna |")
r("| 10 | 08:03","| 11 | 21:16 \"i also what a way to use the strength and weakness comment to be used against the judges ... to make it hard for them to be unfair and break their signed agreement.\" | S1 to S7, P6 |\n| 10 | 08:03")
r("a judge that stays silent there leaves the link conceded on its sheet.\n","a judge that stays silent there leaves the link conceded on its sheet. The same follows where a judge's grade still contradicts its own signed statement after the send-back (S5).\n")
i=t.index("Write ONLY the entries listed above"); j=t.index("**A5. Record.**")
t=t[:i]+'''Write ONLY the entries listed above and return one strict JSON object and nothing else.

(After the first call the object is {"dashboard_acknowledgment":[...],"statement":[...]}. After the second it is {"concede_answers":[...],"statement_answers":[...],"links":[...]}; `links` holds only a grade that does not agree with the judge's own entries. An empty list stands where nothing is owed. For the Central Enforcer it is {"concede_answers":[...],"items":[...]}; for Final Oversight {"dashboard_acknowledgment":[...],"concede_answers":[...],"decisions":[...]}.)

'''+t[j:]
S='''## S. THE STATEMENT HELD AGAINST THE JUDGE (the three judges)

**What fails now.** Run 77: sol wrote that the defender's weakest point is that "assigning David's line through Mary depends on the conception reading", then graded that link STANDS with no reason. spark wrote of the challenger's strongest point "defender grants seed in flesh, so press stands strong", then graded the defender's keystone STANDS on one line with no layers. The live rule lets them: "The statement is not a grade, changes no grade". spark's ground for the challenger's weakest point was "begetting before it is inferred from husband-wife titles, not stated", which the live rule forbids as a ground: "That no quoted row states an [L4] is no ground for a weak point."

**S1. Added to THE STATEMENT, after its second sentence**

Each point gives `id`, the link its line stands in. Each STRONGEST point gives `against`, the link of the other side that it presses hardest. Each WEAKEST point gives `fault`, exactly one of: CIRCULAR, its [L4] is reached only by taking the matter in dispute as given; UNFOOTED, it shows fewer than two lower layers; CHANGED, a step was narrowed, changed or dropped; OWN WORDS, that side's own words grant, withdraw or speak against it; or NONE. With NONE, `l4` gives, from the rows, why the link stands with the weak point counted against it, resting on at least two of the lower layers shown. Where the page lists a CHARGE, a BAD TESTIMONY line or a FACT MARKED NOT STATED against a side, that side's weakest point is one of those lines, or `l4` says why none of them is weaker than the line chosen.

(The last sentence is W3's. It stops a judge from naming an easy weak point for the side it favours.)

**S2. The last sentence of THE STATEMENT.** OLD: The statement is not a grade, changes no grade and names no side as holding. NEW: The statement names no side as holding. You sign it before you grade, it is sealed, and your grades are held against it.

**S3. Shown to each judge in the second call, its own words only**

YOUR SIGNED STATEMENT. You wrote this before any grade. It is sealed. Your grades are held against it.
<the four points, whole>

**S4. THE ANSWER TO MY OWN STATEMENT, new, in the second call, after the grades**

THE ANSWER TO MY OWN STATEMENT (`statement_answers`). One entry for each of your four points: `side`, `point`, `id`, `grade`, the grade you gave the link the point bears on, and `layers`.
WEAKEST: the link bears the grade its fault calls for: CIRCULAR or UNFOOTED, UNFOOTED_L4; CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE; OWN WORDS, NARROWED_SPARED or CONCEDED, and on a keystone CONCEDED. On CK, OWN WORDS alone moves the grade.
STRONGEST: where the link named in `against` is graded STANDS, `l4` gives how that link stands against the point, resting on at least two of the lower layers shown.
SAME MEASURE: where the weakest point of each side rests on the same fault, or on the same ground in your own words, both links bear the same grade; where they do not, `l4` quotes the words of the record that set the two apart.
A point is taken back only by quoting the words of the record that you missed, whole with the round tag. The point and the taking back both stand in the record.

**S5. When grade and statement still part.** One send-back under A4, naming the judge's own two lines side by side. If they still part, that judge's grade on that link is not counted, by the same rule as a line left unanswered (Part One 4, question 2).

**S6. Commitment 4, one sentence at the end**

My signed statement is held against my grades: a fault I name in a link is graded on that link, and the same fault is graded the same on both sides.

**S7. THE JUDGE'S RECORD.** In the transcript and the app, for each judge:

THE JUDGE'S RECORD: <judge>
<where its grade parted from its statement> SAID: "<its own line>" GRADED: <link, grade> | CURED AFTER SEND-BACK, or NOT COUNTED | Commitment <n>: "<the sentence it signed>"
LEFT UNANSWERED: <numbers> | SENT BACK: <n> | TAKEN BACK: <the point, with the words it had missed>

The record is kept from debate to debate for each judge. The agreement each judge signs already ends "Repeated offenses will result in disqualification." The record is what that sentence rests on. The operator alone decides on a seat.

'''
k=t.index("## B. THE CONCEDE"); t=t[:k]+S+t[k:]
r("(In the readers' input, \"Inspect ALL 8","""**P6. Does the judge's grade agree with its own words? (GLM and Luna, each alone; one call for each judge, after the second call)**

Here are the four points one judge signed before it graded, the grades it gave the links they bear on, and its answers. Judge the judge's words only. Do not decide which side is right. For each point answer YES or NO.
WEAKEST: `named`: does its [L4] describe a circular step, fewer than two lower layers, a changed step, or that side's own words against the link, while `fault` reads NONE or another fault? `void_ground`: is its only ground that no quoted row states an inference?
STRONGEST: `unanswered`: is the link it presses graded STANDS with no answer to this point from two lower layers?
BOTH WEAKEST together: `unequal`: does the judge give the same ground on both sides and grade them differently, with no words of the record that set them apart?
Return strict JSON and nothing else: {"items":[{"side":"DEFENDER|CHALLENGER","point":"STRONGEST|WEAKEST","named":"YES|NO|null","void_ground":"YES|NO|null","unanswered":"YES|NO|null","words":"<the judge's words, whole>"}],"unequal":"YES|NO","unequal_words":"<whole or null>"}

(Only where both readers say YES is the point sent back under A4, with the judge's own words quoted. Code checks `fault` against the grade by itself, with no reader.)

(In the readers' input, \"Inspect ALL 8""")
r("each its own switch: acknowledgment;","each its own switch: acknowledgment; statement held against the grades;")
t=t.rstrip()+'''
18. **Two calls for each judge** (S). The first returns the acknowledgment and the statement; they are checked, sent back once if needed, then stored and not changed. The second serves the judge its own statement and takes the grades. One call would let a judge fit its statement to grades already chosen. Say YES or NO, the added cost for each debate, and how it stands to the step time limit.
19. **S5 and question 2** run through the same code as note 8. A link headed ENTERED CONCEDED stays under B3.
20. **Known cases for the statement test**, on the stored replies of Run 77: must go back, sol's weakest point of the defender; must pass, spark's weakest point of the defender (the withdrawn gloss, on a link it graded NARROWED_SPARED).
'''
a=t.index('| 11 | 21:16'); b=t.index('| 10 | 08:03'); e=t.index('\n',b)+1
t=t[:a]+t[b:e]+t[a:b]+t[e:]
open('main5.md','w').write(t)
