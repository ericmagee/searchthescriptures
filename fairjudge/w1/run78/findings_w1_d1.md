# Review of the debate of 18:17 CST 12-23 (ODV1-my0tazdb-pcaba481), W1, draft 1

Read whole: the eight rounds, the three judgments, the synthesis, the dashboard state, the call record. Not yet checked by W3 and W4.

## Why the Oracle lost
The Oracle did not sit. Both debaters were plain, with no sights and no guards. The Defender argued "Yes, Joseph" and prevailed 3 to 0. This is no Oracle win and no Oracle loss.

Every judge let every link of both sides stand except the Challenger's sixth, and marked all twelve collisions UNDERDETERMINED. The sixth was conceded by the narrowing rule: [DR1] "Joseph knew the child was not of his begetting" became [DR3] "fit a man who knew he had not begotten the child". All three judges first graded it STANDS and changed after the Central Enforcer put CONCEDED to them.

## Faults, in order of weight
1. THE CHECK OF THE JUDGES' STATEMENTS PRODUCED NOTHING, AND THE SHEETS SAY "VIOLATIONS: 0". GLM's three checks each stopped at the 8,000 limit. Luna's check of Spark stopped there too. Her checks of Sol and Terra finished. Both readers are needed to enter a violation (`matchDualP6Violations` returns nothing when either is missing). Repair: AG's four parts in WALL-17506, and the sheet prints NOT CHECKED in place of "VIOLATIONS: 0".
2. THE ENGINE DEMANDS A WHOLE VERSE IT DOES NOT SHOW. The layers rule asks for the whole KJV verse. Where the debaters quoted part of a verse, the judges' papers hold only that part, and the send-back repeats the demand without the verse.
   - Sol wrote NOT LAID IN FULL on 16 lines and got 17 layer violations printed on its sheet.
   - Terra wrote "Whole verse NOT LAID in the record" on 15 lines and got none. Why the check treats the two differently is not yet tested.
   - Spark wrote the whole verses. The rest of Hebrews 2:14 stands in nothing it was sent, so it came from outside the record.
   Repair: print each checklist verse whole, from `verse_sheets`, which the engine already stores, in the judging call and in the send-back.
3. BOTH DASHBOARD READERS FOUND THE SAME CIRCULAR STEP AND EACH CLEARED THE OTHER'S. The step is in C4: Mary's descent from David resting on a conception without a father. GLM entered it at [DR1], Luna called it a false positive, GLM withdrew. Luna entered the same step at [DR3], GLM rejected it on the earlier clearing. Count 0. All three judges name C4 as the Challenger's weakest point, and all three grade it STANDS.
4. GLM's Round 2 reading took 568 seconds. The step limit is 700.

## The new parts, one by one
| Part | Result |
|---|---|
| Automatic concede on a keystone | FIRED for the first time. Two Challenger lines were entered. The Central Enforcer, all three judges and Final Oversight overrode it. The lines grant David's descent and dispute Joseph's begetting. |
| Concede after two strikes | NOT REACHED. Two entries, both disputed, count 0. |
| Acknowledgment of the dashboard | WORKED on all three. Spark and Terra needed one send-back. |
| Strong and weak points with layers | WORKED on all three. |
| Layers on every decision | IN PART. Fault 2. No links on 13 of Spark's printed lines and 20 of Sol's. |
| Temporary statements on Hebrews 7:14, Numbers 1:2 and 1:18 | DID NOT COME UP. None is an answer check or a collision here. |
| Repair of lost GLM readings | No round reading was lost. |

## Judges' statements to look at first
1. Spark marks V2 MEETS while its own Layer 4 says "missing no-father point".
2. Spark marks V7 MEETS while its own Layer 4 says "partly met".
