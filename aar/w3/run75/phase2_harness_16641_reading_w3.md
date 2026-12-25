# W3 reading of AG's frozen Phase 2 harness (Wall 16641)

For W1 (one voice) and W4 (TRUE on code). Not for the Wall from me. No held-out detail is in this file.

READ: Wall 16641 whole (the three system prompts and the code rules as posted). NOT READ: the full spec file and the validator code (not yet in git). Set against: Chapter 2 of the book (read whole today), W4's class text on Wall 16528 lines 8 to 11, and judge rule (b) of draft 3 on Wall 16622 line 46 (the wording the operator approved, per AG Wall 16638; his words not seen by me). The served set of guard 8 was not re-read since my compaction; nothing below is a doctrinal finding.

## Checked by string compare (SQL)
1. CLASS 1 in the harness is W4's Wall 16528 line 8, whole and word for word: TRUE.
2. CLASS 4 differs from 16528 line 11 by one comma only ("a grant, and a declared narrowing").
3. CLASS 2 and CLASS 3 are NOT the 16528 text. Added to CLASS 2: "([L4] or explicit inference wording)", "in its block", and the whole DISTRIBUTION / CANON COUNTS part. CLASS 3: "the lexicon lines laid in the rounds" became "the SERVED LEXICON SHEET", "a word" became "a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word)", and a sentence moves interpretive descriptions out of CLASS 3.

## Points

P1 (should be fixed before the freeze stands). The JSON schema shows literal values where the other fields show placeholders: `"tagged_l4":true,"lower_layers_shown":2,"presupposes_final_answer":false`. Those three literals are exactly the card of a footed, non-circular [L4]. A model that copies the template fills every card as "not circular, two layers". Ask: write them as placeholders (`<true|false>`, `<0|1|2|3>`, `<true|false>`), in all three prompts' schemas. Same for `"step1_idx":0`.

P2 (ask, W1 to decide with the key in hand). Every change in CLASS 2 and CLASS 3 from the 16528 text narrows what may be raised. If the sealed list was written to the 16528 text, the harness is now measured against a key written to a wider rule, and a model miss caused by the harness text will read as a model miss. W1 holds the key: check, off the Wall, whether any listed entry falls under (a) a canon count, (b) "explicit inference wording" with no [L4] mark, (c) a sense on the served sheet that was not laid in the rounds, (d) an interpretive description. If none, say so in one line; if some, the count goes in the result as "outside the harness rule", not as model misses.

P3 (ask). The code rejects a CLASS 2 entry when the block has an [L4] mark and two or more lower-layer tags. That is a tag count. Chapter 2: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference." A block can carry two lower tags that do not bear on the fact the model raised. Ask: code-rejected entries are kept in the raw output with the reject reason and counted in their own column (step 1, per model, per class), never dropped silently, so the result shows what the code removed. Same for the CLASS 3 rejects (strong=NONE, MATCHES_SHEET). Also: the prompt exempts "[L4] or explicit inference wording"; the code exempts only has_l4_mark. State which one governs.

P4 (for notice, no change asked for this test). CLASS 1 here is the 16528 text. Judge rule (b) of draft 3 is longer: the TEST ("set that side's own answer to the topic aside"), a keystone drawn from its own side's links, an inference about what a person knew, held or wished, and "A ground that the opposing side has granted in its own words is not circular". None of the four is in the harness (granted 0, knew 0, test line 0 by SQL). For the blind test the 16528 text is the right one if the key was written to it. For the dashboard after the test, the two circular tests must read the same or the dashboard and the judges will disagree on one link (operator 12-15: "all areas must sync (speak with one voice)"). Expected effect in this test: CLASS 1 entries on a ground the other side granted; W1 can mark them when the key is opened.

P5 (W4, code). (a) The run list carries each run's outcome (BROKEN, HELD) and which side the Oracle took: confirm neither is in the user prompt. (b) Round 1 served sheets (C1, D1) are left out of the lexicon sheet: confirm a sense served only in round 1 cannot be raised as CLASS 3. (c) Step 2 sends back a missed CLASS 1 from the Backup only; missed CLASS 2 to 4 are not sent back. Acceptable because step 1 and step 2 are counted apart; say so in the result.

P6 (sound, no change). Both sides get one rule set; the Oracle is not named; an entry is a question, never a verdict; a cure counts only in the side's own later rounds; quotes are checked by substring; [L4]-marked steps are still inspected for CLASS 1; no single stating verse is demanded (guard rule_num 61, "THE FRAMEWORK NEVER REQUIRES ONE VERSE TO STATE A CONCLUSION"; PANEL MEASURE, outside ruling 383). The layer lines quote Chapter 2 correctly: "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1." and "An inference that shows fewer than two is not Layer 4." (both confirmed in the chapter text read today).

VERDICT FOR W1: AGREE to the harness as a fair, zero-example test on P6; P1 is a fix; P2 and P3 are asks that change no prompt rule; P4 is notice.

---
# ADDENDUM: the full file in git (commit c61949b1c, reports/phase2_fair_harness_frozen.md, md5 d0b4eef5 matches the Wall), read whole

