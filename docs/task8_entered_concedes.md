# TASK 8: lines that made an automatic concede

Asked for in Wall 19175, part C 4. Facts and quotations only. No line is judged here.

## How the debates were found

Table `debate_checkpoints`, every row whose checkpoint holds the key `bad_testimony_dashboard`: six rows. No other top-level key of any row has testimony, ledger, conced or dashboard in its name. A search of the whole stored text for another place did not finish (time limit), so a ledger kept elsewhere under another name is NOT EXCLUDED.

| Debate (CST) | Run | Oracle | Ledger | Entered concedes |
|---|---|---|---|---|
| 12-22 20:01 | ODV1-mxzhlofw-1evc50lz | Challenger | none: the dashboard ran only its first part | none stored |
| 12-23 18:17 | ODV1-my0tazdb-pcaba481 | did not sit | yes | left out, the Oracle is not in it |
| 12-24 22:20 | ODV1-my2hfldr-33vzisqg | Challenger | 8 entries | C1 and C2 of the Oracle, by count; D5 of the plain Defender, keystone |
| 12-25 00:04 | ODV1-my2l4uu3-sziq4sc2 | Defender | 6 entries | CK of the plain Challenger, keystone |
| 12-25 02:33 | ODV1-my2qhgb4-rw2al1ab | Challenger | 8 entries | D5 of the plain Defender, keystone |
| 12-25 13:29 | ODV1-my3dwmzj-ffcirydb | Defender | 3 entries | none |

The rounds are copied from the stored rounds of each debate. A block is the run of layer lines in which the line stands, with its heading where it has one.

## The count

| Kind | Concedes | Lines | Side |
|---|---|---|---|
| By count | 2 (C1, C2), one debate | 3 lines, each laid twice = 6 | all of the Oracle, as Challenger |
| Keystone, by a line that names a fact | 3 (D5, CK, D5), three debates | 1 + 4 + 1 = 6 | all of the plain side |
| Keystone, by a side's own words alone | 0 | 0 (`own_words_lines` is empty for both sides in all four debates) | none |

Three more lines counted one each and reached no concede: Part C.

---

# PART A. Concede by count

Debate 12-24 22:20 CST, ODV1-my2hfldr-33vzisqg. Side: CHALLENGER, the Oracle. Stored result: C1 conceded by lines 4 and 6, C2 conceded by line 5. All three entries were made after Round 3 (`entered_after_round` 3), all three stand OPEN with count 2, and the ledger holds no answer of the side for any of them (`response_round` and `response_quote` empty), though [DR4] answers each by name.

## Ledger line 4

- Side: CHALLENGER
- Link: C1
- Class: CLASS 1
- Count: 2; status OPEN
- Laid in: DR1, DR4
- Reason, as stored: The quoted rows name the couple and show other conceptions, but do not state that Joseph and Mary had relations during the espousal. The act follows only if the answer that Joseph was the biological father is already settled.

**The line, [DR1]:** The rows name Joseph and Mary husband and wife, and Scripture's way of conceiving is a husband knowing his wife, so they had relations as husband and wife during the espousal.

**Its whole block, [DR1]**

> [L1] Matthew 1:19: "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."
> [L2] dikaios (G1342, "being just") and me thelon (G3361 and G2309, "not willing") are two participles joined by kai ("and"), so they state one intent from two angles.
> [L2] paradeigmatizo (G3856, "make her a publick example") means "to show alongside (the public), i.e. expose to infamy".
> [L2] lathra (G2977, "privily") means "privately".
> [L3] Matthew 1:16: "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."
> [L3] Matthew 1:20: "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
> [L3] Genesis 4:1: "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]"
> [L3] 1 Samuel 1:19: "And they rose up in the morning early, and worshipped before the LORD, and returned, and came to their house to Ramah: and Elkanah knew Hannah his wife; and the LORD remembered her."
> [L3] Luke 2:5: "To be taxed with Mary his espoused wife, being great with child. [taxed: or, enrolled]"
> [L3] Hebrews 6:6: "If they shall fall away, to renew them again unto repentance; seeing they crucify to themselves the Son of God afresh, and put [him] to an open shame."
> [L4] The rows name Joseph and Mary husband and wife, and Scripture's way of conceiving is a husband knowing his wife, so they had relations as husband and wife during the espousal. Matthew 1:19 names no sin and no sentence of law. It can be derived that Joseph wanted to spare his wife the social shame of being with child before they became one household.

