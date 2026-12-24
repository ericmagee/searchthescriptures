# A JUDGE'S SHEET ASKED FOR IN PARTS. Words, draft 1 (W1)

Status: NOT AGREED, NOT TESTED, NOT LIVE. Design: Walls 18267 item 4, 18268 item 1, 18272 A. Own switch, default OFF. The same words for every judge and both sides.

## 0. WHY
Terra 6.1 on Run 73 (75 items) stopped by its own choice with 5 links, no answer check and no collision (18267). An unfinished sheet is no longer counted, so a judge would be lost to the debate.

## 1. THE CUT, BY CODE
1. A part holds one to four links of ONE side, each with all its answer checks, in the order of the checklist, at most 15 items. A link with more than 15 items of its own is a part by itself.
2. The parts take turns between the sides. The side with more parts begins; with equal numbers the Defender begins, as the checklist does today.
3. The last part holds every collision. More than 15 collisions make two last parts.
4. Every judge gets the same parts in the same order.
5. The record, the rules and the reply form stand before each part as they stand in the grading request today, unchanged, so that they are read from cache. Only the words below come after them.

## 2. THE WORDS AFTER THE RECORD, FOR A PART OF LINKS
```
YOUR SHEET IS ASKED FOR IN {n} PARTS. THIS IS PART {k}. Its items are:
{list, in the form of the live request: Link D1 / Answer check V1 (Book Ch:V)}

Grade every item in this list, and no other. Where the rules above speak of every item of the checklist, they speak of your whole sheet, over all its parts. Where they ask for `concede_answers` or `statement_answers`, give here those whose `id` is in this list.
Return one strict JSON object that holds only these items, each in the form given above, with its `layers`: `{"links":[...],"answer_checks":[...]}`, and `concede_answers` and `statement_answers` where this part has any.
```

## 3. THE WORDS AFTER THE RECORD, FOR THE COLLISIONS
```
YOUR SHEET IS ASKED FOR IN {n} PARTS. THIS IS THE LAST PART. Your grades from the earlier parts, as you gave them:
{for each item: its id, its grade, its l4}

The items of this part are:
{list: Collision P1 (Book Ch:V)}

Grade every collision in this list. Where the rules above ask for `concede_answers` or `statement_answers` that you have not yet given, give them here.
An earlier grade stays as given unless you change it here. To change one, give that item again in `changed`, whole, in its form, with its `layers` and with `why`: the words of the record, quoted, that decide the change.
Return one strict JSON object: `{"collisions":[...],"changed":{"links":[...],"answer_checks":[...]}}`. Where you change nothing, both arrays in `changed` are empty.
```

## 4. A PART THAT COMES BACK SHORT
The live words, unchanged ("YOUR SHEET IS NOT FINISHED. ..."), with only the items of that part that have no grade. Once for each part. After it, his rule of 12:53 CST 12-24 holds: an item still without a grade means that the sheet is printed and not counted. The code asks no further part of that judge.

## 5. THE JOIN, BY CODE
1. Only items of the part that was asked are taken from a reply. An item of another part is not taken, and is asked for in its own part.
2. One item with two different grades in one reply has no grade (the live rule).
3. A change is taken only when the item had a grade, the new entry is whole, and the quoted words in `why` stand in the record. Else the earlier grade stands and the page prints CHANGE NOT TAKEN with the reason.
4. The page prints a changed grade beside the earlier one, with `why`.
5. The checks that run on a whole sheet today run once on the joined sheet. A send-back for a fault asks only for the items at fault, never for the whole sheet again.
6. No grade is filled in or changed by code.

## 6. ANSWERS THAT LOOK RIGHT AND ARE NOT, TO BE TRIED FREE OF CHARGE
1. A reply with all 75 items in part 1: only part 1 is taken.
2. A part with every link and no answer check.
3. A last part with `changed` holding a bare grade, no layers.
4. `why` in the judge's own words, with no quotation; `why` with a quotation that is not in the record.
5. `changed` naming an item that never had a grade.
6. A last part that breaks a link on a verse the same judge marked MEETS earlier and does not change that grade: the live check must catch it across parts.
7. A link given twice with two grades; the same link given twice with one grade.
8. A blank reply; a reply cut off; the send-back answered with items of another part.
9. A debate in which one side has all the answer checks.
10. Each of 1 to 8 on the Defender's items and on the Challenger's.

## 7. TEST AND PASS MARKS, SET BEFORE ANY REPLY
Terra 6.1 on Run 73, live words, weigh first OFF. PASS: 12 links, 51 answer checks and 12 collisions graded, each with its layers, with at most one repeat for a part; and no part of one side short more often than of the other. The grades themselves are not a mark. Stop $1.00 (W2's proposal). It needs the operator's yes.

## 8. LIMITS
1. A judge no longer has its own later links before it when it grades an early one. The last part is the one place to correct it.
2. More calls take more time; each part is its own step.

## 9. ONE SENTENCE FOR THE PRESS MARKS (18272 E 10 b), printed once above the pressed verses, only where a mark is printed
```
[E-PRESS: FOOTED] after a pressed verse: an enforcer found that the verse words quoted in the record state each fact that the press needs. [E-PRESS: NOT FOOTED]: a fact that the press needs is stated by no quoted verse words. The mark speaks of the press, not of the answer to it, and decides no grade.
```
It follows the question the enforcer is asked today (assume_check_build.ts, TASK 2). A result marked HELD prints nothing.
