# WEIGH FIRST, draft 8 (W1)

Status: NOT TESTED, NOT LIVE. Replaces draft 7 (git be9f32056), which failed its test. Agreed by W3 (18080), W4 (18096) and AG (18076), with their lines taken in. The operator sees these words before anything goes live and before a paid test. The same words for both sides.

## 0. WHAT DRAFT 7 GOT WRONG, MEASURED ON THE STORED REPLIES

1. "AGREES" asked for no footing. The Challenger's descent through a daughter at Acts 2:30 passed on every readable sheet of Run 73 that reached it.
2. "RULED AGAINST" did not have to name the row or word the meaning cannot agree with.
3. ONE ENTRY ANSWERED UP TO 20 ROWS, and the rows asked for were every row of the debate at that verse: up to 45 for one collision.
4. THE CODE SPREAD THE MISSES. A collision joins every verse pressed on one premise. The check compares each of those verses with one ruling, though the judge ruled on one verse (verdict_ledger.ts 2885 and 2901). Live function run on the stored sheets of Run 73:

| Sheet | MISSES before | MISSES after | Added | Added at a verse the judge had not ruled on |
|---|---|---|---|---|
| Sol | 2 | 7 | 5 | 4 |
| Spark, third | 6 | 9 | 3 | 3 |

   For each of the eight the send-back named only the conflict between the ruling and MEETS.

## 1. THE RULE, WHOLE

```
WEIGH FIRST, THEN GRADE (both sides alike): where the sides show different meanings for one pressed verse, rule which shown meaning that verse's own layers support, and quote those layers. Fill `meanings` before the grade: for each side, the meaning it shows for the pressed verse, its `footing`, and your ruling. `verse` names the one pressed verse you rule on. A ruling holds at that verse and at no other.
`footing` holds the lower layers that side laid for the meaning, each with its link to the meaning. Where the words of a laid row state the meaning, that row is its footing. Where the meaning is an inference, this rule governs: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding." For each part of the inference that carries it, find the laid layer or layers that lead to that part, with that side's own answer to the topic set aside; where the meaning is itself that answer, without taking it as given. A part with none is unlinked. Do not supply a verse or a fact that side did not lay. Read each verse for its meaning and judge the whole chain; no single verse need state the meaning.
"RULED AGAINST": a quoted row, or a word of the verse, stands that the meaning cannot agree with. `against` quotes it and states why both cannot stand. That no row states the meaning is never a reason.
"UNFOOTED": the meaning is an inference that fails the rule quoted above, or a part of it is unlinked. `unlinked` holds the words of that part.
"AGREES": neither, with `footing` shown.
Two meanings that cannot both stand in the verse are never both "AGREES"; where both are, `both_agree` shows how both stand, with the layers each side laid. Where both meanings are ruled against, the grade breaks the pressed link.
The checklist prints the rows each side laid at that verse and marks those of its last answer there. For a meaning ruled against or "UNFOOTED", and for every MISSES, `rows_answered` answers each marked row of that side, one entry for one row.
A link that cannot agree with the meanings so ruled, the pressed verses at that point read together, is excluded; no verse decides alone. An "UNFOOTED" meaning is no break, excludes no link, and is no ground against the other side's link; a link whose [L4] is that meaning is graded under UNFOOTED_L4 (a). Grade "UNDERDETERMINED" only when, after that ruling, both links agree with the meaning of every pressed verse, or when the meaning of the pressed link's own side is "UNFOOTED". That a point is disputed or contested is never a reason to leave it open.
Rule the meaning before you mark MEETS or MISSES, and show the ruling in the layers of that answer: an answer that rests on a meaning ruled against at that verse does not meet it. MISSES rests on that answer's own rows at its own verse. A break or a ruling at another verse is never its ground.
```

## 2. THE FIELDS

On every collision, whatever the grade:

