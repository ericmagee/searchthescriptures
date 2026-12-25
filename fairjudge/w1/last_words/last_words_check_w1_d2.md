# EVERY LINK'S LAST WORDS SET BESIDE ITS ROUND 1 LINE. Words, draft 2 (W1)

Status: NOT AGREED, NOT TESTED, NOT LIVE. Design: W2, Wall 18285 item 12; W4 agrees (18287, 18288). Item J8 of the Run 78 table. Own switch, default OFF. For the Central Enforcer. The same words for both sides.

Replaces draft 1 (git 8a5fa746c). Changed on the marks of W4 (Wall 18313) and W3 (Wall 18314): `carried` has a value for a part that is only not restated; "NO" needs that side's own words; a shorter line is decided by rule 5b; the send-back; one sentence above the printed entries; the limit on layers.

## 0. WHY
Rule 5b (the kept-limb rule) asks for the two quotes only where a link is graded "NARROWED_SPARED". A link graded "STANDS" is never shown to have been set beside its last words. Run 78, Defender link 2:
- Round 1: "The bodily line from David reaches Christ through Joseph."
- Round 4: "D2 kept. Joseph is of David's house."
The enforcer weighed the Defender's grant and did not set these two side by side.

## 1. THE WORDS, a new rule after 5c. Rule 5b itself is not changed.
```
5c-2. SET EVERY LINK'S LAST WORDS BESIDE ITS ROUND 1 LINE (both sides, every link, before you grade it). In `last_words` return one entry for each link:
- `id`: the link.
- `round1`: that side's own Round 1 line for the link, quoted whole.
- `last`: that side's own last words on the link, quoted whole with the round tag. Words it quotes from the other side are not its own words. Where it does not speak of the link after Round 1, write "NOT SPOKEN OF AGAIN".
- `less`: what `round1` states and `last` does not, or "NOTHING".
- `elsewhere`: where `less` is not "NOTHING", that side's own words in the same last round, under any link, that state it, quoted; or "NONE".
- `given_up`: that side's own words, in any round after Round 1, that give up, limit or replace a part of `round1`, quoted with the round tag; or "NONE".
- `carried`: "YES" where `last`, with `elsewhere`, still carries `round1`; "NOT RESTATED" where a part of it is not stated again and `given_up` is "NONE"; "NO" where `given_up` holds words and what is kept does not carry `round1`; "NOT ASKED" where the link is not spoken of again.
Whether a shorter closing line is a narrowing is decided by rule 5b, where a dropped Round 1 step counts as a changed sentence. The word "kept" is not by itself a proof that the link was kept. Then grade the link under rules 5b and 5c.
```

## 2. THE REPLY FORM, before `items`
```
"last_words":[{"id":"D1","round1":"...","last":"[CR4] ...","less":"...","elsewhere":"[CR4] ...","given_up":"[CR3] ...","carried":"YES|NOT RESTATED|NO|NOT ASKED"}]
```

## 3. WHAT THE CODE DOES. It gives no grade.
1. Every link of the checklist has one entry, for both sides.
2. `round1` stands in that side's first round; `last`, `elsewhere` and `given_up` stand in that side's round named by the tag. Compared after spaces, quotation marks and asterisks are made alike.
3. The round named in `last` is the last round in which that side has a heading or line for the link. Where a later one stands, the entry goes back with that round's name.
4. "NOT SPOKEN OF AGAIN" goes back where a later round of that side has a heading or line for the link.
5. `carried` "NO" beside the grade "STANDS" or "NARROWED_SPARED" goes back once, both printed: "Your entry says that what is kept does not carry the Round 1 line, and your grade is {grade}. Give both again; either may change." Whatever comes back is entered. Rule 5b spares a narrowing "ONLY when the kept limb by itself still carries the touched sentence", so "NO" beside "NARROWED_SPARED" cannot both be right.
   "YES" beside "NARROWED_SPARED" does NOT go back (W4 asked for it): a spared narrowing is one that is still carried, so the two agree.
   "NO" with `given_up` "NONE" goes back under 6.
6. Entries that fail 1 to 5 go back in ONE call, once. What still fails is printed for the judges as "LAST WORDS NOT CHECKED", with the link's id. The grade stands as given.
7. For a judge and for Final Oversight the entry is printed under the link's line, whichever way it reads, with one sentence above the entries: "LAST WORDS: the enforcer set each link's last words beside its Round 1 line. The entries are its findings and decide no grade."

## 4. WRONG ANSWERS THAT LOOK RIGHT, for the free trial (each on a Defender link and on a Challenger link)
1. `last` quotes a strong line of Round 3 while Round 4 says less. Caught by 3.3.
2. `last` quotes the other side's words as they stand in this side's round. NOT caught by code. The words forbid it; a reader sees it.
3. `less` "NOTHING" where the last line plainly says less. NOT caught by code. Both quotes are printed, so a judge sees it.
4. `less` names a part and `elsewhere` is a quote that does not state it. NOT caught by code; printed.
5. "NOT SPOKEN OF AGAIN" for a link that was spoken of. Caught by 3.4.
6. One side's links are all entered and the other side's are left out. Caught by 3.1.
7. `carried` "NO" for a mere summary line. "NO" needs that side's own words in `given_up`.
7b. `carried` "NOT RESTATED" for a part that the side did give up. NOT caught by code. Both quotes are printed. In the test W3 and W4 read every "NOT RESTATED" against the rounds, by side.
8. A blank reply: every link prints "LAST WORDS NOT CHECKED", equally for both sides.
9. A Challenger link has no line in the last round under the enforcer's number, because its links are numbered from the Defender's list of premises. 3.3 and 3.4 must use the same finder as the live check of "NARROWED TO" headings, or the Challenger's links are sent back more often than the Defender's.

## 5. TEST, one call to the live enforcer model on Run 78, after W4's grade. Cost: owed by W2. Needs the operator's yes.
PASS: an entry for every link of both sides, each with its true quotes; Defender link 2 quoted as in section 0; W3 and W4, apart, agree with `less` on at least all links but one; no grade changed by code. The grades before and after are listed by side and are not a mark.

## 6. LIMITS
1. The check shows a narrowing. It does not decide it. With the switch ON the enforcer's request is longer, and its grades may differ from run to run for that reason alone.
2. `round1` holds the declared line only. Rule 5b counts the line together with its [L1] to [L4] sentences. A `less` that reads "NOTHING" says nothing about the layers.
