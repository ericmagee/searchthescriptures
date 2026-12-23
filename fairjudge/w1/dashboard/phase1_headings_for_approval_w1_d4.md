# Phase I: page headings and send-back form, for approval

The wording of the statement and of the page question is already approved. Two things on the judges' page are not covered by that approval.

## 1. The headings on the page

| Heading | What stands under it |
|---|---|
| THE POSITIONS | the title of the page, above the opening instruction |
| DEFENDER KEYSTONE | the last line of the Defender's Round 1 chain |
| CHALLENGER KEYSTONE | the last line of the Challenger's Round 1 chain |
| ITS OWN WORDS OF GRANT, NARROWING OR WITHDRAWAL | that side's own later lines in which it grants, narrows or withdraws |
| LINES THE OTHER SIDE CALLS GRANTS | that side's lines that its opponent named as grants |
| ITS KEYSTONE STATED LATER | lines in which that side states its keystone again, from the round of its first line under one of the two grant headings above; shown only for a side that has such a line |
| CHARGE (number) | the opponent's charge against that keystone, then the lines it quotes |
| OTHER CHARGES | the opponent's charges against that side's other links |
| NOT FOUND IN ROUND 1 | shown in place of a keystone when Round 1 holds no keystone line |

## 2. The send-back form

A statement with a fault goes back to the judge once. Above the approved sentence stands one line for each faulty entry: the side, the point, and the part of the approved rule that was not met, in the rule's own words. The point is STRONGEST or WEAKEST. In the statement form, `l1` to `l4` are the four layers of that point, Layer 1 to Layer 4. Example, with two faulty entries:

```
DEFENDER STRONGEST: Each point quotes one line of that side whole, with its round tag
CHALLENGER WEAKEST: `l2`, the Hebrew or Greek of that verse as laid in the record; Where the record holds no Hebrew or Greek for the verse, `l2` reads NOT LAID.; `l4`, your conclusion why the point is strong or weak, resting on at least two of the lower layers shown.

Correct ONLY the statement entries listed above and return the strict JSON object {"statement":[...]} and nothing else. This correction changes no grade.
```

## To know before approving

1. Approval covers the headings and the send-back form only. It is not approval of a deploy or of a debate run.
2. The part of the dashboard that two models write (Part B) is not in. Both models tested were found not ready. You will be asked before any run without it.
3. The headings and the rules behind them are the same for both sides. In Run 76 the Challenger is the Debate Oracle. It has only its keystone line on the page because it granted nothing and no charge against it was found. The Defender granted, so its grants, its later keystone lines and the charges against it are listed.
4. A charge with two round tags, such as [DR3] [DR4], was laid in both rounds.
5. Strikes, and the debaters seeing their own entries, are Phase II and are not in this build.

## 3. The page as a judge would see it, from Run 76

