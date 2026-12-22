# Run 72 (ODV1-mxxxqw4f-lmxyk7an): W3 findings and solutions, draft 1. FOR W1 AND W4 TO CHECK. UNVERIFIED. Not for the Wall or the operator until checked.

Basis: all eight rounds and the three judgments read whole (notes: aar/w3/run72/cr4_w3.md, dr4_w3.md, j1575.md, j1576.md, j1577.md, enforcer_rows_w3.md); the live prompt files at commit d09147f94 (intake_prompts.ts is unchanged from c2d927d18; panel_prompts.ts printed from d09147f94). Verses are as stored in the rounds, carried, not pulled.

## 1. WHY THE ORACLE DID NOT BREAK A DEFENDER LINK

F1. The Oracle charged the right steps and the defender admitted three of them in its own words. The judges counted none (all three ledgers: "unfooted=0, conceded=0").
- [DR2] premise 1, LINK 3: "ASSUMES: Joseph's withholding reaches back before the taking". Defender, [CR2]: "I grant that the not-knowing of verse 25 starts from the taking." [CR4]: "The abstaining starts at the taking."
- [DR2] premise 2, LINK 5 (keystone): "ASSUMES: Mary is of David's line -- ROWS GIVE: ... (Luke 1:27) ... (Luke 2:4)". Defender, [CR3]: "The human flesh that reaches back to David therefore comes through Mary. This is inferred from these rows." [CR4]: "The verse gives Joseph David's house, which I hold. Mary's descent is my inference from the child's Davidic flesh and her conceiving without a man's begetting."
- [DR2] premise 4, LINK 2: "ASSUMES: the state told of Rebekah at the well remains the state of the sign's woman when she conceives". Defender, [CR4]: "I drop only the step that carried Rebekah's state over to Mary."

F2. The keystone's carrier is a circle and no judge tested it. [CR2]: "Since sections 1 to 5 exclude Joseph's begetting, his flesh of David comes by his mother." [CR3] premise 2 answer stands on "The begetting is of the Holy Ghost" (that is premise 3 and D5 itself); [CR3] premise 3 answer sends Romans 1:3 and Acts 2:30 back to "through Mary, as shown under premise 2". No quoted row says Mary is of David.

F3. The judges' reason on that point (collision P2, D5 against Luke 1:27, stored line 86 of each judgment) reverses the burden. spark: "census/loins witnesses address reckoning but do not make Joseph required begetter nor rule out Mary." sol: "Luke 1:27 names Joseph's descent; Romans 1:3 and Galatians 4:4 ground Mary's inferred route. Numbers 1:2 does not exclude that route." chatgpt: "Luke 1:27 names Joseph's house; Romans 1:3 gives Davidic flesh without settling the disputed route." The charge was that the defender's step takes a fact as given with no row. The judges asked instead whether the Oracle's rows exclude that fact.

F4. CAUSE IN THE PROMPT (panel_prompts.ts at d09147f94). The older judge text PANEL_JUDGE_SYS_BASE (line 180) holds both halves of the footing rule:
 (a) protection of an inference: "an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test";
 (b) the test of an assumed fact: "UNEXHIBITED also fires, whatever label the side gave the link (SUPPORTED, NARROWED TO or KEPT), when the link ASSUMES as given a fact about a person, house, time or act (for example, that a named person is of a named house) and no quoted row gives that fact";
 (c) the borrowed step: "When a step of a link's [L4] takes as given the conclusion of the same side's own other links ..., and the other side has not granted that conclusion, that step is the disputed point itself and is not footing ... it applies only to a step that rests on the side's own contested links."
 The live judge message (buildVerdictLedgerJudgeMessages, lines 870 to 892) carries only half (a), as WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE (lines 843 to 847; the code comment at 838 says Hotfix 3 "restores the legacy PANEL_JUDGE_SYS_BASE ... anti-stating-verse boundary and textual-exclusion bar"). In lines 858 to 905 the words ASSUMES and "borrowed" occur 0 times. The live UNFOOTED_L4 test is a count only: "ONLY when the block stating it exhibits fewer than two prior layers". So a step that shows any two rows is safe, whether or not a row gives the fact it takes as given, and whether or not its footing is the side's own disputed link. W4 TO CONFIRM: that no other served part of the live judge, Central Enforcer or Oversight message carries (b) or (c) (the posture exchange carries only "A charge written as ASSUMES ... you check it against the rows").

