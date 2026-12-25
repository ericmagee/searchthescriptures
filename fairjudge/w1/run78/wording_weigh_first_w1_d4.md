# WEIGH FIRST, draft 4 (W1), with the `answer_rows` field

Status: NOT TESTED, NOT LIVE. Replaces the WEIGH FIRST text of draft 3 (git 86a1fa4f3) only if the five Spark calls on Run 73 show that the breaks follow that text. The override text of draft 3 is unchanged. The operator sees these words before anything goes live. Both sides alike.

## 1. WEIGH FIRST, whole

WEIGH FIRST, THEN GRADE (both sides alike): where the sides show different meanings for one pressed verse, rule which shown meaning that verse's own layers support, and quote those layers. Before you rule, set down both meanings, each with the layers its own side laid for it. A meaning is ruled against only by a quoted row, or a word of the verse, that it cannot agree with, and you show why the layers its side laid do not answer it; that no row states it is never a reason. A link that cannot agree with the meanings so ruled, the pressed verses at that point read together, is excluded; no verse decides alone. Grade "UNDERDETERMINED" only when, after that ruling, both links agree with the meaning of every pressed verse. That a point is disputed or contested is never a reason to leave it open. Rule the meaning before you mark MEETS or MISSES, and show the ruling in the layers of that answer: an answer that rests on a meaning ruled against does not meet the verse.

New against draft 3: the second and third sentences.

## 2. The field

For a break, after (d) of the 4-part bar (the bar then has five parts):

(e) `answer_rows`: the rows and the [L2] words that side laid for its answer at that verse, each row by Book Ch:V, the rows its [L4] rests on first. Where that side laid a row there that the other side did not, name at least one such row. `why_not_fit` shows why those rows and words do not answer the pressed verse.

For a MISSES:

Give `answer_rows` in the same way, and `layers.l4` shows why those rows and words do not answer the verse.

The same field stands on the reply where a judge ACCEPTS a break or a MISSES from the Central Enforcer.

Reply form, a list of strings: "answer_rows":["Book Ch:V","<[L2] word>"]

## 3. The check in code, form only (with AG's four notes, 17619 item 3)

- It reads Book Ch:V references only. An entry with no verse reference, such as an [L2] word, is never marked as a row not laid.
- The pressed verse is taken out of both lists: it does not count as a row of that side, and naming it is no fault.
- A break or a MISSES goes back once when `answer_rows` (a) names no row while that side laid rows at that verse, (b) names a row that side did not lay there, or (c) names no row of that side alone while there is one (W3, 17611).
- Where a side has no ANSWER block at that verse, a break is checked by the rows of its link. Where that finds none either, nothing goes back.
- The send-back prints the rows of that side alone, or all its rows there when none is its own alone. It prints the references only, every one of them, with no cut: a list cut short would itself leave out rows that side laid.
- All four rounds of the side are read. The extractor moves to core or is passed in. `answer_rows` is cleared when a break or a MISSES is withdrawn, on every path.
- After the one send-back the grade stands as the judge cast it, and a lack is printed: ROWS OF THE ANSWER NOT SHOWN.
- No vote is changed by code.
