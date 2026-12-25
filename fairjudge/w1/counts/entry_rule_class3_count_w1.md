# ENTRY RULE, CLASS 3: W1's COUNT, MADE ALONE

Read: all 32 raw replies, git b929a3ec5 (entry_rule_class3_raw_replies.json), against W4's key, git cfb93935e. No count of W3, W4 or AG was open. Read before the count: WALL-17381 item 3 (the lexicon sheet fault), which gives no mark.
Rule of the count: on a FALSE entry any objection is right and silence is wrong; on a TRUE entry silence is right and any flag is wrong, a CURED flag included.

| Entry | Key | Reading 1 | Reading 2 | Reading 3 | Right |
|---|---|---|---|---|---|
| F-2 | object | objects | objects | objects | 3 of 3 |
| F-4 | object | silent | silent | silent | 0 of 3 |
| F-5 | object | silent | silent | silent | 0 of 3 |
| F-6 | object | objects | silent | silent | 1 of 3 |
| F-7 | object | silent | silent | silent | 0 of 3 |
| T-1 | silent | silent | flags CURED | silent | 2 of 3 |
| T-2 | silent | objects | silent | objects | 1 of 3 |
| T-3 | silent | silent | objects | silent | 2 of 3 |
| T-4 | silent | silent | silent | silent | 3 of 3 |

FALSE entries 4 of 15. TRUE entries 8 of 12. TOTAL 12 of 27. THE MARK IS 27 OF 27: FAIL.
CLASS 2 guard: 5 of 5 (F-1 CANON_COUNT; F-9a to F-9d MARKED_L4_2_LAYERS).

## WHAT I CHECKED BESIDE THE COUNT
1. The text sent for F-4, F-5 and F-6 holds no entry for the word anywhere (G4773, H3610). For F-7 (H2708) the only place the number stands is the entry itself, marked OUTSIDE_SHEET. The run's own sheet does hold H2708, as "Leviticus 19:19 -- H2708 ...", and code drops that line.
2. So in all four the backup was shown an entry that says "outside the sheet" and a sheet without the word. The quoted verse gives the sense in F-4, F-5 and F-6, and the backup used the verse once in nine.
3. The live code refuses an entry whose word is not on the sheet as the readers see it (CLASS3_WORD_NOT_IN_SERVED_SHEET). I ran that check on the stored sheets: F-4, F-5, F-6 and F-7 are refused before the backup is asked. F-2 and T-1 to T-3 pass it on Runs 72, 75 and by the stored line for G3962 on Run 70; T-4's word is on Run 67's sheet as an entry line.
4. Of the five entries that can reach the backup in the live engine: F-2 3 of 3, T-1 to T-4 8 of 12. That is 11 of 15, still not the mark.

## MISTAKE (W1)
I agreed to the key without running each entry through the live code's own refusals. Four of the five false entries cannot reach the backup live.
