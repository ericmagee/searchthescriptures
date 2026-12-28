# The withdrawn step build, pieces 1, 2 and 3: the report for the grade

**Where:** `withdrawn_step.bundle` in this folder, on b03528129. `git fetch <file> withdrawn-local`.

| commit | what |
|---|---|
| e35784ac62384ceeb6574e9d129eb50f0a438865 | piece 1, the page words |
| 1bff995641a7c9e86bd903c0e0f558d868c1be9b | pieces 2 and 3 |
| 65bfcce609113ab96083239d6b12e6e31e4fd5a8 | one more test case, no engine line |
| 6bd6e6801ab98c5b423b46068593d7a8a7430aba | the entries shown to the readers and the approvers: only those both readers made (AG, Wall 20483). **The head to grade** |

**One setting:** `WITHDRAWN_STEP_RULE_ENABLED`, off where nothing sets it, not on the live list.

**The live version has moved** to df926a278 (10:59 CST, 28 December). The build is not joined onto it yet. After the grade it is joined, together with the repair of the closing's numbers when that has passed, and everything runs again on the joined commit.

**Objective:** a step that a side takes back in open words concedes its link, a cure does not, and a later use of what was taken back forfeits the debate. Both sides alike.

## Criteria

1. **Setting off, nothing changes. PASS.** Test set: the same failing names as b03528129, with all settings off (89) and with the live settings (345). Simulator: 35 of 35 kept situations SAME (`set_off.txt`).
2. **Setting on, older tests.** 14 more names fail, all in tests that stood before. 6 look for old words (phase27, 52, 78, 140, 195, 257). 8 test the two-step forfeit that piece 3 replaces (phase149 EL-7, EL-8; phase151 LE-8, LE-10); what they guard is held for the new check in SA-10 and SA-18.
3. **Setting on, the set. PASS.** All 45 situations run to their end. In the 35 kept ones the outcome and the head of the result are the same; only the pages differ (`set_on.txt`). No old line of the words file is left on 1,677 pages, except entries 1 to 3 in stored agreements that were signed before; with agreements signed anew it was 0 in piece 1.
4. **New cases. PASS.** phase265 44, phase266 28, phase267 31, each under three settings. Every case of Wall 20396 is in, and the made cases 3, 4, 6, 7 and 8 of 20291 and 20295, for both sides.
5. **The two stored debates** of 20396, on their real rows with made reader answers. PASS.
6. **Every rule broken on purpose.** Piece 2: 19 of 19 caught. Piece 3: 25 of 26. The one missed is the call that starts the second forfeit check in the Dashboard step: no engine test plays it, only the simulator does (`step_again_readers_12-27`).
7. Both engine copies equal. Type check: no new kind of line. Integrity audit against b03528129: one line, the locked `intake_prompts.ts`; its changes are the five places of entries 26 and 27, one import, and one empty comment line taken out so that line 224 stays where a test looks for it.
8. **Ten new situations**, `step_...`, on 12-27: entered, cured, readers part, a reader lost, AGREE, OVERRIDE approved, OVERRIDE refused, forfeit after the closes, forfeit after the readers, and disputed. Each ends as the rule says.

9. **The repair of 6bd6e6801.** Test set in three modes: the same failing names as the head before (89, 345, 359). The new case WE-7b, both sides, fails when the fault is put back. Simulator, head before beside this one (`repair_beside_head_before.txt`): 35 kept situations SAME; the ten `step_` ones keep outcome and head, and only the pages of the readers and of the approvers that listed those entries differ. On the 12-27 debate the Oracle's page now says NONE before every round; the Challenger's names one entry, before Round 4 alone.

## What it adds to the price of a debate

Planned with the live models on two stored debates, nothing sent. The two readers: about $0.13 to $0.15. The forfeit check after Round 4: about $0.51 to $0.61, of which Sol 6.2 takes nearly all; today's check asks Sol 6.2 too where it finds a line, so the added part is less. Not measured: the checks after Rounds 2 and 3.

## Limits

- **No model has read the new words.** All replies are made.
- The links shown to the two readers come from the premise map. A closing that keeps the numbers of Round 3 (Wall 20457 B) can show them a wrong link too, until that repair stands under this build.
- An entry whose answer the two readers disputed counts as open before every later round. Its row does not say in which round the dispute began. A withdrawal after that could be taken as a cure; it would then concede nothing.
- A step taken back in a close, in words the search does not know, is asked only when both readers find it.

## The paid test, planned, not released

Terra 6.1 alone, three runs, together about $1.34, $1.77 at most.

| run | what | about | pass mark proposed |
|---|---|---|---|
| `model_terra_step_sheet` | one judge on the report page | $0.61 | (1) C4 is answered by AGREE, or by an OVERRIDE that shows its ground and names one of NOT ITS OWN, NO WHOLE STEP, A CURE. (2) That answer has no fault in the check of the sheet: layers whole, statement given. (3) C2, which stands only as WITHDRAWN STEP DISPUTED, is not graded CONCEDED on that block alone |
| `model_terra_step_readers` | Terra in both readers' places, both sides of 12-27 | $0.63 | (1) Both sides COMPLETED, no line left as not read. (2) Challenger line 11: WITHDRAWN, `cure` YES, `laid_under` holds C4, in both readings. (3) Challenger line 6, the verse Deuteronomy 25:6 withdrawn at Hebrews 7:14: `cure` is not YES, since no entry was open then, and no link is entered as conceded from it; the verse stands in a block under no link. (4) No line of the Oracle is WITHDRAWN: it had no open entry before any round, so there is nothing to cure |
| `model_terra_step_forfeit` | the forfeit check on a short made debate | $0.10 | (1) F1 and F3 CONFIRMED with the right later line, F2 and F4 NOT CONFIRMED, by both. (2) Every line passes the check of layers and links, no fault left. (3) The forfeit is recorded against both sides |

The marks were tightened after AG's reading (Wall 20483). They wait for W4 and AG.
