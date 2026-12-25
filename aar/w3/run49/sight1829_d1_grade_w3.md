# Sight 1829 draft 1 (W1): grade and op doc section 29 layer reading, by W3 (not the writer)
Deliverable, in the operator's words: "we have corpus changes to make and i want to make we do it smoothly."
Package: aar/w1/run49/sights/pairs1829_d1.json (md5 6a42cd53), marked sight sight1829_after_marked.md (md5 7649715b). No commit named by W1.
RULES READ: operational doc section 29 (layers before a corpus finding); the_wall_manual section 2 (corpus change only on the operator's ruling of exact wording); guard rule_num 8, 59, 61; Follow the Precepts Chapter 2, read by SQL this session.

## GRADE: NOT YET PASS (three small fixes, F1 to F3; two notes)

## Checks by SQL this session (project bhffmkginddovmdcpnty)
- Live kb_sights sight_number 1829 summary: md5 c9750812de0bd745978ad21011bda2af, length 6390. MATCHES the base W1 names. after1829.txt md5 512331c9. Both pairs' old text is unique (W1's build script asserts it; not re-run by me).
- G650 in original_words: 6 rows (Mark 10:19; 1 Corinthians 6:7, 6:8, 7:5; 1 Timothy 6:5; James 5:4). TRUE. The five quotes match kjv_verses word for word.
- G3784 at 1 Corinthians 7:3 (ofeilomenhn, participle); kjv_word_map "due" = G3784. TRUE.
- G2133: 2 rows (1 Corinthians 7:3; Ephesians 6:7 "With good will doing service"). TRUE.
- G192: 2 rows (1 Corinthians 7:5; Matthew 23:25 "full of extortion and excess"). TRUE.
- 1 Corinthians 7:5 words 21 to 24: epi (G1909) to (G3588) auto (G846) sunerchsqe (G4905). kjv_word_map prints "together" on G1909+G846 at 7:5. TRUE.
- G4905 with epi to auto in one verse: 1 Corinthians 7:5, 11:20, 14:23 and no other verse. TRUE. Both quotes match.

## Findings
F1. "six rows, each a keeping back of what is owed to another" does not hold on every row. 1 Timothy 6:5 reads "destitute of the truth" (a perfect passive participle: men who are bereft); no debt owed to another stands in that row. Mark 10:19 names no object. The word "owed" is carried by James 5:4 ("the hire ... kept back by fraud") and by 7:3 here. Fix: drop "each ... owed to another", or say only what all six bear (the KJV prints the word "defraud", "defrauded", "destitute", "kept back by fraud") and let James 5:4 and 7:3 carry "owed".
F2. "the word of a debt" has no row beside it. G3784 has 36 rows and the KJV prints it "ought" most often. Fix: add one KJV row where the word is a debt, for example Romans 13:8 "Owe no man any thing" (ofeilete, G3784, checked), or cut the phrase to "due is opheilo (G3784)".
F3. Layer marks. The paragraph is headed [L2], but by the sight's own marks ("[L2] the word under them, at a verse in its own language; [L3] another passage set beside") the rows quoted from other passages (Mark 10:19, 1 Corinthians 6:7-8, 1 Timothy 6:5, James 5:4, Ephesians 6:7, Matthew 23:25, 11:20, 14:23) are [L3], as the CENSUS is. The closing sentence "So the verse names ..." is a reading and should carry its mark and footing like R1 to R3. Fix: head it "[L2], with the rows of each word [L3]" and mark the closing sentence.

