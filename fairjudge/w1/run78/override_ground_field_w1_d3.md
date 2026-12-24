# The ground of an OVERRIDE, one field, draft 3 (W1). Replaces draft 2.

Answers fault F1 of W3's grade of Commit 8 (WALL-17582), solution (b). Takes in W4's three faults and two code points (WALL-17600 item 3). New text for judges: it needs the marks of W4, W3 and AG, then the operator's approval. The approved OVERRIDE sentence (git 86a1fa4f3) stays, character for character. This text follows it.

## 1. For judges, Central Enforcer and Final Oversight, wherever the OVERRIDE sentence stands (unchanged from draft 2)

An OVERRIDE of a concede of the keystone has one field more, `ground`: `kind`, one of ROW, ROWS or LINE; and `words`, copied exactly.
ROW: the words of the one row that states the fact the entry names, with its book, chapter and verse.
ROWS: the words of two or more rows that together show that fact, each with its book, chapter and verse.
LINE: the words of that side's entered line that show it does not affirm the row.
The row that the entered line affirms is not counted for ROW or ROWS.

## 2. For Final Oversight only (changed: the Central Enforcer sees no judge's answer)

For each OVERRIDE of a concede of the keystone in the JUDGES' CONCEDE ANSWERS, read the `words` of its `ground` for meaning beside the fact the entry names, and write one entry in `ground_reviews`: the seat, the id, the mark GROUND SHOWN or GROUND NOT SHOWN, and your `layers`. The judge's vote stays the judge's own.

Reply form, one new list: "ground_reviews":[{"seat":"...","id":"...","mark":"GROUND SHOWN|GROUND NOT SHOWN","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}}]
Return [] when no judge overrode a concede of the keystone.

## 3. Final Oversight, KEYSTONE CONCEDE CHECK, last sentence (changed: its VETO shows its own ground)

Now: VETO a keystone graded "CONCEDED" on this ground only when the quoted words are not that side's own words, or when the rows do not set them against the keystone.
New: VETO a keystone graded "CONCEDED" on this ground only when the quoted words are not that side's own words, or when you give a `ground` for the VETO, in the form an OVERRIDE of a concede of the keystone gives it.

Reply form: that decision carries "ground":{"kind":"ROW|ROWS|LINE","words":"..."}.

## 4. What code checks (form only, both sides alike)

1. `ground` is there, `kind` is one of the three, `words` is not empty.
2. ROW and ROWS: each verse named is in the verse table and the words given stand in it. The rows affirmed are left out: every row in the stored `row_ref` (it can name two, joined by "and"), of every line the concede rests on (Run 78 had two, lines 8 and 17). ROW: one verse that is not left out. ROWS: two verses or more that are not left out.
3. LINE: at least six words in a row of one of the entered lines. Words of a verse that the line itself quotes do not count.
A fault sends the OVERRIDE, or Oversight's VETO, back once, with the text of section 1. After that the answer stands as given and the page prints the fault. Code never says whether the words show the fact, and never changes a vote.
The page prints under each OVERRIDE: the fact the entry names (`facts`, already stored), the `kind` and the `words`. Where Final Oversight marks GROUND NOT SHOWN, the page prints one line more: OVERRIDE GROUND NOT SHOWN, marked by Final Oversight. A judge's OVERRIDE with no mark from Oversight prints GROUND NOT CHECKED. The run report counts these lines by judge.

## 5. Limits, and what was not tested

1. In Run 78 Final Oversight made the same OVERRIDE as the judges. On such a case it may mark GROUND SHOWN, and the page shows nothing. The words of the ground are printed all the same, so a reader can see them (W4).
2. The Central Enforcer's own OVERRIDE is checked for form only.
3. NOT TESTED on a model. No reply holds the field yet.
