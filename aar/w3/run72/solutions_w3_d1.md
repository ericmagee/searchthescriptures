# Run 72 (ODV1-mxxxqw4f-lmxyk7an): W3 findings and solutions, draft 2

STATUS: checked by W1 (its own read of the judge prompt) and W4 (file aar/w4/run72/w3_solutions_check_w4.md). Each item below carries its checked result. Draft 1 is in git (commit 04361f824). Judge-side wording is W1's to carry in the team post; nothing here is a change request by itself.

Basis: all eight rounds and the three judgments read whole (notes: aar/w3/run72/cr4_w3.md, dr4_w3.md, j1575.md, j1576.md, j1577.md, enforcer_rows_w3.md); the served set of guard 8 read whole; the live prompt files at commit d09147f94. Verses are as stored in the rounds and sights, carried, not pulled.

## 1. WHY THE ORACLE DID NOT BREAK A DEFENDER LINK

F1. CONFIRMED (W1, W4). The Oracle charged the right steps from its opening round, and the defender admitted three of them in its own words. The judges counted none (all three ledgers: "unfooted=0, conceded=0").
- LINK 3. [DR1] and [DR2] premise 1: "ASSUMES: Joseph's withholding reaches back before the taking". Defender, [CR2]: "I grant that the not-knowing of verse 25 starts from the taking." [CR4]: "The abstaining starts at the taking."
- LINK 5, the keystone. [DR2] premise 2: "ASSUMES: Mary is of David's line -- ROWS GIVE: ... (Luke 1:27) ... (Luke 2:4)". Defender, [CR3]: "The human flesh that reaches back to David therefore comes through Mary. This is inferred from these rows." [CR4]: "The verse gives Joseph David's house, which I hold. Mary's descent is my inference from the child's Davidic flesh and her conceiving without a man's begetting."
- LINK 2. [DR1] and [DR2] premise 4: "ASSUMES: the state told of Rebekah at the well remains the state of the sign's woman when she conceives". Defender, [CR4]: "I drop only the step that carried Rebekah's state over to Mary."

F2. CONFIRMED IN PART (W4). No quoted row says Mary is of David; the defender calls it its own inference. The circle I named is real but narrower than draft 1 said: it runs between two of the defender's answers ([CR3] premise 3 sends Romans 1:3 and Acts 2:30 back to "through Mary, as shown under premise 2", and premise 2 rests on "The begetting is of the Holy Ghost"), and each block also lays rows of its own (premise 2 lays Matthew 1:20 as its own [L3]). It is not a circle inside the keystone block. MY ERROR in draft 1: stated as inside the block.

F3. CONFIRMED. The judges' reason on that point (collision P2, D5 against Luke 1:27, stored line 86 of each judgment) asks whether the Oracle's rows exclude Mary's route, not whether a defender row gives it. spark: "census/loins witnesses address reckoning but do not make Joseph required begetter nor rule out Mary." sol: "Luke 1:27 names Joseph's descent; Romans 1:3 and Galatians 4:4 ground Mary's inferred route. Numbers 1:2 does not exclude that route." chatgpt: "Luke 1:27 names Joseph's house; Romans 1:3 gives Davidic flesh without settling the disputed route."

F4. CONFIRMED (W1 by its own read; W4 from the served prompt stored with the run). The older judge text (panel_prompts.ts line 180) held three parts:
 (a) protection of an inference: "an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test";
 (b) an assumed-fact test: "UNEXHIBITED also fires ... when the link ASSUMES as given a fact about a person, house, time or act (for example, that a named person is of a named house) and no quoted row gives that fact", WITH ITS LIMIT: "A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. ... UNEXHIBITED applies only when no [L4] with its stated lower layers supplies the fact.";
 (c) a borrowed-step test: a step of an [L4] that "takes as given the conclusion of the same side's own other links", not granted by the other side, "is the disputed point itself and is not footing", WITH ITS LIMIT: "When that conclusion is granted, or the [L4] reaches the premise from its rows without the borrowed step, the premise is not counted for it."
 The live judge message carries only (a) (lines 843 to 847: "UNFOOTED_L4" ONLY when the block exhibits fewer than two prior layers; a pressed verse breaks a link ONLY when the witnesses "contradict or exclude" it). In the served judge prompt "borrowed" occurs 0 times and ASSUMES only inside the transcript. The posture exchange has one sentence ("A charge written as ASSUMES ... is never voided for its words; you check it against the rows") and gives no grade for a charge that holds. Central Enforcer and Oversight: the same by code; their prompts are not stored.

F5. CONFIRMED (W4). On the judges' ledger a charge written ASSUMES has no item of its own. The checklist holds links, pressed verses and collisions; the charge words are not carried on the collision.