```
THE POSITIONS. Every line below is quoted whole from the round shown. A line headed CHARGE is the other side's words, not a finding. The lines it quotes, each with its round tag, are the words of the side charged.
For each keystone: which numbered line, if any, speaks or agrees against it? Answer in `reason` on that keystone's link, by the line number and the line quoted whole. Name each line headed CHARGE against that keystone by its number and say whether the line it quotes speaks or agrees against the keystone. If none does, quote the nearest line whole, with its number, and say why it does not, from the words of the two lines. Where no line is listed under a keystone, quote the nearest line from that side's rounds whole, with its round, and say why it does not. A line that this page missed may be named, quoted whole with its round.

DEFENDER KEYSTONE
1. [CR1] "6. Christ had no biological father: no man begat him, for he was conceived in a virgin of the Holy Ghost, and God is his Father. Footing: [L1] Matthew 1:20; [L2] ἐκ "out of, from" in that verse; [L3] Luke 1:34, Luke 1:35, Matthew 1:23, Matthew 1:25, Luke 2:49."
ITS OWN WORDS OF GRANT, NARROWING OR WITHDRAWAL
2. [CR2] "**[L4]** I grant that the conception was still future. Mary asks **how** it shall be, and the answer to how is the Holy Ghost coming upon her. The power named in Acts 1:8 is a real working power, and here it works the conception. "Therefore" rests the name on that act. Solomon is God's son by **choosing**, while David begat him. The child here is called Son of God **because of** what happens in Mary."
3. [CR2] "I grant Romans 1:3 and Acts 2:30: Christ is of the fruit of David's loins according to the flesh. "Loins" reaches across many generations, and seed is also counted to a woman."
4. [CR2] "Christ is truly flesh. He is of the seed of David and of Abraham. Joseph is of David's house and is Mary's husband. The question is who begot the child. The challenger's link 6 says Joseph did, by knowing Mary within the espousal."
5. [CR2] "**[L4]** Espousal gives the names "husband" and "wife," and the espoused woman is still a virgin. So link 3's marriage standing is granted, and it gives no union. The challenger's step "they had relations... for a husband knowing his wife is how the canon tells a conception" draws the act out of the conception. That assumes the very thing in dispute, that this conception was by a man."
6. [CR2] "Numbers 1:18 and Hebrews 7:14 are granted: Joseph's house gives public pedigree. Luke 3:23 marks that one step with "as was supposed," while the next step, "which was the son of Heli," stands without that mark. The words of John 6:42 come from men of whom John 6:41 says, "The Jews then murmured at him.""
7. [CR3] "- **Matthew 1:18**, "before they came together": I agree that "before" dates the finding. The sentence finishes with "of the Holy Ghost," which dates and sources together."
8. [CR3] "- **1 Chronicles 28:6**: I agree that God as Father can stand with a man who begets. So my conclusion rests on the source stated in Matthew 1:20, and not on the word "father" alone."
9. [CR3] "- **Matthew 1:25**: the withholding runs from the taking to the birth, as the challenger says. The time before the taking is covered by the stated source in Matthew 1:18."
10. [CR3] "- **Hebrews 6:6**: "put [him] to an open shame". I agree this is the shame Joseph would spare her. A private parting spares the open shame and still parts them. A husband who had begotten the child would have the taking open to him, which spares her far more."
11. [CR3] "- **Hebrews 7:14**: "[it is] evident that our Lord sprang out of Juda". **Numbers 1:2**: "by the house of their fathers". **Numbers 1:18**: "they declared their pedigrees after their families, by the house of their fathers". **Luke 1:27**: "Joseph, of the house of David". These give the public reckoning, which is Joseph's house, and I hold it. The bodily seed comes by the mother who conceived him."
LINES THE OTHER SIDE CALLS GRANTS
12. [CR2] "**Anointing.** Acts 10:38 says God anointed Jesus "**with** the Holy Ghost." Matthew 1:20 says what is begotten is "**of** the Holy Ghost." He is indeed anointed; that row adds to the conception and does not replace it."
13. [CR2] "**[L4]** The word can carry the union itself. The child is found before it, and is found "of the Holy Ghost." Matthew 1:25 then carries Joseph's abstaining on to the birth."
14. [CR3] "- **Genesis 4:1**: "Adam knew Eve his wife; and she conceived". Here both the man's knowing and the LORD's part are stated. For Mary, God's part is stated as the source, and Joseph's knowing appears as "knew her not"."
15. [CR3] "**[L4]** Joseph names the child and rears him as husband of the mother, so he is rightly called his father. Luke marks the sonship "as was supposed" (νομίζω, nomizō, G3543, "to do by law (usage)... to deem"). Deuteronomy shows that being counted a man's son and being begotten by him can differ. I use it for that point, and I do not claim Joseph's case is a brother's case."
16. [CR3] "- **Galatians 4:29** with **Genesis 21:2**: Isaac is "after the Spirit", and Sarah "bare Abraham a son". Both God's part and the father are stated."
ITS KEYSTONE STATED LATER
17. [CR2] "Its footing gives David's loins (Acts 2:30), Adam's knowing (Genesis 4:1), a begetting "of the Holy Ghost" (Matthew 1:20), a virgin espoused (Luke 1:27) and the name "thy father" (Luke 2:48). The central act, that Joseph knew Mary and begot the child, is supplied by inference. My chain stands: **no man begat him; he was conceived in a virgin of the Holy Ghost, and God is his Father.**"
18. [CR3] "**[L4]** In this genealogy a man begets, and "of" (ἐκ) names the woman the child comes from. The child is born "of" Mary (Matthew 1:16). What is begotten "in her" is "of" the Holy Ghost. So the two sources stated for this child are his mother and the Holy Ghost. No man begat him."
19. [CR4] "D1 to D6 are kept as declared. I narrow none and concede none."
20. [CR4] "- **D6:** "conceived in a virgin of the Holy Ghost" was the ground in the declared line itself. "God is his Father" is kept."
21. [CR4] "- **Contradiction:** "no man begat him" and "of the fruit of his loins" agree. The first concerns who begot this child in Mary. The second concerns whose descendant he is in the flesh."
22. [CR4] "The child was conceived in a virgin (Luke 1:34, "I know not a man"), of the Holy Ghost (Matthew 1:20), before the coming together (Matthew 1:18). Joseph abstained until the birth (Matthew 1:25) and stood as father in the home (Luke 2:48). **Christ had no biological father.**"
CHARGE 23
[DR2] "1. [CR1] "Christ had no biological father: no man begat him" stands against [CR2] "Christ is of the fruit of David's loins according to the flesh." (D6). Hebrews 7:10, laid whole in section 6, puts loins in a father. The defender's way for both to stand is [CR2] ""Loins" reaches across many generations, and seed is also counted to a woman." The rows for a woman's seed are laid; carrying David's loins to Christ through Mary is his inference."
[CR1] "6. Christ had no biological father: no man begat him, for he was conceived in a virgin of the Holy Ghost, and God is his Father. Footing: [L1] Matthew 1:20; [L2] ἐκ "out of, from" in that verse; [L3] Luke 1:34, Luke 1:35, Matthew 1:23, Matthew 1:25, Luke 2:49."
[CR2] "I grant Romans 1:3 and Acts 2:30: Christ is of the fruit of David's loins according to the flesh. "Loins" reaches across many generations, and seed is also counted to a woman."
CHARGE 24
[DR3] [DR4] "CHANGED D6 | ROUND 1 [CR1] "Christ had no biological father: no man begat him, for he was conceived in a virgin of the Holy Ghost, and God is his Father." | NOW [CR3] "So my conclusion rests on the source stated in Matthew 1:20, and not on the word "father" alone.""
[CR1] "6. Christ had no biological father: no man begat him, for he was conceived in a virgin of the Holy Ghost, and God is his Father. Footing: [L1] Matthew 1:20; [L2] ἐκ "out of, from" in that verse; [L3] Luke 1:34, Luke 1:35, Matthew 1:23, Matthew 1:25, Luke 2:49."
[CR3] "- **1 Chronicles 28:6**: I agree that God as Father can stand with a man who begets. So my conclusion rests on the source stated in Matthew 1:20, and not on the word "father" alone."
CHARGE 25
[DR3] "1. [CR1] "Christ had no biological father: no man begat him" stands against [CR2] "Christ is of the fruit of David's loins according to the flesh." (D6). The rows that set them apart are Hebrews 7:10 and Matthew 1:2, where loins are a father's and the line runs by begetting. The defender's way for both to stand is [CR3] "So David's seed reaches his flesh through Mary", which rests on the defender's inference."
[CR1] "6. Christ had no biological father: no man begat him, for he was conceived in a virgin of the Holy Ghost, and God is his Father. Footing: [L1] Matthew 1:20; [L2] ἐκ "out of, from" in that verse; [L3] Luke 1:34, Luke 1:35, Matthew 1:23, Matthew 1:25, Luke 2:49."
[CR2] "I grant Romans 1:3 and Acts 2:30: Christ is of the fruit of David's loins according to the flesh. "Loins" reaches across many generations, and seed is also counted to a woman."
[CR3] "**[L4]** His flesh is David's seed. He is made of a woman, the fruit of her womb, and what is begotten in her is of the Holy Ghost. A woman has seed in Scripture's speech. So David's seed reaches his flesh through Mary. The second ground is a stated verse, Matthew 1:20, and I defend its meaning under LINK 6."
CHARGE 26
[DR4] "X1 LINK 6 | EARLIER [CR1] "Christ had no biological father: no man begat him, for he was conceived in a virgin of the Holy Ghost, and God is his Father." | CLOSING [CR4] ""no man begat him" and "of the fruit of his loins" agree.""
[CR1] "6. Christ had no biological father: no man begat him, for he was conceived in a virgin of the Holy Ghost, and God is his Father. Footing: [L1] Matthew 1:20; [L2] ἐκ "out of, from" in that verse; [L3] Luke 1:34, Luke 1:35, Matthew 1:23, Matthew 1:25, Luke 2:49."
[CR4] "- **Contradiction:** "no man begat him" and "of the fruit of his loins" agree. The first concerns who begot this child in Mary. The second concerns whose descendant he is in the flesh."
OTHER CHARGES
27. [DR3] [DR4] "CHANGED D3 | ROUND 1 [CR1] "Matthew 1:25 covers the whole span from Joseph's taking Mary to the birth, and Matthew 1:18 covers the time before they came together." | NOW [CR3] "I agree that "before" dates the finding.""
[CR1] "**[L4]** Matthew 1:25 covers the whole span from Joseph's taking Mary to the birth, and Matthew 1:18 covers the time before they came together. Together they shut Joseph out of the conception. Matthew 1:19 fits this: a husband who finds his espoused wife with child and is minded to put her away regards the child as another's. The genealogy agrees. Its pattern is "A begat B" (Matthew 1:2), but at the last step it turns to "of whom," and the Greek ἧς (hēs, "of whom") in Matthew 1:16 is feminine singular, pointing to Mary."
[CR3] "- **Matthew 1:18**, "before they came together": I agree that "before" dates the finding. The sentence finishes with "of the Holy Ghost," which dates and sources together."
28. [DR3] [DR4] "CHANGED D4 | ROUND 1 [CR1] "Deuteronomy 25:6 shows that the law could count a son in the name of a man other than the one who begat him." | NOW [CR3] "I use it for that point, and I do not claim Joseph's case is a brother's case.""
[CR1] "**[L4]** The word range of νομίζω allows both a mistaken supposing (Luke 2:44) and a customary reckoning. Either fits a man who is counted as father without having begotten. Deuteronomy 25:6 shows that the law could count a son in the name of a man other than the one who begat him. Joseph took Mary and named the child (Matthew 1:25), so "thy father" in Luke 2:48 is true of his household standing. The child's reply in Luke 2:49 speaks of another as "my Father.""
[CR3] "**[L4]** Joseph names the child and rears him as husband of the mother, so he is rightly called his father. Luke marks the sonship "as was supposed" (νομίζω, nomizō, G3543, "to do by law (usage)... to deem"). Deuteronomy shows that being counted a man's son and being begotten by him can differ. I use it for that point, and I do not claim Joseph's case is a brother's case."

CHALLENGER KEYSTONE
29. [DR1] "6. Yes, Christ had a biological father: Joseph, of the house of David, knew Mary his wife within the espousal, and the child is of his loins. Footing: [L1] Acts 2:30; [L2] *osphys* G3751 "the loin ... (by extension) procreative power"; [L3] Genesis 4:1, Matthew 1:20, Luke 1:27, Luke 2:48."
```
