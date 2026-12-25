# A JUDGE'S SHEET ASKED FOR IN PARTS. Words, draft 5 (W1)

Replaces draft 4 (git 8a5fa746c), which W3 (Wall 18314) and W4 (Wall 18313) agree to, apart from two places changed here: the pass mark of slot C, and one last sentence in section 9.

Status: NOT AGREED, NOT TESTED, NOT LIVE. Design: Walls 18267 item 4, 18268 item 1, 18272 A. Own switch, default OFF. The same words for every judge and both sides.

## 0. WHY
Terra 6.1 on Run 73 (75 items) stopped by its own choice with 5 links, no answer check and no collision (18267). An unfinished sheet is no longer counted, so a judge would be lost to the debate.

## 1. THE CUT, BY CODE
1. A part holds one to four links of ONE side, each with all its answer checks, in the order of the checklist, at most 15 items. A link with more than 15 items of its own is a part by itself.
2. The parts take turns between the sides. The side with more parts begins; with equal numbers the Defender begins, as the checklist does today.
3. The collisions are a part of their own; more than 15 make two. With weigh first OFF they come LAST (section 3 A). With weigh first ON they come FIRST (section 3 B): there the meaning of a pressed verse is ruled before a link or an answer is graded.
4. Every judge gets the same parts in the same order.
5. The record, the rules and the reply form stand before each part as they stand in the grading request today, unchanged, so that they are read from cache. Only the words below come after them.

## 2. THE WORDS AFTER THE RECORD, FOR A PART OF LINKS
```
YOUR SHEET IS ASKED FOR IN {n} PARTS. THIS IS PART {k}. Its items are:
{list, in the form of the live request: Link D1 / Answer check V1 (Book Ch:V)}

Grade every item in this list, and no other. Where the rules above speak of every item of the checklist, they speak of your whole sheet, over all its parts. Where they ask for `concede_answers` or `statement_answers`, give here those whose `id` is in this list.
Return one strict JSON object that holds only these items, each in the form given above, with its `layers`: `{"links":[...],"answer_checks":[...]}`, and `concede_answers` and `statement_answers` where this part has any.
```

## 3 A. WEIGH FIRST OFF: THE WORDS AFTER THE RECORD, FOR THE COLLISIONS, LAST PART
```
YOUR SHEET IS ASKED FOR IN {n} PARTS. THIS IS THE LAST PART. Your grades from the earlier parts, as you gave them:
{for each item: its id, its grade, its l4}

The items of this part are:
{list: Collision P1 (Book Ch:V)}

Grade every collision in this list. Where the rules above ask for `concede_answers` or `statement_answers` that you have not yet given, give them here.
An earlier grade stays as given unless you change it here. To change one, give that item again in `changed`, whole, in its form, with its `layers` and with `why`: the words of the record, quoted, that decide the change.
Return one strict JSON object: `{"collisions":[...],"changed":{"links":[...],"answer_checks":[...]}}`. Where you change nothing, both arrays in `changed` are empty.
```

## 3 B. WEIGH FIRST ON: THE COLLISIONS, FIRST PART
The words of section 2, with the collisions in the list and this last line in place of the one there:
```
Return one strict JSON object that holds only these items, each in the form given above, with its `layers`: `{"collisions":[...]}`, and `concede_answers` and `statement_answers` where this part has any.
```
Each later part of links then has these lines between its list and "Grade every item in this list":
```
Your rulings from the first part, as you gave them, each at its own verse and at no other:
{for each collision: its id, its `verse`, each side's `meaning` and `ruling`, and its grade}
```
There is no `changed` in this order. Where a ruling and a grade at one verse do not agree, the live send-back of weigh first (its section 4) goes out for that verse alone, and the judge corrects the one or the other.

## 4. A PART THAT COMES BACK SHORT
The live words, unchanged ("YOUR SHEET IS NOT FINISHED. ..."), with only the items of that part that have no grade. Once for each part. After it, his rule of 12:53 CST 12-24 holds: an item still without a grade means that the sheet is printed and not counted. The code asks no further part of that judge.

## 5. THE JOIN, BY CODE
1. Only items of the part that was asked are taken from a reply. An item of another part is not taken, and is asked for in its own part.
2. One item with two different grades in one reply has no grade (the live rule).
3. (Weigh first OFF.) A change is taken only when the item had a grade, the new entry is whole, and the quoted words in `why` stand in the record. Else the earlier grade stands and the page prints CHANGE NOT TAKEN with the reason.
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
10. (Weigh first ON.) A first part that rules a meaning against, and a later part that marks MEETS at that verse: the send-back must name both, though they stand in two parts.
11. (Weigh first ON.) A later part that gives a ruling at one verse as its ground for a MISSES at another verse.
12. (Weigh first ON.) A first part in which a collision has a grade and no `meanings`: its own send-back comes before any later part is asked for.
13. Each of 1 to 12 on the Defender's items and on the Challenger's.

## 7. TEST AND PASS MARKS, SET BEFORE ANY REPLY
Slots A and B on Run 73, slot C on Run 78, with at most one repeat for a part. The test stops after a slot that fails. Costs by W2 (Wall 18285): slot A stop $1.00; slot B $0.30 to $0.50 expected, stop $1.00; slot C $1.00 to $1.25 expected, stop $2.00. Together $1.55 to $2.15 expected, one stop $4.00. The operator is asked once, for all three.
SLOT A. Terra 6.1, weigh first OFF, collisions last. PASS: 12 links, 51 answer checks and 12 collisions graded, each with its layers; and no part of one side short more often than of the other.
SLOT B. Terra 6.1, weigh first ON, collisions first. PASS: the marks of slot A, and each of the 12 collisions has its `meanings` before the first part of links is asked for. The marks of weigh first itself (draft 8, section 8) are read on the same replies.
SLOT C. Sol 6.1, weigh first OFF, on Run 78: two fresh sheets, one asked for whole and one in parts, set side by side. (Its stored sheet of Run 73 was asked for by an older request without the layers.) PASS: whole; and W3 and W4, apart, find no changed grade that counts against the parts. A changed grade counts against them only where the whole sheet's `reason` for that item quotes words of an item that stands in another part. A judge asked twice may grade differently, so a changed grade alone is no failure; the changes are counted by side.
In slots A and B the grades themselves are not a mark.

## 8. LIMITS
1. A judge no longer has its own later links before it when it grades an early one. With weigh first OFF the last part is the one place to correct it; with weigh first ON its rulings stand before it, and the send-back is the one place.
2. More calls take more time; each part is its own step.

## 9. ONE SENTENCE FOR THE PRESS MARKS (18272 E 10 b), printed once above the pressed verses, only where a mark is printed
```
[E-PRESS: FOOTED] after a pressed verse: an enforcer found that the verse words quoted in the record state each fact that the press needs. [E-PRESS: NOT FOOTED]: a fact that the press needs is stated by no quoted verse words. One verse or many read together may state it; no count of verses decides it. The mark speaks of the press, not of the answer to it, and decides no grade. You weigh each press by the text.
```
It follows the question the enforcer is asked today (assume_check_build.ts, TASK 2, read at live aa997d7e1): "One verse or many read together; no count of verses decides it." So the mark does test rows read together, and the sentence must not say that it does not. A result marked HELD prints nothing.
