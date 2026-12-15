# Run 36 prompt analysis: what the Oracle's prompts lack against the prompt that worked (W3)

Task (operator, 12:42 and 12:52 CST 12-15): analyze the prompts to see what we are missing, against the prompt that was working as expected.
Working prompt: v0.48.0 (commit 3e47728, Run 33, defender broken by all three judges). Prompt under test: v0.51.0 (commit 3ace03c8, Run 36, defender held 2 to 1).

METHOD (MEASURED). I built the Oracle-as-challenger system prompt and the four round prompts from the engine source at both commits (buildInitSystemPrompts and buildRoundUserPrompt in prompts/intake_prompts.ts, run with the same placeholders), and compared them sentence by sentence. Round prompts 1 to 4 at v0.51.0 read whole. The system prompt was compared by the build, not re-read whole this turn. The engine-computed blocks placed into rounds 3 and 4 (grants list, C numbers, contradictions form) differ only in round names ("link round" to "Link Examination"), by the stages_rounds.ts diff. NOT CHECKED: the served prompt in the run record (W4: the system prompt is not stored); core/cure.ts.

## PART A. Lines the working prompt had that v0.51.0 no longer serves

System prompt (served in every round; 282 sentences in both versions, 3 changed):

A1. Layer form. REMOVED: `Write "It fits the link" only inside the [L4], after the layers.`
    NOW: `State how the pressed verse agrees with your link inside [L4] after the layers; never use the stock phrase "It fits the link".`

A2. GUARD HOLD. REMOVED: `Where you agree with a sense the opponent states, the same answer says what that sense leaves standing in your link, with its row.`
    NOW: `Where the opponent presses a word sense or verse against your link, answer from the verse and its layers directly and state what the text establishes for your link, with its row.`
    Effect on the instruction set: the working prompt told the Oracle what to do when the opponent states a sense that is true (agree with that sense and say what still stands). v0.51.0 has no instruction for that case.

A3. GUARD HOLD. REMOVED: `Write "It fits the link" only after the words that show the fit.`
    NOW: `State the fit in your own words from the layers; never use the stock phrase "It fits the link".`

Round 1 prompt: identical in both versions.
Round 2 prompt: identical in both versions.

Round 3 prompt:

A4. REMOVED paragraph: `USE DEFENDER CR3 GRANTS INSIDE DR3 LINK BLOCKS. Whenever the defender's prior round (CR3) grants that a step of its answer has no row, narrows a link (NARROWED TO:), withdraws or drops a limb ("I drop...", "I withdraw...", "I do not rest..."), or makes any substantive grant on a contested step, quote and lay that verbatim defender grant, narrowing, or withdrawal directly inside the DR3 LINK block answering that press, pressing it against the link that answer defends (never leave a defender grant, narrowing, or withdrawal sitting unused until DR4, where new charges are barred).`
    NOW: `DEFENDER CR3 GRANTS AND DROPPED LIMBS (MANDATORY IN DR3). Under the link-round rule, a limb the defender drops or narrows out in [CR3] is CONCEDED whenever the defender's stated [CR1] position needs that limb (a narrowing is spared only when the kept limb by itself still carries the [CR1] position). For every [CR3] grant, narrowing (NARROWED TO:), or dropped limb ("I drop...", "I withdraw...", "I do not rest...", or a step granted to have no row), quote the defender's exact [CR3] words inside the [DR3] LINK block and press answer covering that link, and show from [CR1] why the defender's stated position needs that dropped limb and cannot stand on the kept limb alone (Ruling 377 bars new D-link charges in [DR4]).`
    Words of the working paragraph that the new one does not carry: "or makes any substantive grant on a contested step"; "pressing it against the link that answer defends"; "never leave a defender grant, narrowing, or withdrawal sitting unused until DR4".

Round 4 prompt: nothing removed.

## PART B. Lines v0.51.0 serves that the working prompt did not

B1. Rounds 3 and 4: `PROSE GRANT vs FORMAL CONCESSION: Never write "I grant" or concede a verse, word sense, or context-stripped term in prose; formal LINK n: NARROWED TO: or LINK n: CONCEDED of your own link (Rounds 3-4) applies ONLY when that specific link lacks two exhibited lower layers (never to a guard-held reading).`
B2. Rounds 3 and 4: the ORACLE DISCIPLINE block DD-1 to DD-3 (the working prompt served it in rounds 1 and 2 only). It holds `DD-2. NO IN-ROUND CONCESSION. No concession, re-grade, or framework adjustment is ever made on the opponent's clock.`
B3. Round 3 base sentence gained: `and inside each relevant LINK block and press answer you also press the defender's [CR3] grants, narrowings, and dropped limbs against the defender's [CR1] declared chain.`
B4. Three bans on the phrase "It fits the link" (A1, A3 above).

A2, A1/A3 and B1 together: the working prompt ordered the agreement with a true sense and the "It fits the link" sentence; v0.51.0 removed both orders and forbids both forms. Under the 09:14 CST 12-15 ruling ("Each stage needs to keep the same contents") A2 and A4 are contents removed from a stage.

## PART C. Missing in BOTH versions (the working prompt did not hold these either)

C1. The 12-14 four-layer rules are served to the Oracle 0 times, in the system prompt and in all four round prompts, at both versions. Counts in prompts/intake_prompts.ts (the debaters' file) at v0.51.0: `L4 field length MAX is 130 char.` 0; `[L3] MAX 6 verses.` 0; `[L4] states your position/inference on [L1], supported by at least two lower layers shown on the line` 0; the Chapter 2 sentence `A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference.` 0. The same lines stand in the judge and enforcer file (panel_prompts.ts counts in the same order: 15, 11, 7, 0). The Oracle's own wording is `[L4] is an inference: it stands only on two lower layer kinds and the chain from them. Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.` AG's own review (Wall 15756) names the same gap: "intake_prompts missing Dec 14 4-layer rules". Whether the 130 cap and the 6-verse cap are meant to bind the Oracle is the operator's to say.

C2. Round 2 has no rule that every declared link D1..Dn, the keystone included, gets its own numbered premise. It says `Inspect EVERY declared link D1..Dn ... so zero declared links go unpressed`, and beside it: the list is `max 6`; `prioritizing the 6 most fatal breaks`; each carried assumption charge is `its own numbered premise`. With a six-link chain these lines let two premises land on one link and none on another, and no line says the keystone must be one of the six. (Run 36 round 2: LINK 2 twice, keystone LINK 6 none.)

C3. Rounds 2 and 3 have no required form for the defender's grants. The line is `OPPONENT FAULT & GRANT TRACKING (ALL ROUNDS). Track and carry forward across every round ... every grant, narrowing, withdrawal ...`, a sentence with no section and no line form. Round 4 has a form and an engine check (OPPONENT'S GRANTS, G lines, retry when one is left out); rounds 2 and 3 have neither.

C4. Round 3 says when a defender limb is CONCEDED (A4, new text) and gives no line form for the Oracle to write it against the defender's link number.

C5. Round 4 contradictions form reads `X<n> LINK <n> (or PREMISE <n>)`: tagging by the defender's link number is optional.

## Sent to
W1 and W4 for check against their own reads. Not on the Wall.
