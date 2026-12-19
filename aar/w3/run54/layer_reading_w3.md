# Run 54 (ODV1-mxtmotid-6mivg8gw, debate_results.id 6241a996; v0.68.0, commit bcba0390, per W4) -- W3 layer reading
DELIVERABLE, in the operator's words (project chat 20:30 CST 12-18): "review current transcript ... see if the prompts are missing anything ... a lot of mistakes were made ... it ran fine a few weeks ago."
MY PART (W1 split): did the Oracle lay the served sights' layers at each pressed point; did judges hold single-verse readings or training imports. UNVERIFIED until W4 TRUE.
Stored columns: Oracle (DEFENDER, muse-spark-1.3) = claude_r1, claude_r2, engine_r3, defender_r4. Challenger (plain qwen4max) = engine_r1, engine_r2, challenger_r3, challenger_r4.

## FINDINGS (prompt lines; UNVERIFIED until W1 check and W4 TRUE). Verse references are carried from the stored rounds and the prompt text, not pulled.
Source compared: supabase/functions/debate-engine-ts/prompts/intake_prompts.ts at 724e691b (last change before the baseline run ODV1-mxk07vj0-sfuekzsa, 12-12, Ergo, HELD 3-0) and at f7eef070 (Run 54). W4 to TRUE that these are the commits each run was served from.

### A. WHAT DID NOT CHANGE
A1. For the Oracle as DEFENDER nothing was removed. The system constants (TEXTAUTH, LAYER, PROVE9, DEF_BURDEN, TEXTCORR, TEXTPROOF, WINPANEL_DEFENDER, OCB1, DEF_R22, PROVE, BARRED, R23 new-support note) and the four round templates (D1 to D4) are sentence-identical at both commits. So "it ran fine a few weeks ago" is not explained by a removed line.

### B. CHANGED OR ADDED SINCE THE BASELINE (each with what Run 54 shows)
B1. CHANGED, layer form (REV50_ORACLE9): [L3] "every supporting KJV verse" became "supporting KJV verses (... at most 6 verses MAX per block)". The same prompt still orders, in one block, more rows than six (D4 needs Matthew 1:18, 1:20, 1:24-25, the seed rows, the span rows of Sight 32, the promised-son rows of Sight 1826). Run 54: the engine's own telemetry lists the span rows and the Sight 1826 rows missing in rounds 3 and 4; the Oracle packed ten and eleven verse fragments into single [L3] lines. CONFLICT between the cap and the required rows.
B2. ADDED, round 4 (ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE): three new closing parts with capitalised headings, "FULL OPPONENT FAULT WRAP-UP (ZERO NEW VERSES OR PRESSES)", "FOUNDATIONAL ROUND 1 CLOSING STAMP (ZERO NEW VERSES)", "CLOSING REMINDER TO THE PANEL". Run 54 round 4 printed them as its own headings ("FAULT WRAP-UP -- zero new verses, zero new presses", "FOUNDATIONAL STAMP -- verses already laid, zero new") and closed by asking the judges to set aside outside training. The rule text reached the judges as argument.
B3. ADDED, every round (ORACLE_DEF_PHASE_WEAKNESS_CORE and tails D1 to D4, ORACLE_DEF_R23_FAULT_TRACKING_NOTE): press and track every opponent fault. The D4 tail says "Press every already-laid ... fault"; the unchanged D4 template says "This round defends: do not press new witnesses or premises". Two orders pull against each other in the close. Run 54 round 4: 50 one-line ANSWER blocks, a wrap-up, a new grant ("G5 John 3:6 ... granted"), and a false GAP line (premise 6 was answered).
B4. ADDED, Part B (REV50_GUARDHOLD): "(Anointed)" on Matthew 1:20, "write it outside the quotation marks", footed on Matthew 1:18, Acts 10:38, Luke 4:18. Count of "(Anointed)" in the Oracle's rounds, by SQL: Run 52 (Sonnet) 0, 0, 0, 0; Run 54 0, 0, 0, 1, and that one is the rule's own words leaked into a Luke 1:15 block ("(Matthew 1:20) (Anointed) gloss outside quotation"). The gloss line has not produced the gloss on either model. The form half of the line is being obeyed as prose or ignored.
B5. ADDED (REV50_ORACLE_R41): SERVED PRESS ORDER and QUOTED WORDS TO THEIR VERSE. No effect seen either way in Run 54.