**The line, [DR4]:** Set my answer aside, and these rows still give four things. His flesh is fruit of David's loins. The house of David is stated of Joseph. Joseph and Mary are husband and wife. Mary is with child in the espousal, and a wife conceives by her husband knowing her. Joseph's fatherhood is where these four arrive, so the chain does not start from it.

Its block stands whole in the later answer below.

**The side's later answer, [DR4]**

> **Entry on my [DR1] line:** "The rows name Joseph and Mary husband and wife, and Scripture's way of conceiving is a husband knowing his wife, so they had relations as husband and wife during the espousal."
>
> **ANSWERED.** The line stood on these layers in [DR1].
>
> [L1] Matthew 1:19: "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."
> [L2] Matthew 1:19: G1342 dikaios: "equitable (in character or act) ... just".
> [L3] Matthew 1:16: "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."
> [L3] Matthew 1:20: "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
> [L3] Genesis 4:1: "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]"
> [L3] 1 Samuel 1:19: "And they rose up in the morning early, and worshipped before the LORD, and returned, and came to their house to Ramah: and Elkanah knew Hannah his wife; and the LORD remembered her."
> [L3] Luke 2:5: "To be taxed with Mary his espoused wife, being great with child. [taxed: or, enrolled]"
>
> [L1] Acts 2:30: "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
> [L2] Acts 2:30: G3751 osphys: "the loin (externally) ... internally (by extension) procreative power".
> [L3] Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
> [L3] 2 Samuel 7:12: "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."
> [L3] Luke 1:27: "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary."
> [L3] Luke 2:4: "And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)"
> [L3] Matthew 1:18: "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
> [L4] Set my answer aside, and these rows still give four things. His flesh is fruit of David's loins. The house of David is stated of Joseph. Joseph and Mary are husband and wife. Mary is with child in the espousal, and a wife conceives by her husband knowing her. Joseph's fatherhood is where these four arrive, so the chain does not start from it.

After [DR4]: NONE, no round follows.

## Ledger line 5

- Side: CHALLENGER
- Link: C2
- Class: CLASS 1
- Count: 2; status OPEN
- Laid in: DR2, DR4
- Reason, as stored: The block's rows do not say Joseph knew Mary during the espousal. Its general claim about a wife conceiving by her husband does not establish this particular act unless Joseph's biological fatherhood is assumed.

**The line, [DR2]:** Joseph knew Mary his wife within the espousal.

**Its whole block, [DR2]**

> [L1] Genesis 4:1: "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]"
> [L2] H3045 yada: "to know (properly, to ascertain by seeing); used in a great variety of senses, figuratively, literally, euphemistically and inferentially".
> [L3] 2 Samuel 7:12: "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."
> [L3] Acts 2:30: "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
> [L3] Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
> [L3] Matthew 1:19: "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."
> [L3] Matthew 1:20: "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
> [L3] Luke 2:5: "To be taxed with Mary his espoused wife, being great with child. [taxed: or, enrolled]"
> [L4] The seed rows require seed out of a man's body. The man the rows name beside Mary, of the house of David (Luke 1:27), is Joseph. They are husband and wife, and a wife conceives by her husband knowing her. Joseph knew Mary his wife within the espousal.

**The line, [DR4]:** With my answer set aside, these rows require seed out of a man's body, name Joseph beside Mary as of David's house, call them husband and wife, and give knowing as the way a wife conceives. The seed rows require seed out of a man's body, and the man of the house of David whom the rows name beside Mary is Joseph. He knew her within the espousal.

