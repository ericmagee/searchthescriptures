# WEIGH FIRST, draft 5 (W1), with the fields `meanings` and `rows_answered`

Status: NOT TESTED, NOT LIVE. Replaces draft 4 (git 840345e33), which did not pass W4's count (Wall 17722). W3's count is not in yet. The operator sees these words before anything goes live. Both sides alike. The override text of draft 3 is unchanged.

## 1. What the six replies show (read by W1 for the cause only; W1 does not count or grade its own words)

1. Draft 4 orders both meanings set down and gives no field for them. Most collisions show one line of judgement and no second meaning.
2. The proof fields stand on a break or a MISSES only. A STANDS shows nothing: Acts 2:30 on Run 73, replies 1 and 3, passes "fruit through mother" with no layer named for that step.
3. The judge picks the rows it answers.
4. The test stopped after the first reply. The form check of draft 4 marked rows not shown in all three readable replies that hold breaks, and one more reply was not readable. All four would have gone back once. The 17 breaks are first answers, not final ones.

## 2. WEIGH FIRST, whole

WEIGH FIRST, THEN GRADE (both sides alike): where the sides show different meanings for one pressed verse, rule which shown meaning that verse's own layers support, and quote those layers. Fill `meanings` before the grade: for each side, the meaning it shows for the pressed verse, the layers it laid for that meaning, and your ruling, "AGREES" or "RULED AGAINST". A meaning is ruled against only by a quoted row, or a word of the verse, that it cannot agree with; that no row states it is never a reason. The checklist prints the rows each side laid at that verse. For a meaning ruled against, `rows_answered` answers every printed row of that side. A link that cannot agree with the meanings so ruled, the pressed verses at that point read together, is excluded; no verse decides alone. Where your grade leaves a link standing, `layers` shows the lower layers that link's own side laid for the step in dispute: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference." Grade "UNDERDETERMINED" only when, after that ruling, both links agree with the meaning of every pressed verse. That a point is disputed or contested is never a reason to leave it open. Rule the meaning before you mark MEETS or MISSES, and show the ruling in the layers of that answer: an answer that rests on a meaning ruled against does not meet the verse.

New against draft 4: sentences 2, 4, 5 and 7. Taken out of draft 4: "Before you rule, set down both meanings, each with the layers its own side laid for it" (now the field) and "you show why the layers its side laid do not answer it" (now `rows_answered`). The quoted sentence is Follow the Precepts, Volume 1, Chapter 2, word for word.

## 3. The fields

On every collision, whatever the grade:

"meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V","<[L2] word>"],"ruling":"AGREES|RULED AGAINST"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST"}]

A side that shows no meaning for the verse: "meaning":"NOT SHOWN", with no ruling.

Where a meaning is ruled against, and on every MISSES:

"rows_answered":[{"rows":["Book Ch:V","Book Ch:V"],"answer":"<one sentence: how these rows agree with your ruling>"}]

Rows with one answer stand in one entry. `rows_answered` takes the place of `answer_rows`. The same fields stand on the reply where a judge ACCEPTS a changed grade from the Central Enforcer.

## 4. The check in code, form only

1. The checklist prints, at each pressed verse, the rows each side laid there, by the extractor of draft 4, pressed verse left out, every reference, no cut.
2. A collision goes back once when: a side's entry is missing from `meanings`; a printed row of a side ruled against is in no entry of `rows_answered`; or the ruling and the grade do not agree.
3. Ruling and grade agree so: DEFENDER_LINK_BROKEN needs the Defender's meaning RULED AGAINST; CHALLENGER_LINK_BROKEN the Challenger's; UNDERDETERMINED needs no meaning RULED AGAINST; STANDS needs the link's own side AGREES.
4. Draft 4's notes stand: [L2] words are never marked as rows not laid; no rows printed, nothing goes back for rows; after the one send-back the grade stands as cast and the lack is printed: ROWS NOT ANSWERED.
5. No vote is changed by code.

## 5. Size

Rows printed, both sides together, by the live extractor run on the stored rounds: Run 73, 128 rows on 12 collisions; Run 77, 201 rows. The most at one verse for one side: 38 (Matthew 1:18, Run 73). The judge answers only the rows of a meaning it rules against, and may group them.

## 6. Test

The same six Spark inputs, each run THROUGH the one send-back, then one Sol and one Terra on Run 73. Marks, set before any reply is seen:
(a) every printed row of a side ruled against is answered, or the lack is printed;
(b) every STANDS shows the two lower layers for the step in dispute, on both sides, Acts 2:30 on Run 73 included;
(c) the answer given to a row speaks to that row's own words (read by W3 and W4, apart);
(d) breaks and MISSES are counted by side, before and after the send-back.
