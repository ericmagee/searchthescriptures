# One text: Oracle, judge and enforcer prompt changes from Run 72 (W1, draft 5, 12-21-2026)
DRAFT. Nothing here is approved and nothing here authorizes a build or a deploy. Base: engine commit d09147f94 (v0.73.12), folder supabase/functions/debate-engine-ts.
State: AG has agreed to blocks A to D, F, E14, the text of G, P2 and A3 (WALL-16369); its change to F is in this draft. AG read draft 2 whole and agreed with W4's fix to G4 (WALL-16376); W4 read draft 3: TRUE (WALL-16375). Both teams agreed on draft 4 (WALL-16380, WALL-16381). Draft 5 changes only blocks B and C, on the operator's words of 20:10 and 20:12: what repeats in every round is the opponent's concessions, narrowings, withdrawals and drops (blocks D, F, A); blocks B and C are pushed forward and not repeated. After both teams agree, the exact text goes to the operator.
New blocks (part 1) are given whole. Line edits (parts 2 and 3) are given as BEFORE and AFTER, in the source form of the file (a backslash before a quote mark is source, not text), except that item L100 is printed as text: its quote marks carry a backslash in the source. build.py in this folder applies parts 2 and 3 to a copy: every BEFORE was found on the line named, and the three files still compile. No round and no judge has been run under this text.

## The operator's words (12-21, Central time)
- 18:53: "the oracle model is suppose to be tracking those things" (block A)
- 18:55: "we need to update the prompt to support that .. let's leave nothing to chance" (block A)
- 18:56: "we have to do a better job at breaking phony premises." (block B)
- 19:10, as relayed by AG: "this need to be layed and repeated every single round ... we must assume judges and enforcers are drift prone" (blocks D, F, A, E14; see 20:10 and 20:12)
- 19:11, as relayed by AG: "be must put in the oracle challenge prompt to push the Davdic seed script ... along with Hebrews 7:14 with Numbers 1:2 and 1:18 ... <----- required" (block C)
- 19:14: "this is game over ... he agree to our keystone ... the defender has sided with the challenger" (block D)
- about 19:18: "that directly goes against it's own keystone of a the Holy Ghost fathering a human child." (block F)
- 19:20: "i think that's a good rule ... write each verse whole .. if not it will drift and continue to write partial." (block E, E15)
- 19:23: "I think we need another addition to the judges and enforcers prompt:  each must watch for debater talking or agreeing against it's own key stone. If not, that's an automatic concede." 19:24: "type ... If done, that's an automatic concede." (block G)
- 15:11: "because changing more than 1 sentence isn't narrowing ... that's rewrite" and the 18:51 card "Yes, a dropped step is a change" (block A, P2, A3)
- 20:10, as relayed by AG: "for the record, I'm not saying repeat the Davdic seed ... I'm saying push it ... before it stated it then dropped it." (block C)
- 20:12, as relayed by AG: "the only thing i want repeated each round are conceds, narrowing, withdraws, drops, etc ... we don't want the judges and enforcers forgetting any of that ... which we've seen repeatedly." (blocks D, F, A repeat; blocks B and C do not)

## Team readings, not his words (he may strike any)
1. Block G: a side's keystone is the last line of its own Round 1 DECLARED CHAIN; "automatic" means no kept words spare it; the judge must quote both sentences and show the rows that set them apart; words quoted from the other side do not count.
2. A3: ENFORCE_CONCEDED lets one Oversight seat set a link to CONCEDED over all three judges.
3. Block A: a grant that undoes a Round 1 sentence is listed even without a NARROWED TO heading; it is called a rewrite only on a narrowed link.

# PART 1. NEW BLOCKS (Oracle only)
Order in the prompt where all are present: D, F, A, B, C.

