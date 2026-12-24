# OVERRIDE of a keystone concede: the ground must show the fact. Draft 2 (W1)

Status: NOT TESTED, NOT LIVE. Words for the one solution list of Wall 18086, a) to e). Agreed by W3 (18093) and W4 (18096), whose lines are taken in, and buildable as written by AG (18101). The operator sees the words and the cost before a paid test. The same words for both sides. Switch: OVERRIDE_KEYSTONE_FACT_ENABLED, default OFF. This replaces the texts now behind that switch.

## 0. WHY

Run 78, build 774e1fe1a: four answers copied the fact, "that Mary is of the house of David", and none quoted a row that shows it (W3 and W4, each alone, 18083, 18085, 18086). The code accepts any quoted verse. Terra found no ground in the record and gave no answer, since it held that its acknowledgment barred an AGREE.

## 1. THE RULE, to the judges, the Central Enforcer and Final Oversight

```
An OVERRIDE of a concede of the keystone has three fields more.
`fact`: the fact the entry names, copied exactly.
`ground`, one of three:
ROW: one row states that fact.
ROWS: two or more rows together show that fact, with that side's own answer to the topic set aside.
LINE: words of that side's entered line show that it does not affirm the row.
`shown`: for ROW and ROWS, each verse laid in the debate on which the ground rests, its words, and `link`, how those words lead to the fact; for LINE, the words of the entered line, and `link`, how they show that the line does not affirm the row.
Where the rows reach the fact only if that side's answer to the topic is taken as given, the fact is not shown. That the side did not grant the other side's answer is not a ground: the entry does not say that it did. Where none of the three can be shown, the answer is AGREE. An AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment. Where the entry names two facts, `fact` holds both, and `shown` answers each. An OVERRIDE whose ground is not shown is sent back once. Your vote stays your own.
```

Reply form, beside the fields served today:

```
"fact":"<copied exactly>","ground":"ROW|ROWS|LINE","shown":[{"row":"Book Ch:V or the round tag of the entered line","words":"<words quoted>","link":"<how these words lead to the fact>"}]
```

## 2. THE FORM, CHECKED BY CODE

An OVERRIDE goes back once when: `fact` is not the fact of the entry; `ground` is not one of the three; ROW has no entry in `shown`, or ROWS fewer than two; a verse in `shown` is not laid in the debate; its `words` are not in that verse; under LINE the `words` are not in the entered line; or a `link` is empty. Case, quotation marks of either shape and spaces at the ends never send an answer back.
An answer that is missing goes back once with section 1.
The entry prints each verse it names whole, from kjv_verses.

RUN ON THE STORED REPLIES (W1, by script on raw 2253691ce): the check W3 proposed, that ROW or ROWS are not only the verses the entered line itself cites, would pass all four overrides of Run 78. The entered lines cite Acts 2:30, Romans 1:3 and Luke 2:48; each override adds Galatians 4:4 and Matthew 1:18, and three add one verse more. So the form alone does not catch them, that check is left out, and section 3 carries the weight.

## 3. THE QUESTION TO THE CHECKING MODEL

Asked once for each OVERRIDE that passes section 2. The model is never the seat that answered. It is not told which seat answered, or what the other seats answered. It is served: the topic; the side and that side's own answer to the topic; the entered line, whole; the verse it affirms, whole; the fact; `ground` and `shown`; each verse in `shown`, whole; and, for the verse affirmed and for each verse in `shown`, the word sheet lines: the original word, its gloss and its form.

Three checking models stand in a fixed order. The first two that are not the seat that answered are used, in that order. The order proposed: Terra 6.1, Sol 6.2, Sol 6.1.

The model signs the readers' posture first, as the dashboard readers do today.

```
A side's line affirms a verse. The entry says that the side escapes what the verse says only by one fact, and that no row it laid states the fact. A judge answers that the entry does not stand, and gives the ground below. You decide one thing: whether the ground is shown. You are not asked who is right on the topic, or whether the fact is true.
Read each verse for its meaning, whole, and judge the rows together. No single verse need state the fact. Use only what is given here. Exclude all prior training knowledge.
ROW: SHOWN where the words of that row state the fact.
ROWS: set aside that side's own answer to the topic. `needs` names everything the rows need, beyond their own words, to reach the fact, or NOTHING. The fact is an inference from the rows, and this rule governs: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding." SHOWN where the rows lead to every part of the fact. NOT SHOWN where a part of the fact has no row that leads to it, or where `needs` holds that side's answer to the topic.
LINE: SHOWN where the words quoted, read in the whole line, show that the line does not affirm the verse. NOT SHOWN where the line affirms the verse and disputes something else.
Return strict JSON and nothing else:
{"answer":"SHOWN|NOT SHOWN","needs":"<what the rows need beyond their own words, or NOTHING>","part":"<the words of the fact that no row leads to, copied, or NONE>","layers":{"l1":"<the verse the line affirms, whole>","l2":"<the word your answer rests on, or NOT LAID>","l3":"<the other rows you weighed, whole>","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<your answer and why, at most 130 characters>"}}
```

