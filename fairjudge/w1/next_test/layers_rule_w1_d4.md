# Layers on every decision, draft 4 (W1, 12-23)

Changes from draft 3 (git 6b24fd11f):
1. The limit of `l4` follows the writer. A judge's is 240 characters; an enforcer's, a dashboard reader's and Final Oversight's is 130 (operator, 10:54 and 10:56 CST 12-23; W4, WALL-17180 items 3 and 4; W3, WALL-17182).
2. NO VERSE is also allowed, in code, for class 4 acknowledgments and record-only violation reviews (AG, WALL-17179; W4 and W3 agree).
3. The operator, 11:00 CST 12-23: "I'm not saying stuff the entire argument in L4 ... I'm saying use the layer to base your argument." The text already does this: the layers and `links` carry the argument, and `l4` holds the decision.

## Text (judges)

"LAYERS ON EVERY DECISION: every decision you give carries `layers`:
`l1`, the one KJV verse the line or link turns on, whole;
`l2`, the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID;
`l3`, the supporting verses laid in the record;
`links`, for each lower layer shown, one sentence: how that layer, in its own words, carries your decision;
`l4`, your decision. It stands on at least two of the lower layers. L4 field length MAX is 240 char.
Where the decision turns on the words of the record and on no verse, write `l1`: NO VERSE, and quote the words of the record with their round tag; `l4` then stands on those quoted words.
A decision without layers is sent back."

## Text (enforcers, Final Oversight, dashboard readers)

The same text, with one line different: "L4 field length MAX is 130 char."
A model that checks a judge's layers is also given: "A judge's L4 field length MAX is 240 char."

## Where it goes (ten places)

1. Judges, STANDS, MEETS, UNDERDETERMINED, NARROWED_SPARED, UNANSWERED. It replaces the sentence of the COMPACTNESS RULE that orders `layers` left out.
2. Acknowledgment lines, judges and Final Oversight.
3. Final Oversight's violation reviews.
4. The dashboard admin's first reading: its own layers, beside the debater's.
5. The backup's check: each objection, and each entry it lets stand.
6. The admin's KEEP, REVISE or WITHDRAW.
7. The class 4 check (withdrawn, narrowed, dropped).
8. The audit of the judges' statements.
9. The mid-debate grants list.
10. The factual appeal (in the code, not called since 12-19).
The assumption check, press check, closing enforcer and synthesis enforcer already carry layers; their "[L2] when at issue" becomes the `l2` line above.

## How the code treats it

- Two settings for the length of [L4]: 240 where a judge writes it, 130 where any other model writes it. The measure follows the writer, never the model that checks.
- NO VERSE is allowed only at places named in code: 2 for a class 4 entry, 3 where the violation turns on the record only, 6 where it reviews a class 4 entry, 7, 8, 9, and the synthesis enforcer. It is not open to a judge's grade or to a CLASS 1 decision.
- Each quoted verse is checked: it is the King James row, and it stands in the rounds. A verse no debater laid is sent back.
- One send-back. After it: an admin entry without layers is not entered; an objection by the backup without layers does not clear an entry; a judge's grade without layers stays as the judge's vote and is recorded as a violation. No vote is changed.
- Layers are never left out for length. AG measures length, time and cost on stored prompts first.
- In every reply form the `layers` stand before the grade or decision they carry.