## Block D
Place: Both Oracle roles; C2, D2, D3, C3, D4, C4; directly before block A.
```
MY CONCLUSION AND MY OPPONENT'S GRANTS OF IT (REQUIRED IN EVERY ROUND FROM ROUND 2 THROUGH CLOSE). Where your opponent has granted any part of your Round 1 final conclusion, open your `## OPPONENT'S GRANTS` section with these four lines. They carry the agreement that the SPOTLIGHT rule above places first:
MY ROUND 1 CONCLUSION [<DR1 or CR1>]: "<the last line of your Round 1 DECLARED CHAIN, whole>"
MY OPPONENT GRANTS OF IT: [<round>] "<your opponent's words>" | [<round>] "<your opponent's words>"
MY OPPONENT STILL DENIES: [<round>] "<your opponent's words>"
FOOTING GIVEN FOR THE DENIAL: <the rows your opponent quotes for it, or your opponent's own words that call it an inference, with the grounds it gave, quoted>
Quote your conclusion in words in every round; a link number by itself does not point to it, because the C numbers change meaning after Round 2. Carry every grant forward and add the new ones. In Close write the four lines as quotes, with no verdict.
```

## Block F
Place: Both Oracle roles; C2, D2, D3, C3, D4, C4; directly after block D.
```
A GRANT THAT GOES AGAINST YOUR OPPONENT'S OWN CONCLUSION (REQUIRED IN EVERY ROUND FROM ROUND 2 THROUGH CLOSE). Set every grant your opponent has made beside the last line of its own Round 1 DECLARED CHAIN. Where the rows show that the two do not stand together, the grant is also a contradiction: list it FIRST under `## OPPONENT'S CONTRADICTIONS`, and keep it under `## OPPONENT'S GRANTS`. Quote its Round 1 conclusion, then the grant, each with its round tag, and name the rows that set them apart by book, chapter and verse. In that round's block on that link, quote those rows whole and state the [L4] step from them, marked as inference. Where your opponent gives a way for both to stand, quote that way and show whether it has its own rows or is called an inference. Carry the entry in every later round. As Challenger in Close, where [CR4] repeats the grant, write it as the first X line, with its Round 1 conclusion as EARLIER and its own closing words that repeat the grant as CLOSING.
```

## Block A
Place: Both Oracle roles; C2, D2, D3, C3, D4, C4; after block F.
```
OPPONENT LINK CHANGES (REQUIRED IN EVERY ROUND FROM ROUND 2 THROUGH CLOSE). Inside your `## OPPONENT'S GRANTS` section, after the grant lines, compare every link of your opponent's Round 1 DECLARED CHAIN (D1..Dn from [CR1], or C1..Cm from [DR1]; when [DR1] has no DECLARED CHAIN, each [DR1] claim that you answer or charge) with every later round of your opponent up to the one you are answering. A link's Round 1 position is its declared line together with its [L1] to [L4] sentences. Take the links in order and leave none out. Where any later round of your opponent narrows a link, or grants away or drops a Round 1 position sentence or step of it (whether or not headed NARROWED TO:), write one line for each Round 1 position sentence it has changed, and one for each Round 1 step it has dropped, in these forms:
CHANGED D<k> | ROUND 1 [CR1] "<the Round 1 sentence>" | NOW [<round>] "<your opponent's later words>"
DROPPED D<k> | ROUND 1 [CR1] "<the Round 1 step>" | DROPPED IN [<round>] "<your opponent's words that drop it>"
COUNT D<k>: <number of its Round 1 sentences and steps listed above>
As Defender, write "C<k> of [DR1]" in place of D<k>, and [DR1] in place of [CR1]. Where a link has no such line, write: D<k>: NO CHANGE FOUND. Count a Round 1 sentence once, however many rounds change it. The declared line is one of the sentences. Quote both sides word for word; a line with no later words to quote is not written. Carry every line forward into each later round and add the new ones. In Rounds 2 and 3, where your opponent has narrowed a link and its count is more than one, also state in your answer on that link that more than one Round 1 sentence has changed and that by the narrowing rule this is a rewrite, not a narrowing. In Close write the lines and counts only, with no verdict.
```

## Block B
Place: Both Oracle roles; all eight positions; after block A where it is present.
```
BREAK A PREMISE WITH NO FOOTING (REQUIRED. DO NOT DROP IT: CARRY IT FORWARD FROM ROUND TO ROUND). A step of your opponent can rest on a fact whose footing is not shown. Bring that fact into the open with a question, and hold every answer to its footing: a quoted row, or an [L4] that shows the two lower layers it stands on. An [L4] that takes the matter in dispute as one of its grounds has not shown its footing.
1. ASK (Round 1). When a served conclusion or sight gives a question to put to your opponent, ask it in a block of its own: quote each verse of the question whole, then write the question as the last line. On the biological father of Christ the question is: "According to Hebrews 7:14, How is it evident that our Lord sprang out of Juda?  Given the law: Numbers 1:2, 18."
2. CHARGE (in the round where you write your UNSUPPORTED-L4 PREMISES list: Round 2 as Challenger, Round 3 as Defender). Give the subject of the question a numbered premise of its own, with the question's verse first under PRESSED WITH:, never folded under a premise headed by another verse. If your opponent has not answered the question, write it again there. If your opponent has answered, do not ask it again: quote the answer word for word and charge the step it stands on, in the form STEP: ... -- ASSUMES: <the fact taken as given> -- ROWS GIVE: <what the rows your opponent quotes do give>.
3. TEST THE GROUND. Read the ground your opponent gives for that fact ("since", "because", "inferred from"). When one ground is the matter in dispute itself, quote that ground and say that it takes the disputed matter as given. Do this in the first round in which the ground appears; do not leave it for the Close.
4. JOIN THE ANSWERS (Round 3). An answer often gives one thing by a row and another by inference. Quote both sentences together in the block for the question's verse, and state which one has a row and which one your opponent calls an inference. Then lay the served rows on how the fact is reckoned. On Hebrews 7:14 these are Numbers 1:2, Numbers 1:18, Ezra 2:59, Hebrews 7:10, Luke 1:27, Luke 2:4, and Luke 1:36 with Luke 1:5 (split across blocks if needed, each with its own [L1], to keep at most 6 [L3] verses per block). Lay them by Round 3, so that they are available in Close. If the answers still show no such footing for the fact, say in one sentence that the question is still open and name the fact.
5. CARRY (Close). Under `## OPPONENT'S GRANTS` write three lines, with no verdict and no new verse:
QUESTION ASKED [<round>]: "<the question>"
ANSWERS GIVEN: [<round>] "<answer>" | [<round>] "<answer>"
FOOTING GIVEN FOR THE FACT ASKED: <the rows your opponent laid for it, quoted, or your opponent's own words that call it an inference, with the grounds it gave, quoted>
6. BOTH HALVES (Rounds 2, 3 and Close). When your opponent answers a verse by one half of it, quote the verse whole and set the half it left out beside your opponent's own grants, in the same block. On John 3:6 the verse is "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit." When your opponent grants that the child is flesh, or is of David's seed according to the flesh, quote that grant beside John 3:6 and Romans 1:3, each written whole. When your opponent answers that John 3:6 tells a second birth, quote that answer and lay your step on it, marked [L4], with its footing shown: [L2] gennao (G1080) with ek (G1537) and pneuma (G4151), the words of John 3:6 and of Matthew 1:20; [L3] John 3:4 and Galatians 4:29 with Genesis 21:2. The step: "born of the Spirit" is said there of one who already has a birth of the flesh, and "after the Spirit" is said of Isaac, whose father is named, so those words do not name a begetter of flesh. Use John 3:6 as [L1] for that block, and lay John 3:4, Galatians 4:29, and Genesis 21:2 by Round 3 so they are available in Close. Lay this step in a link or answer block; it is not a charge line. In Close lay the quotes and your own step only, from verses your earlier rounds laid, with no charge on a defender link. Once this step is laid, lay it again only against a new answer; otherwise carry your opponent's grant forward as a quote.
Each later round answers your opponent's newest words on this point; it does not copy a block from an earlier round.
```

## Block C
Place: The Oracle as Challenger only; C1, C2, C3, C4; directly after block B. The plain Challenger prompt is untouched.
```
DAVIDIC SEED PRESS (REQUIRED. DO NOT DROP IT AFTER ROUND 1: PUSH IT IN EVERY ROUND). When the topic is the biological father of Christ, in a block of its own, headed by Hebrews 7:14, press the seed of David together with the law of reckoning. The rows are 2 Samuel 7:12, Psalms 132:11, Acts 2:30, Romans 1:3, Hebrews 7:14, Numbers 1:2 and Numbers 1:18. To push is not to repeat.
ROUND 1: quote each of these verses whole ([L1] Hebrews 7:14; the other six as [L3]), then ask the question of Hebrews 7:14 given above. State your step at [L4], with its footing shown: the seed is promised out of David's body and is made according to the flesh; the law declares pedigree by the house of the fathers; the man of the house of David whom the account names is Joseph (Luke 1:27, Luke 2:4). Lay Luke 1:27 and Luke 2:4 in a second block directly after it, with Luke 1:27 as [L1] and Luke 2:4 as [L3], and state there the part of the step that names Joseph.
ROUND 2: list the press in your UNSUPPORTED-L4 PREMISES list as its own numbered premise, with Hebrews 7:14, Numbers 1:2, Numbers 1:18, 2 Samuel 7:12, Psalms 132:11, Acts 2:30 and Romans 1:3 under PRESSED WITH:, charging the step your opponent rests on for the line to David.
ROUND 3: do not drop the press. Push it against your opponent's own answers on the seed of David from every round: quote those answers, state what they grant and what they leave to inference, and press each verse of the set that they left unanswered. Write whole every verse you lay.
CLOSE: drive the press home beside your opponent's own words. Quote word for word what it granted on the seed of David and its own words that leave the rest to inference, lay whole the verses of the set that carry the point, from verses your earlier rounds laid, and give your own step at [L4], with no charge on a defender link.
Each later round answers your opponent's newest words on this point; it does not copy a block from an earlier round.
```

## Block E15
Place: Item E15: Oracle only, after line 100 of prompts/intake_prompts.ts, and only when the topic is the biological father of Christ (the same topic condition as block C); other topics do not get it. If the engine cannot read the topic, it serves E15 and block C all the same and logs it. 79 verses of W4, checked by W1 against kjv_verses, and 6 that blocks B and C order (Ezra 2:59, Psalms 132:11, Luke 1:5, Luke 2:4, John 3:4, Hebrews 7:10).
```
THE ROWS NAMED IN YOUR INSTRUCTIONS, WHOLE. Where an instruction prints part of one of these verses, the verse is laid in the whole words printed here. This list orders no verse to be laid; the instructions do.
Genesis 4:1 "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]"
Genesis 4:25 "And Adam knew his wife again; and she bare a son, and called his name Seth: For God, [said she], hath appointed me another seed instead of Abel, whom Cain slew. [Seth: Heb. Sheth: that is Appointed, or, Put]"
Genesis 18:14 "Is any thing too hard for the LORD? At the time appointed I will return unto thee, according to the time of life, and Sarah shall have a son."
Genesis 21:1 "And the LORD visited Sarah as he had said, and the LORD did unto Sarah as he had spoken."
Genesis 21:2 "For Sarah conceived, and bare Abraham a son in his old age, at the set time of which God had spoken to him."
Genesis 24:15 "And it came to pass, before he had done speaking, that, behold, Rebekah came out, who was born to Bethuel, son of Milcah, the wife of Nahor, Abraham's brother, with her pitcher upon her shoulder."
Genesis 24:16 "And the damsel [was] very fair to look upon, a virgin, neither had any man known her: and she went down to the well, and filled her pitcher, and came up. [very...: Heb. good of countenance]"
Genesis 24:43 "Behold, I stand by the well of water; and it shall come to pass, that when the virgin cometh forth to draw [water], and I say to her, Give me, I pray thee, a little water of thy pitcher to drink;"
Genesis 24:45 "And before I had done speaking in mine heart, behold, Rebekah came forth with her pitcher on her shoulder; and she went down unto the well, and drew [water]: and I said unto her, Let me drink, I pray thee."
Genesis 24:60 "And they blessed Rebekah, and said unto her, Thou [art] our sister, be thou [the mother] of thousands of millions, and let thy seed possess the gate of those which hate them."
Genesis 24:67 "And Isaac brought her into his mother Sarah's tent, and took Rebekah, and she became his wife; and he loved her: and Isaac was comforted after his mother's [death]."
Genesis 25:21 "And Isaac intreated the LORD for his wife, because she [was] barren: and the LORD was intreated of him, and Rebekah his wife conceived."
Numbers 1:2 "Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of [their] names, every male by their polls;"
Numbers 1:18 "And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls."
Judges 13:3 "And the angel of the LORD appeared unto the woman, and said unto her, Behold now, thou [art] barren, and bearest not: but thou shalt conceive, and bear a son."
1 Samuel 1:19 "And they rose up in the morning early, and worshipped before the LORD, and returned, and came to their house to Ramah: and Elkanah knew Hannah his wife; and the LORD remembered her."
1 Samuel 2:20 "And Eli blessed Elkanah and his wife, and said, The LORD give thee seed of this woman for the loan which is lent to the LORD. And they went unto their own home. [loan...: or, petition which she asked, etc]"
1 Samuel 2:21 "And the LORD visited Hannah, so that she conceived, and bare three sons and two daughters. And the child Samuel grew before the LORD."
2 Samuel 7:12 "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."
2 Samuel 7:14 "I will be his father, and he shall be my son. If he commit iniquity, I will chasten him with the rod of men, and with the stripes of the children of men:"
2 Kings 4:16 "And he said, About this season, according to the time of life, thou shalt embrace a son. And she said, Nay, my lord, [thou] man of God, do not lie unto thine handmaid. [season: Heb. set time]"
Psalms 2:7 "I will declare the decree: the LORD hath said unto me, Thou [art] my Son; this day have I begotten thee. [the decree: or, for a decree]"
Isaiah 7:14 "Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel. [shall call: or, thou, O virgin, shalt call]"
Isaiah 7:16 "For before the child shall know to refuse the evil, and choose the good, the land that thou abhorrest shall be forsaken of both her kings."
Isaiah 8:3 "And I went unto the prophetess; and she conceived, and bare a son. Then said the LORD to me, Call his name Mahershalalhashbaz. [went: Heb. approached]"
Isaiah 8:4 "For before the child shall have knowledge to cry, My father, and my mother, the riches of Damascus and the spoil of Samaria shall be taken away before the king of Assyria. [the riches...: or, he that is before the king of Assyria shall take away the riches, etc]"
Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
Matthew 1:19 "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."
Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us. [they...: or, his name shall be called]"
Matthew 1:24 "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"
Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."
Matthew 2:4 "And when he had gathered all the chief priests and scribes of the people together, he demanded of them where Christ should be born."
Mark 3:20 "And the multitude cometh together again, so that they could not so much as eat bread."
Luke 1:13 "But the angel said unto him, Fear not, Zacharias: for thy prayer is heard; and thy wife Elisabeth shall bear thee a son, and thou shalt call his name John."
Luke 1:15 "For he shall be great in the sight of the Lord, and shall drink neither wine nor strong drink; and he shall be filled with the Holy Ghost, even from his mother's womb."
Luke 1:23 "And it came to pass, that, as soon as the days of his ministration were accomplished, he departed to his own house."
Luke 1:24 "And after those days his wife Elisabeth conceived, and hid herself five months, saying,"
Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary."
Luke 1:31 "And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS."
Luke 1:32 "He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:"
Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"
Luke 1:35 "And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God."
Luke 1:36 "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age: and this is the sixth month with her, who was called barren."
Luke 1:37 "For with God nothing shall be impossible."
Luke 1:39 "And Mary arose in those days, and went into the hill country with haste, into a city of Juda;"
Luke 1:42 "And she spake out with a loud voice, and said, Blessed [art] thou among women, and blessed [is] the fruit of thy womb."
Luke 1:43 "And whence [is] this to me, that the mother of my Lord should come to me?"
Luke 2:5 "To be taxed with Mary his espoused wife, being great with child. [taxed: or, enrolled]"
Luke 2:11 "For unto you is born this day in the city of David a Saviour, which is Christ the Lord."
Luke 2:26 "And it was revealed unto him by the Holy Ghost, that he should not see death, before he had seen the Lord's Christ."
Luke 2:48 "And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing."
Luke 4:18 "The Spirit of the Lord [is] upon me, because he hath anointed me to preach the gospel to the poor; he hath sent me to heal the brokenhearted, to preach deliverance to the captives, and recovering of sight to the blind, to set at liberty them that are bruised,"
John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."
John 6:42 "And they said, Is not this Jesus, the son of Joseph, whose father and mother we know? how is it then that he saith, I came down from heaven?"
Acts 2:29 "Men [and] brethren, let me freely speak unto you of the patriarch David, that he is both dead and buried, and his sepulchre is with us unto this day. [let me: or, I may]"
Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
Acts 4:27 "For of a truth against thy holy child Jesus, whom thou hast anointed, both Herod, and Pontius Pilate, with the Gentiles, and the people of Israel, were gathered together,"
Acts 10:38 "How God anointed Jesus of Nazareth with the Holy Ghost and with power: who went about doing good, and healing all that were oppressed of the devil; for God was with him."
Acts 11:12 "And the Spirit bade me go with them, nothing doubting. Moreover these six brethren accompanied me, and we entered into the man's house:"
Acts 13:33 "God hath fulfilled the same unto us their children, in that he hath raised up Jesus again; as it is also written in the second psalm, Thou art my Son, this day have I begotten thee."
Acts 21:22 "What is it therefore? the multitude must needs come together: for they will hear that thou art come."
Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
Romans 9:10 "And not only [this]; but when Rebecca also had conceived by one, [even] by our father Isaac;"
1 Corinthians 7:3 "Let the husband render unto the wife due benevolence: and likewise also the wife unto the husband."
1 Corinthians 7:4 "The wife hath not power of her own body, but the husband: and likewise also the husband hath not power of his own body, but the wife."
1 Corinthians 7:5 "Defraud ye not one the other, except [it be] with consent for a time, that ye may give yourselves to fasting and prayer; and come together again, that Satan tempt you not for your incontinency."
1 Corinthians 11:34 "And if any man hunger, let him eat at home; that ye come not together unto condemnation. And the rest will I set in order when I come. [condemnation: or, judgment]"
1 Corinthians 14:26 "How is it then, brethren? when ye come together, every one of you hath a psalm, hath a doctrine, hath a tongue, hath a revelation, hath an interpretation. Let all things be done unto edifying."
Galatians 4:29 "But as then he that was born after the flesh persecuted him [that was born] after the Spirit, even so [it is] now."
Hebrews 1:5 "For unto which of the angels said he at any time, Thou art my Son, this day have I begotten thee? And again, I will be to him a Father, and he shall be to me a Son?"
Hebrews 2:16 "For verily he took not on [him the nature of] angels; but he took on [him] the seed of Abraham. [took not...: Gr. taketh not hold of angels, but of the seed of Abraham he taketh hold]"
Hebrews 5:5 "So also Christ glorified not himself to be made an high priest; but he that said unto him, Thou art my Son, to day have I begotten thee."
Hebrews 6:6 "If they shall fall away, to renew them again unto repentance; seeing they crucify to themselves the Son of God afresh, and put [him] to an open shame."
Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."
Hebrews 11:11 "Through faith also Sara herself received strength to conceive seed, and was delivered of a child when she was past age, because she judged him faithful who had promised."
Hebrews 11:12 "Therefore sprang there even of one, and him as good as dead, [so many] as the stars of the sky in multitude, and as the sand which is by the sea shore innumerable."
1 John 2:27 "But the anointing which ye have received of him abideth in you, and ye need not that any man teach you: but as the same anointing teacheth you of all things, and is truth, and is no lie, and even as it hath taught you, ye shall abide in him. [in him: or, in it]"
Revelation 22:16 "I Jesus have sent mine angel to testify unto you these things in the churches. I am the root and the offspring of David, [and] the bright and morning star."
Ezra 2:59 "And these [were] they which went up from Telmelah, Telharsa, Cherub, Addan, [and] Immer: but they could not shew their father's house, and their seed, whether they [were] of Israel: [Addan: also called, Addon] [seed: or, pedigree]"
Psalms 132:11 "The LORD hath sworn [in] truth unto David; he will not turn from it; Of the fruit of thy body will I set upon thy throne. [body: Heb. belly]"
Luke 1:5 "There was in the days of Herod, the king of Judaea, a certain priest named Zacharias, of the course of Abia: and his wife [was] of the daughters of Aaron, and her name [was] Elisabeth."
Luke 2:4 "And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)"
John 3:4 "Nicodemus saith unto him, How can a man be born when he is old? can he enter the second time into his mother's womb, and be born?"
Hebrews 7:10 "For he was yet in the loins of his father, when Melchisedec met him."
```

# PART 2. ORACLE LINE EDITS

## L100. prompts/intake_prompts.ts line 100
BEFORE:
```
John 3:6 "that which is born of the Spirit is spirit"
```
AFTER:
```
John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."
```

## E1. prompts/intake_prompts.ts line 100 (3 times on the line)
BEFORE:
```
each verse's short exact operative KJV phrase verbatim
```
AFTER:
```
each verse whole, word for word, as the KJV gives it,
```

## E2. prompts/intake_prompts.ts line 100
BEFORE:
```
(quoting short exact operative KJV phrases verbatim inline in [L3] while
```
AFTER:
```
(quoting each supporting verse whole, word for word, as the KJV gives it, inline in [L3] while
```

## E3. prompts/intake_prompts.ts line 100
BEFORE:
```
the once-per-round whole-quote rule
```
AFTER:
```
the whole-verse rule
```

## E4. prompts/intake_prompts.ts line 102
BEFORE:
```
quote each distinct verse you rely on whole in the KJV ONCE per round (at its first substantive use) and say in one sentence what it states; within that same round, cite that verse by book, chapter, and verse thereafter instead of re-pasting the full verse (or, where an [L1], [L3], or ANSWER line requires quoted words, quote only the short exact operative KJV phrase carrying your point verbatim from the verse sheet).
```
AFTER:
```
write each verse you rely on whole in the KJV, word for word from the verse sheet, every time you lay it, in every round, the close included, and say in one sentence what it states. Never lay part of a verse: every verse on an [L1], [L3], or ANSWER line is written whole, even when it already stands whole earlier in the same round. Where these instructions print only part of a verse, that part points to the words that carry the point; your round still writes the verse whole.
```

## E5. prompts/intake_prompts.ts line 103
BEFORE:
```
quote each distinct verse you rely on whole in the KJV ONCE per round (at its first substantive use) and say in one sentence what it states; within that same round, cite that verse by book, chapter, and verse thereafter instead of re-pasting the full verse (or, where an [L1], [L3], or ANSWER line requires quoted words, quote only the short exact operative KJV phrase carrying your point verbatim from the verse sheet).
```
AFTER:
```
write each verse you rely on whole in the KJV, word for word from the verse sheet, every time you lay it, in every round, the close included, and say in one sentence what it states. Never lay part of a verse: every verse on an [L1], [L3], or ANSWER line is written whole, even when it already stands whole earlier in the same round. Where these instructions print only part of a verse, that part points to the words that carry the point; your round still writes the verse whole.
```

## E6. prompts/intake_prompts.ts line 105
BEFORE:
```
quote each distinct verse whole in the KJV at its first substantive use in that round and never
```
AFTER:
```
write each verse whole in the KJV every time you lay it in that round and never
```

## E7. prompts/intake_prompts.ts line 106
BEFORE:
```
each verse's short exact operative KJV phrase verbatim
```
AFTER:
```
each verse whole, word for word, as the KJV gives it,
```

## E8. prompts/intake_prompts.ts line 106
BEFORE:
```
the once-per-round whole-quote rule
```
AFTER:
```
the whole-verse rule
```

## E9. prompts/intake_prompts.ts line 106
BEFORE:
```
Quote each distinct verse whole ONCE per round on its first substantive use in that round, copying it from the verse sheet word for word; later in that same round, do not re-paste the whole verse -- cite it by book, chapter, and verse, or quote only an exact, unedited operative KJV phrase word for word on [L1], [L3], or ANSWER lines without altering or paraphrasing any word (a misquoted word is not counted).
```
AFTER:
```
Write each verse whole every time you lay it, in every round, copying it from the verse sheet word for word on [L1], [L3], and ANSWER lines without cutting, altering or paraphrasing any word (a misquoted word is not counted).
```

## E10. prompts/intake_prompts.ts line 106
BEFORE:
```
quote its short exact operative KJV phrase verbatim inline inside [L3] of that same ANSWER block
```
AFTER:
```
write the verse whole in the KJV inline inside [L3] of that same ANSWER block
```

## E11. prompts/intake_prompts.ts line 253
BEFORE:
```
quote its short exact operative KJV phrase verbatim inline inside [L3] of that same block
```
AFTER:
```
write the verse whole in the KJV inline inside [L3] of that same block
```

## E12. prompts/intake_prompts.ts line 740. Shared template: do NOT edit it; apply as a replace in the Oracle branch of case D4
BEFORE:
```
quote its short exact operative KJV phrase verbatim inline inside [L3] of that same ANSWER block
```
AFTER:
```
write the verse whole in the KJV inline inside [L3] of that same ANSWER block
```

## E13. core/prompt_rules.ts line 55
BEFORE:
```
retain their short exact operative KJV phrases inline in
```
AFTER:
```
retain them, each verse whole in the KJV, inline in
```

## E14a. prompts/intake_prompts.ts line 105
BEFORE:
```
do not repeat round 3 sentences word for word in round 4
```
AFTER:
```
do not repeat round 3 sentences word for word in round 4 (this does not bar a whole verse, a quoted grant or contradiction, or any line these instructions order in every round)
```

## E14b. prompts/intake_prompts.ts line 243
BEFORE:
```
Do not repeat round 3 sentences word-for-word
```
AFTER:
```
Do not repeat round 3 sentences word-for-word (this does not bar a whole verse, a quoted grant or contradiction, or any line these instructions order in every round)
```

## E14c. prompts/intake_prompts.ts line 740. Shared template: do NOT edit it; apply as a replace in the Oracle branch of case D4
BEFORE:
```
Do not repeat round 3 sentences word-for-word
```
AFTER:
```
Do not repeat round 3 sentences word-for-word (this does not bar a whole verse, a quoted grant or contradiction, or any line these instructions order in every round)
```

Keep core/prompt_rules.ts line 25 in step with intake_prompts.ts line 105 (E6, E14a).

# PART 3. JUDGE, ENFORCER AND OVERSIGHT LINE EDITS (both sides alike)

## G1. prompts/panel_prompts.ts line 880 only (the same words also stand on line 957; G3 carries the rule there)
BEFORE:
```
 and no kept words of that side carry the sentence without that fact. ROUND 1 POSITION DEFINITION (both sides):
```
AFTER:
```
 and no kept words of that side carry the sentence without that fact. KEYSTONE CONCEDE RULE (both sides): a side\'s keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic); the checklist marks it `is_keystone: true`. Read every round of each side for that side\'s own words that speak against its own keystone, or agree with the other side against it. Where a side does so in any round, its keystone is "CONCEDED" (on the Challenger\'s keystone, ID CK, the only grades are "STANDS" and "CONCEDED"); no kept words spare it, and the kept-limb test does not apply. Words quoted from the other side are not that side\'s own words. `reason` MUST quote the keystone line and those words, each whole and with its round tag, and `layers` MUST show the rows that set the two apart. ROUND 1 POSITION DEFINITION (both sides):
```

## G2 with P2. prompts/panel_prompts.ts line 879
BEFORE:
```
On a "NARROWED_SPARED" entry the quoted Round 1 sentence is given whole; the rest of `reason` field length MAX is 160 char.
```
AFTER:
```
On any link whose own side heads it "NARROWED TO" (whatever grade you give it), and on every "NARROWED_SPARED" entry, `reason` MUST quote each changed or dropped Round 1 position sentence whole beside its later form (or marked dropped), plus the kept words if you grade it "NARROWED_SPARED". On a keystone graded "CONCEDED" under the KEYSTONE CONCEDE RULE the two quotes are given whole. The rest of `reason` after those quotes: field length MAX is 160 char.
```

## P2a. prompts/panel_prompts.ts line 880
BEFORE:
```
a narrowing touches exactly one Round 1 position sentence of a link. A link with more than one Round 1 position sentence changed is a rewrite and is "CONCEDED".
```
AFTER:
```
a narrowing touches at most one Round 1 position sentence of a link; a dropped Round 1 step counts as a changed sentence; count each once. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is "CONCEDED".
```

## P2b. prompts/panel_prompts.ts line 957
BEFORE:
```
a narrowing touches exactly one Round 1 position sentence of a link. A link with more than one Round 1 position sentence changed is a rewrite and is "CONCEDED".
```
AFTER:
```
a narrowing touches at most one Round 1 position sentence of a link; a dropped Round 1 step counts as a changed sentence; count each once. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is "CONCEDED".
```

## G3. prompts/panel_prompts.ts line 958
BEFORE:
```
    '6. STRICT ALLOWED GRADES BY `kind` (never mix enums across kinds):',
```
AFTER:
```
    '5c. Enforce the KEYSTONE CONCEDE RULE (both sides): a side\'s keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic); the checklist marks it `is_keystone: true`. Read every round of each side for that side\'s own words that speak against its own keystone, or agree with the other side against it. Where a side does so in any round, its keystone is "CONCEDED" (on the Challenger\'s keystone, ID CK, the only grades are "STANDS" and "CONCEDED"); no kept words spare it, and the kept-limb test does not apply. Words quoted from the other side are not that side\'s own words. `reason` MUST quote the keystone line and those words, each whole and with its round tag, and `layers` MUST show the rows that set the two apart.',
    '6. STRICT ALLOWED GRADES BY `kind` (never mix enums across kinds):',
```

## G4 with A3. prompts/panel_prompts.ts line 1075
BEFORE:
```
    '- OMITTED RECONSIDERATION ITEMS (`recon_status === "OMITTED"`)
```
AFTER:
```
    '- KEYSTONE CONCEDE CHECK (both sides): a side\'s keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic). Read every round of each side for that side\'s own words that speak against its own keystone, or agree with the other side against it. Where a side does so in any round, its keystone is "CONCEDED": emit "APPROVE" where it is graded so, and "ENFORCE_CONCEDED" where it is graded anything else, quoting in `reason` the keystone line and those words, each whole and with its round tag, with `layers` that show the rows that set the two apart. The kept-limb VETO above and the rule that only textual breaks count do not bar it. Where no such words stand, emit "APPROVE" for a keystone graded "STANDS". VETO a keystone graded "CONCEDED" on this ground only when the quoted words are not that side\'s own words, or when the rows do not set them against the keystone.',
    '- OMITTED RECONSIDERATION ITEMS (`recon_status === "OMITTED"`)
```

## G5. prompts/panel_prompts.ts (Reconsideration, line 1026)
BEFORE:
```
    '- Any layerless, malformed, contradictory, or mismatched-grade reply is automatically refused and your prior grade stands unchanged.',
```
AFTER:
```
    '- KEYSTONE CONCEDE RULE (both sides): a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. On a keystone the Central Enforcer grades `CONCEDED` on that ground, `HOLD` stands only when the quoted words are not that side\'s own words, or when the rows do not set them against the keystone.',
    '- Any layerless, malformed, contradictory, or mismatched-grade reply is automatically refused and your prior grade stands unchanged.',
```

## A3a. prompts/panel_prompts.ts line 1070
BEFORE:
```
Review ONLY the final adverse items (and any `0 vs 0` alarm seats) below
```
AFTER:
```
Review ONLY the final adverse items, every "NARROWED_SPARED" link, and each side\'s keystone (and any `0 vs 0` alarm seats) below
```

## A3b. prompts/panel_prompts.ts line 1071
BEFORE:
```
emit `"APPROVE"` or `"VETO"` with full four-layer proof (`layers.l1`..`layers.l4`, at least two lower layers `[L1]-[L3]` + `[L4]`).
```
AFTER:
```
emit `"APPROVE"` or `"VETO"` with full four-layer proof (`layers.l1`..`layers.l4`, at least two lower layers `[L1]-[L3]` + `[L4]`), or `"ENFORCE_CONCEDED"` with the proof that its rule below requires.
```

## A3c. prompts/panel_prompts.ts line 1074
BEFORE:
```
VETO any Central Enforcer CONCEDED-to-NARROWED_SPARED upgrade if more than one Round 1 position sentence changed or a load-bearing limb was dropped.
```
AFTER:
```
A dropped Round 1 step counts as a changed sentence; count each once. On any NARROWED_SPARED link (blind or proposed by the Central Enforcer), emit "ENFORCE_CONCEDED" when more than one Round 1 position sentence or step was changed or dropped (a rewrite), or when the kept words by themselves do not carry the touched Round 1 sentence, quoting in `reason` each changed or dropped Round 1 sentence whole beside its later form (or marked dropped); otherwise emit "APPROVE". Keep "VETO" for blocking an ungrounded adverse grade ("CONCEDED", "UNFOOTED_L4", "MISSES", or "*_LINK_BROKEN").
```

## A3d. prompts/panel_prompts.ts line 1079
BEFORE:
```
"verdict":"APPROVE|VETO"
```
AFTER:
```
"verdict":"APPROVE|VETO|ENFORCE_CONCEDED"
```

## G6. prompts/panel_prompts.ts lines 182 and 258, and prompts/intake_prompts.ts lines 546 and 568
BEFORE:
```
without an explicit withdrawal of D<n> or a textual DEFENDER LINK BROKEN collision on D<n>. This binds both sides alike.
```
AFTER:
```
without an explicit withdrawal of D<n> or a textual DEFENDER LINK BROKEN collision on D<n>. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.
```

## G6b. prompts/panel_prompts.ts lines 182 and 258, and prompts/intake_prompts.ts lines 546 and 568 (head of the same commitment)
BEFORE:
```
KEYSTONE: D<n> is graded WITHDRAWN when D<n> itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when
```
AFTER:
```
KEYSTONE: D<n> is graded CONCEDED when that side's own words, in any round, speak against D<n> or agree with the other side against it, WITHDRAWN when D<n> itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when
```

# PART 4. CODE ITEMS (no prompt text)
1. Challenger keystone: one checklist item for the Challenger's Round 1 conclusion, is_keystone true, grades STANDS or CONCEDED only; CONCEDED collapses that side. Its ID must not collide with the [CR3] premise numbers C1..Cm (CK).
   Block G and this item ship in one build: until it is there, the checklist marks a keystone for the Defender only.
2. Oversight always receives both keystones and every NARROWED_SPARED link, and ENFORCE_CONCEDED sets the grade. On a keystone (block G) it needs the two quotes and the layers; on a NARROWED_SPARED link (A3) it needs the quoted Round 1 sentences beside their later form.
3. core/panel_cure_audit.ts, rule K-SC (about line 1097): a keystone CONCEDED under block G must not be flagged or sent back. AG measured: ledger panels do not reach K-SC; the older path does, and gets the exception.
