# LAYERS ON EVERY ANSWER A JUDGE GIVES TO THE BAD TESTIMONY REPORT. Words, draft 1 (W1)

Status: NOT AGREED, NOT BUILT, NOT TESTED. Read on live d6f654a5a.
Orders: operator, 18:29 CST 12-24, "the bad testimony report to judges, layers at all decision moments with required states"; 10:41 CST 12-23, "Layers should be pushed everywhere a judge, enforcer or Dashboard admin makes a decision".
Found by W4 (Wall 18358): in the one stored debate with these answers, 84 answers of three judges, 0 with layers, because the live words ask for them only on a CHARGE or a BAD TESTIMONY line.

## 1. The rule (PHASE2_A1_ACKNOWLEDGMENT_RULE)
OUT: "Every other entry gives `reason`, why, from the words of the two lines."

IN: "Every other entry gives `layers` in the same form: `l1`, the verse the numbered line rests on, whole, or NO VERSE and the words of that line, quoted with their round tag; `l2`, as above; `l3`, the supporting verses laid in the record, or the words of the keystone or link the line stands under, quoted with their round tag; `l4`, why the line does or does not speak or agree against it, resting on at least two of the lower layers shown."

## 2. The compactness line (PHASE2_A3_COMPACTNESS_NEW)
OUT: "every CHARGE and BAD TESTIMONY entry of THE ACKNOWLEDGMENT"
IN: "every entry of THE ACKNOWLEDGMENT"
OUT, no longer true: "`reason` field length MAX in THE ACKNOWLEDGMENT is 160 char."

## 3. The form
`{"num":2,"against":"YES|NO","reason":"..."}` becomes `{"num":2,"against":"YES|NO",<the same layers form as entry 1, with links>}`.

## 4. The send-back
`MISSING_REASON` (prompts/panel_prompts.ts:1516) carries the words of section 1. An entry without layers, or without the link of a layer it shows, goes back once with the others. After that it is printed LAYERS LEFT OUT, by number. No grade is changed by code.

## 5. Where it stands
In a part of its own when the sheet goes in parts, written before the grades as today. One switch, OFF. OFF: every request is the live one.

## 6. Wrong answers to try free, one on a Defender line and one on a Challenger line
1. `reason` only, as today. Goes back.
2. `l1` NO VERSE with no quoted words. Goes back.
3. The same `l4` on many entries. Marked SAME REASON, as today.
4. NO on every line with true layers. Passes: code does not judge the answer.
5. `l1` a verse that stands nowhere in the record. Goes back.
6. A YES with layers on that side's own words. The grade rule of the live text stands, unchanged.

## 7. Test
With the sheet in parts, on a debate in which the Oracle sat. PASS: every answer carries its layers and links after one send-back at most, and no link is left ungraded for length.