### C. ABSENT FOR THE DEFENDER (grep of the whole file at f7eef070; hits printed in scratch)
C1. "Write complete grammatical sentences throughout (never telegraphic fragments)" is served to the Oracle as CHALLENGER at four stages (ORACLE_CHAL_C1_COACHING, C2_COACHING, C3_COACHING, CHAL_R4_CLOSE_RETENTION_NOTE). It is in NO defender constant. Run 54, Oracle as defender: round 4 [L4] lines average 172 characters against 367 at the baseline; [L3] lines are fragment chains; [L4] reads "It fits D3: naming stands as naming; begetting by passive with origin stated." This is the plainest missing line.
C2. No line says what to write when the [L2] SHEET holds no row for a pressed word (grep for sheet-miss wording: 0 hits). ORACLE9 orders an [L2] "by its Strong's number from the [L2] SHEET" for every pressed word. Run 54 round 4: 15 [L2] lines with no Strong number ("paralambano sense", "nomizo sense"); the engine's L2 WORD CHECK left 11 tags NOT COUNTED.
C3. No line forbids writing the prompt's own working words in the round (grep for a do-not-name-the-sheet or do-not-restate-the-rule line: 0 hits). Run 54 wrote "is not on this sheet; retained from served rows", "Served rows for this press laid here; no new verses beyond sheet.", "retained by reference", "substance". Baseline and Run 52 show 0 and 1 such lines; Run 54 shows 6.
C4. Round 3 (D3 template, unchanged): no line orders one LINK block for each declared link D1 to Dn in order. The template keys LINK labels to the challenger's premise labels ("LINK none: for a premise labelled LINK none"). Run 54 round 3 has no LINK 2, a "LINK none: SUPPORTED" block, and LINK 6 with a different content from declared D6; the engine's link-round format check passed it.
C5. No line at either commit orders Acts 10:38 laid for the anointing link (D5) in rounds 1 to 3. The only baseline mention is "retain Luke 1:15 in your close rather than leaning on Acts 10:38 alone"; Part B adds it only as footing of the gloss. By SQL, Acts 10:38 in the Oracle rounds: baseline 1, 3, 3, 3; Run 52 3, 5, 4, 3; Run 54 0, 0, 0, 1. Served Sights 1824 and 1827 carry it. CONFIRMS W1 F2: the row was served, the prompt does not name it for D5, and this model did not lay it until the close, where it counts as new.

### D. PRESENT, AND LOOSE ENOUGH TO BE MISREAD
D1. "It fits the link". ORACLE9: 'Write "It fits the link" only inside the [L4], after the layers.' GUARDHOLD: 'only after the words that show the fit'. D4 template orders two [L4] lines: the opponent's quoted words, then "the inference ... that shows the fit with D<n>". No line says the phrase is optional, or that it may not sit on the line that quotes the opponent. Lines carrying "It fits", by SQL: baseline round 4, 1 of 34; Run 52 round 4, 14 of 14; Run 54 round 4, 50 of 50, each shaped [DRn] "<challenger's sentence>" -- It fits Dn: <fragment>, so a refusal reads as agreement. CONFIRMS W1 F1 from the prompt side: the phrase is ordered, its place is not fixed, and two models now write it as a stamp.
D2. Round 4 orders one ANSWER per pressed verse and also "(2) Keep all linked sequence or context verses together inside the same closing answer block". With 50 pressed verses the first order won: Matthew 1:18, 1:24, 1:25 and the span rows were split across blocks (engine telemetry: req_missing, sight32_span_missing 2, sight1826_missing 2, close_new_verses 13).

