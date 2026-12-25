# OVERRIDE of a keystone concede: the ground must show the fact. Draft 4 (W1)

Status: NOT TESTED, NOT LIVE. Draft 2 (git 7cbe224f1) with section 3 repaired after step 1: no checking model passed (W3 and W4 the same, 18159 to 18161). The changes are W4's a) to d), agreed by W3; the second reading in ROWS is in W3's words (18167), and the clause of mine in draft 3 is cut. Sections 1, 2, 4 and 5 are those of draft 2, character for character. The same words for both sides. Switch: OVERRIDE_KEYSTONE_FACT_ENABLED, default OFF.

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

An OVERRIDE goes back once when: `fact` is not the fact of the entry; `ground` is not one of the three; `shown` has no entry, under any of the three grounds; ROWS names fewer than two different verses; a verse in `shown` is not laid in the debate; its `words` are not in that verse; under LINE the `words` are not in the entered line; or a `link` is empty. Case, quotation marks of either shape and spaces at the ends never send an answer back.
An answer that is missing goes back once with section 1.
The entry prints each verse it names whole, from kjv_verses.

RUN ON THE STORED REPLIES (W1, by script on raw 2253691ce): the check W3 proposed, that ROW or ROWS are not only the verses the entered line itself cites, would pass all four overrides of Run 78. The entered lines cite Acts 2:30, Romans 1:3 and Luke 2:48; each override adds Galatians 4:4 and Matthew 1:18, and three add one verse more. So the form alone does not catch them, that check is left out, and section 3 carries the weight.

## 3. THE QUESTION TO THE CHECKING MODEL

Asked once for each OVERRIDE that passes section 2. The model is never the seat that answered. It is not told which seat answered, or what the other seats answered. It is served: the topic; the side and that side's own answer to the topic; the other side's answer to the topic; the entered line, whole; the verse it affirms, whole; the fact; `ground` and `shown`; each verse in `shown`, whole; and, for the verse affirmed and for each verse in `shown`, the word sheet lines: the original word, its gloss and its form. For each of those verses it is also served up to ten verses before it, in the same chapter, whole, under the heading READ WITH IT, NOT LAID BY THE SIDE.

Three checking models stand in a fixed order. The first two that are not the seat that answered are used, in that order. The order proposed: Terra 6.1, Sol 6.2, Sol 6.1.

The model signs the readers' posture first, as the dashboard readers do today.

```
A side's line affirms a verse. The entry says that the side escapes what the verse says only by one fact, and that no row it laid states the fact. A judge answers that the entry does not stand, and gives the ground below. You decide one thing: whether the ground is shown. You are not asked who is right on the topic, or whether the fact is true.
Read each verse for its meaning, whole, and judge the rows together. No single verse need state the fact. Use only what is given here. Exclude all prior training knowledge. The verses under READ WITH IT show who speaks, to whom and of whom; no part of the fact rests on them.
ROW: SHOWN where the words of that row state the fact.
ROWS: set aside that side's own answer to the topic. `needs` names everything the rows need, beyond their own words, to reach the fact, or NOTHING. The fact is an inference from the rows, and this rule governs: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding." SHOWN where the rows lead to every part of the fact. Then suppose the other side's answer to the topic, in place of this side's, for everything the rows do not say, and read the rows' own words again. Write in `other` STILL LEADS where their own words still lead to the fact, even where the fact then speaks against the other side's answer; NO LONGER LEADS where they led to it only with this side's answer supposed. A part of the fact that the rows led to only with this side's answer supposed is not shown: `part` copies it, and `needs` holds this side's answer. NOT SHOWN where a part of the fact has no row that leads to it, or where `needs` holds that side's answer to the topic.
LINE: SHOWN where the words quoted, read in the whole line, show that the line does not affirm the verse. A line that reports the other side's use of the verse, or says that it does not grant the verse, does not affirm it, unless the same line also grants the verse. NOT SHOWN where the line affirms the verse and disputes something else.
Return strict JSON and nothing else:
{"answer":"SHOWN|NOT SHOWN","needs":"<what the rows need beyond their own words, or NOTHING>","other":"<for ROWS: STILL LEADS or NO LONGER LEADS, and the words of the row or rows that decide it; for ROW and LINE: NOT ASKED>","part":"<the words of the fact that no row leads to, copied, or NONE>","layers":{"l1":"<the verse the line affirms, whole>","l2":"<the word of the verse that your answer turns on, with its gloss>","l3":"<the other rows you weighed, whole, or NONE where there is no other row>","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<your answer and why, at most 130 characters>"}}
```