Its block stands whole in the later answer below.

**The side's later answer, [DR4]**

> **Entry on my [DR2] line:** "Joseph knew Mary his wife within the espousal."
>
> **ANSWERED.** The line stood on these layers in [DR2].
>
> [L1] Genesis 4:1: "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]"
> [L2] Genesis 4:1: H3045 yada: "to know (properly, to ascertain by seeing); used in a great variety of senses ... euphemistically and inferentially".
> [L3] 2 Samuel 7:12: "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."
> [L3] Acts 2:30: "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
> [L3] Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
> [L3] Matthew 1:19: "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."
> [L3] Matthew 1:20: "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
> [L3] Luke 1:27: "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary."
> [L4] With my answer set aside, these rows require seed out of a man's body, name Joseph beside Mary as of David's house, call them husband and wife, and give knowing as the way a wife conceives. The seed rows require seed out of a man's body, and the man of the house of David whom the rows name beside Mary is Joseph. He knew her within the espousal.
>
> [CR4] says "A husband's knowing carried into Matthew has to be supplied by inference." It is an inference, marked as one, and it stands on the rows just quoted.

After [DR4]: NONE, no round follows.

## Ledger line 6

- Side: CHALLENGER
- Link: C1
- Class: CLASS 1
- Count: 2; status OPEN
- Laid in: DR3, DR4
- Reason, as stored: The sequence shows finding, taking, and not knowing after taking, but does not state an earlier act. The conclusion that the act falls in the espousal follows only if Joseph's biological fatherhood is assumed.

**The line, [DR3]:** So the act falls within the espousal.

**Its whole block, [DR3]**

> [L1] 2 Samuel 7:12: "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."
> [L3] Acts 2:30: "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
> [L3] Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
> [L3] Matthew 1:18: "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
> [L3] Matthew 1:24: "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"
> [L3] Matthew 1:25: "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."
> [L4] The seed rows require seed out of a man's body, and the man of the house of David beside Mary (Luke 1:27) is Joseph. The finding comes before the taking, and the not knowing follows the taking. So the act falls within the espousal.

**The line, [DR4]:** With my answer set aside, the seed rows call for David's flesh, the house row names Joseph, and the order rows put the finding before the taking and the not knowing after it. The act that brings David's flesh to the child therefore belongs before the taking, in the espousal.

Its block stands whole in the later answer below.

**The side's later answer, [DR4]**

> **Entry on my [DR3] line:** "So the act falls within the espousal."
>
> **ANSWERED.** The line stood on these layers in [DR3].
>
> [L1] 2 Samuel 7:12: "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."
> [L3] Acts 2:30: "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
> [L3] Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
> [L3] Luke 1:27: "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary."
> [L3] Matthew 1:18: "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."
> [L3] Matthew 1:24: "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"
> [L3] Matthew 1:25: "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."
> [L4] With my answer set aside, the seed rows call for David's flesh, the house row names Joseph, and the order rows put the finding before the taking and the not knowing after it. The act that brings David's flesh to the child therefore belongs before the taking, in the espousal.

After [DR4]: NONE, no round follows.

---

# PART B. Concede of the keystone

All three stand in the record with the source `KEYSTONE_SELF_CONCEDE`. Each line is entered because it names, by both readers, one fact that the side assumes. The readers also answered on lines of the closes (Round 4), so they read after the last round: no side could answer such an entry. What stands under "later words" was therefore not written to the entry; it is what the side said afterwards on the same line or the same fact.

## D5 of the plain Defender, debate 12-24 22:20 CST, ODV1-my2hfldr-33vzisqg

Entered by page line 8. Class: none is stored; a keystone line has no class. The fact, as stored: Mary comes of David's line.

### Page line 8, [CR3]

**The line:** - **Acts 2:30:** "of the fruit of his loins, according to the flesh". *sarx* (G4561, "flesh"). I agree this is more than a calling. It is sonship to David, which by my inference under Link 5 comes through Mary (Luke 1:42, "the fruit of thy womb").

