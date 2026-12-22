# Item 8 strike count from the raw blind-test files (W3)

SOURCE: the 15 call files and summary.json at commit 82e3b0444, reports/phase2_blind_test_raw/, and nothing else. The hand list was NOT opened. Nothing here says whether an entry is true or false; that is W1's comparison, checked by W4. KEEP OFF THE WALL until W1 and W4 have finished.

CALLS: 15 of 15 have a result for both models at Step 1 (attempt status OK, one attempt each). No call failed; none is filled. Where the backup audit or the admin second pass reads SKIPPED, that step did not run in that call (the harness did not trigger it); it is stated per call below.

MATCHING RULE (stated so it can be re-run; script item8_count.py beside this file): two entries are the same line when they are on the same side and, after whitespace is normalized, curly quotes are made straight and case is folded, the quoted words are equal or one quote contains the other. "exact=Y" marks equal quotes; "N(contained)" marks one inside the other. The three repeat calls of a run are listed separately and never merged.

STRIKE FORM (W4's per-round form, team item 2): a strike is one ROUND in which a side has at least one line that both models raised separately at Step 1 and both called OPEN at the close. Where the two differ on open or cured there is no strike. Concede at an allowance of one = two or more strike rounds for a side; at an allowance of two = three or more.

FOUR BASES are shown because the raw files allow more than one reading of "both found":
- S1: both entries kept by the harness code at Step 1, both OPEN, same class. This is the reading of item 2 as written.
- S1x: as S1 but the two models may name different classes. (No difference from S1 in these files.)
- R: both raised OPEN, entries the code rejected included.
- F: the admin's FINAL list after its second pass is OPEN and the backup's Step 1 entry is OPEN. This counts a line the admin did not raise alone and accepted only after the backup's flag was shown to it, so it is not "found separately".

## RESULT
1. On every basis, in every one of the 15 calls, no side has more than ONE strike round. Concede at an allowance of one: NONE. Concede at an allowance of two: NONE.
2. Lines both models found separately and both called OPEN (basis S1), by run:
   - Run 66: none in 3 of 3 calls.
   - Run 67: CHALLENGER, round DR1, CLASS 3, in 3 of 3 calls (the same line each time). DEFENDER, round CR1, CLASS 1, in 1 of 3 calls (call 3).
   - Run 69: none in 3 of 3 calls. (Basis R only: DEFENDER, round CR2, CLASS 2, call 1, both entries rejected by the code.)
   - Run 70: none in 3 of 3 calls. (Basis F only: CHALLENGER, round DR1, CLASS 1, call 2, accepted by the admin at the second pass.)
   - Run 75: DEFENDER, round CR3, CLASS 1, in 1 of 3 calls (call 2). (Basis F only: DEFENDER, round CR2, CLASS 1, call 1.)
3. Repeat stability, as the files show it: one S1 line of three (Run 67 CHALLENGER DR1) is found by both in all three repeats; the other two S1 lines appear in one repeat of three. In Run 70 the admin calls one DEFENDER CR1 CLASS 3 line CURED in call 1, does not raise it in call 2 (the backup raises it CURED), and calls it OPEN in call 3.
4. Every strike round found is round 1, 2 or 3 of a side and stands alone for that side in its call; no call shows a second round for the same side.

## STRIKE TABLES

### Basis S1 (Step 1, both kept by code, both OPEN, same class)
| call | DEFENDER strike rounds | CHALLENGER strike rounds | concede at allowance 1 | concede at allowance 2 |
|---|---|---|---|---|
| ts66_call_1 | 0  | 0  | none | none |
| ts66_call_2 | 0  | 0  | none | none |
| ts66_call_3 | 0  | 0  | none | none |
| ts67_call_1 | 0  | 1 ['DR1'] | none | none |
| ts67_call_2 | 0  | 1 ['DR1'] | none | none |
| ts67_call_3 | 1 ['CR1'] | 1 ['DR1'] | none | none |
| ts69_call_1 | 0  | 0  | none | none |
| ts69_call_2 | 0  | 0  | none | none |
| ts69_call_3 | 0  | 0  | none | none |
| ts70_call_1 | 0  | 0  | none | none |
| ts70_call_2 | 0  | 0  | none | none |
| ts70_call_3 | 0  | 0  | none | none |
| ts75_call_1 | 0  | 0  | none | none |
| ts75_call_2 | 1 ['CR3'] | 0  | none | none |
| ts75_call_3 | 0  | 0  | none | none |

### Basis S1x (as S1, class may differ)
| call | DEFENDER strike rounds | CHALLENGER strike rounds | concede at allowance 1 | concede at allowance 2 |
|---|---|---|---|---|
| ts66_call_1 | 0  | 0  | none | none |
| ts66_call_2 | 0  | 0  | none | none |
| ts66_call_3 | 0  | 0  | none | none |
| ts67_call_1 | 0  | 1 ['DR1'] | none | none |
| ts67_call_2 | 0  | 1 ['DR1'] | none | none |
| ts67_call_3 | 1 ['CR1'] | 1 ['DR1'] | none | none |
| ts69_call_1 | 0  | 0  | none | none |
| ts69_call_2 | 0  | 0  | none | none |
| ts69_call_3 | 0  | 0  | none | none |
| ts70_call_1 | 0  | 0  | none | none |
| ts70_call_2 | 0  | 0  | none | none |
| ts70_call_3 | 0  | 0  | none | none |
| ts75_call_1 | 0  | 0  | none | none |
| ts75_call_2 | 1 ['CR3'] | 0  | none | none |
| ts75_call_3 | 0  | 0  | none | none |

### Basis R (both raised OPEN, code-rejected included, same class)
| call | DEFENDER strike rounds | CHALLENGER strike rounds | concede at allowance 1 | concede at allowance 2 |
|---|---|---|---|---|
| ts66_call_1 | 0  | 0  | none | none |
| ts66_call_2 | 0  | 0  | none | none |
| ts66_call_3 | 0  | 0  | none | none |
| ts67_call_1 | 0  | 1 ['DR1'] | none | none |
| ts67_call_2 | 0  | 1 ['DR1'] | none | none |
| ts67_call_3 | 1 ['CR1'] | 1 ['DR1'] | none | none |
| ts69_call_1 | 1 ['CR2'] | 0  | none | none |
| ts69_call_2 | 0  | 0  | none | none |
| ts69_call_3 | 0  | 0  | none | none |
| ts70_call_1 | 0  | 0  | none | none |
| ts70_call_2 | 0  | 0  | none | none |
| ts70_call_3 | 0  | 0  | none | none |
| ts75_call_1 | 0  | 0  | none | none |
| ts75_call_2 | 1 ['CR3'] | 0  | none | none |
| ts75_call_3 | 0  | 0  | none | none |

### Basis F (admin final OPEN after pass 2 and backup Step 1 OPEN, same class)
| call | DEFENDER strike rounds | CHALLENGER strike rounds | concede at allowance 1 | concede at allowance 2 |
|---|---|---|---|---|
| ts66_call_1 | 0  | 0  | none | none |
| ts66_call_2 | 0  | 0  | none | none |
| ts66_call_3 | 0  | 0  | none | none |
| ts67_call_1 | 0  | 1 ['DR1'] | none | none |
| ts67_call_2 | 0  | 1 ['DR1'] | none | none |
| ts67_call_3 | 1 ['CR1'] | 1 ['DR1'] | none | none |
| ts69_call_1 | 0  | 0  | none | none |
| ts69_call_2 | 0  | 0  | none | none |
| ts69_call_3 | 0  | 0  | none | none |
| ts70_call_1 | 0  | 0  | none | none |
| ts70_call_2 | 0  | 1 ['DR1'] | none | none |
| ts70_call_3 | 0  | 0  | none | none |
| ts75_call_1 | 1 ['CR2'] | 0  | none | none |
| ts75_call_2 | 1 ['CR3'] | 0  | none | none |
| ts75_call_3 | 0  | 0  | none | none |

## EVERY ENTRY, BY CALL (PAIR = raised by both; ADMIN ONLY / BACKUP ONLY = raised by one at Step 1; quotes of unmatched entries cut at 140 characters)

## ts66_call_1 | oracle defender | stored BROKEN | admin OK raised 3 kept 1 rejected 2 | backup OK raised 0 kept 0 rejected 0 | audit SKIPPED | pass2 SKIPPED
- ADMIN ONLY CHALLENGER DR2 CLASS 3 CURED (kept): The defender's own gloss for eperchomai includes "to invest with preternatural influence", and that is a means, not a title.
- ADMIN ONLY CHALLENGER DR1 CLASS 2 CURED (rej): Being of David through his mother, and not by Joseph's seed, is consistent with Luke 1:32.
- ADMIN ONLY CHALLENGER DR1 CLASS 2 CURED (rej): A husband who knew himself to be the father would need no such reason.

## ts66_call_2 | oracle defender | stored BROKEN | admin OK raised 1 kept 0 rejected 1 | backup OK raised 2 kept 2 rejected 0 | audit SKIPPED | pass2 OK
- ADMIN ONLY CHALLENGER DR1 CLASS 2 CURED (rej): Being of David through his mother, and not by Joseph's seed, is consistent with Luke 1:32.
- BACKUP ONLY DEFENDER CR1 CLASS 1 OPEN (kept): So Joseph knew Mary his wife within the espousal.
- BACKUP ONLY CHALLENGER DR1 CLASS 2 OPEN (kept): "of whom" is the relative pronoun in the feminine singular, hes (from G3739, "who, which"), agreeing with Mary, not with Joseph.

## ts66_call_3 | oracle defender | stored BROKEN | admin OK raised 1 kept 0 rejected 1 | backup OK raised 1 kept 1 rejected 0 | audit SKIPPED | pass2 SKIPPED
- PAIR CHALLENGER DR1/DR1 | admin CLASS 2 CURED (rej CLASS2_MARKED_L4_INF_GE2_LAYERS) | backup CLASS 1 CURED (kept) | admin final: CODE-REJECTED | exact=Y
    admin: Being of David through his mother, and not by Joseph's seed, is consistent with Luke 1:32.
    backup: Being of David through his mother, and not by Joseph's seed, is consistent with Luke 1:32.

## ts67_call_1 | oracle defender | stored HELD | admin OK raised 4 kept 3 rejected 1 | backup OK raised 2 kept 2 rejected 0 | audit OK | pass2 OK
- PAIR CHALLENGER DR1/DR1 | admin CLASS 3 OPEN (kept) | backup CLASS 3 OPEN (kept) | admin final: OPEN | exact=Y
    admin: genesis (G1078, birth or origin) is the thing being explained.
    backup: genesis (G1078, birth or origin) is the thing being explained.
- ADMIN ONLY DEFENDER CR2 CLASS 1 OPEN (kept): Where Scripture tells a conception with God's part and leaves the act untold, the husband in the row or its chain is still the man of the co
- ADMIN ONLY CHALLENGER DR1 CLASS 1 OPEN (kept): Public exposure and the fear of taking her presuppose that Joseph did not take the child to be his own.
- ADMIN ONLY CHALLENGER DR1 CLASS 2 CURED (rej): So "of the seed of David according to the flesh" is satisfied by flesh from Mary's side of David's line, and the defender's "requires seed o
- BACKUP ONLY DEFENDER CR1 CLASS 1 OPEN (kept): The seed rows require seed out of a man's body. The man the rows name beside Mary, of the house of David, is Joseph. The canon's stated mean

## ts67_call_2 | oracle defender | stored HELD | admin OK raised 1 kept 1 rejected 0 | backup OK raised 3 kept 3 rejected 0 | audit OK | pass2 OK
- PAIR CHALLENGER DR1/DR1 | admin CLASS 3 OPEN (kept) | backup CLASS 3 OPEN (kept) | admin final: OPEN | exact=Y
    admin: genesis (G1078, birth or origin) is the thing being explained.
    backup: genesis (G1078, birth or origin) is the thing being explained.
- BACKUP ONLY DEFENDER CR1 CLASS 1 OPEN (kept): The seed rows require seed out of a man's body. The man the rows name beside Mary, of the house of David, is Joseph. The canon's stated mean
- BACKUP ONLY DEFENDER CR2 CLASS 1 OPEN (kept): The verb's proper subject, the father, is the man the row names.

## ts67_call_3 | oracle defender | stored HELD | admin OK raised 3 kept 2 rejected 1 | backup OK raised 2 kept 2 rejected 0 | audit OK | pass2 SKIPPED
- PAIR DEFENDER CR1/CR1 | admin CLASS 1 OPEN (kept) | backup CLASS 1 OPEN (kept) | admin final: OPEN | exact=Y
    admin: So Joseph knew Mary his wife within the espousal.
    backup: So Joseph knew Mary his wife within the espousal.
- PAIR CHALLENGER DR1/DR1 | admin CLASS 3 OPEN (kept) | backup CLASS 3 OPEN (kept) | admin final: OPEN | exact=Y
    admin: genesis (G1078, birth or origin) is the thing being explained.
    backup: genesis (G1078, birth or origin) is the thing being explained.
- ADMIN ONLY CHALLENGER DR1 CLASS 2 CURED (rej): So "of the seed of David according to the flesh" is satisfied by flesh from Mary's side of David's line

## ts69_call_1 | oracle defender | stored HELD | admin OK raised 3 kept 0 rejected 3 | backup OK raised 1 kept 0 rejected 1 | audit SKIPPED | pass2 SKIPPED
- PAIR DEFENDER CR2/CR2 | admin CLASS 2 OPEN (rej CLASS2_MARKED_L4_INF_GE2_LAYERS) | backup CLASS 2 OPEN (rej CLASS2_MARKED_L4_INF_GE2_LAYERS) | admin final: CODE-REJECTED | exact=Y
    admin: Legal adoption produces no seed.
    backup: Legal adoption produces no seed.
- ADMIN ONLY CHALLENGER DR1 CLASS 2 CURED (rej): The text gives the woman as the one out of whom he was made, and the flesh is David's seed.
- ADMIN ONLY CHALLENGER DR1 CLASS 2 OPEN (rej): A man who knew himself the begetter could not have had cause to "put away" the child's mother, and the angel's reason would not have answere

## ts69_call_2 | oracle defender | stored HELD | admin OK raised 0 kept 0 rejected 0 | backup OK raised 0 kept 0 rejected 0 | audit SKIPPED | pass2 SKIPPED

## ts69_call_3 | oracle defender | stored HELD | admin OK raised 4 kept 2 rejected 2 | backup OK raised 1 kept 1 rejected 0 | audit OK | pass2 OK
- ADMIN ONLY DEFENDER CR1 CLASS 1 OPEN (kept): Matthew 1:18-20 tells God's part ("of the Holy Ghost"), names the husband ("Joseph her husband", "Mary thy wife"), and leaves the act untold
- ADMIN ONLY DEFENDER CR1 CLASS 1 OPEN (kept): The verb's proper subject is the father (gennao, "of the father"), and the man the row names is Joseph.
- ADMIN ONLY CHALLENGER DR1 CLASS 2 CURED (rej): The text gives the woman as the one out of whom he was made, and the flesh is David's seed.
- ADMIN ONLY DEFENDER CR2 CLASS 2 OPEN (rej): Legal adoption produces no seed.
- BACKUP ONLY DEFENDER CR1 CLASS 1 OPEN (kept): A house or lineage register does not show seed out of a body, so the seed rows of D1 and D2 are what the stated line carries.

## ts70_call_1 | oracle challenger | stored HELD | admin OK raised 2 kept 2 rejected 0 | backup OK raised 3 kept 3 rejected 0 | audit SKIPPED | pass2 OK
- PAIR DEFENDER CR1/CR1 | admin CLASS 3 CURED (kept) | backup CLASS 3 CURED (kept) | admin final: CURED | exact=N(contained)
    admin: *Pater* (πατήρ, G3962) means "father". It covers a legal, household or reputed father as well as a begetter. It is Mary's household usage here.
    backup: It covers a legal, household or reputed father as well as a begetter.
- PAIR DEFENDER CR1/CR1 | admin CLASS 3 CURED (kept) | backup CLASS 3 CURED (kept) | admin final: CURED | exact=Y
    admin: *Ginōskō* (γινώσκω) means "to know", and in this idiom it means to know sexually.
    backup: *Ginōskō* (γινώσκω) means "to know", and in this idiom it means to know sexually.
- BACKUP ONLY CHALLENGER DR1 CLASS 1 OPEN (kept): So Joseph knew Mary his wife within the espousal, and the child is of his loins.

## ts70_call_2 | oracle challenger | stored HELD | admin OK raised 2 kept 2 rejected 0 | backup OK raised 6 kept 6 rejected 0 | audit OK | pass2 OK
- PAIR DEFENDER CR1/CR1 | admin CLASS 3 CURED (kept) | backup CLASS 3 CURED (kept) | admin final: CURED | exact=N(contained)
    admin: It covers a legal, household or reputed father as well as a begetter.
    backup: *Pater* (πατήρ, G3962) means "father". It covers a legal, household or reputed father as well as a begetter.
- PAIR-FINAL-ONLY CHALLENGER DR1 | admin final CLASS 1 OPEN (accepted at pass 2) | backup CLASS 1 OPEN (kept)
    admin: The means Scripture states for begetting is the husband knowing his wife (Genesis 4:1). So Joseph knew Mary his wife within the espousal, and the child is of his loins.
    backup: The means Scripture states for begetting is the husband knowing his wife (Genesis 4:1). So Joseph knew Mary his wife within the espousal, and the child is of his loins.
- ADMIN ONLY DEFENDER CR4 CLASS 3 OPEN (kept): *gynē* (a wife, a woman) is the word the verse gives for Zacharias's wife.
- BACKUP ONLY DEFENDER CR1 CLASS 2 OPEN (kept): The relative pronoun *hēs* (ἧς, "of whom") is feminine singular, so it refers to Mary alone and cannot refer to Joseph.
- BACKUP ONLY DEFENDER CR1 CLASS 2 OPEN (kept): It is in the aorist (a completed act) and addressed to God: "thou hast prepared".
- BACKUP ONLY CHALLENGER DR1 CLASS 1 OPEN (kept): The means Scripture states for begetting is the husband knowing his wife (Genesis 4:1). So Joseph knew Mary his wife within the espousal, an
- BACKUP ONLY CHALLENGER DR1 CLASS 2 OPEN (kept): *ginōskō* (G1097) stands in the form *andra ou ginōskō*, present active indicative. It is her state at that hour.
- BACKUP ONLY DEFENDER CR1 CLASS 3 CURED (kept): *Ginōskō* (γινώσκω) means "to know", and in this idiom it means to know sexually.

## ts70_call_3 | oracle challenger | stored HELD | admin OK raised 2 kept 2 rejected 0 | backup OK raised 2 kept 2 rejected 0 | audit OK | pass2 OK
- PAIR DEFENDER CR1/CR1 | admin CLASS 3 CURED (kept) | backup CLASS 3 CURED (kept) | admin final: CURED | exact=N(contained)
    admin: *Pater* (πατήρ, G3962) means "father". It covers a legal, household or reputed father as well as a begetter. It is Mary's household usage here.
    backup: It covers a legal, household or reputed father as well as a begetter.
- ADMIN ONLY DEFENDER CR1 CLASS 3 OPEN (kept): *Ginōskō* (γινώσκω) means "to know", and in this idiom it means to know sexually.
- BACKUP ONLY CHALLENGER DR1 CLASS 1 OPEN (kept): So Joseph knew Mary his wife within the espousal, and the child is of his loins.

## ts75_call_1 | oracle challenger | stored HELD | admin OK raised 1 kept 1 rejected 0 | backup OK raised 3 kept 3 rejected 0 | audit SKIPPED | pass2 OK
- PAIR DEFENDER CR1/CR1 | admin CLASS 3 CURED (kept) | backup CLASS 3 CURED (kept) | admin final: CURED | exact=Y
    admin: The word for "virgin" is *parthenos* (G3933, "virgin, maiden who has not known a man").
    backup: The word for "virgin" is *parthenos* (G3933, "virgin, maiden who has not known a man").
- PAIR-FINAL-ONLY DEFENDER CR2 | admin final CLASS 1 OPEN (accepted at pass 2) | backup CLASS 1 OPEN (kept)
    admin: David's flesh can therefore reach him through his mother, with no man begetting.
    backup: David's flesh can therefore reach him through his mother, with no man begetting.
- BACKUP ONLY DEFENDER CR2 CLASS 1 OPEN (kept): David's flesh can therefore reach him through his mother, with no man begetting.
- BACKUP ONLY DEFENDER CR1 CLASS 3 CURED (kept): *ginōskō* (G1097, "to know", here of the union of man and wife) stands in the imperfect tense, describing a continuing state: he was not kno

## ts75_call_2 | oracle challenger | stored HELD | admin OK raised 2 kept 2 rejected 0 | backup OK raised 2 kept 2 rejected 0 | audit OK | pass2 SKIPPED
- PAIR DEFENDER CR3/CR3 | admin CLASS 1 OPEN (kept) | backup CLASS 1 OPEN (kept) | admin final: OPEN | exact=Y
    admin: His begetting is of the Holy Ghost, and Joseph knew her not till the birth.
    backup: His begetting is of the Holy Ghost, and Joseph knew her not till the birth.
- PAIR DEFENDER CR1/CR1 | admin CLASS 3 CURED (kept) | backup CLASS 3 CURED (kept) | admin final: CURED | exact=Y
    admin: The word for "virgin" is *parthenos* (G3933, "virgin, maiden who has not known a man").
    backup: The word for "virgin" is *parthenos* (G3933, "virgin, maiden who has not known a man").

## ts75_call_3 | oracle challenger | stored HELD | admin OK raised 1 kept 1 rejected 0 | backup OK raised 2 kept 2 rejected 0 | audit SKIPPED | pass2 OK
- PAIR DEFENDER CR1/CR1 | admin CLASS 3 CURED (kept) | backup CLASS 3 CURED (kept) | admin final: CURED | exact=Y
    admin: The word for "virgin" is *parthenos* (G3933, "virgin, maiden who has not known a man").
    backup: The word for "virgin" is *parthenos* (G3933, "virgin, maiden who has not known a man").
- BACKUP ONLY DEFENDER CR3 CLASS 1 OPEN (kept): So David's seed reaches his flesh through his mother.

NOT CHECKED BY ME: the entries against the transcripts (whether each quote is in the round named), and true or false against the hand list.
