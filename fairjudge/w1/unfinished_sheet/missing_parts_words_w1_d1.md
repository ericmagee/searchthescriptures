# UNFINISHED JUDGE SHEET: WORDS AND RULE, DRAFT 1 (W1)

NOT TESTED. NOT AGREED. Nothing here authorizes a build, a deploy, a switch or a paid call.
Ruling: the operator's card, 12:53 CST 12-24: "Ask once more, then do not count it". Its text: "The judge is asked only for the missing parts. If still unfinished, its sheet is printed, not counted. The other two decide; if they differ, no verdict."
It replaces one line of Phase II draft 11, V3 (1): "The rest of the sheet counts ... The same holds for an item left out."

## 1. WHAT THE JUDGE READS (a new message on its own conversation, after the present one send-back)

The message opens as the present send-back opens (JUDGES_NOTICE and the inspection block where they are on, the operator's mantra, JUDGE_FOUR_LAYER_CORE), each copied from the live constant, unchanged. Then:

---
YOUR SHEET IS NOT FINISHED. These items of the shared checklist have no grade from you:
{{LIST}}

Grade every item in this list. Return one strict JSON object that holds only these items, each in the form required before, with its `layers`: `{"links":[...],"answer_checks":[...],"collisions":[...]}`. Where the list has no item of a kind, that array is empty.
Your other grades stay as given. Do not repeat them or change them.
If an item in this list has no grade after this reply, your sheet is not counted.
---

{{LIST}}, one line for each item, in checklist order, by code, both sides in the same form:
- `Link <ID>`
- `Answer check <ID> (<verse>)`
- `Collision <ID> (<verse>)`

## 2. WHAT THE CODE DOES

1. WHEN. After the present one send-back and the merge of the two replies. If a link, answer check or collision of the checklist has no grade that can be read, the message of section 1 is sent once.
2. WHAT IS TAKEN. Only items on the list. Any other item in the reply is ignored, so no earlier grade is changed. Code supplies no grade.
3. STILL MISSING. If one or more items have no grade that can be read, the sheet is not counted. The page prints it whole, with: `NOT COUNTED: <n> ITEMS WITHOUT A GRADE: <IDs>`, by side.
4. WHO DECIDES. As built for missing layers (17653 item 2 (d), countRemovedSeatsNeedingAlternate): no spare is seated; the other two decide; if they differ, or fewer than two are left, there is no verdict.
5. A CALL THAT FAILS with no reply is made once more, then treated as any failed judge is today. It is not an unfinished sheet.
6. FORM FAULTS in a graded item (a verse misquoted, an [L4] too long) are not missing items. They are handled as today. Missing layers stay under their own rule and switch, which acts after this one.
7. ONE RULE in both settings of violationStatementsEnabled.
8. ITS OWN SWITCH, UNFINISHED_SHEET_NOT_COUNTED_ENABLED, OFF on deploy.
9. The count, the page, the enforcers and the exit interview all read the same field. A sheet not counted is not sent to the enforcers.

## 3. FREE CHECKS BEFORE ANY PAID CALL

1. Terra 6.1's two stored replies on Run 73 (14ef8f7a7): the list holds 40 answer checks and 12 collisions; with no third reply the sheet is not counted.
2. The stored complete sheets of Runs 73 to 78: no message is sent and no result changes.
3. One item blank, for each kind, on each side: the same path on both sides.
4. Two judges left who differ: no verdict. One judge left: no verdict.
5. Wrong answers that look right, written by a seat that wrote neither the words nor the code: an item named with an empty grade; a grade word that is not on the list of grades; a reply that also changes an earlier grade; a reply that answers one side only; an ID that is not on the checklist.

## 4. OPEN, FOR MARKS

a) Item 1 of section 2 counts a grade that cannot be read as missing, since it has the same effect as a blank. His card says "unfinished". AGREE or fault?
b) NOT CHECKED: whether a third call fits the time limit of the stage. W2 states it before the build.
c) LIMIT: a judge that stops early may stop early again. This rule keeps its blank from counting; it does not make it finish.
