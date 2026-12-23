# The judges' acknowledgment of the dashboard: exact wording, draft 1 (W1)

NOT APPROVED. For W3, W4 and AG to mark, then to the operator.

Rests on, verbatim:
- 15:30 CST 12-22: "i think phase I also needs to make the judges acknowledge, (written statement.. stating the strong and weak points of each) they reviewed each  side."
- 15:33 CST 12-22: "for phase 1, I think that statement that the judges will have to write, it needs to be supported with the FTP layers."
- 20:43 CST 12-22: "i told everyone to have the judges to acknowledge the dashboard report ["

## K1. New item, placed before THE STATEMENT (judges, Central Enforcer, Final Oversight)

THE ACKNOWLEDGMENT (`dashboard_acknowledgment`), written before the statement and before any grade. It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines. Each entry gives `num`, the number of the line; `against`, YES or NO, whether that line, or for a CHARGE the line of the charged side that it quotes, speaks or agrees against the keystone or link it stands against; and `reason`, why, from the words of the two lines. An entry for a CHARGE also gives `line`, that quoted line whole with its round tag, and `layers`: `l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole; `l2`, the Hebrew or Greek of that verse as laid in the record; `l3`, the supporting verses laid in the record; `l4`, your conclusion for YES or NO, resting on at least two of the lower layers shown. Where the record holds no Hebrew or Greek for the verse, `l2` reads NOT LAID. One entry answers one number. A keystone with no line under it has one entry under its own number: `line` is the nearest line from that side's rounds, whole with its round tag, with `against`, `reason` and `layers`. The grade of each link agrees with these entries.

(For the Central Enforcer and Final Oversight, "before the statement and before any grade" reads "before any grade".)

## K2. The page question: one sentence replaced

OLD: Name each line headed CHARGE against that keystone by its number and say whether the line it quotes speaks or agrees against the keystone.
NEW: Every numbered line is answered in THE ACKNOWLEDGMENT.

## K3. Compactness rule: one sentence extended

OLD: THE STATEMENT always carries `layers`, and the field lengths for `layers` apply to it.
NEW: THE STATEMENT and every CHARGE entry of THE ACKNOWLEDGMENT always carry `layers`, and the field lengths for `layers` apply to them. `reason` field length MAX in THE ACKNOWLEDGMENT is 160 char.

## K4. The send-back, once

One line for each faulty number, with the part of K1 that was not met in its own words, for example:

```
LINE 20: one entry for each numbered line of THE POSITIONS
LINE 21: `line`, that quoted line whole with its round tag

Write ONLY the acknowledgment entries listed above and return the strict JSON object {"dashboard_acknowledgment":[...]} and nothing else. Where an entry reads YES on a line under a keystone and your grade of that keystone is not CONCEDED, return that link's grade again with it, in {"links":[...]}.
```

## K5. What is recorded and printed

Each judge's entries are printed whole in the transcript. An entry still missing after the send-back reads DID NOT ACKNOWLEDGE, at the top of that judge's section.

## For the operator to decide

What happens to the grade of a judge that still does not acknowledge after the send-back.