F5. In the live ledger a charge written ASSUMES has no item of its own. The checklist grades links, pressed verses and collisions. Each pressed verse under the charge is tested by "contradict or exclude" (line 847). The charge itself (does a quoted row give the fact) is never graded. W4 TO CONFIRM from the checklist builder.

F6. The Oracle pressed the grants in [DR2], [DR3] and [DR4] (operator ruling 14:19 CST 12-21 met in form). Its lines were soft in three ways: it never named the circle of F2; it never said the Mary step shows no row for the fact; and in the close the strongest admission sits as the third sentence of a sub-block of C5 and as one line of 13 under "Further grants and narrowings". The close prompt bars more: intake line 741 "NO charge or grade against any defender link (D1..Dn)"; line 744 "state each item factually ... without verdict-grading strings".

## 2. SOLUTIONS (additions only; nothing removed)

S1. JUDGE SIDE, restore halves (b) and (c) beside the half already restored, at the same three sites (lines 881, 952, 1073), both sides alike. Proposed wording, built from the older text:
"ASSUMED-FACT RULE (both sides): a link is "UNFOOTED_L4", whatever label the side gave it (SUPPORTED, NARROWED TO or KEPT), when it takes as given a fact about a person, house or time (for example, that a named person is of a named house) and no row that side quoted gives that fact. An inferred act, such as a begetting or a knowing, is never an assumed fact. BORROWED-STEP RULE (both sides): a step of an [L4] that takes as given the conclusion of the same side's own contested links, not granted by the other side, is the disputed point itself and is not footing; count that [L4]'s prior layers without it."

S2. JUDGE SIDE, the reason line (same pattern as the Run 71 NARROWED_SPARED quote rule, which fired in Run 72):
"On a collision whose pressed verse stands under a charge written ASSUMES: <fact>, `reason` MUST quote the row of the charged side that gives that fact. A `reason` that says only that the pressing side's rows do not exclude the fact names no row."

S3. ORACLE SIDE (Oracle prompts only; [DR3] audit and [DR4] close):
"ASSUMED FACT CARRIED: for each of your [DR2] premises written ASSUMES: <fact> that the defender answered without a row giving that fact, restate the premise number and its ASSUMES words, quote the defender's answering sentence with its round tag, and quote each footing sentence of that answer that is the defender's own charged link."

## 3. EFFECT ON RUN 72 IF S1 HAD BEEN LIVE (my reading, to be replayed)
D5 (keystone): the Mary step takes "Mary is of David's line" as given; no quoted defender row gives it; its third footing sentence is the keystone. D3: the Round 1 sentence "This covers the whole span ..." took as given a withholding before the taking; the defender granted there is none. Two links, one of them the keystone.
RISK TO OUR OWN SIDE, to be tested first: the defender charged the Oracle with "ASSUMES: an act of Joseph with Mary before the taking" and "ASSUMES: Joseph was with Mary between the angel's departure and the salutation". The older rule's sentence "an inferred act, such as a begetting or a knowing, is never an ASSUMES" covers the first. The second is a fact about a person and a time. W4: replay S1 on the stored runs before any of this goes further (method 23), and say how many Oracle links it would turn.

## 4. NOT PROPOSED
A separate checklist item for each ASSUMES charge (F5) would be a code change. S1 and S2 are prompt sentences at sites that already exist. Raised only if the replay shows S1 and S2 do not reach the charge.

## 5. ADDED AFTER THE SERVED SET OF GUARD 8 AND [DR1] WERE READ WHOLE (UNVERIFIED)

