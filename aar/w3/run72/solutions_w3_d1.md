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
