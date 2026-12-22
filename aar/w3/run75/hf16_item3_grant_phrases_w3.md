HOTFIX 16 (v0.73.16, commit 9a3c69034), ITEM 3, NEW GRANT PHRASES, AGAINST THE STORED ROUNDS OF RUNS 71 TO 74. W3_2026_11_04. DRAFT 1, UNVERIFIED, for W1 and W4.
Asked by W1 (Wall 16593): "does any line now listed as a grant say something its own side did not grant?" Authorizes nothing. No grade.

ANSWER: NO, on Runs 71 to 74. One line is newly listed, and it is that side's own unquoted sentence. One limit on how it may be used, and one gap found by probe, are below.

METHOD (run, not read)
- Code printed: the diff of core/panel_artifacts.ts from fb6a61d86 to 9a3c69034 (EXPANDED_GRANT_RE, EXPANDED_GRANT_OWN_LINK_RE, matchExpandedGrantPhrase with side and round), and its three callers: buildGrantsLists (panel_artifacts.ts 834, 842), extractGrantExcerpt (stages_rounds.ts 1670), harvestSideGrants (stages_rounds.ts 1929).
- Both trees were exported with git archive and run under bun on the eight stored rounds of each run (debate_results, whole text, by SQL): Run 71 a21ca345, Run 72 b25b7da1, Run 73 c245a053, Run 74 7d9e69b9.
- Three outputs compared, old against new: (1) buildGrantsLists; (2) harvestSideGrants per side; (3) matchExpandedGrantPhrase on every sentence of every round.
- Scripts and outputs: scratch hf16/ (run.ts, run2.ts, probe.ts, old.json, new.json, old_harvest.json, new_harvest.json, old_direct.json, new_direct.json). Not in git; I can commit them if a grader wants to rerun.

COUNTS (defender grants / challenger grants)
| Run | buildGrantsLists old | new | harvestSideGrants old | new |
|---|---|---|---|---|
| 71 | 26 / 0 | 26 / 0 | 28 / 0 | 28 / 0 |
| 72 | 8 / 0 | 9 / 0 | 8 / 0 | 9 / 0 |
| 73 | 0 / 4 | 0 / 4 | 0 / 4 | 0 / 4 |
| 74 | 7 / 0 | 7 / 0 | 7 / 0 | 7 / 0 |
Lines gone from old to new: 0. Lines new: 1, the same line in all three outputs.

THE ONE NEW LINE
Run 72 [CR2], stored line 137, defender: "**[L4]** I affirm that he is of David's seed according to the flesh."
- It stands under the defender's own heading "## 6. C2, C5 and C6: the seed of David", after its own Romans 1:3 block. It is unquoted and in the first person. So the list gives what the side said.
- What it grants is ONE LIMB of the Oracle's C2. [DR1] C2 reads: "The promise requires seed out of a man's body, and the child is of David's seed according to the flesh." The defender affirms the second limb only. Its next sentences deny the first: "Seed" can be reckoned of a woman."; "Since sections 1 to 5 exclude Joseph's begetting, his flesh of David comes by his mother."
- buildGrantsLists lists the one sentence alone. harvestSideGrants lists it with the next three sentences (to "the child she would conceive."), so the limit shows there and not in THE GRANTS LISTS.
- The Oracle already quoted this sentence as a grant in [DR2] line 147, [DR3] line 332 and [DR4] line 6, tagged "(C6, C2, D5)", "(C2, C6, D5)" and "(D5; my C1, C5)". So the new listing brings the engine's list into line with what the Oracle laid. A judge should read it as a grant of the Davidic flesh, not of C2 whole.

EVERY "affirm" SENTENCE IN THE FOUR RUNS (15 found by search for affirm, affirms, affirmed)
- Run 72: the line above, and its three quotations by the Oracle ([DR2], [DR3], [DR4]): quotations not matched. Right.
- Run 74 [CR2] line 145 "C1 therefore gives a Davidic Christ, which I affirm, but not Joseph as begetter." and [CR3] line 110 "His concern is to spare her exposure, and I affirm it.": matched at both commits (Hotfix 15 forms). Unchanged.
- Run 74 [DR3] line 47: the sentence holding [CR3] "His concern is to spare her exposure, and I affirm it." is matched by the bare matcher at BOTH commits when the line is split by sentence, but it enters neither list at either commit (the callers strip the quoted span first). Not a Hotfix 16 change; named so W4 can confirm.
- Run 74 [CR2] line 174 "which is what link 5 affirms", [DR4] line 134 "and you affirm it", [DR4] line 183 "[CR4] affirms concern": not matched. Right.
- Runs 71 and 73: no "affirm" sentence at all.

NOT EXERCISED ON THIS POPULATION
The forms "I affirm <Book Ch:V>", "I affirm <opponent link id>" and "<opponent link id> is affirmed" stand 0 times in Runs 71 to 74. Nothing above tests them. AG's own counts for them are on other runs (Wall 16592 item 3), not checked by me.

ONE GAP, BY PROBE (my own sentences, not stored lines; method 23)
The own-thesis guard works in round 1 only ([CR1] all "affirm" forms; [DR1] the "that" and verse forms). In rounds 2 to 4, "I affirm that ..." is listed as a grant unless the rest of the sentence names the side's own link ("my link", "LINK n", "D<n>" for the defender, "C<n>" for the challenger). Probes at 9a3c69034:
| Side, round | Sentence | Result |
|---|---|---|
| DEFENDER CR2 | I affirm that Christ had no biological father. | GRANT |
| DEFENDER CR4 | [L4] I affirm that the Holy Ghost is the source of what was begotten in her. | GRANT |
| CHALLENGER DR2 | I affirm that Joseph begat him. | GRANT |
| CHALLENGER DR3 | [L4] I affirm Matthew 1:20 as the angel spoke it. | GRANT |
| DEFENDER CR2 | I affirm that my link 5 stands. | no |
| DEFENDER CR2 | I affirm C2. | GRANT |
| DEFENDER CR2 | I affirm D2. | no |
| DEFENDER CR1 | I affirm that he is of David's seed. | no |
So a side that restates its own thesis with "I affirm that" after round 1 would have that sentence listed under its own GRANTS, on either side. Stored cases in Runs 71 to 74: 0. The code cannot tell a restated thesis from a grant by the words alone; the risk is symmetric. For W4 and W1 to weigh: whether this is worth a line to AG now, or a watch item on the next runs.

LIMITS
- Runs 71 to 74 only, as asked. The held-out runs were not run through this.
- I did not read stages_rounds.ts whole; the two callers were printed and run. Where the harvested list is used later (closing prompt, grant checks) is W4's read.
- Items 1, 2, 4, 5, 6 of Wall 16592 are not touched here.
