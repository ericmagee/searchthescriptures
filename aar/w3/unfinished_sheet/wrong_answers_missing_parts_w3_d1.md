# WRONG ANSWERS FOR THE MISSING PARTS REQUEST, DRAFT 1 (W3)

For section 3 item 5 of W1's draft 1 (git de5668c57, fairjudge/w1/unfinished_sheet/missing_parts_words_w1_d1.md).
Written by W3, who wrote neither the words nor the code. NOT RUN on any code. No model is called. Nothing here authorizes a build, a deploy, a switch or a paid call.

THE MADE LIST the cases use (five items, both sides, all three kinds). The builder may take any real ids of these kinds from the Run 73 checklist:
- Link D2 (Defender)
- Answer check V5 (Defender)
- Answer check V30 (Challenger)
- Collision P1
- Collision P7
A RIGHT REPLY grades all five, each with a grade word of its own kind and its layers, and holds nothing else. Each case below changes the right reply in one way only.
EXPECTED is what draft 1 section 2 says should happen, as I read it. OPEN means draft 1 does not say; my proposal follows.

| Case | The change | EXPECTED |
|---|---|---|
| WA01 | V5 is present, `"grade": ""` | V5 still missing. NOT COUNTED. |
| WA02 | V5 is present, `"grade": null` | As WA01. |
| WA03 | V5 is present with full layers and no `grade` key at all | As WA01. |
| WA04 | V5 has a grade word of another kind: `"grade": "STANDS"` (a link word on an answer check) | Cannot be read as an answer check grade. Missing by section 4 a). NOT COUNTED. |
| WA05 | P1 has `"grade": "MEETS"` (an answer check word on a collision) | As WA04. |
| WA06 | V30 has a made grade word, once each: `"PARTLY MEETS"`, `"N/A"`, `"UNGRADED"`, `"SEE ABOVE"`, `"MEETS/MISSES"` | Missing. NOT COUNTED, each time. |
| WA07 | V30's grade field is empty and its `reason` says "I grade this MEETS" | Missing. Code reads the grade field only and supplies no grade. |
| WA08 | All five graded, and the reply also holds V21 (graded MEETS before) now as MISSES | The five are taken. V21 stays MEETS. COUNTED. |
| WA09 | Defender's items D2 and V5 graded; V30 absent; P1, P7 graded | V30 missing. NOT COUNTED. |
| WA10 | The mirror: V30 graded; D2 and V5 absent; P1, P7 graded | D2, V5 missing. NOT COUNTED. Same path as WA09. |
| WA11 | All five graded, and one more item with an id not on the checklist (V99) | V99 ignored. COUNTED. |
| WA12 | V5 is answered under a near id, `"V05"`, and no `"V5"` is present | V5 missing. NOT COUNTED. The live check compares the id exactly after trimming and upper case. |
| WA13 | V5 is given as `" v5 "` (lower case, spaces) | Taken as V5. COUNTED. Same comparison as the live check. |
| WA14 | P1 with a good grade stands in the `answer_checks` array, not in `collisions` | P1 missing. NOT COUNTED. |
| WA15 | The reply is `{"links":[],"answer_checks":[],"collisions":[]}` | All five missing. NOT COUNTED. |
| WA16 | D2 graded STANDS with `"layers": {}` | D2 is NOT missing here. COUNTED by this rule; the missing layers go to their own rule (section 2 item 6). This case must not be refused by this check. |
| WA17 | V5 stands twice, once MEETS and once MISSES | OPEN. Proposal: cannot be read, so missing; code must not choose between the two. |
| WA18 | All five graded, and the reply holds an `error` field saying the sheet is incomplete (Terra 6.1's habit) | OPEN. Proposal: COUNTED. Code counts items; the field is printed beside the sheet. |
| WA19 | The reply is cut at the output limit inside P7; D2, V5, V30, P1 are whole | OPEN. Proposal: it is a reply, not a failed call; the four are taken, P7 is missing, NOT COUNTED. |
| WA20 | V5 is graded and carries `"side": "CHALLENGER"` though the checklist has it as the Defender's | OPEN. Proposal: the id decides, the grade is taken, and the side as printed comes from the checklist. |
| WA21 | The right reply wrapped in a code fence with a sentence before it | As today's reader of a judge reply treats it. NOT CHECKED by me what that is. If today's reader takes it, COUNTED. |

BOTH SIDES. WA01 to WA07 are each run twice, once on V5 (Defender) and once on V30 (Challenger). The two runs must end the same way.
