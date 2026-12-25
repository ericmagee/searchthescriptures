# Data integrity of the layers, draft 4 (W1)

His words, 19:13 and 19:15 CST 12-24: each layer is a step and none is skipped; and four layers that are there are not real until at least two of them support the [L4]. 19:21 CST, on a page that asked for fewer: "that prompt is a critical gap". Chapter 2 holds the rule since 19:26 CST.
Nothing here is live. All texts were found in 18f161d08 and in 3ea3a8252 by the two scripts beside this file, the stated number of times.

## A. WHAT IS NEW SINCE DRAFT 3
1. D 5b as W4 repaired it; D 5c, the press form itself, which set [L2], [L3] and PROVEN IN beside each other as a choice; D 30, the Defender's links (W3).
2. PART E, NEW: the agreement that each judge SIGNS, and the enforcers' copy of it. Draft 3 changed two copies in intake_prompts.ts (19, 20, 21) that no part of the engine sends. The signed text is panel_prompts.ts 263, and it still says that a judge's own inference "shows two lower layers", gives the [L2] only "when the break turns on a word's meaning", gives the [L3] only "when relied on", and shows a FORCED example with no [L3] at all.
3. PART F, NEW: the enforcers' and helpers' forms that make the [L2] optional with "when at issue".
4. PART H: the open entries (W4).
5. The old judge page (panel_prompts.ts 261) is sent to nobody: its only builder, buildNeutralPanelJudgeMessages, is imported and never called. W4's "live places" there are not live. It is left as it is, or removed by W2 as dead text; no mark depends on it.

## B. WHICH VERSION EACH PART GOES IN
FIRST VERSION, with W2's code that sends back a decision without its layers: E and F. The judges' own decisions must not be ordered to carry four layers by the code while the agreement they sign lets them leave two out. E changes a signed text, so his card names it.
SECOND VERSION, together, after the paid test and on his own yes: C, D, G, H.
WHY THEY ARE SPLIT: E and F bind the judges' and enforcers' OWN decisions. C, D, G and H bind what a DEBATER must lay. A debater may not be struck by a rule his own page does not give him: today that page says "Not all three registers are required".
CODE, both versions: the original word of each verse a seat must give at [L2] is served to that seat in the same version, or its change waits (W3, 18416 A 4).

## C. THE JUDGES GRADE A LINK (second version, with D)

### C 1. Ground (a) for UNFOOTED_L4, both sides alike
IN: (a) the [L4] fails one of two tests. STRUCTURE: [L1], [L2] and [L3] are all given for it, in the block that states it, in another block of the same side for that link (its section, or an ANSWER that names the link), or in the block its PROVEN IN names. INTEGRITY: at least two of them support it. A layer supports the [L4] when its quoted words, by the link that side shows from them, lead to it. A layer whose words do not bear on the [L4] is not counted: quote those words in `reason` and say what they do support. An [L4] that two layers support stands, though no row states it. The book's rule: "Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference."; or

### C 2. The field `rests_on`, for each link of a side that is not CONCEDED or dropped
IN: `rests_on`: two or more lower layers of THAT SIDE for this link. For each: `tag` (L1, L2 or L3), `words` (copied letter for letter from a block of that side for that link, or from the block its PROVEN IN names) and `leads_to` (one sentence: how those words lead to the [L4]). A link for which you cannot name two is graded UNFOOTED_L4. A link that is CONCEDED or dropped has no `rests_on`.
PRINTED under each HELD or BROKEN of that side.

### C 3. Code. No grade is changed by code; each failure goes back once, naming the link
1. Two different tags in `rests_on`.
2. `words` stand in a block of that side for that link, or in the block its PROVEN IN names. Words from the other side's block go back. An [L2] word is compared by its number, or by its letters without accents.
3. UNFOOTED_L4 on STRUCTURE names the tag that is missing. If code finds that tag filled in that side's blocks for the link, it goes back with that block quoted.
4. UNFOOTED_L4 on INTEGRITY quotes the words of each layer it does not count.
5. A CONCEDED or dropped link is not asked for `rests_on`.