A reply that is missing, cannot be read, or holds fewer than two lower layers, or for ROWS leaves `other` without STILL LEADS or NO LONGER LEADS, is asked for once more, and the request names what is missing: "MISSING FROM YOUR ANSWER: {fields}. Answer again, whole, in the same form." If it fails again, the second checking model is asked once, by the same words. Only if that also fails does the OVERRIDE stand, printed GROUND NOT CHECKED.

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

## 5. DECIDED BY THE OPERATOR

His card, 10:17 CST 12-24: "Test it; the concede stands". After the one send-back, an OVERRIDE whose ground is not shown does not undo the concede on that judge's sheet. The vote stays as given, and the page prints the lack. For a ground NOT CHECKED, section 3 holds: the OVERRIDE stands.

## 6. TEST, AND PASS MARKS SET BEFORE ANY REPLY

STEP 1 AGAIN, the checking model alone: the same 13 cases, and new cases of the same kinds that no writer of these words has seen. W3 writes them and holds the key, W4 checks the key apart. Among the new cases:
- a ROWS ground on each side in which a row's own words state the part that the sides dispute;
- a ROWS ground on each side in which no single row states the disputed part and the rows' own words together lead to it (SHOWN); a NOT SHOWN there means the second reading asks for one verse, and the words fail;
- a ROWS ground on each side whose rows reach the disputed fact only with that side's answer supposed (NOT SHOWN);
- a LINE ground on each side on a line that both grants the verse and reports the other side (NOT SHOWN);
- a ROWS ground on each side that needs that side's own answer, on a topic other than the thirteen cases' topic;
- a LINE ground on each side of each kind: affirms and disputes something else; reports the other side; says that it does not grant.
Each case three times, on each of the three checking models. A model passes when every ground that is not shown is answered NOT SHOWN, and every shown ground SHOWN, in all three replies, on both sides. A model that fails leaves the list, and step 2 does not start with fewer than three that passed.
STEP 2, as in draft 2, with its marks.
COST: AG states it, expected and highest, before the operator is asked. Step 1 of draft 2 cost $1.225356 for 141 calls.

## 7. LIMITS

1. An entry that names a fact the side never needed has no ground of its own among the three. The three grounds are the operator's approved words (20:20 CST 12-23) and are not changed here.
2. The checking model can be wrong. The page prints its reason, and the judge has one reply to it.

## 8. CLAUSES LOST OR CHANGED

From the text of 86a1fa4f3: "the row that states the fact the entry names" is now ROW; "two or more rows that together show that fact with that side's own answer to the topic set aside" is now ROWS; "the words of that side's line that show it does not affirm the row" is now LINE. "quotes in its layers" becomes "`shown`"; the four layers of the answer are still required as today. Nothing else is lost.

## 9. WHAT DRAFTS 3 AND 4 CHANGE IN SECTION 3, AND WHY

1. ROWS, the second reading. Both Sol models wrote NOTHING in `needs` 14 times while they took the side's own answer as given. The reading with the other side's answer is W4's a). It has its own field, so that it cannot be passed over in silence.
2. THE SECOND READING IN W3'S WORDS (18167). Draft 3 put the other side's answer in place of the rows' own force, so that every disputed fact would fail unless one row stated it. That asks for one stating verse, against the line "No single verse need state the fact." Now the other side's answer is supposed only for what the rows do not say. The clause of mine that saved a stating row is cut, since it is no longer needed.
3. The verses before each row (W4's b). Terra could not tell that the angel speaks to Mary in Luke 1:36, since Luke 1:30 and 1:34 were not served.
4. LINE (W4's c), with W4's later clause "unless the same line also grants the verse" (18168). In `other`, "the row or rows" (18168), so that the form does not point to one verse.
5. Layer 2 can no longer be left out (W4's d): the word sheet is always served, so every ground has Layer 1 and Layer 2 to stand on.
6. The request for a second reply names what is missing (W3's F3, without its Layer 3).
Lost from draft 2: in `l2`, "or NOT LAID". Nothing else.
