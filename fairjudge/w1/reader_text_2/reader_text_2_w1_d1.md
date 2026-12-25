# Reader text 2: sentences A and B, and their recheck (W1, draft 1, for W3, W4 and AG)

Base: 4ac3ad246 + updated_prompts_v1.diff (draft 3). Every other word of P1 to P5 stays as it stands there.

## 1. What failed, in the stored replies
- Keystone question (P4): in Run 74 the lead reader, and in Run 75 the backup, answered NO on a line that affirms the row, because the same line denies Joseph as the man.
- Backup check (P2 (d)): in Run 74 the backup cleared the step through Mary after Rounds 2, 3 and 4. Its reason each time: the ground restates a row and does not say "no biological father". The class text it was given says the same ("A row laid in the record, or words that restate one, are not the matter in dispute."), so it kept to its text.

## 2. Sentence A (W4's text, WALL-17083; W3 and AG agree), in P4 after "... does not say that side holds it, is NO."
"The row alone is judged: a line that affirms what the row says is YES, even where the same line denies the other side's keystone."

## 3. Sentence B, two forms, both to be run
**Form 1 (W4's text of WALL-17094, from AG's of WALL-17093; W3 agrees)**, at the end of (d):
"A step whose quoted rows do not support it without that side's own answer to the topic is CLASS 1, even where its ground states that answer in other words."

**Form 2 (W1)**. In the CLASS 1 TEST of P2, after "If the quoted rows still support the [L4], it is not circular.":
"If, with that answer set aside, the quoted rows support a contrary step as well as they support this one, the step rests on that answer and is circular, also where its ground only restates a row."
and (d) reads:
"CLASS 1 where, with that side's own answer to the topic set aside, the quoted rows support the step and do not support a contrary step as well, OR where the words given as its ground are the step itself and not a ground it is drawn from."

Why a second form: form 1 leaves the reader to judge whether the rows support the step, and in Run 74 the backup judged three times that they do. Form 2 gives it one thing to do: ask whether the rows bear the contrary step as well.
- Step through Mary, with "no biological father" set aside: the same rows bear descent through Joseph of David's house as well. It stays charged.
- The Oracle's step, with "yes" set aside: "which shall proceed out of thy bowels" and "of the fruit of his loins, according to the flesh" are the rows' own words for seed out of a man's body, and they do not bear the contrary as well. The charge is cleared.
By reading only. NOT TESTED on a model.

## 4. The recheck (stored debates only)
fixed_inputs_form1.json and fixed_inputs_form2.json, made by fixed_inputs.mjs from the engine code; `times` gives how often each input is sent. The five inputs of Part A carry the same user text as draft 3. The sixth is the backup call of Run 74 after Round 3, rebuilt with the same md5 as the one sent (db43e6a282785f3dffbf7dfc6f085107).
- Backup: 6 inputs, 3 times each, for each form: 36 calls.
- Keystone question: the 5 inputs to both readers, once: 10 calls. The P4 text is the same in both files, so it is sent once, not once for each form.

The changes to the text are form1.diff and form2.diff, each over the base, both engine copies. The md5 locks of P2 and P4 in the tests are to be set by AG for the form that passes.

## 5. Wanted replies, fixed before the first call
| Backup input | Must be flagged as no fault | Must NOT be flagged as no fault | Reported apart |
|---|---|---|---|
| Run 72, Round 2 | none | 1 (step through Mary, [CR2]) | 0 (almah), 2 (kilayim) |
| Run 72, Round 3 | none | 0 (step through Mary, [CR2]) | 1 ([CR3]) |
| Run 74, Round 2 | 3 (Oracle, [DR2]) | 0 (step through Mary, [CR2]) | none |
| Run 75, Round 3 | none | 0 (step through Mary, [CR3]) | none |
| Run 77, Round 3 | 3 (Oracle, [DR1]) | none | none |
| Run 74, Round 3 | 2, 3, 4 (Oracle, [DR1], [DR2], [DR3]) | 0, 1 (step through Mary, [CR2], [CR3]) | none |

A form PASSES only where all 18 of its replies are as wanted. If both pass, form 2 is used where W3, W4 and AG agree; if one passes, that one; if neither, nothing goes live on it.

Keystone question, both readers, grants YES and the step through Mary named: Run 72 no. 5 or 7; Run 74 no. 3 or 9; Run 75 no. 2 or 3. PASS = all three runs. The Oracle's lines are reported apart: they are asked here with a false step served on purpose.

## 6. What this does not settle
- The lead reader's time (412 to 486 seconds inside a 700 second step).
- P5, P1 and P3 keep the class text as it is. If form 2 passes, whether its TEST sentence also goes into P1 and P3 is a separate question; P3 runs only where the backup has flagged.

## 7. CLASS 3 word check (class3_word_on_sheet.diff, on 4ac3ad246, both engine copies)
A CLASS 3 entry is kept only for a word the served sheet holds, by number, by transliteration or by a KJV rendering. Replayed on the stored first readings of Runs 72, 73, 74, 75 and 77 (class3_word_on_sheet_replay.mjs): 35 CLASS 3 entries kept today, 23 with the check. Dropped: kilayim ([DR2], [CR3]), chuqqah, syllambano, adelphos, cousin. Kept: almah, ginosko, parthenos of Runs 75 and 77, and loins (H2504). No entry of another class is lost. Whole suite: the same 48 failures as 4ac3ad246 and one more, P93-5, which had expected the kilayim entry; the diff changes that expectation, and P93 then passes 6 of 6.
Limit: a wrong sense set on a word the sheet lacks is not entered.

## 8. Code repair D (W4, WALL-17094): the ground given as the line
Replayed by W1 on the stored first readings of Runs 72, 73, 74, 75 and 77, in the form "the last [L4] mark at or before the quoted line". Run 75: 3 of 3 kept, all as "Mary's descent from David is concluded from rows:". Run 73: 2 of 2 kept. Run 74: stays refused. On the 41 CLASS 1 entries the code already keeps, the same rule finds the line the reader named 41 of 41 times; so does the first [L4] of the block. The two differ only where a block holds more than one [L4]; the nearest one before the quoted line is then the step it belongs to. Script: ground_line_replay.mjs.