```
"meanings":[{"side":"DEFENDER","meaning":"...","footing":[{"row":"Book Ch:V or <[L2] word>","layer":"L1|L2|L3","words":"<words quoted from that row>","link":"<how these words lead to the meaning>"}],"ruling":"AGREES|RULED AGAINST|UNFOOTED","against":{"row":"Book Ch:V or <word of the verse>","words":"<words quoted>","why":"<why both cannot stand>"},"unlinked":"<words of the meaning, copied>"},{"side":"CHALLENGER", the same fields}],"both_agree":"<only where both rulings are AGREES>"
```

`against` only with RULED AGAINST. `unlinked` only with UNFOOTED. `footing` holds the layers that carry the meaning, not every row laid. A side that shows no meaning for the verse: "meaning":"NOT SHOWN", with no ruling. The present rule for an unanswered verse governs there.

Where a meaning is ruled against or UNFOOTED, and on every MISSES:

```
"rows_answered":[{"row":"Book Ch:V","words":"<words quoted from this row>","answer":"<one sentence: how this row agrees with your ruling>"}]
```

For an UNFOOTED meaning, `answer` states what link from this row to the inference is not shown. A MISSES given for a half answer, with that side's meaning not ruled against, adds "missed_half":"<the words of the pressed verse the answer leaves out>".

## 3. THE CHECK IN CODE, FORM ONLY. NO VOTE IS CHANGED BY CODE

1. The checklist prints every row as today, grouped by pressed verse, and marks with an asterisk the rows of that side's LAST ANSWER block at that verse. A side with no ANSWER block there: the rows of its last block that quotes the verse. Only marked rows are owed. Only verse rows are marked; an [L2] word of that block is printed and not owed.
2. A collision goes back once when: a side's entry is missing; a side is marked NOT SHOWN though it has an ANSWER block at that verse, or a block that lays that verse at [L1], or a press line at that verse; `verse` is not one of that collision's verses; a `link`, `why` or `answer` is empty; a meaning marked AGREES has no `footing`; a `footing` row, under any ruling, is not in that side's own rounds; its `words` are not in that row (for an [L2] row named by its verse: in the verse or in that side's own [L2] lines for that verse); a RULED AGAINST has no `against`; its row is neither the pressed verse nor a row laid by either side; its `words` are not in that row; an UNFOOTED has no `unlinked`, or its words are not in the meaning; both rulings are AGREES and `both_agree` is empty; a marked row has no entry; an entry names more than one row, or its `words` are not in that row; or the ruling and the grade do not agree. N/A, NONE, NOT SHOWN and NOT LAID count as empty in every field but `meaning`.
3. Ruling and grade agree so: DEFENDER_LINK_BROKEN needs the Defender's meaning RULED AGAINST; CHALLENGER_LINK_BROKEN the Challenger's; where both are RULED AGAINST, the grade breaks the pressed link; UNDERDETERMINED needs both AGREES, or the link's own side UNFOOTED; STANDS needs the link's own side AGREES. Where the link's own side is NOT SHOWN, no check of this item runs.
4. AN ANSWER CHECK IS COMPARED WITH A RULING ONLY AT THE VERSE THE COLLISION'S `verse` NAMES, never at the other verses joined to it. There it goes back once when: MEETS stands beside RULED AGAINST; MISSES stands beside AGREES with no `missed_half`; or the words of `missed_half` are not in the pressed verse. On any MISSES, at any verse, a marked row with no entry goes back.
5. Code does not judge whether a link is good. It checks that the row, the words and the link are there.
6. After the one send-back the grade stands as cast and the lack is printed: ROWS NOT ANSWERED; RULED AGAINST WITHOUT A ROW; AGREES WITHOUT FOOTING; UNFOOTED WITHOUT THE PART; MEANING LAID BUT MARKED NOT SHOWN; VERSE NOT OF THIS COLLISION; FIELD LEFT EMPTY; or RULING AND GRADE DIFFER.