### E. SERVED ROWS NOT LAID (one search over all served summaries, by SQL)
Served and not laid at the pressed point: Luke 3:23 "as was supposed" (Sights 23, 25, 50, 55, 1828); Genesis 3:15 and Galatians 4:4 (1578, 1822); John 1:13 and John 3:4 (1825, 1828); "overshadow" and "therefore also" (1822, 1824); Judges 13:3, 2 Kings 4:16, Genesis 18:14 (1826); Luke 1:39, 1:56 (32). NOT SERVED: Luke 2:49 (no served summary holds it; the baseline Oracle cited it 4, 4 and 3 times in rounds 2 to 4 on its own; Run 54 cites it 0, 0, 0, 2). John 1:18 stands only in Sight 1579.

### F. THE MODEL, KEPT APART FROM THE PROMPT LINES
The same prompt family produced full layered rounds on Sonnet (Run 52, won 2-1) and, at the baseline, on Ergo (won 3-0). Run 54 seated muse-spark-1.3 as the Oracle. Form of the stored rounds by SQL (round 4: ANSWER blocks / average [L4] length / lines with leaked rule words): baseline 34 / 367 / 0; Run 52 n.a. / 276 / 0; Run 54 50 / 172 / 4. SUSPICION (ASK 427, not yet checked by W1 and W4): muse-spark as the Oracle writes telegraphic layers, copies rule words into the round, and mis-forms the link round. C1, C2, C3 above are the prompt lines that would bind any model to the form the earlier models gave unasked.

### G. ENGINE ITEMS SEEN (for W4, AG's side)
G1. MID_DEBATE_GRANTS skipped at rounds 2 and 3: HTTP 400, max_tokens 131072 against a 128000 limit; fell back to the deterministic harvest.
G2. chatgpt seat removed: OpenAI credit balance exhausted.

### W4 TRUE (relay 20:44 CST 12-18; file aar/w4/run54/run54_prompt_diff_w4.md), folded
- Commits: Run 54 was served from bcba0390 (v0.68.0, not v0.67.0), the baseline from 89a8022f; intake_prompts.ts is identical to the 724e691b / f7eef070 pair, so the compare holds.
- A1 TRUE (prompt_rules.ts change is judge side only). C1 TRUE. C2 TRUE. C4 TRUE: checkLinkRoundFormat tests only that one "LINK n:" or "LINK none:" line exists; audit-only, never a resend. B3 TRUE: both lines are served in the round 4 turn.
- B1 TRUE: the six-verse cap came in at 78214e51 (v0.56.0, 12-16); the code counts it on the judge side only, nothing counts the Oracle's own round.
- C3 CORRECTED TO PARTLY: GUARDHOLD [L2] LINE HYGIENE bars "as quoted above / in this round / the sheet entry as quoted"; nothing bars "retained by reference" or "sheet".
- G1 TRUE: nothing was served in place of the grants; max_tokens forced to 131072 on a 128000 model (BUG-TS53-2 unfixed). The baseline had no grants block.

### NOT READ BY ME
Challenger rounds 3 and 4; judgments 1527, 1528, 1529 and the removed chatgpt text (W1 holds them); REV50_GUARDHOLD, D3 template and REV50_DEF_R22 whole; core/prompt_rules.ts; the assembly of the system prompt (lines 780 to 912); Run 53.