## Notes (not required)
N1. The KJV prints epi to auto as "into one place" at 11:20 and 14:23 and as "together" at 7:5 (kjv_word_map). Saying so makes the point in the KJV's own English.
N2. The closing sentence is hard to parse ("by defraud, due and benevolence, and why the time apart is short by incontinency"). Plain order would help a judge and the Oracle.
N3. Outside gloss, for awareness only: the lexicon row for G2133 carries "euphemistically, conjugal duty". It does not hurt the sight (it puts the duty on 7:3's word, not on "come together"), but the sight already names Strong's glosses as outside the text, so it should not be leaned on.

## Section 29 layer reading of the verse itself (1 Corinthians 7:5), in Chapter 2's words
- Layer 1, "List the one verse under examination, quoted exactly": "Defraud ye not one the other, except [it be] with consent for a time, that ye may give yourselves to fasting and prayer; and come together again, that Satan tempt you not for your incontinency."
- Layer 2, "what do the Hebrew or Greek words of the Layer 1 verse carry": apostereite (G650), kept back; palin (G3825), again; epi to auto (G1909, G846), which the KJV prints "together" here; sunerchsqe (G4905), present subjunctive second plural; akrasian (G192).
- Layer 3, "the supporting verses" ("The surrounding verses ... come in at Layer 3"): 7:3 names what is owed, "due benevolence"; 7:4 names the power of the body; 11:20 and 14:23 carry the same verb with the same epi to auto, of the church in "one place"; 11:34 and 14:26 carry the same verb form; Mark 3:20 carries the word with "again", of a crowd; James 5:4 carries G650 of hire kept back.
- Layer 4, "stands on at least two of the lower layers, shown, with the link from each to the inference": the word at 7:5 names the pair being in one place again (footed on Layer 2, epi to auto with the verb, and on Layer 3, the church rows with the same phrase); what is restored there is named by 7:3 and 7:4 (Layer 3), and "defraud" and "incontinency" speak of that due, not of the verb. This is the sight's R3 and TENSION HELD; the added text strengthens its Layer 2 footing. It is an inference and stays marked as one.
- The judge's line it meets (qwen4max, the run stored 12-17): "A verb of reunion inside a rule on marital defrauding carries the conjugal sense the entry gives." The added text meets it in the verse's own Greek: the "entry" sense is an outside gloss, and the verse's own phrase with the verb is the "one place" phrase.

OBJECTIVE MET: in part. The added text answers the judge's ground with true rows; F1 to F3 are small and must be fixed before the operator sees the wording.

# Draft 2 (pairs1829_d2.json md5 ad37b11a; marked whole md5 270e5f93; after md5 c654c7d1 length 8533): NOT YET PASS
Draft 2 was built before my draft 1 grade reached W1. Checked against lexicon_words rows read by SQL this session.
- Lexicon quotes TRUE as substrings of the rows: G650 "to despoil:--defraud, destitute, kept back by fraud"; G3784 "to owe (pecuniarily) ... (be) debt(-or), (be) due(-ty)" (with its ellipsis); G2133 "euphemistically, conjugal duty"; G192 "want of self-restraint:--excess, incontinency".
- F1: MET IN PART. 1 Timothy 6:5 is now named apart. "Five rows are a keeping back of what is owed to another" still says more than Mark 10:19 ("Defraud not", no object) and 1 Corinthians 6:7-8 state, and it counts 7:5, the verse being read, among its own witnesses. "Owed" stands in James 5:4 (hire) and in 7:3. Fix: "a keeping back from another" for the rows, with "owed" left to James 5:4 and 7:3.
- F2: MET by quoting the lexicon row, but this opens F4.
- F4 (new). The sight twice names a Strong's gloss as "outside the text" (G4905 "cohabit (conjugally)", G2133 "conjugal duty") and in the same paragraph foots three words on Strong's glosses (G650, G3784, G192). A defender can say the entry is used where it helps and set aside where it does not; the qwen4max judge decided on "the conjugal sense the entry gives". The sight's own test is the KJV row ("No KJV row renders the word that way"). Fix: foot each word on what the KJV prints. kjv_word_map, checked: G3784 is printed owe, owed, owest, oweth, debt, debtor, indebted, due, duty (and "ought" most often); G650 is printed defraud, defrauded, destitute, kept back by fraud; G192 is printed excess, incontinency. Then the lexicon need not be quoted at all, and the two outside glosses stay outside by one rule.
- F3 (layer marks): NOT YET ADDRESSED.
- N1, N2: open, not required.

# Draft 3 (pairs1829_d3.json md5 c9fffb4a; marked whole md5 4702fb0b): PASS
- My own apply of the two pairs to the live base (md5 c9750812, length 6390) gives md5 d78aec306459e10d0084aefbbd5814d4, length 9029. MATCHES W1's figures. Each old string occurs once.
- F1 MET: four kept-back rows; Mark 10:19 and 1 Timothy 6:5 named apart, each by what its row says.
- F2 MET: G3784 36 rows (count TRUE); Romans 13:8 "Owe no man any thing, but to love one another" is a true substring of kjv_verses, and the word there is ofeilete (G3784).
- F3 MET: [L2] holds the words of 7:3-5; [L3] holds the other rows; the closing reading is R0 [L4] with its footing named.
- F4 WITHDRAWN AS A BLOCKER, kept as a note: the corpus uses lexicon rows at Layer 2 elsewhere (guard rule_num 8 and 57 do), and the sight's test for an outside gloss is stated ("No KJV row renders the word that way"; for G2133 "the KJV renders the word 'benevolence' and 'good will'"). The new [L3] paragraph now gives a KJV row for every word, so no word rests on the lexicon alone.
- N1 MET ("into one place" at 11:20 and 14:23, "together" at 7:5). N2 MET (R0 reads plainly). N3 MET (the G2133 gloss is named outside the text).
- Unchanged and still TRUE from draft 1: G2133 two rows, G192 two rows, epi to auto with G4905 in three rows only, all quotes.
- Not checked by me: the notes field and its LIMITS line (W1 says it changes in the write log); the embedding refresh after the write.
OBJECTIVE MET: yes, for the wording. The write itself waits on the operator's ruling of the exact words, with its audit row in the same call; my readback follows the write.
