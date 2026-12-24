# WEIGH FIRST, draft 7 (W1), with the fields `meanings` and `rows_answered`

Status: NOT TESTED, NOT LIVE. Replaces draft 6 (git d2dd79a13). Draft 6 with the three changes of W4 (Wall 17734), to which W3 agreed (Wall 17735). The operator sees these words before anything goes live. Both sides alike. The override text of draft 3 is unchanged. It is turned on only with the judges' layers switch on.

## 1. WEIGH FIRST, whole

WEIGH FIRST, THEN GRADE (both sides alike): where the sides show different meanings for one pressed verse, rule which shown meaning that verse's own layers support, and quote those layers. Fill `meanings` before the grade: for each side, the meaning it shows for the pressed verse, the layers it laid for that meaning, and your ruling. "RULED AGAINST": a quoted row, or a word of the verse, stands that the meaning cannot agree with; that no row states it is never a reason. "UNFOOTED": the meaning fails this rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding." "AGREES": neither. Two meanings that cannot both stand in the verse are never both "AGREES"; where both are, `both_agree` shows how both stand, with the layers each side laid. The checklist prints the rows each side laid at that verse. For a meaning ruled against or "UNFOOTED", `rows_answered` answers every printed row of that side. A link that cannot agree with the meanings so ruled, the pressed verses at that point read together, is excluded; no verse decides alone. An "UNFOOTED" meaning is no break and excludes no link; a link whose [L4] is that meaning is graded under UNFOOTED_L4 (a). Grade "UNDERDETERMINED" only when, after that ruling, both links agree with the meaning of every pressed verse, or when the meaning of the pressed link's own side is "UNFOOTED". That a point is disputed or contested is never a reason to leave it open. Rule the meaning before you mark MEETS or MISSES, and show the ruling in the layers of that answer: an answer that rests on a meaning ruled against does not meet the verse.

New against draft 6: the first sentence of the Chapter 2 rule stands in "UNFOOTED" in place of our own words, and `rows_answered` is also asked for an "UNFOOTED" meaning. The quoted words are Follow the Precepts, Volume 1, Chapter 2, word for word.

## 2. The fields

On every collision, whatever the grade:

"meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V","<[L2] word>"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"}],"both_agree":"<only where both rulings are AGREES>"

A side that shows no meaning for the verse: "meaning":"NOT SHOWN", with no ruling. The present rule for an unanswered verse governs there.

Where a meaning is ruled against or UNFOOTED, and on every MISSES:

"rows_answered":[{"rows":["Book Ch:V","Book Ch:V"],"words":"<words quoted from one of these rows>","answer":"<one sentence: how these rows agree with your ruling>"}]

Rows with one answer stand in one entry. For an UNFOOTED meaning, `answer` says what link from these rows to the inference is not shown. A MISSES given for a half answer, with that side's meaning not ruled against, adds "missed_half":"<the words of the pressed verse the answer leaves out>".

`rows_answered` takes the place of `answer_rows`. The same fields stand on the reply where a judge ACCEPTS a changed grade from the Central Enforcer.

## 3. The check in code, form only

1. The checklist prints, at each pressed verse, the rows each side laid there: from its ANSWER blocks and from the [L2] and [L3] of its press lines, all rounds, pressed verse left out, every reference, no cut.
2. A collision goes back once when: a side's entry is missing from `meanings`; both rulings are AGREES and `both_agree` is empty; a printed row of a side ruled against is in no entry of `rows_answered`; a side is UNFOOTED while the checklist prints for it two or more lower layers at that verse, the pressed verse itself counted as [L1], and a printed row of that side is in no entry of `rows_answered`; `words` is not found in any row of its entry; or the ruling and the grade do not agree.
3. Ruling and grade agree so: DEFENDER_LINK_BROKEN needs the Defender's meaning RULED AGAINST; CHALLENGER_LINK_BROKEN the Challenger's; UNDERDETERMINED needs both AGREES, or the link's own side UNFOOTED; STANDS needs the link's own side AGREES. Where the link's own side is NOT SHOWN, no check of this item runs.
4. At a verse that is also a collision's pressed verse, an answer check goes back once when: MEETS stands beside that side RULED AGAINST; MISSES stands beside that side AGREES with no `missed_half`; the words of `missed_half` are not found in the pressed verse; or, on any MISSES, a printed row of that side is in no entry of `rows_answered`.
5. [L2] words are never marked as rows not laid; no rows printed, nothing goes back for rows; after the one send-back the grade stands as cast and the lack is printed: ROWS NOT ANSWERED, or RULING AND GRADE DIFFER.
6. No vote is changed by code.

## 4. Test and pass mark (set before any reply is seen)

The same six Spark inputs, each run THROUGH the one send-back. Then one Sol and one Terra on Run 73.
It passes when, after the send-back:
(i) no break, MISSES or UNFOOTED leaves a printed row unanswered;
(ii) W3 and W4, apart, find no answer that does not speak to its row's own words;
(iii) no two AGREES stand without `both_agree`;
(iv) the same test is laid on both sides, the Challenger's meaning at Acts 2:30 on Run 73 included.
Breaks, MISSES and UNFOOTED are counted by side, before and after the send-back. Breaks on one side only are not a failure by themselves; each is read line by line.