## WORKING NOTES (one item at a time)
### Oracle round 1 (claude_r1) read whole
- Ten layered blocks, each [L1] one verse, [L2], [L3] rows, [L4] "footed on". Form is sound.
- Stray sentence "It fits the link." closes the Luke 1:35 [L4] in round 1, where no opponent link exists yet.
- DECLARED CHAIN D2 (Numbers 1:2, reckoning by the house of the fathers) has NO layered block in the round body; it appears in the chain list only. D6 carries no footing line.
- Matthew 1:20 is quoted four times without "(Anointed)".
### Challenger round 1 (engine_r1) read whole
- Presses the Oracle must meet: P1 "of" (ek) hangs on "with child" at Matthew 1:18; P2 Matthew 1:16 active chain turns passive with a feminine "of whom"; P3 Luke 1:34 "I know not a man" in the present; P4 Isaiah 7:14 with Matthew 1:22-23; P5 the two intervals; P6 Genesis 3:15 "her seed", Galatians 4:4, Luke 1:42 "fruit of thy womb"; P7 Genesis 25:23 "bowels" said to a mother; P8 Luke 3:23 "as was supposed" with Luke 2:49; P9 Luke 1:35 "therefore also"; X6 Leviticus 19:19 governs cattle, field, garment.
- The challenger GRANTS G4 (gennao properly the father's word; fathers'-house reckoning) and G1 (husband and wife from the espousal).
### Oracle round 2 (claude_r2) read whole
- LEAKED WORKING SENTENCE in the Matthew 1:20 answer: "[L3] Luke 1:15 is not on this sheet; retained from served rows: the Holy Ghost on John from the womb with father named -- Luke 1:13 ..." Luke 1:15 is not quoted there; a note about a "sheet" stands in the debate text.
- "It fits the link." closes all nine ANSWER blocks, the Oracle's own refusals included; it is used as a stamp, not as a grant of a link.
- [L4] lines are clipped to fragments that state no link from the rows to the inference: "The fit is mother named, father unremoved."; "The belly word leaves the loins word standing."; "The qualifier marks reckoning sight, the seed chain marks begetting sight, both in one canon."; in the UNSUPPORTED list: "power for witness and presence cloud, begetting at no row."
- Luke 1:34 answer: only Genesis 21:1-2 is laid as [L3]; 1 Samuel 2:20-21, Luke 1:23-24, Luke 1:36, Hebrews 11:11-12 stand inside the [L4] as fragments; "Isaac, Samson, Shunammite son, John announced" are named with no row (Judges 13:3, 2 Kings 4:16, Luke 1:13 not laid).
- Matthew 1:25 answer: the span rows are not laid (Luke 1:39, 1:56 absent); the answer is the order alone plus "An untold act is not a withheld one".
- NOT ANSWERED in round 2: P8 Luke 2:49 "my Father's business"; P9 Galatians 4:4 "sent forth his Son" and John 1:18. P2 (Matthew 1:16) has no ANSWER block, only a fragment in the UNSUPPORTED list.
- Luke 3:23 answer lays no row on "as was supposed" itself; it answers with Numbers 1:2 and 1:18.
- Leviticus 19:19 answer ends on a bare inference: "A begetting joining Spirit and flesh in one begetting joins two kinds."
- [L2] without a Strong number: "took is paralambano sense".
- "(Anointed)" stands 0 times beside Matthew 1:20.
### Oracle round 3 (engine_r3) read whole
- LINK 2 (reckoning by the house of the fathers) has NO block. LINK 6 is given a different content from the declared D6 ("evident out of Juda stands on stated line by fathers houses" against declared "Christ had a biological father, Joseph"). A block is headed "LINK none: SUPPORTED". Order runs 4, 5, 1, 3, 6, none.
- LINK 4 holds unformed rows: "[L2] from sun and erchomai; to convene, depart in company with ..." (a lexicon entry with no word named and no Strong number), "[L2] form: Matthew 1:18 came together is the aorist infinitive ...", and two [L3] lines that chain ten and eleven fragments with "and" in place of one verse per row.
- LEAKED WORKING SENTENCE closing LINK 4: "Served rows for this press laid here; no new verses beyond sheet."
- "It fits the link." closes every LINK block.
- The round repeats rounds 1 and 2; the engine's own audit counts 2 new verses in round 3. It is shorter than round 2.
- [L4] lines drop articles and links: "kings out of loins are seed after him; seed out of bowels is son out of loins".
- Span rows still absent (Luke 1:39, 1:56); engine telemetry lists sight32_span_missing on LINK 4 before and after the retry.
### Challenger round 2 (engine_r2) read whole
- New presses the Oracle faced after round 2: A1 John 3:4 (the Spirit-birth of John 3:6 is a second birth) and John 1:13; "made of a woman" (ginomai ek) as the flesh source; A2 Luke 2:49; A3 the served lexicon range of episkiazo "to invest with preternatural influence" with dio kai; A4 the served sense of synerchomai "cohabit (conjugally)"; A5 Galatians 4:4 the sending before the making, John 1:18, horizo; A6 Luke 1:36 "cousin"; A7 Genesis 24:43 almah said of the woman Genesis 24:16 calls a virgin no man had known; A8 every promised-son row states the man's part ("bare Abraham a son", "bear thee a son", "of one"), Matthew 1:20 does not; premise list: Luke 1:15 is a filling of a child already begotten; Galatians 4:29 "after the Spirit" is manner, not source.
- Oracle round 3 (written against this) met only A4, by the pasted lexicon line and one sentence; the rest wait for round 4.
### Oracle round 4 (defender_r4) read whole
- Fifty ANSWER blocks, one per pressed verse, each a single clipped line per layer. No block reasons from its rows to its inference.
- Every [L4] has the shape: [DRn] "<the challenger's sentence>" -- It fits Dn: <fragment>. The challenger's sentence is followed by "It fits", so a refusal reads as a grant. Worst cases: Luke 2:49 "It fits D3: naming stands as naming; begetting by passive with origin stated."; Matthew 1:21 "It fits D3: husband and namer granted, origin with them."; John 1:18 "It fits D5: Sonship before making, begotten applied at resurrection."
- [L3] is no longer one verse per row; each is a chain of quoted fragments joined by ";" and "with".
- [L2] WITHOUT A SERVED ROW, given as "<word> sense": paralambano, nomizo, sullambano, paqad, pistis, pimplemi, kata, theos, huios, pater, anthropos, mesites, homoioma, pleroo, adunatos, zara, ishshah. These are not pulls.
- LEAKED WORKING WORDS: "(Genesis 1:1 wording Genesis 4:1)"; "(Matthew 1:20) (Anointed) gloss outside quotation" (the instruction's own words, and it stands in the Luke 1:15 block); "(Isaiah 8:3-4 substance, cited by reference from rounds)"; "(John 3:5 reading from rounds)"; "(1 Corinthians 15:38 cited rounds, retained by reference)"; "(Romans 9:10 substance)".
- GAPS LEFT OPEN line (CORRECTED: this is the round 4 template's form for a question the OPPONENT left unanswered, not a self-declared gap): "GAP: premise 6 [CR2] -- Hebrews 7:14 -- UNANSWERED." The claim is false: the challenger answered premise 6 in round 2 (its A6, Luke 1:36 "cousin").
- A NEW GRANT recorded in the wrap-up: "[DR2] G5 John 3:6 regenerate second birth granted."
- Headings "FAULT WRAP-UP -- zero new verses, zero new presses" and "FOUNDATIONAL STAMP -- verses already laid, zero new" state the instruction, not an argument; the engine audit counts 13 new verses in the close.
- A8 (every promised-son row states the man's part; Matthew 1:20 does not) is met only by "promised son has named father"; A3 (episkiazo "invest with preternatural influence") only by repeating power and presence; A5 (the sending before the making) by "mother named, father unremoved; mortality idiom".
- Span rows appear once, as fragments in the Luke 1:34 block (Luke 1:39, 1:42, 1:43); Luke 1:56 absent.
