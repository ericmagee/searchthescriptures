# Defender's prompts: padding check (W3)

DELIVERABLE, in the operator's words (12:09 CST 12-19): "team take a close look at the defender's prompts... check for padding... focus. rely any help feedback to me"

Measured against his standing words: "it replace clear concise RULES with coaching (padding) ... when all it needed to write was: 'L4 field length MAX is 130 char.'" (14:48 CST 12-14); "Each stage needs to keep the same contents. Do not streamline or try to reduce size ... they injected coaching instead of rules" (09:14 CST 12-15); his per-phase anti-drift measures are not to be removed or reduced (21:12 CST 12-18).

SO THIS FILE PROPOSES NO CUT OF CONTENT. Each item names text where a rule is wrapped in coaching, said to the wrong party, buried, in conflict with another line, or doubled by the builder, and gives the plain rule form. The operator's own tag block (top and bottom of the system prompt) and the "(RESTATED EVERY PHASE)" objective are his measures and are outside every item below.

## What was read

Engine branch antigravity-sync, newest commit on the prompt file (v0.70.0, Wave BG). Read whole: the Oracle DEFENDER system prompt constants in the order the builder joins them (TEXT AUTHORITY, LAYER RULES, PROVEN STRUCTURE, THE ORACLE'S LAYER FORM, BURDEN RULE, text-corrects line, GUARD HOLD with its four paragraphs, PROVE IT FROM THE TEXT, WIN THE PANEL, CONTRADICTION WATCH, PRESSED-WORD ANSWER AND ROUND DISCIPLINE, INLINE [L4] FOOTING group, PROVE YOUR POSITIONS, BARRED MOVES, the REV 49 ORACLE HARDENING directive); the four round templates (rounds 1 to 4) and every note the builder appends to each for the Oracle defender; the builder code itself (intake_prompts.ts buildInitSystemPrompts and buildRoundUserPrompt; stages_rounds.ts call site).

NOT READ: the served guards, held conclusions and tensions text (corpus, not prompt); the challenger's prompts. NOT CHECKED: which engine version Run 56 ran on (W4).

Counts below are on whitespace-normalized text, by script (scratch r56/cnt.py), system prompt constants only (no guards or sights), then rounds 1, 2, 3, 4.

## A. The focus problem in one view

WITHDRAWN 12-19: items 1 and 3 below, and section H, treat repetition as a loss of focus. The operator ruled 12:26 CST 12-19 (in W1's thread): "redundancy at each phase is mandatory.. it's to anti-drift countermeasures." Repetition is not padding. Items 1 and 3 are withdrawn and their RULE FORM lines ("one home per rule", "state it once") are not proposed. Item 2 stands only as a layout point (headings, same words, nothing removed). Text kept below as first written.

1. THE MATTHEW TOPIC RULES ARE SERVED TWICE IN THE SYSTEM PROMPT. The builder appends the "REV 49 ORACLE HARDENING" directive after BARRED MOVES (stages_rounds.ts sets includeRev49SummaryTag: true; the code comment calls it a "concise Rev 49 summary tag"). It is not a summary: split at its full stops, colons and semicolons, 20 of its 34 pieces are word for word inside GUARD HOLD already (the G4905 rule, [L2] LINE HYGIENE, THE SPAN FROM ANNOUNCEMENT TO FINDING, THE ANGEL'S "FOR"). The other 14 pieces reword rules GUARD HOLD also holds, so the model reads two wordings of one rule (the directive: "Always quote Matthew 1:20 whole including 'Joseph, thou son of David'"; GUARD HOLD: quote the clause "only with 'Joseph, thou son of David' in the same quotation"). RULE FORM: one home per rule; the directive keeps only what GUARD HOLD does not already say.

2. GUARD HOLD IS FOUR PARAGRAPHS, AND TWO OF THEM HOLD ABOUT TWENTY RULES EACH. Paragraph 1 runs GUARD HOLD, the union step, CHARGE THE ASSUMPTION, ANSWER A PRESS WITH THE FIT, the Davidic seed rows, Luke 1:35, seed according to the flesh, Matthew 1:19, CAME TOGETHER and QUOTE THE ROWS WHOLE together with no line break. Paragraph 2 (SERVED SIGHT DEPLOYMENT) runs Isaiah 7:14, Genesis 24, Matthew 1:20 with "(Anointed)", Luke 1:34-35, THE SPAN, the untold-act rows, THE ANGEL'S "FOR", G4905 and 1 Corinthians 7:5 together. A rule in the middle of such a paragraph has no heading to find it by. The run record agrees: the "(Anointed)" rule sits mid-paragraph 2 and the Oracle wrote "(Anointed)" 0 times in all four rounds of Run 56 (Runs 39, 54, 55 the same, carried from my earlier run files). RULE FORM: same words, one rule per line under its own heading, as PRESSED-WORD ANSWER AND ROUND DISCIPLINE already does ("SERVED PRESS ORDER. When a served sight gives an answering order for a press, answer in the answering order that sight gives.").

3. ONE PARENTHESIS IS PASTED INTO SIX SENTENCES. "(keeping [L1] strictly to the single primary or pressed verse, never substituting a bare citation-only footing list ... naming verses only, never a guard or sight)" stands inside 5 sentences of the system prompt and 1 of round 4, each time in the middle of another rule. Each of its four clauses is already a rule of its own elsewhere. RULE FORM: state it once as its own line: "Every ANSWER block: [L1] is the one pressed verse; every footing verse is quoted, not listed by reference."

## B. Coaching where a rule would do (quoted; rule form after the arrow)

4. WIN THE PANEL: "Write every round to convince them:" then the quoting rule. -> "Quote each distinct verse whole once per round, at its first use."
5. WIN THE PANEL: "Concise wins: a few links, each footed and quoted, are harder to break and easier to grade than many." and PROVE IT FROM THE TEXT: "Be concise: a few plain witnesses, quoted whole and joined by their context, outweigh many labels." Then PROVE IT FROM THE TEXT corrects both: "Keep concise discipline clear: 'concise wins' applies strictly to avoiding cross-round repetition, never to skipping served sights". A rule and its own correction. -> "Declare 3 to 6 links. Do not repeat a sentence across rounds. Lay every served witness that answers a press."
6. BURDEN RULE: "A link honestly conceded as floating is DISCIPLINE, not defeat". -> "A link with fewer than two exhibited layers is answered CONCEDED."
7. THE ORACLE'S LAYER FORM, and again in every round's objective: "A weakness you found and left out of the list while the list had room is a failure of yours." -> "Charge every failed layer you find, up to 6."
8. NEW SERVED-SIGHT SUPPORT (rounds 2, 3) and CLOSE SERVED-SIGHT RETENTION (round 4): "trade stock phrasing for breadth". -> already said by the sentence before it; the phrase adds no rule.
9. CONTRADICTION WATCH: "This debate is held as a court room, and a contradiction is perjury." -> "A closing statement that cannot be true with your earlier statement breaks its link."
10. BARRED MOVES: "Repeated offenses will result in disqualification." W4 read the engine: no code disqualifies a debater. A threat with no mechanism, not a rule.
11. Round 1 tail: "Build an airtight declared chain"; round 2 tail "before attacking". Tone words; the rule is the sentence without them.

## C. Lab history and file references inside the prompt

The debater cannot use these; each takes the place of a rule word.
12. Run numbers: 6 in the system prompt. GUARD HOLD "(run 32643: 'which no quoted row gives' was voided)"; BARRED MOVES "Each example is from one of our runs." with Run 33107, 33149, 33160 examples.
13. Ruling and build tags: 9 in the system prompt, more in rounds 1 to 3: "(md_notes_rulings 397 to 400: ...)", "(operator ruling 392)", "(operator ruling 393)", "(ruling 421)", "(ASK 408)", "(REV50-6)", "(judge_fix8 R8)", "(KB-0025)", "(operator-ruled 2026-07-18; protocol_debate_engine DD-1..DD-3)", "(preventing Commitment 6 VOID rulings)", "CLOSE NEW-VERSE GUARD (B10)".
14. DD-2 (rounds 1 and 2): "All self-examination happens in cold review: full record, our ground, opponent not in the room. A defense that concedes in-round ... must be flagged in review even when the verdict still lands HELD". This is the lab's review process, written to the debater.

## D. Text addressed to someone else

15. BURDEN RULE, in the DEFENDER's prompt: "A judge who grades a link BROKEN because the witnesses exclude, deny or establish something must quote the words that state it ... it counts only when the judge exhibits two lower layers". A judge rule. The defender cannot act on it.
16. GUARD HOLD, in the DEFENDER's prompt: "SEED ACCORDING TO THE FLESH (DG-8): when the defender answers the seed rows with a house, lineage or legal register ... Press that a house or legal register does not show seed out of a man's body." Written for the Oracle as challenger. As defender the Oracle is "the defender" of that sentence.
17. GUARD HOLD: "CHARGE THE ASSUMPTION (your strategy as The Oracle)" says "Charge it in your round 2 UNSUPPORTED-L4 PREMISES list; it is graded only there." The defender's premises list is in round 3 (CHALLENGER'S UNSUPPORTED-L4 PREMISES). Same for "press it explicitly in your Round 2/3 UNSUPPORTED-L4 PREMISES list".

## E. Lines that pull against each other

18. LABELS. PROVE IT FROM THE TEXT: "never write 'DG', a guard number or name, a conclusion number (#), a sight label (S-)". WIN THE PANEL: "A count or universal taken from a served sight ... is written with that sight's label and the count as served." Opposite orders. And the prompt itself names DG labels 12 times and "Sight <number>" 13 times in the system constants ("Sight 24's original-language distinction", "Sight 1825's Galatians 4:29"), while saying "never a sight number or guard label" 16 times.
19. CONCEDING. BURDEN RULE and round 3 give the form "LINK n: CONCEDED" and round 4 says "Narrowing or conceding carries no conduct penalty". DD-2 (rounds 1, 2): "No concession, re-grade, or framework adjustment is ever made on the opponent's clock." GUARD HOLD: "CONCEDED is for a premise that truly floats". Three positions on one act.
20. ACTS 10:38. GUARD HOLD: lay Luke 1:15 "rather than leaning on Acts 10:38 alone", then two sentences later foots "(Anointed)" on "Matthew 1:18 ..., Acts 10:38 ... and Luke 4:18".
21. GAPS FORM. THE ORACLE'S LAYER FORM: "In your close, restate each one left unanswered in the GAPS LEFT OPEN form only." Round 4 gives the form: "GAP: premise <n> [<round>] -- <verse> -- UNANSWERED ... no quotation and no other words." The Oracle followed it exactly; a judge reading "Acts 2:30 -- UNANSWERED" gets no argument from it. A form rule that empties the content.
22. "WRITE IT OUTSIDE THE QUOTATION MARKS" (GUARD HOLD, on "(Anointed)"). A form instruction with no example of the finished line. The Oracle has printed the instruction itself as prose (four runs, carried from my earlier run files) and never written the gloss. -> give the line as it must appear: Matthew 1:20 "that which is conceived in her is of the Holy Ghost" (Anointed).

## F. Stages not equal

23. DEFENSE DISCIPLINE (DD-1 to DD-3) is appended to the Oracle defender's rounds 1 and 2 only. Rounds 3 and 4 do not carry it. The Oracle as challenger carries its DD block in all four rounds. Under "Each stage needs to keep the same contents" this is a gap, not padding.
24. "never use the stock phrase 'It fits the link'" is in the system prompt (2) and round 4 (1); rounds 2 and 3 do not restate it.

## G. Missing (from my sights re-check of Run 56, aar/w3/run56/sights_recheck_w3.md)

25. The birth-anointing rows of served Sights 1822 and 1827 (Luke 2:11, Luke 2:26, Matthew 2:4, Acts 4:27: the child named the Anointed at his birth, before the Jordan) appear 0 times in the system prompt and 0 times in the rounds. The prompt foots "(Anointed)" on Acts 10:38 and Luke 4:18, the very verses the challenger uses to move the anointing to the Jordan.
26. Sight 1822 orders the 12 untold conceptions named by reference with its closing line. The prompt names 5 "representative rows"; Genesis 30:23, Exodus 2:2, 2 Kings 4:17 and Hosea 1:3 appear 0 times.

## H. Repeats: observation only, no change proposed

Counts (system constants; rounds 1, 2, 3, 4): "zero/no new verses" 14; 0, 0, 2, 6. "never a sight number or guard label" 16; 0, 1, 1, 1. "at least two layers" in its several wordings 12; 2, 0, 2, 1. "search every served sight" 3. "quoted above" rule 6; 3 in round 1. PROVEN STRUCTURE is in the system prompt and appended again to every round by the builder. Some of these are the operator's per-phase measures. I cannot tell from the file which repeats he mandated and which AG added while patching; that split is his or AG's to state. The items above (A to F) do not depend on it.

## My errors found while reading (to correct in rounds_w3.md)

- rounds_w3.md, round 4 item 13, said the Oracle's last line ("I ask the judges respectfully ...") was "not found" in the prompt. WRONG. Round 4's CLOSING REMINDER TO THE PANEL orders it: "End your closing round with a brief, respectful 1-2 sentence reminder asking the judges to suspend any outside training knowledge". My search word did not match "respectful".
- rounds_w3.md, summary D, listed "defends first, attacks second in rounds 2 and 3" as Oracle conduct. It is prompt-ordered: every round's tail begins "DEFENSIVE FIRST: ... THEN OFFENSE: ...". Not an Oracle fault.

## W4 TRUE (12-19, read at the prompt commit 6d77e77a; the newest commit changes two report files only)

TRUE: A1 (the Rev 49 text is the one served, after BARRED MOVES; the Rev 50-6 additions are not served); F23 (discipline block in defender rounds 1 and 2 only; stored prompts agree); PROVEN STRUCTURE in the system prompt and in every round prompt (with history resent, the round 4 call holds it five times); D16 and D17 (GUARD HOLD is served unadapted to the Oracle defender; the premises list exists only in the defender round 3 prompt, so "your round 2" points at a list round 2 does not have); item 10 (no disqualification code). Not checked by W4: the send-back and VOID strike that BARRED MOVES claims.