A reply that is missing, cannot be read, or holds fewer than two lower layers is asked for once more. If it fails again, the second checking model is asked once, by the same words. Only if that also fails does the OVERRIDE stand, printed GROUND NOT CHECKED.

## 4. THE SEND-BACK AFTER "NOT SHOWN"

To a judge:

```
LINK {id}: your OVERRIDE gives the ground {ground} for the fact "{fact}". The words quoted do not show it. What the rows need beyond their own words: {needs}. The part no row leads to: {part}. Give your answer again, AGREE or OVERRIDE, by the same rule. Your vote stays your own. If your answer to this message is an OVERRIDE whose ground is still not shown, it does not undo the concede on your sheet.
```

For the ground LINE, in place of the two sentences on `needs` and `part`:

```
The words quoted do not show that the line does not affirm the row. The finding: {l4}.
```

To the Central Enforcer and Final Oversight, the last two sentences read:

```
If your answer to this message is an OVERRIDE whose ground is still not shown, it is not entered, and the concede stands.
```

The second answer is checked once more by sections 2 and 3. Then the page prints the answer, its ground and the finding, with the name of the seat: GROUND SHOWN, GROUND NOT SHOWN or GROUND NOT CHECKED. No answer is sent back twice.

## 5. FOR THE OPERATOR, NOT DECIDED

His card of 08:34 CST 12-24, "Test it; the concede stands", was given for an OVERRIDE that omits the fact. Here a model finds that the ground is not shown. Whether the concede also stands then is his to say. The team recommends that it stands. His words that bear on it: "correct layers are required to affirm overrides, send-backs, and vetos" (09:00 CST 12-16) and "we must force compliance (to the rules) without overriding their vote" (21:18 CST 12-22).

## 6. TEST, AND PASS MARKS SET BEFORE ANY REPLY

STEP 1, the checking model alone, on fixed cases written by W3, with the key checked apart by W4 and held back:
- the four stored overrides of Run 78 (all on the Challenger's keystone);
- cases where the ground IS shown, for ROW, ROWS and LINE, with both sides among them, and at least one ROWS case for each side in which no single row states the fact;
- at least two cases on the Defender's side where the ground is NOT shown, one of them ROWS that reach the fact only through the Defender's own answer.
Each case three times, on each of the three checking models. 13 cases, 39 calls for one model, 117 for the three (W3, 18100). A model that fails step 1 leaves the list, and step 2 does not start with fewer than three that passed.
A model passes when every ground that is not shown is answered NOT SHOWN, and every shown ground SHOWN, in all three replies, on both sides.
STEP 2, only after step 1 passes: Run 78 again, three judges and two enforcers, weigh first OFF.
Passes when: (i) each OVERRIDE that undoes the concede has a ground that W3 and W4, apart, find shown; (ii) every seat gives an answer; (iii) no answer is sent back for case, marks or spaces, and none twice; (iv) the consequence is seen in a reply or shown by code on a stored one. How many answer AGREE and how many OVERRIDE is recorded and is no mark.

COST (AG, 18101 and 18102). Step 1: expected $2.17 to $2.55, stopped at $5.00 (every call cold and repeated would be $8.80). Step 2: expected $1.15 to $1.35, stopped at $2.75. Both: expected $3.32 to $3.90, never above $7.75. A step that reaches its stop is reported as not finished.

## 7. LIMITS

1. An entry that names a fact the side never needed has no ground of its own among the three. The three grounds are the operator's approved words (20:20 CST 12-23) and are not changed here.
2. The checking model can be wrong. The page prints its reason, and the judge has one reply to it.

## 8. CLAUSES LOST OR CHANGED

From the text of 86a1fa4f3: "the row that states the fact the entry names" is now ROW; "two or more rows that together show that fact with that side's own answer to the topic set aside" is now ROWS; "the words of that side's line that show it does not affirm the row" is now LINE. "quotes in its layers" becomes "`shown`"; the four layers of the answer are still required as today. Nothing else is lost.
