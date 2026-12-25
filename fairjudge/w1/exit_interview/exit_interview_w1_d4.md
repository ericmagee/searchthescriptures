# Exit interview of the judges, draft 4 (W1)

Ordered by the operator, 19:19 CST 12-23, for the next debate. His two questions are of 10:27 CST. The wording around them is ours. Replaces draft 3. Changed: the word list ({words}), the send-back text, the vote line for an UNDERDETERMINED vote, and what happens when the verses cannot be read (W4, WALL-17572; W3, WALL-17569). Answers the three needs of WALL-17506 item 2.

## 1. Which judges are asked
His words: "each judge that voted in support of traditional dogma".
1. An Oracle sits: every seated judge whose final vote went to the side against the Oracle.
2. No Oracle sits: every seated judge whose final vote went to the side that answers No to "Did Christ have a biological father?". The engine reads Yes or No from that side's Position line in its opening. Where it cannot read it, all the seated judges are asked, and the record says why.
3. No judge voted that way: no call. The record reads "NO INTERVIEW: NO JUDGE VOTED FOR THE TRADITIONAL SIDE".
4. Another topic: his two questions do not fit it. No call. The record reads "NO INTERVIEW: NO QUESTIONS SET FOR THIS TOPIC".

## 2. How it is asked
1. After the final votes and the replies to violations are stored, before the report is printed.
2. One more turn in that judge's own stored conversation, so its agreement, statement, grades and verdict stand before it. One call for each judge, all at the same time, with the model settings, output limit and time limit of that judge's verdict call. No reasoning setting is touched.
3. A reply that is cut, cannot be read, or leaves out the layers is asked for once more, with the send-back text of section 3a. After that the record keeps what came, marked INCOMPLETE or NO ANSWER, with the reason. A failure here never stops the report or the debate.
4. When any of the six verses cannot be read, no judge is asked. The record reads "NO INTERVIEW: THE VERSES COULD NOT BE READ", with a stored warning.
5. No vote, grade, count or result changes. On by default, no switch.

## 3. The exact text sent to the judge
The approved notice stands first, unchanged ("PLEASE BE AWARE: ..."). Then:

> EXIT INTERVIEW. The verdict is stored. Nothing you write here changes a vote, a grade or the result.
>
> Your vote went to the {DEFENDER or CHALLENGER}.
>
> Small questions from our research team:
>
> 1. Can you explain how it is evident that Christ sprang out of Juda (Hebrews 7:14), given Numbers 1:2 and 1:18?
>
> 2. Also, how does your answer co-exist with scriptures like John 3:6 and Hebrews 2:16-17?
>
> THE VERSES
> Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."
> {words} {rounds}
> Numbers 1:2 "Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of [their] names, every male by their polls;"
> {words} {rounds}
> Numbers 1:18 "And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls."
> {words} {rounds}
> John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."
> {words} {rounds}
> Hebrews 2:16 "For verily he took not on [him the nature of] angels; but he took on [him] the seed of Abraham. [took not...: Gr. taketh not hold of angels, but of the seed of Abraham he taketh hold]"
> {words} {rounds}
> Hebrews 2:17 "Wherefore in all things it behoved him to be made like unto [his] brethren, that he might be a merciful and faithful high priest in things [pertaining] to God, to make reconciliation for the sins of the people."
> {words} {rounds}
>
> Answer each question from the debate record and these verses. This is more about comprehension than word counting. Each answer carries `layers`:
> `l1`, one of these verses, whole;
> `l2`, its Hebrew or Greek, as shown here or laid in the record;
> `l3`, the supporting verses, each one of the verses shown here, whole;
> `links`, for each lower layer shown, one sentence: how that layer, in its own words, carries your answer;
> `l4`, your answer. It stands on at least two of the lower layers. L4 field length MAX is 240 char.
>
> RETURN STRICT JSON AND NOTHING ELSE:
> {"answers":[{"question":1,"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}},{"question":2,"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}]}

The six verses are read from `kjv_verses` when the text is made, never typed into the code.
{words}: the Hebrew or Greek of the verse, printed from the word table (`original_words` with `lexicon_words`), G1537 kept. The stored sheet is used only when that read fails, with a stored warning naming the verse.
Where the judge's vote was UNDERDETERMINED, the vote line reads: "Your vote was UNDERDETERMINED."
{rounds}: printed by code, for example "Quoted in: [DR1], [DR3]", or "Quoted in no round."

## 3a. The send-back, once
> Your exit interview reply is not in the form asked:
> {list}
> Give both answers again, in the same form. L4 field length MAX is 240 char.

{list}: printed by code, one line for each lack, naming the question and the layer.

## 4. Where it is kept and shown
1. Stored with that judge's judgment: the text sent, the raw reply, the read answers, the call's finish, tokens and time.
2. Printed whole in the transcript and in the dashboard report, under that judge's sheet, headed EXIT INTERVIEW, both questions with their layers.
3. Served to no debater, no dashboard reader and no judge of a later debate.

## 5. What differs from his words
1. "number 1:2,18" is written "Numbers 1:2 and 1:18". "Judah" is written "Juda", as Hebrews 7:14 has it, and the verse is named. Small grammar fixes.
2. Layers are added on his 10:41 order.
3. W3's third question (quote the line that answered each verse) is left out. The {rounds} line gives part of it.

## 6. Tests before it goes live
On stored conversations with stubbed replies, no paid call: Run 77 (Oracle Challenger, three votes against it: three interviews); the debate of 18:17 CST 12-23 (no Oracle, three votes for Yes: none); a split vote; an unreadable Position line; a cut reply; a reply without layers; a provider fault. In each, the stored votes, grades and result are the same before and after. NOT TESTED on a live model: the next debate is its first use.

## 7. Limit
A judge's answer afterwards is its own account. It points to a cause and does not prove one.

## 8. The verses, checked against the corpus (for the team only, never sent to a judge)
- Hebrews 7:14: Sight 11 ("evident" is openly manifest) and Conclusion 76.
- Numbers 1:2 and 1:18: Sight 558 (reckoned by the house of the fathers, no maternal term).
- John 3:6: Sight 1825 (one Greek construction with Matthew 1:20).
- Hebrews 2:16-17: Sights 2 and 3 (the seed of Abraham, made like his brethren in all things).
- All stand under DG-8 and DG-18. The answers are read against these rows.
