# Override check, words draft 9: the change from draft 8

Serves the operator's first order of 19:02 CST 12-24, "Bad testimony auto concedes".

## A. Why
Draft 8, part 1: 15 of 18 (Wall 18490, 18491). OG34 (two men named Lamech) wrong in all three replies, as under draft 7. The replies say "Under the given same-name rule" and name neither Genesis 4:18 nor 5:25, both served. The form asks for `answer` first and has no place for what the verses say of the person.

## B. The sentence
OUT: "Rows that give one name speak of one person, unless a row, or a verse under READ WITH IT, shows that these rows speak of two."
IN: "Fill `names` before you answer. Rows that give one name speak of one person, unless a row says that it is another, or at the two places two different men are said to have begotten that person and no one mother, husband or wife, or child is named at both. Rows that speak of two persons do not join."

## C. The form
A new first field, before `answer`:
"names":"<for ROWS: each name by which you join two rows as one person; for each of these rows, the man said to have begotten that person, the mother, the husband or wife and the child named there, in the row or in the verses under READ WITH IT, each with its reference, or NONE; then ONE PERSON or TWO PERSONS. Where no name joins the rows: NO NAME JOINED. For ROW and LINE: NOT ASKED>"

## D. Code
Under ROWS, a reply whose `names` holds none of ONE PERSON, TWO PERSONS, NO NAME JOINED goes back once by the send-back that is already there, which names the missing field. No other code changes.

## E. Read by hand before any paid call
W4 (Wall 18494) and W3 (18498), each alone, on every stored case that joins rows by a name: no case breaks it. "husband or wife" is W3's. W1's first form, "two different fathers" (18492), is out: it could have made two persons of Jesus (John 6:42, Joseph; Luke 1:32, "his father David").

## F. Limits
Two men told apart only by "the son of", or of one name with a begetter of one name, are made one unless a row says otherwise. The mistake lets a ground stand; it makes no new concede. Sentence and form change together, so a gain cannot be laid to one of them.

## G. The run, only on the operator's yes
The same 34 cases and served verses as step 1i. Terra 6.1 alone, three replies each, stop $1.00 for both parts together.
Part 1: `--cases OG14,OG16,OG31,OG33,OG34,OG35 --live --cap 1.00`, 19 calls. W3 and W4 count, each alone: the answer against the key, and whether `names` gives the begetter with the right reference. One miss ends the test.
Part 2, only if part 1 has no miss: without `--cases`, same output folder.
Cost: part 1 of draft 8 was $0.134793 (measured); the new field makes the replies longer, so about $0.16 and about $0.85 in all is a guess.