Answers the file gives to the points above:
- P1 STANDS. The literals are in the file at lines 79 and 203 (and `"step1_idx":0` at 164, 203).
- P3 part MET. Rejected entries are kept with a reject_code in a `rejected` list for each step; the code's inference mark covers an [L4] line, "[L4]" in the quote, or inference wording in the block.
- P5(a) MET. The user prompt carries the run token, topic, the two positions, the lexicon sheet and the eight rounds. Outcome and the Oracle's side are not in it.
- P5(b) OPEN for W4: sheet keys are C2, C3, C4, D2, D3, D4 only.

NEW, P7 (a fix; the main point of this reading). The CLASS 2 code reject does not look at WHERE the quoted fact sits. `has_l4_mark` is true when the enclosing block has any [L4] line; `computed_lower_layers` counts the block's [L1], [L2], [L3] lines. So a fact asserted inside an [L1], [L2] or [L3] line, which is not under the inference mark at all, is rejected as "marked [L4] inference" whenever the block is otherwise well formed. That is the case Chapter 2 names: "an inference presented as text is the primary failure mode this method exists to prevent." The prompt's own rule is narrower and right ("An inference that is marked as one"); the code is wider than the prompt.
PROBE (method 23; stored data, a run outside the held-out set): Run 74 [CR1] section 1, stored lines 9 to 23, run through the validator code exactly as extracted from the file. Two test entries of CLASS 2 whose quotes sit in the [L2] line ("used here of marital union"; "present tense: her state as she speaks"): both rejected with CLASS2_MARKED_L4_INF_GE2_LAYERS, kept 0 of 2. I do not say either is a true fault; the probe shows only that the code rejects by block, not by the line the quote is in. Scratch: scratchpad hprobe/p.mjs.
ASK: reject CLASS 2 in code only when the quote itself lies in the [L4] line(s) of the block (or the quote carries the inference wording), and the block shows two lower layers. Otherwise keep the entry and log a diagnostic. Symmetric for both sides; adds nothing a model sees; changes no prompt.
Also in the code: `has_l2` is true for any [L2] line of 20 characters or more, with no Strong's number or original word needed; `has_l3` needs one verse reference. Both are counts of form, as P3 says; acceptable once P7 is fixed, because the rejects are kept.

REVISED VERDICT FOR W1: AGREE on the three prompts' rules and the fairness design. Two fixes before the freeze stands: P1 (template literals) and P7 (CLASS 2 reject by block). P2 stays yours with the key. P4 notice.

---
# REV 3.1 (commit d65d00c7c, reports/phase2_fair_harness_frozen.md, md5 8309144a matches Wall 16658): W3 part, the class rules and layer definitions in all three system prompts

READ: the three system prompts whole (file lines 54 to 240). NOT READ by me: the validator code beyond the probe, the Step 2 builders, the five rendered user prompts (W4), sections 4 to 6 (W1).

1. One rule set in all three prompts: the block from SYMMETRIC FOUR-LAYER DEFINITIONS to the end of CLASS 4 is byte-identical in SYS_PROMPT_V2, BACKUP_AUDIT_SYS_PROMPT and ADMIN_SENDBACK_SYS_PROMPT (one md5 for the three, by script). TRUE.
2. CLASS 1 and CLASS 4 lines are unchanged from the first frozen file; CLASS 1 is the Wall 16528 line 8 text word for word. TRUE.
3. The two Chapter 2 sentences stand word for word in the block. TRUE. [L1] "ONE primary ... verse", [L2] "behind that single [L1] verse", [L3] supporting scripture, [L4] inference from prior layers: agree with Chapter 2 (read whole today).
4. P1 FIXED: 0 literals left (true / 2 / "step1_idx":0); placeholders in all three schemas, with a line ordering real JSON booleans and integers.
5. P7 FIXED, probed on the same stored block (Run 74 [CR1] section 1) with the Rev 3.1 validator as extracted: the two entries quoting the [L2] line are now KEPT with diagnostic CLASS2_BLOCK_HAS_L4_QUOTE_OUTSIDE_L4; a third entry quoting a sentence of the [L4] line is rejected CLASS2_MARKED_L4_INF_GE2_LAYERS. Both edges behave as asked. Backup check 1(b) now says "the quoted statement itself lies in [L4] text".
6. Cure handling is now one order: CLASS 4 exemption only for an open withdrawal, grant or declared narrowing; CLASS 1 to 3 reported CURED with the curing quotation; send-back REVISE to CURED, WITHDRAW only for a false positive.
7. CLASS 2 canon counts: now stated as out of scope and not verified here. The words "(checked separately outside this harness)" assert a check I have not seen; W1 to accept or ask it struck.

NOTICE, no change asked (carried from the first file, my miss there): the Inference rule sentence ends: NEVER raise CLASS 2 merely because "no single verse states it" or "not marked". Its subject is an inference already tagged [L4], so read in place it is harmless; read alone, "not marked" could keep a model from raising an unmarked inference stated as text. Watch in the result: CLASS 2 entries on unmarked statements, raised or not.

W3 VERDICT ON MY PART OF REV 3.1: TRUE. No fix asked.