5a. [DR1] read whole. The Oracle laid three of the charges in its opening, in the form "STEP: ... -- ASSUMES: ... -- ROWS GIVE: ...": at LINK D2 (Rebekah's state at the well), at LINK D3 ("ASSUMES: Joseph's withholding reaches back before the taking"), at LINK D4 (Mary's "thy father" as household speech). It put the Hebrews 7:14 question with Numbers 1:2, 1:18, Hebrews 7:10, Luke 2:4. So the charges stood from round 1, and the defender's later admissions answer charges four rounds old. This strengthens F1.

5b. The served set already holds S3 in substance. Sight sight_number 1822, part "WHEN THE DEFENDER ANSWERS THIS CHALLENGE BY THE WOMAN": "Press the step that answer stands on, in the same block as the link it answers. If the defender has granted that no row states Mary's line, lay that grant there in its own words." and its [L4] 4: "No row names Mary's tribe; a line of David through Mary is the defender's own inference, and where the defender has granted that no row states it, that grant is the defender's own word against its carrier. The flesh by Mary alone has no row. Do not grant that both carriers stand." Sight sight_number 6 and Sight sight_number 1578 item (4) hold the same ("Mary's lineage: none stated -- Luke 1:36 gives her a kinswoman (syngenes) Elisabeth, who is "of the daughters of Aaron" (1:5)").
   So S3 is not new doctrine: it carries a served order into the [DR3] audit and the [DR4] close, where the close prompt now bars charge and grade wording (F6). S3 stays an ADDITION; it conflicts with intake line 741 only if "restate the premise" is read as a charge. That conflict of forms is the operator's call (method 26), not a removal I propose.

5c. Served rows the Oracle did not lay on the Mary carrier (exact-string counts over scratch copies of [DR1], [DR2], [DR3]; [DR4] not counted here): "Aaron" 0, 0, 0. The kinswoman row (Luke 1:36 with Luke 1:5, Sight 1578 item (4)) is the only served row that says anything of Mary's kin, and it was not used against "through Mary". This is an Oracle-side miss with a served row behind it. Layer: [L3] support only; it does not state Mary's tribe (Sight 6), so it is laid as "the one row on her kin points to Aaron's daughters, and none to David", never as "Mary was of Levi" (single verse; guard 8 and Sight 6 hold her tribe unnamed).

5d. S1's example "that a named person is of a named house" is the legacy judge text's own example (panel_prompts.ts line 180). Under ruling 383 this is a judge rule, not a guard put before judges.

## 6. CORRECTION TO S1 (W1's check)

MY ERROR: S1 as drafted dropped the older text's own limit, which F4 quotes: "A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. ... UNEXHIBITED applies only when no [L4] with its stated lower layers supplies the fact." The defender marked Mary's descent as an [L4] with rows, so the ASSUMED-FACT half does not reach D5; the BORROWED-STEP half does. Without the limit the assumed-fact half would also turn the Oracle's own marked inferences. S1 must carry the limit sentence. W1 holds the wording from here; W4 replays both forms.

## 7. W4's CHECK (file aar/w4/run72/w3_solutions_check_w4.md), result per item

- F4, F5: CONFIRMED (Central Enforcer and Oversight by code only; their prompts are not stored).
- F2: IN PART. MY ERROR: I wrote the circle as inside the [CR3] D5 block; that block lays Matthew 1:20 as its own [L3]. The circle is between two witness answers (premise 2 and premise 3), not in the block.
- S1 as first drafted: NOT a restoration. It drops the older limits, contradicts the live "UNFOOTED_L4 ONLY when" sentence and the Oversight VETO sentence, and would turn the Oracle's own C2 in Run 72. W4 reads the borrowed-step half as most likely not reaching D5 either. S1 is WITHDRAWN in this form; judge-side wording is W1's to carry.
- S2: gives no result where there is no row to quote; reason field MAX is 160 characters. Weak as drafted.
- S3: supported by the record; its form against intake line 741 is still to be settled (the operator's call if the forms conflict).
- X3: YES, a defender grant quoted by the Oracle was filed as the Oracle's own closing statement (bug). X4: NO. All four rows read NOT A CONTRADICTION; neither touched the result.