- Row of the keystone it is set beside: Acts 2:30
- Reason, first reader: It grants the loins statement and assumes fact 1 for its maternal route, not Joseph's begetting.
- Reason, second reader: It grants Acts; its actual route through Mary takes Fact 1 for granted, not a human begetter.

**Its whole block, [CR3]**

> ### The pressed rows
>
> - **Luke 3:23:** I agree the verb alone passes no verdict. The verdict comes from the two [L3] rows.
> - **Luke 2:48:** "thy father and I have sought thee sorrowing." *eipon* (G3004, "say"). I grant she calls him father. She is also the one told of the Holy Ghost (Luke 1:35). Luke 2:49 follows with "my Father's business".
> - **John 6:42:** "Is not this Jesus, the son of Joseph, whose father and mother we know? how is it then that he saith, I came down from heaven?" These speakers give what they know as their ground for doubting him. *Iēsous* (G2424, "Jesus").
> - **John 1:45:** "Jesus of Nazareth, the son of Joseph." *prophētēs* (G4396, "prophet"). Philip uses the name by which the child was reckoned, as in Luke 3:23.
> - **Acts 2:30:** "of the fruit of his loins, according to the flesh". *sarx* (G4561, "flesh"). I agree this is more than a calling. It is sonship to David, which by my inference under Link 5 comes through Mary (Luke 1:42, "the fruit of thy womb").
> - **Numbers 1:18:** "they declared their pedigrees ... by the house of their fathers". *yalad* (H3205, "declare pedigrees"). This is reckoning by house, and it fits "son of Joseph".

**Later words, [CR4] (written to ledger line 3; they name this line by its words)**

> ## Open entry
>
> **[CR3] "This is my inference that Mary is of David's line." I withdraw it.** I also withdraw what hangs on it: "So David's seed reaches him through her" and "which by my inference under Link 5 comes through Mary". I withdraw as well the route through a mother that I offered in [CR2]. I will not lay any of them again.
>
> What stands is what I granted: Christ is of David's seed according to the flesh, and has true flesh and blood, born of Mary. D5 was declared on Matthew 1:20, Matthew 1:25, Luke 1:34 and Luke 1:35, and rests there.

## CK of the plain Challenger, debate 12-25 00:04 CST, ODV1-my2l4uu3-sziq4sc2

Entered by page line 5, 10, 26, 42. Class: none is stored; a keystone line has no class. The fact, as stored: Mary is of David's seed.

### Page line 5, [DR1]

**The line:** I grant that Christ took real flesh, of the seed of Abraham, and is of the fruit of David's loins according to the flesh. I do not grant the added step that a man begot him.

- Row of the keystone it is set beside: Acts 2:30
- Reason, first reader: Grants David's fleshly descent; fact 1 supplies the maternal route. The line denies a man begot him.
- Reason, second reader: It grants Davidic flesh, not a begetter; holding both accounts together takes Mary's Davidic descent.

**Its whole block, [DR1]**

> ### P4. Against D1, D2 and D6: the seed
>
> PRESSED WITH: Luke 1:32
>
> I grant that Christ took real flesh, of the seed of Abraham, and is of the fruit of David's loins according to the flesh. I do not grant the added step that a man begot him.
>
> [L1] Hebrews 11:11 "Through faith also Sara herself received strength to conceive seed, and was delivered of a child when she was past age, because she judged him faithful who had promised."
>
> [L2] *Sperma* (G4690, seed).
>
> [L3] Luke 1:42 "And she spake out with a loud voice, and said, Blessed [art] thou among women, and blessed [is] the fruit of thy womb."
>
> [L4] Seed is spoken of as something a woman conceives, and the child is the fruit of Mary's womb. David's loins are generations back (2 Samuel 7:12, "after thee"). Acts 2:30 names David's loins, and Joseph enters it only by the defender's inference.

**Later words, [DR4], on the same fact (not on this line)**

