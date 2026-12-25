# UNFINISHED JUDGE SHEET: WORDS AND RULE, DRAFT 3 (W1)

Section 1 is unchanged from draft 1. Section 2 takes W2's changes B1 to B5 (Wall 18221) and W3's four points (Wall 18223).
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

1. WHEN. After the present one send-back and the merge of the two replies. If a link, answer check or collision of the checklist has no grade that can be read, the message of section 1 is sent once. This is a stage of its own, directly after the send-back stage and before the statement, layers and enforcer stages (B4). The same step stands for a spare judge already seated and, in a step of its own, for the second judging.
2. WHAT IS TAKEN. Only items on the list. Any other item in the reply is ignored, so no earlier grade is changed. Code supplies no grade: with this switch ON no blank or unreadable grade is filled in, whatever violationStatementsEnabled is (B2).
   a) An item answered twice with two different grades has no grade and is missing.
   b) A reply that grades every item on the list and also carries a note that it is incomplete is taken as given; the note is printed.
   c) A reply cut off at the output limit is a reply: its whole items are taken, the rest are missing.
   d) The checklist decides which side an item belongs to, never the reply.
3. STILL MISSING. If one or more items have no grade that can be read, the sheet is not counted. The page prints it whole, with: `NOT COUNTED: <n> ITEMS WITHOUT A GRADE: <IDs>`, by side.
4. WHO DECIDES. As built for missing layers (17653 item 2 (d), countRemovedSeatsNeedingAlternate): no spare is seated; the other two decide; if they differ, or fewer than two are left, there is no verdict. The five places that read the missing layers mark by name read one shared test, so both rules act alike (B5). The database function derive_debate_outcome accepts either head line, `NOT COUNTED: <n> RULINGS WITHOUT LAYERS:` or `NOT COUNTED: <n> ITEMS WITHOUT A GRADE:` (B1). That is a change to the live database: it is shown to the operator with the deploy and goes in before the switch.
5. A CALL THAT FAILS with no reply is made once more, in a further step of its own, then treated as any failed judge is today. It is not an unfinished sheet.
6. FORM FAULTS in a graded item (a verse misquoted, an [L4] too long) are not missing items. They are handled as today. Missing layers stay under their own rule and switch, which acts after this one.
7. ONE RULE in both settings of violationStatementsEnabled. The test for an unfinished sheet comes first; a whole sheet with form faults is then handled as today in each setting (B3).
8. ITS OWN SWITCH, UNFINISHED_SHEET_NOT_COUNTED_ENABLED, OFF on deploy.
9. The count, the page, the enforcers and the exit interview all read the same field. A sheet not counted is not sent to the enforcers.

## 3. FREE CHECKS BEFORE ANY PAID CALL

1. Terra 6.1's two stored replies on Run 73 (14ef8f7a7): the list holds 40 answer checks and 12 collisions; with no third reply the sheet is not counted.
2. The stored complete sheets of Runs 73 to 78: no message is sent and no result changes.
3. One item blank, for each kind, on each side: the same path on both sides.
4. Two judges left who differ: no verdict. One judge left: no verdict. Two judges left with the same verdict word and different result words: no verdict, read from the database function itself, run on made rows that are not stored.
5. Wrong answers that look right, written by a seat that wrote neither the words nor the code: an item named with an empty grade; a grade word that is not on the list of grades; a reply that also changes an earlier grade; a reply that answers one side only; an ID that is not on the checklist.

## 4. SETTLED AND LIMITS

a) A grade that cannot be read is missing: W2 and W3 AGREE; W4 owed.
b) Time: a third call does not fit in the present stage and fits in a stage of its own (W2, 18221, code read, not run).
c) LIMIT: a judge that stops early may stop early again. This rule keeps its blank from counting; it does not make it finish.