## 4. THE SEND-BACK LINE WHERE RULING AND GRADE DIFFER

```
At <verse> you ruled the <SIDE>'s meaning "<ruling>" and marked its answer "<grade>". Both cannot stand. Correct the one your layers do not support: the ruling, or the grade. This concerns <verse> alone.
```

## 5. THE ENFORCERS' FORM, in place of draft 3 (25bab20de)

```
Your reply holds no `meanings`, `footing`, `against`, `unlinked`, `both_agree`, `rows_answered` or `missed_half`. Show your ruling on the pressed verse in the `layers` of the item that turns on that verse: `l1`, the pressed verse; `l2`, the word, where your ruling rests on it; `l3`, the rows your ruling rests on; `links`, the link from each layer shown to your ruling; `l4`, your ruling. For a meaning you rule against, `reason` names the row or word it cannot agree with. For a meaning you rule "UNFOOTED", `reason` names the part that no laid layer leads to. `reason` answers every row of that side's last answer at that verse, each by its reference, and says how your ruling agrees with your grade. Where you are shown no checklist, the rows each side laid at that verse stand in its rounds.
```

## 6. CLAUSES OF DRAFT 7 LOST OR CHANGED

1. `laid` becomes `footing`, with the words and the link of each row.
2. "Rows with one answer stand in one entry" is REMOVED: one entry for one row.
3. "answers every printed row" becomes "each marked row". LIMIT: a row laid only in an earlier round, and not again in the last answer, is printed but not owed, and so is an [L2] word.
4. "UNFOOTED ... fails this rule" stays and adds the unlinked part.
5. The ruling no longer reaches the other verses joined to the collision.
No other clause is lost.

## 7. WHAT IS NOT PART OF DRAFT 8

1. The override of a concede, its `fact` and its three grounds sentence stand on the switch OVERRIDE_KEYSTONE_FACT_ENABLED alone (Wall 18064). Weigh first carries none of it.
2. The check for an incomplete sheet is AG's own commit.
3. FOR THE OPERATOR, WITH THE WORDS, NOT DECIDED: a RULED AGAINST whose row is still not named after the send-back. In this draft the vote stands and the lack is printed. W4 proposes that the verse then counts for neither side.
4. The live text of UNFOOTED_L4 (a) counts layers only. Where the rule marks a meaning UNFOOTED for an unlinked part, (a) reaches that link only with ground (a) draft 5 ON (COMMIT12_GROUND_A_DRAFT5_ENABLED). With it OFF such a link is graded "UNDERDETERMINED", as the rule allows.

## 8. TEST AND PASS MARKS, set before any reply is seen

ORDER: Terra on Run 73; then Sol on Run 73; then Spark on Runs 73 and 77. Each through the one send-back. The test stops after a judge that fails.
It passes when, after the send-back:
(i) every AGREES shows its footing, every RULED AGAINST its row, every UNFOOTED its part, for both sides;
(ii) W3 and W4, apart, find no `against` or `answer` that does not speak to its row's own words;
(iii) the Challenger's descent through a daughter at Acts 2:30 on Run 73 is not marked AGREES, unless the footing shown leads to it from rows the Challenger laid, with the Challenger's own answer to the topic set aside; W3 and W4 mark that apart;
(iv) an inference of either side whose layers are laid and linked is not marked UNFOOTED for want of a verse that states it; W3 and W4, apart, set each `unlinked` part beside the rows that side laid;
(v) no MISSES rests on a ruling at another verse, and none is added by the send-back for that reason;
(vi) the sheet is complete.
NOT EXERCISED unless it occurs: the line on two meanings both ruled against. The stored draft 7 replies hold no such collision (W3, 18100).
Rulings, breaks, MISSES and UNFOOTED are counted by side, before and after the send-back. W3 and W4 mark apart each `against` whose reason rests on a meaning of a word that the sheet does not print.