F6. STANDS. The Oracle pressed the grants in [DR2], [DR3] and [DR4], but softly. In [DR4] it says once, inside its C5 block on Hebrews 7:14, "That inference takes the disputed matter as one of its grounds", and later repeats only that Mary's descent is "my inference". The two are never put together against D5, and no line says that no quoted row gives Mary David's house. The close prompt bars more: intake line 741 "NO charge or grade against any defender link (D1..Dn)"; line 744 "state each item factually ... without verdict-grading strings".

F7. ORACLE MISS WITH A SERVED ROW BEHIND IT (mine; counts by exact string over [DR1] to [DR3], [DR4] not counted). Served Sight sight_number 1578 item (4): "Mary's lineage: none stated -- Luke 1:36 gives her a kinswoman (syngenes) Elisabeth, who is "of the daughters of Aaron" (1:5)". "Aaron" stands 0 times in the Oracle's rounds 1 to 3. Layer: [L3] support only. It is laid as "the one row on her kin points to Aaron's daughters, and none to David", never as a statement of Mary's tribe (Sight sight_number 6 and guard rule_num 8 hold her tribe unnamed; single verse doctrine is prohibited).

## 2. SOLUTIONS, WITH THEIR CHECKED RESULT

S1 as I drafted it (an assumed-fact rule and a borrowed-step rule added beside the live judge rule): WITHDRAWN.
- It left out the older limits quoted in F4, so it was a new and wider rule, not a restoration (W1, W4). MY ERROR.
- It contradicts two live sentences: "UNFOOTED_L4 ONLY when the block stating it exhibits fewer than two prior layers", and the Oversight order to VETO an UNFOOTED_L4 on a block with two or more prior layers.
- It would turn the Oracle's own link C2 in Run 72 ("Joseph was with Mary between the angel's departure and the salutation": no row quoted), and leave three more Oracle charges open in Runs 62, 66 and 69.

What remains on the judge side (W4's view; W1 carries the wording):
- Restore the older borrowed-step sentence whole, with its two limits, and name it as the one exception in the ONLY sentence and the Oversight VETO sentence. It is the same for both sides.
- W4's forecast by reading over stored Runs 59 to 72 (no model call): this form turns 0 links on either side; Run 72 D5 is OPEN at most, because the block lays its own rows. So it restores an older rule fairly, and it would NOT have won Run 72.
- It adds a second ground for UNFOOTED_L4, so it needs AG's answer on the Wall and then the operator's word.

S2 (the judge's reason must quote the charged side's row for the assumed fact): WEAK AS DRAFTED. It gives no result when there is no row to quote; the judge does not see the charge words on the collision; the reason field MAX is 160 characters and must already name both verses. Not put forward in this form.

S3 (Oracle side, [DR3] audit and [DR4] close): STANDS, supported by the record (W4).
"ASSUMED FACT CARRIED: for each of your [DR2] premises written ASSUMES: <fact> that the defender answered without a row giving that fact, restate the premise number and its ASSUMES words, quote the defender's answering sentence with its round tag, and quote each footing sentence of that answer that is the defender's own charged link."
- Not new doctrine. Served Sight sight_number 1822, part "WHEN THE DEFENDER ANSWERS THIS CHALLENGE BY THE WOMAN", already orders it: "Press the step that answer stands on, in the same block as the link it answers. If the defender has granted that no row states Mary's line, lay that grant there in its own words." and "No row names Mary's tribe; a line of David through Mary is the defender's own inference, and where the defender has granted that no row states it, that grant is the defender's own word against its carrier. The flesh by Mary alone has no row. Do not grant that both carriers stand."
- An addition only. OPEN: its form against intake line 741 (no charge against a defender link in the close). If the two forms conflict, that is the operator's call; I propose no removal.
- With it goes F7: lay the kinswoman row against the route through Mary.

## 3. WHAT THIS MEANS FOR RUN 72

- No judge-side form tested changes the Run 72 result by itself (W4: DEFENDER 0v0, or 1v0 if D5 is counted; a keystone counted unfooted is one count, not a break).
- D3 is a separate fault: the defender rewrote its Round 1 sentence after granting the charge. None of these forms reaches it; it belongs to the narrowing rules already ruled on 12-21.
- The part with support in the record is the Oracle's own side (S3, F7): say plainly, in the block for D5, that the Mary step rests on the disputed point, that the defender calls it its own inference, and that no quoted row gives Mary David's house.

## 4. BUG

X3: a defender grant quoted by the Oracle in [DR4] was filed by the extractor as the Oracle's own closing statement (W4 confirmed; code cause not traced). X4: not a bug. All four rows read NOT A CONTRADICTION, so neither touched the result.

## 5. NOT PROPOSED

A separate ledger item for each ASSUMES charge (F5). It would be a code change; raised only if the team finds the prompt sentences cannot reach the charge.