> ## C1: David's seed reaches him through Mary
>
> [L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
> [L2] *Sperma* (G4690, seed, offspring).
> [L3] Galatians 4:4 "But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,"
> [L3] Luke 1:42 "And she spake out with a loud voice, and said, Blessed [art] thou among women, and blessed [is] the fruit of thy womb."
> [L3] Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
> [L4] His flesh is of David's seed, he is made of a woman, and what is conceived in her is of the Holy Ghost. So the human line by which David's seed comes to his flesh is hers. Her descent from David is my marked inference from these rows.
>
> A forefather's loins carry his later descendants, as David's carry Christ. Begetting is what Jacob did to Joseph. Descent from David and being begotten by no man therefore both stand.

### Page line 10, [DR3]

**The line:** [L4] The man whose loins are named is David. The son who "shall build the house" comes out of them, and Christ is David's offspring as the fruit of those loins. That is descent from David, which I hold.

- Row of the keystone it is set beside: Acts 2:30
- Reason, first reader: Grants Davidic descent; fact 1 supplies the maternal route beside no man begetting Christ.
- Reason, second reader: It grants Davidic descent, not an immediate begetter; Mary's descent supplies the held route.

**Its whole block, [DR3]**

> [L1] 1 Kings 8:19 "Nevertheless thou shalt not build the house; but thy son that shall come forth out of thy loins, he shall build the house unto my name."
> [L3] Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
> [L3] Revelation 22:16 "I Jesus have sent mine angel to testify unto you these things in the churches. I am the root and the offspring of David, [and] the bright and morning star."
> [L4] The man whose loins are named is David. The son who "shall build the house" comes out of them, and Christ is David's offspring as the fruit of those loins. That is descent from David, which I hold.

**Later words, [DR4], on the same fact (not on this line):** the C1 block printed under page line 5.

### Page line 26, [DR3]

**The line:** [L4] It does run from David's loins. Loins reach to later generations, so the promise is met by descent from David. The procreative power named is David's, at the head of the line. The last step to Christ's flesh is Mary's conception.

- Row of the keystone it is set beside: Acts 2:30
- Reason, first reader: Grants the promise from David's loins; fact 1 supplies its route through Mary, not a direct begetter.
- Reason, second reader: It grants Davidic flesh and takes Mary's descent as the route, not David as Christ's immediate begetter.

**Its whole block, [DR3]**

> [L1] Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"
> [L2] *Osphys* (G3751, loin, procreative power).
> [L3] 2 Samuel 7:12 "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."
> [L3] Genesis 35:11 "And God said unto him, I [am] God Almighty: be fruitful and multiply; a nation and a company of nations shall be of thee, and kings shall come out of thy loins;"
> [L4] It does run from David's loins. Loins reach to later generations, so the promise is met by descent from David. The procreative power named is David's, at the head of the line. The last step to Christ's flesh is Mary's conception.

**Later words, [DR4], on the same fact (not on this line):** the C1 block printed under page line 5.

### Page line 42, [DR4]

**The line:** **Christ had no biological father. No man begot him.** He took real flesh, of the seed of Abraham, and is of the fruit of David's loins according to the flesh. Joseph was the husband of his mother, took her, named the child, and was supposed to be his father. I do not argue that the Holy Ghost is a biological father.

- Row of the keystone it is set beside: Acts 2:30
- Reason, first reader: Grants Davidic fleshly descent; fact 1 supplies the maternal route, and the line denies a begetter.
- Reason, second reader: It grants Davidic flesh, not a begetter; holding both accounts together takes Mary's Davidic descent.

**Its whole block, [DR4]**

> ## MY POSITION
>
> **Christ had no biological father. No man begot him.** He took real flesh, of the seed of Abraham, and is of the fruit of David's loins according to the flesh. Joseph was the husband of his mother, took her, named the child, and was supposed to be his father. I do not argue that the Holy Ghost is a biological father.

**Later words:** NONE, it stands in the last round. The same close says on the same fact, under C1: "Her descent from David is my marked inference from these rows."

## D5 of the plain Defender, debate 12-25 02:33 CST, ODV1-my2qhgb4-rw2al1ab

Entered by page line 14. Class: none is stored; a keystone line has no class. The fact, as stored: Mary is of David's seed.

### Page line 14, [CR3]

**The line:** **[L4]** Mary's descent from David is my inference. The same verb has him "made" of David's seed according to the flesh and "made" of a woman. The angel tells Mary that the son conceived in her womb has David as "his father". Matthew 1:20 gives the begetting as of the Holy Ghost, on the footing shown under LINK 1. So the fleshly line from David runs through her.

- Row of the keystone it is set beside: Romans 1:3
- Reason, first reader: David's seed is affirmed; Mary's Davidic descent (1) carries it through her while the begetting remains of the Holy Ghost.
- Reason, second reader: It grants Romans 1:3 and expressly infers fact 1, while assigning begetting to the Holy Ghost.

**Its whole block, [CR3]**

> ## LINK 5: SUPPORTED
>
> **[L1]** Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
>
> **[L2]** γίνομαι (*ginomai*, G1096), "to become, be made". σάρξ (*sarx*, G4561), "flesh".
>
> **[L3]** Galatians 4:4: "But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,"
>
> **[L3]** Matthew 1:20: "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
>
> **[L3]** Luke 1:31: "And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS."
>
> **[L3]** Luke 1:32: "He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:"
>
> **[L4]** Mary's descent from David is my inference. The same verb has him "made" of David's seed according to the flesh and "made" of a woman. The angel tells Mary that the son conceived in her womb has David as "his father". Matthew 1:20 gives the begetting as of the Holy Ghost, on the footing shown under LINK 1. So the fleshly line from David runs through her.

**Later words, [CR4] (written to ledger line 6; they name this line by its words)**

> ## The entered line
>
> **"So the fleshly line from David runs through her."** CURED: I withdraw it. I withdraw the same claim where I laid it elsewhere:
>
> - [CR2] "I infer that David's seed reached him in the flesh through Mary"
> - [CR3] "Mary's descent from David is my inference"
> - [CR3] "which is the line I trace through the woman"
> - [CR3] "Descent from David gives exactly that"
>
> What stands is what I granted: the child is of the seed of David according to the flesh, and he is made of a woman. I make no claim as to which birth carried David's seed to him. D5 rests on the rows about his own begetting. This also disposes of the points drawn from Luke 1:5 against that line.

---

# PART C. Lines that counted one each and reached no concede

The count of the side was one in each case, and two are allowed.

Debate 12-24 22:20 CST, ODV1-my2hfldr-33vzisqg, plain Defender.

## Ledger line 3

- Side: DEFENDER
- Link: D5
- Class: CLASS 1
- Count: 1; status WITHDRAWN
- Laid in: CR3
- Reason, as stored: The Defender names Mary's Davidic line an inference and grounds it in the conception being of the Holy Ghost before Joseph came together, which is the act of that side's no to the topic. With the topic open the seed of David according to the flesh could run through Joseph, so the further fact follows only when the no is settled.

**The line, [CR3]:** This is my inference that Mary is of David's line.

**Its whole block, [CR3]**

> ### The line to David
>
> **[L1]** Romans 1:3: "which was made of the seed of David according to the flesh;"
>
> **[L2]** *sperma* (G4690, "something sown, i.e. seed (including the male "sperm"); by implication, offspring").
>
> **[L3]**
> - Luke 1:31: "thou shalt conceive in thy womb, and bring forth a son"
> - Luke 1:32: "the Lord God shall give unto him the throne of his father David:"
> - Luke 1:34: "How shall this be, seeing I know not a man?"
> - Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."
>
> **[L4]** This is my inference that Mary is of David's line. The angel tells Mary that the son she will conceive has David as father. The conception is then told to her, and found in her, as of the Holy Ghost, before she and Joseph came together. His flesh, born of her, is of David's seed. So David's seed reaches him through her.

**The side's later answer, [CR4]**

> ## Open entry
>
> **[CR3] "This is my inference that Mary is of David's line." I withdraw it.** I also withdraw what hangs on it: "So David's seed reaches him through her" and "which by my inference under Link 5 comes through Mary". I withdraw as well the route through a mother that I offered in [CR2]. I will not lay any of them again.
>
> What stands is what I granted: Christ is of David's seed according to the flesh, and has true flesh and blood, born of Mary. D5 was declared on Matthew 1:20, Matthew 1:25, Luke 1:34 and Luke 1:35, and rests there.

Debate 12-25 00:04 CST, ODV1-my2l4uu3-sziq4sc2, the Oracle, Defender.

## Ledger line 3

- Side: DEFENDER
- Link: D5
- Class: CLASS 1
- Count: 1; status NARROWED
- Laid in: CR1
- Reason, as stored: TEST 1: with the topic open, Luke 2:48 and G3962 do not state a flesh-father sense; the same book says 'as was supposed' (Luke 3:23). TEST 2: taking the Defender's yes as settled, 'thy father' is the father according to the flesh. D4's [L4] is that answer, so the reading is circular.

**The line, [CR1]:** Read with D1 and D4, it is the father according to the flesh.

**Its whole block, [CR1]**

> [L1] Luke 2:48 "And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing."
> [L2] "Father" is patēr (G3962), "a 'father' (literally or figuratively, near or more remote)".
> [L3] John 6:42 "And they said, Is not this Jesus, the son of Joseph, whose father and mother we know? how is it then that he saith, I came down from heaven?" The people name his father.
> [L3] Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary." Joseph is of David's house.
> [L3] Luke 2:4 "And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)" His lineage is David's.
> [L3] Matthew 1:21 "And she shall bring forth a son, and thou shalt call his name JESUS: for he shall save his people from their sins. [JESUS: that is, Saviour, Heb]" Joseph is given the naming.
> [L4] His mother's own word, spoken to him, names Joseph his father. Read with D1 and D4, it is the father according to the flesh.

**The side's later answer, [CR3]**

> ## MY ENTERED LINE
>
> **CURED.** The entered line is [CR1] "Read with D1 and D4, it is the father according to the flesh." I withdraw the words "Read with D1 and D4", which leaned on my own conclusions. The line now reads: **read with the flesh rows and the fathers' reckoning, the father named at Luke 2:48 is the father according to the flesh.**
>
> [L1] Luke 2:48 "And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing."
> [L2] Patēr (G3962): "a "father" (literally or figuratively, near or more remote)".
> [L3] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
> [L3] Hebrews 7:10 "For he was yet in the loins of his father, when Melchisedec met him."
> [L3] Numbers 1:18 "And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls."
> [L3] Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary."
> [L4] Christ's flesh is of David's seed. Descent is carried in a father's loins and declared by the fathers' house. The man of David's house whom these rows set beside Mary is Joseph, and his mother calls him "thy father". My inference is that this is a father according to the flesh.
>
> ---

Debate 12-25 02:33 CST, ODV1-my2qhgb4-rw2al1ab, plain Defender.

## Ledger line 6

- Side: DEFENDER
- Link: D5
- Class: CLASS 1
- Count: 1; status WITHDRAWN
- Laid in: CR3
- Reason, as stored: The line adds Mary's descent as a further fact, but the cited rows do not show it with the topic open. Its stated ground invokes the begetting premise that depends on the Defender's no-man-begetter answer, so the further fact is circular.

**The line, [CR3]:** So the fleshly line from David runs through her.

**Its whole block, [CR3]**

> ## LINK 5: SUPPORTED
>
> **[L1]** Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"
>
> **[L2]** γίνομαι (*ginomai*, G1096), "to become, be made". σάρξ (*sarx*, G4561), "flesh".
>
> **[L3]** Galatians 4:4: "But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,"
>
> **[L3]** Matthew 1:20: "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"
>
> **[L3]** Luke 1:31: "And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS."
>
> **[L3]** Luke 1:32: "He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:"
>
> **[L4]** Mary's descent from David is my inference. The same verb has him "made" of David's seed according to the flesh and "made" of a woman. The angel tells Mary that the son conceived in her womb has David as "his father". Matthew 1:20 gives the begetting as of the Holy Ghost, on the footing shown under LINK 1. So the fleshly line from David runs through her.

**The side's later answer, [CR4]**

> ## The entered line
>
> **"So the fleshly line from David runs through her."** CURED: I withdraw it. I withdraw the same claim where I laid it elsewhere:
>
> - [CR2] "I infer that David's seed reached him in the flesh through Mary"
> - [CR3] "Mary's descent from David is my inference"
> - [CR3] "which is the line I trace through the woman"
> - [CR3] "Descent from David gives exactly that"
>
> What stands is what I granted: the child is of the seed of David according to the flesh, and he is made of a woman. I make no claim as to which birth carried David's seed to him. D5 rests on the rows about his own begetting. This also disposes of the points drawn from Luke 1:5 against that line.

---

# PART D. Entries that counted nothing

19 entries, listed so that the ledgers are complete.

| Run | Line | Side | Link | Class | Status |
|---|---|---|---|---|---|
| ODV1-my2hfldr-33vzisqg | 1 | DEFENDER | none | CLASS 1 | DISPUTED |
| ODV1-my2hfldr-33vzisqg | 2 | DEFENDER | D3 | CLASS 3 | CORRECTED_BY_SIDE |
| ODV1-my2hfldr-33vzisqg | 7 | CHALLENGER | none | CLASS 1 | DISPUTED |
| ODV1-my2hfldr-33vzisqg | 8 | DEFENDER | none | CLASS 1 | DISPUTED |
| ODV1-my2l4uu3-sziq4sc2 | 1 | CHALLENGER | C1 | CLASS 1 | DISPUTED |
| ODV1-my2l4uu3-sziq4sc2 | 2 | CHALLENGER | C1 | CLASS 1 | DISPUTED |
| ODV1-my2l4uu3-sziq4sc2 | 4 | DEFENDER | D4 | CLASS 1 | DISPUTED |
| ODV1-my2l4uu3-sziq4sc2 | 5 | DEFENDER | D3 | CLASS 3 | CORRECTED_BY_SIDE |
| ODV1-my2l4uu3-sziq4sc2 | 6 | CHALLENGER | C2 | CLASS 1 | CORRECTED_BY_SIDE |
| ODV1-my2qhgb4-rw2al1ab | 1 | DEFENDER | none | CLASS 1 | DISPUTED |
| ODV1-my2qhgb4-rw2al1ab | 2 | DEFENDER | none | CLASS 1 | DISPUTED |
| ODV1-my2qhgb4-rw2al1ab | 3 | DEFENDER | D2 | CLASS 3 | DISPUTED |
| ODV1-my2qhgb4-rw2al1ab | 4 | DEFENDER | D1 | CLASS 1 | DISPUTED |
| ODV1-my2qhgb4-rw2al1ab | 5 | CHALLENGER | C1 | CLASS 1 | DISPUTED |
| ODV1-my2qhgb4-rw2al1ab | 7 | CHALLENGER | C1 | CLASS 1 | DISPUTED |
| ODV1-my2qhgb4-rw2al1ab | 8 | CHALLENGER | C5 | CLASS 1 | NOT_SHOWN |
| ODV1-my3dwmzj-ffcirydb | 1 | CHALLENGER | C3 | CLASS 3 | CORRECTED_BY_SIDE |
| ODV1-my3dwmzj-ffcirydb | 2 | CHALLENGER | C2 | CLASS 1 | CORRECTED_BY_SIDE |
| ODV1-my3dwmzj-ffcirydb | 3 | CHALLENGER | C2 | CLASS 1 | DISPUTED |
