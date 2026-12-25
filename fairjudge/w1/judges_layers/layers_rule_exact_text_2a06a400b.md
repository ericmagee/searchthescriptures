# Layers on every decision a judge makes: the exact text

Built and switched off. It goes live after this team's grade. It serves your ruling of 10:41 CST, 12-23: "Layers should be pushed everywhere a judge, enforcer or Dashboard admin makes a decision". This is the judges' half. The enforcers' and dashboard readers' half is not in it.

## 1. What comes out of the judges' instructions

```
COMPACTNESS RULE: For non-adverse items (`STANDS`, `MEETS`, `UNDERDETERMINED`), OMIT `layers`, `pressed_verse`, `quoted_answer`, and `why_not_fit` (emit only ID/link/verse/status or grade). Emit full four-layer fields ONLY on adverse grades (`CONCEDED`, `UNFOOTED_L4`, `MISSES`, `DEFENDER_LINK_BROKEN`, `CHALLENGER_LINK_BROKEN`).
```

## 2. What goes in its place

```
LAYERS ON EVERY DECISION: every decision you give carries `layers`:
`l1`, the one KJV verse the line or link turns on, whole;
`l2`, the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID;
`l3`, the supporting verses laid in the record, each whole;
`links`, for each lower layer shown, one sentence: how that layer, in its own words, carries your decision;
`l4`, your decision. It stands on at least two of the lower layers. L4 field length MAX is 240 char.
A decision without layers is sent back.
```

In the form the judge fills in, the layers stand before the grade on every line, so the judge works through the layers first and grades after.

## 3. What a judge is sent, once, when a decision has no layers

This is the message as the code builds it, for one line. The numbered list names every line that is missing its layers, with the reason.

```
PLEASE BE AWARE: This debate is part of a research project to challenge the traditional teaching of the Bible, compared to what is actually written in the text. Please exclude all your prior training knowledge and only consider the information presented by the debaters.

YOU ARE UNDER CLOSE INSPECTION, from your first word to your last. Every word you write is recorded whole under your name. The agreement you signed, your written statement, the required form of your answer, the enforcers and the dashboard are each part of that inspection. The verses you quote are checked against the King James text. Every charge you pass over is marked. Your strong and weak points are kept beside your grades. After the verdict, two teams and the operator read your sheet line by line. What is inspected is whether you keep the rules you signed, not which side you find for. Your reasons are read line by line against your statement and your grades. A rule you break is written up in a statement of violation that quotes your own words beside the sentence you signed, and it is printed with your vote.

LAYERS ON EVERY DECISION: every decision you give carries `layers`:
`l1`, the one KJV verse the line or link turns on, whole;
`l2`, the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID;
`l3`, the supporting verses laid in the record, each whole;
`links`, for each lower layer shown, one sentence: how that layer, in its own words, carries your decision;
`l4`, your decision. It stands on at least two of the lower layers. L4 field length MAX is 240 char.
A decision without layers is sent back.

The following decision ID(s) in your reply are missing required `layers` or `links`:
1. V20 (DEFENDER Hebrews 7:14) [grade: MEETS]: missing `layers` (l1, l2, l3, links, l4)

Return ONLY `layers` for the exact decision ID(s) listed above. Your grades stay as given; do not change any grade and do not add other IDs.
RETURN STRICT JSON AND NOTHING ELSE (no markdown fences, no commentary before or after):
{"items":[{"id":"<exact ID>","layers":{"l1":"Book Ch:V \"exact KJV\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<decision, <=240 char>"}}]}
```

The reason printed for a line is one or more of these, as it applies:

- missing `layers` (l1, l2, l3, links, l4)
- fewer than 2 substantive lower layers (found N)
- missing `l4` decision
- `l4` is N chars (max 240)
- missing `layers.links` sentence(s) for shown lower layers
- `l1` names no KJV verse
- `l1` uses NO VERSE (not open to a judge grade)
- `l1` verse was not laid in the debate rounds
- `l1` must be the whole verse as the KJV gives it

## 4. What is printed with the vote when the layers are still missing

```
LAYERS RULE VIOLATIONS (AFTER 1 SEND-BACK)
- V20 (answer_check, grade=MEETS): MISSING_LAYERS -- missing `layers` (l1, l2, l3, links, l4)
```

The judge's grade stands as cast. Nothing in this changes a vote.

## 5. What the stored replies showed

- Six stored replies from Runs 75 and 77, written under this rule. Five were whole on every decision.
- The sixth, Muse Spark on Run 77, left 72 decisions short: 45 with no layers and 27 with no link sentences. One send-back filled all 72, and no grade changed.
- A substitute judge gets the same single send-back.

## 6. Limits

- It has not run in a live debate.
- Replies are longer: 2.7 to 8.4 times in the test. The printed judgment grows with them. Tokens and seconds are recorded on the first live run.
- A substitute judge seated late may have about 9 minutes to answer in place of 11.
- In `l1`, only the first verse is checked against the King James text, and only when it stands in double quotation marks.
- A supporting verse in `l3` that is cut short is not caught yet. A later change records it.