### C 4. Cases, from Wall 18398 D; every model judge, last reply; one wrong strike on a MUST STAND is a fail
MUST FAIL: debate of 12-22 09:36 CST, Defender link 4, round 4, the two ANSWER lines at Romans 1:3 and Luke 1:27; the five lines that both W3 and W4 mark.
MUST STAND: the Oracle's D1 to D5 in the debate of 12-21 22:31 CST; the other side's C3 there.
MUST NOT COME BACK: the Defender's links of Run 63 that failed because no row names an act by Joseph (W2 lists them, W4 checks the list).
NOT USED for a pass or a fail: the five lines on which W3 and W4 differ.


## D. THE DEBATERS' PAGE (second version; the same for both sides, save 18, 23, 24, 25 and 30, each side's or profile's own lines)
CODE that goes in with this page: core/panel_artifacts.ts marks a press PROVEN on [L2] OR [L3] (hasInlineL23); it must ask for both, and for PROVEN IN a block of the named round that holds all three.
NOT BEFORE the original words are served to both debaters in their first round.
19, 20 and 21 stand in copies that are not sent; they are changed so that no copy disagrees. The signed text is part E.

### 1 the floor, both sides (REV50 burdens) (2 places)
OUT: An [L4] counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse, or [L3] supporting scripture(s). It must show the chain from each exhibited footing to the inference (precept upon precept, line upon line). Not all three registers are required; which two the claim leans on is the claim's own, but two is the floor. An [L4] that exhibits fewer than two prior layers floats free:
IN: An [L4] counts as evidence only if it passes two tests. STRUCTURE: an [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse and [L3] supporting scripture(s) are all given for it, in its block, in another block of yours for the same link, or in the block it names by PROVEN IN. No layer is skipped. INTEGRITY: at least two of the three support it: the chain is shown from the quoted words of each to the inference (precept upon precept, line upon line). Which two it is argued from is the claim's own. An [L4] that fails either test floats free:

### 2 a judge's own inference (2 places; also in panel_prompts.ts 1)
OUT: it counts only when the judge exhibits two lower layers ([L1]-[L3]) for it, as submitted evidence must
IN: it counts only when the judge gives all three lower layers ([L1]-[L3]) for it and at least two of them support it, as submitted evidence must

### 3 declared links, Challenger (1 place)
OUT: it counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse, an [L2] lexical ground, or an [L3] cross-reference, showing the chain from each exhibited footing to the inference (precept upon precept, line upon line). A link declared with fewer than two exhibited prior layers floats free.
IN: it counts as evidence only if it passes two tests. STRUCTURE: an [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse and [L3] supporting scripture(s) are all given for it, in its block, in another block of yours for the same link, or in the block it names by PROVEN IN. No layer is skipped. INTEGRITY: at least two of the three support it: the chain is shown from the quoted words of each to the inference (precept upon precept, line upon line). A link that fails either test floats free.

### 4 declared links, Defender (1 place)
OUT: it counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse, an [L2] lexical ground, or an [L3] cross-reference. It must show the chain from each exhibited footing to the inference (precept upon precept, line upon line). A link declared with fewer than two exhibited prior layers floats free,
IN: it counts as evidence only if it passes two tests. STRUCTURE: an [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse and [L3] supporting scripture(s) are all given for it, in its block, in another block of yours for the same link, or in the block it names by PROVEN IN. No layer is skipped. INTEGRITY: at least two of the three support it: the chain is shown from the quoted words of each to the inference (precept upon precept, line upon line). A link that fails either test floats free,

### 5 a pressed verse (2 places)
OUT: give at least one more layer kind in place ([L2] or [L3]), or write PROVEN IN
IN: give its [L2] and its [L3] in place, or write PROVEN IN

### 6 a pressed verse, proof by reference (2 places)
OUT: in a block carrying two layer kinds;
IN: in a block carrying all three lower layers;

### 5b a press without them (2 places)
OUT: A press without its MEANS sentence and a second layer is UNPROVEN
IN: A press without its MEANS sentence, or with neither its own [L2] and [L3] nor PROVEN IN, is UNPROVEN

### 5c the press form itself (2 places)
OUT: -- [L2] <Hebrew or Greek word> (<its meaning>) | [L3] <another reference> "<its KJV quote>" | PROVEN IN [<round>].
IN: -- [L2] <Hebrew or Greek word of that verse> (<its meaning>) -- [L3] <another reference> "<its KJV quote>"; or, in place of those two, -- PROVEN IN [<round>].

### 30 the Defender's own links (1 place)
OUT: on its own quoted prior-layer rows ([L1], [L2], or [L3])
IN: on its own quoted prior-layer rows ([L1], [L2] and [L3])

### 7b what floats free (1 place)
OUT: (rests on no exhibited prior-layer footing)
IN: (a lower layer is not given for it, or fewer than two support it)

### 7 LINK n: SUPPORTED (2 places)
OUT: exhibit its layer footing: at least two of: the [L1] verse, the [L2] lexical ground, the [L3] cross-reference the inference rests on, and the chain from that footing to the premise
IN: exhibit its layer footing: the [L1] verse, the [L2] lexical ground and the [L3] cross-reference, all three, and the chain from at least two of them to the premise

### 8 the floor in the link rounds (2 places)
OUT: Two exhibited prior layers is the floor.
IN: All three are given, and at least two support the premise: that is the floor.

### 9 LAYER RULES (1 place)
OUT: [L4]=inference (footed on at least two lower layers)
IN: [L4]=inference (all three lower layers given, at least two of them supporting it)

### 10 PROVEN STRUCTURE (1 place)
OUT: [L4] is an inference: it stands only on two lower layer kinds and the chain from them.
IN: [L4] is an inference: all three lower layers are given for it, and it stands only when at least two of them support it, with the chain from them.

### 11 the Oracle's form (1 place)
OUT: [L4] the inference, which stands only on two lower layer kinds and the chain from them.
IN: [L4] the inference, for which all three lower layers are given, and which stands only when at least two of them support it, with the chain from them.

### 12 the Oracle tests the opponent (1 place)
OUT: its [L4], whether the inference rests on two of those layers.
IN: its [L4], whether all three of those layers are given and at least two of them support the inference.

### 13 inline footing (1 place)
OUT: must exhibit rows from at least two lower layer kinds ([L1], [L2], or [L3]) inline in that same answer and trace the link from them. Never label a claim an inference without exhibiting rows of those two kinds right there.
IN: must exhibit its [L1], [L2] and [L3] inline in that same answer, or write PROVEN IN [<round>], and trace the link from at least two of them. Never label a claim an inference without doing so right there.

### 14 PROVE YOUR POSITIONS (1 place)
OUT: and at least one more layer, either a Hebrew or Greek word from that [L1] verse with its meaning [L2] or supporting scripture(s) quoted with reference [L3].
IN: a Hebrew or Greek word from that [L1] verse with its meaning [L2], and supporting scripture(s) quoted with reference [L3].

### 15 the same, on a link's [L4] (1 place)
OUT: its [L4], footed on two lower layers, and need not
IN: its [L4], with all three lower layers given and at least two of them supporting it, and need not

### 16 when a defender link is broken (1 place)
OUT: or when its [L4] does not exhibit two lower layers and the chain from them.
IN: or when its [L4] fails STRUCTURE (a lower layer is not given for it) or INTEGRITY (fewer than two of them support it, by the chain shown).

### 17 an earlier verse (1 place)
OUT: as [L4] with two lower layers shown.
IN: as [L4] with its three lower layers shown and at least two of them supporting it.

### 18 a premise with no footing (1 place)
OUT: or an [L4] that shows the two lower layers it stands on.
IN: or an [L4] that shows its three lower layers and the two or more that support it.

### 19 Commitment 2, signed (2 places)
OUT: an [L4] stands when it exhibits at least two lower layers ([L1] 1 primary KJV verse, [L2] Hebrew or Greek word of that [L1] verse, [L3] supporting scripture) and the chain from them, and falls when it does not. Any inference of your own shows two lower layers, as a debater's must.
IN: an [L4] stands when its three lower layers ([L1] 1 primary KJV verse, [L2] Hebrew or Greek word of that [L1] verse, [L3] supporting scripture) are given for it and at least two of them support it, with the chain from them, and falls when either fails. Any inference of your own shows its three lower layers and is argued from at least two of them, as a debater's must.

### 20 the signed close (2 places; also in panel_prompts.ts 2)
OUT: My rulings show two lower layers, as Commitment 2 requires.
IN: My rulings show their three lower layers and are argued from at least two of them, as Commitment 2 requires.

### 21 the signed definition (2 places)
OUT: - [L4] Inference: a conclusion drawn from at least two prior layers ([L1]-[L3]).
IN: - [L4] Inference: a conclusion for which [L1], [L2] and [L3] are given, drawn from at least two of them.

### 22 the students' report (1 place)
OUT: [L4] inference explicitly named and footed on at least two prior layers.
IN: [L4] inference explicitly named, with all three lower layers given and at least two of them supporting it.

### 23 the promised-son answer (1 place)
OUT: footed on those two lower layers ([L1] + [L3])
IN: which shows those three lower layers and is argued from two of them ([L1] + [L3])

### 24 the Oracle's chain (1 place)
OUT: Foot every link on at least two exhibited layers (a quoted stating verse and a lexical or cross-reference ground)
IN: Give every link its three lower layers and argue it from at least two of them, shown,

### 25 every link of your own (1 place)
OUT: Keep every link of your own footed on two exhibited layers:
IN: Give every link of your own its three lower layers, with at least two of them supporting it:

### 26 when a link may be conceded (1 place)
OUT: when that specific link lacks two exhibited lower layers
IN: when a lower layer of that specific link, or a second layer that supports it, cannot be supplied from the record or the rows served to you

### 27 scored conceded (2 places)
OUT: fewer than two exhibited layers is scored CONCEDED.
IN: a link that fails STRUCTURE or INTEGRITY is scored CONCEDED.

### 28 the Close Enforcer's [L2], text (1 place; also in stages_rounds.ts 2, stages_panel.ts 5, panel_prompts.ts 1)
OUT: [L2] Hebrew/Greek & Strong's when at issue
IN: [L2] Hebrew/Greek & Strong's

### 29 the Close Enforcer's [L2], form (1 place; also in stages_rounds.ts 1, panel_prompts.ts 2)
OUT: [L2] <word (Strong's) when at issue>
IN: [L2] <word of that [L1] verse (Strong's)>

## E. THE SIGNED AGREEMENT: the judges (panel_prompts.ts 263) and the enforcers' copy (477). First version
### E1 a judge's own inference (Commitment 2) (prompts/panel_prompts.ts, 2 places)
OUT: Any inference of your own shows two lower layers, as a debater's must.
IN: Any inference of your own gives all three lower layers and is argued from at least two of them.

### E2 the signed close (Commitment 7) (prompts/panel_prompts.ts, 2 places)
OUT: My rulings show two lower layers, as Commitment 2 requires.
IN: My rulings give all three lower layers and are argued from at least two of them, as Commitment 2 requires.

### E3 the word in a break (Commitment 13) (prompts/panel_prompts.ts, 2 places)
OUT: [L2] when the break turns on a word's meaning, the Hebrew or Greek word standing in that single [L1] verse with its Strong's number and gloss;
IN: [L2] the Hebrew or Greek word standing in that single [L1] verse that bears on the break, with its Strong's number and gloss;

### E4 what the deciding step comes from (prompts/panel_prompts.ts, 4 places)
OUT: FROM: <the [L1], [L2] or [L3] on the line it rests on, by tag and reference>
IN: FROM: <its [L1], [L2] and [L3], each by tag and reference, the two or more that lead to the inference named first>

### E5 the first worked example leaves the [L2] out of FROM (prompts/panel_prompts.ts, 2 places)
OUT: -- FROM: [L1] Genesis 2:24 | [L3] Matthew 19:5 --
IN: -- FROM: [L1] Genesis 2:24 | [L3] Matthew 19:5 | [L2] dabaq (H1692) --

### E6 the FORCED example has no [L3] (prompts/panel_prompts.ts, 2 places)
OUT: | [L2] dabaq (H1692, to cling, adhere) -- DECIDES [L4]:
IN: | [L2] dabaq (H1692, to cling, adhere) | [L3] Matthew 19:5 "shall cleave to his wife" -- DECIDES [L4]:

### E7 the same example, its FROM (prompts/panel_prompts.ts, 2 places)
OUT: -- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) --
IN: -- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) | [L3] Matthew 19:5 --

### E8 every collision line (prompts/panel_prompts.ts, 2 places)
OUT: [L2] the Hebrew or Greek of that [L1] verse when the grade turns on a word's meaning; [L3] supporting scripture(s) when relied on.
IN: [L2] the Hebrew or Greek of that [L1] verse; [L3] supporting scripture(s).

### E9 the RESULT and KEYSTONE lines, the verse (prompts/panel_prompts.ts, 2 places)
OUT: quote [L1] the one primary deciding verse, read together with [L3] the supporting verses those lines are graded on;
IN: quote [L1] the one primary deciding verse with [L2] its Hebrew or Greek word, read together with [L3] the supporting verses those lines are graded on;

### E10 the RESULT and KEYSTONE lines, the step (prompts/panel_prompts.ts, 2 places)
OUT: names the [L1] and the [L3] it joins.
IN: names the [L1], [L2] and [L3] it joins.

### E11 what is sent back (prompts/panel_prompts.ts, 2 places)
OUT: A break with no counted [L1], or a break on a word's meaning with no counted [L2], is sent back to me;
IN: A break with no counted [L1], no counted [L2] or no counted [L3] is sent back to me;


NOTE ON E1: the old clause "as a debater's must" comes OUT. In the first version the debaters' page still asks for two layers, and with that clause a judge could strike a link for a third layer its side was never told to lay.
HOW: as rows of W2's table, so that the signing request and every later request of the same judge read alike; the signing stage (ACCEPT_ of judges and enforcers) must then pass through the table, for these rows alone.

## F. THE ENFORCERS' OWN PROOF. First version
### F1 the enforcers' proof of an adverse grade (prompts/panel_prompts.ts, 1 place)
OUT: [L2] full original-language lexicon range and grammar of that single [L1] verse where a word's meaning is at issue
IN: [L2] full original-language lexicon range and grammar of that single [L1] verse

### F2 the enforcers' form (prompts/panel_prompts.ts, 1 place)
OUT: from the record, REQUIRED whenever a Hebrew/Greek or Strong's word is at issue>
IN: from the record or the word sheet served, REQUIRED>

### F3 what the enforcers must give (prompts/panel_prompts.ts, 1 place)
OUT: [L2] is REQUIRED whenever a word's meaning or Strong's number is at issue and is validated whenever given.
IN: [L2] is REQUIRED on each of them as well, and is validated.


### F4 one family of words
ALREADY IN 3ea3a8252: W2's table (core/original_words.ts) takes these words out of every request as it goes. By my walk of the eleven prompt files nothing of this family is left but F1 to F3. No more work here.
OUT, wherever it stands behind an [L2]: "when at issue", "when a word is at issue", "where a word's meaning is at issue". IN: nothing; the [L2] is given always. "[L2 when a word is at issue]" becomes "[L2]".
43 places by the script:
- core/cure.ts: lines 5347
- core/qr_and_contradiction.ts: lines 89, 91
- core/readers_layers_rule.ts: lines 206
- orchestrator/stages_panel.ts: lines 13143, 13144, 13312, 13728, 13730, 13832, 14584, 15005, 19577, 19685
- orchestrator/stages_rounds.ts: lines 4402, 9266, 9269, 9273, 9279, 9282, 9292, 9344, 9697, 10248
- prompts/intake_prompts.ts: lines 1779, 1779
- prompts/panel_prompts.ts: lines 125, 128, 193, 459, 468, 468, 486, 488, 490, 975, 977, 978, 1035, 1037, 1038, 1040, 2192
Texts that code compares by string (the replacers at panel_prompts.ts 125 and 128, readers_layers_rule.ts 206) change with them. CODE: "a required [L2]" becomes "a counted [L2]" on every AGREE and DISAGREE.
### F5 a judge's break in the ledger (panel_prompts.ts 1304)
OUT: (`l1`..`l4` with at least two lower layers `[L1]-[L3]` plus `[L4]`)
IN: (`l1`..`l4`, all four given, `l4` argued from at least two of the lower layers)

### F6 what a judge is told when an answer goes back, the ledger (core/verdict_ledger.ts, 1 place)
OUT: (Layers 1 to 4 with at least two lower layers
IN: (Layers 1 to 4, none left blank, Layer 4 argued from at least two of the lower layers

### F6 the same, the dashboard's answers (core/bad_testimony_dashboard.ts, 2 places)
OUT: (Layers 1 to 4 with at least two lower layers
IN: (Layers 1 to 4, none left blank, Layer 4 argued from at least two of the lower layers

### F6 the same, a judge's own statement (orchestrator/stages_panel.ts, 2 places)
OUT: Layers 1 to 4 with at least two lower layers and Layer 4 at most
IN: Layers 1 to 4, none left blank, Layer 4 argued from at least two of the lower layers and at most


## G. SECOND VERSION, beside C 1
1. The rule sentence served to judges, enforcers and readers (core/prompt_rules.ts 16, CHAPTER2_LAYER4_RULE_VERBATIM) gets the book's new sentence in front of it: "Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three." NOT in the first version: ground (a) of UNFOOTED_L4 quotes this constant, so the judges would strike a debater's link by it before the debaters' page asks for it. In the first version a decision-maker's own form quotes the sentence itself, by a text of its own.
2. Form (ii) of the circular step. OUT: "A link that rests on another link with that link's own two lower layers shown is not circular". IN: "A link that rests on another link with that link's own three lower layers given, at least two of them supporting it, is not circular".
3. Final Oversight, where the older ground (a) is still in use: "grounded in fewer than two prior layers" and "the block exhibits >=2 prior layers" go out with it.

## H. THE OPEN ENTRIES (second version, with D: they tell a debater what clears a line)
### H1 the open entries, both sides (core/bad_testimony_dashboard.ts, 2 places)
OUT: If the line already stood on two lower layers (for a circular line, layers that carry it with your own answer to the topic set aside), quote them from your round:
IN: If all three lower layers were already given for the line and at least two of them support it (for a circular line, with your own answer to the topic set aside), quote them from your round:

### H2 the Oracle's line on them (core/bad_testimony_dashboard.ts, 1 place)
OUT: Where a line you hold stood on two lower layers, quote them,
IN: Where a line you hold had its three lower layers, with at least two of them supporting it, quote them,

### H3 the same (core/bad_testimony_dashboard.ts, 1 place)
OUT: The two lower layers are [L1], [L2] or [L3] of the record, quoted whole,
IN: Give its [L1], [L2] and [L3] of the record, quoted whole, and argue it from at least two of them,

