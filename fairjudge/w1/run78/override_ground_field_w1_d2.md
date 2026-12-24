# The ground of an OVERRIDE, one field, draft 2 (W1)

Answers fault F1 of W3's grade of Commit 8 (WALL-17582), solution (b). New text for judges: it needs the marks of W3, W4 and AG, then the operator's approval. The approved OVERRIDE sentence (git 86a1fa4f3) stays, character for character. This text follows it.

## 1. For judges, Central Enforcer and Final Oversight, wherever the OVERRIDE sentence stands

An OVERRIDE of a concede of the keystone has one field more, `ground`: `kind`, one of ROW, ROWS or LINE; and `words`, copied exactly.
ROW: the words of the one row that states the fact the entry names, with its book, chapter and verse.
ROWS: the words of two or more rows that together show that fact, each with its book, chapter and verse.
LINE: the words of that side's entered line that show it does not affirm the row.
The row that the entered line affirms is not counted for ROW or ROWS.

## 2. For the Central Enforcer and Final Oversight only, after the text above

For each OVERRIDE of a concede of the keystone, read the `words` of its `ground` for meaning beside the fact the entry names, and write in `reason` GROUND SHOWN or GROUND NOT SHOWN, with `layers`. The judge's vote stays the judge's own.

## 3. Final Oversight, KEYSTONE CONCEDE CHECK, last sentence

Now: VETO a keystone graded "CONCEDED" on this ground only when the quoted words are not that side's own words, or when the rows do not set them against the keystone.
New: VETO a keystone graded "CONCEDED" on this ground only when the quoted words are not that side's own words, or when your `layers` quote one of the three that an OVERRIDE of a concede of the keystone quotes.

## 4. What code checks (form only, both sides alike)

1. `ground` is there, `kind` is one of the three, `words` is not empty.
2. ROW and ROWS: each verse named is in the verse table and the words given stand in it. ROW: one verse, not the entry's stored `row_ref`. ROWS: two verses or more, at least two of them not `row_ref`.
3. LINE: at least six words in a row of the entered line. Words of a verse that the line itself quotes do not count.
A fault sends the OVERRIDE back once, with the text of section 1. After that the answer stands as given and the page prints the fault. Code never says whether the words show the fact, and never changes a vote.
The page prints under each OVERRIDE: the fact the entry names (`facts`, already stored), the `kind` and the `words`. Where the Central Enforcer or Final Oversight writes GROUND NOT SHOWN, the page prints one line more: OVERRIDE GROUND NOT SHOWN, with the name of the one that wrote it. The run report counts those lines by judge (W3's mark, WALL-17587).

## 5. What was tested, and what was not

The live check of e84a19e14 was run on the five stored overrides of Run 78 (three judges, Central Enforcer, Final Oversight): 5 of 5 pass. With solution (a) added: 5 of 5 still pass, because each names at least one row that the line does not grant. No reply holds the field yet: NOT TESTED on a model.
