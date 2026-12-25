# Data integrity of the layers, draft 3 (W1)

His words, 19:13 and 19:15 CST 12-24: each layer is a step and none is skipped; and four layers that are there are not real until at least two of them support the [L4].
In this draft: W4's repairs (Wall 18398 B 4 to B 7) and 18410 C 7 to D 17, and W3's (18402 A 2, B 6). Nothing here is live. Part D changes the debaters' locked page and the signed Commitment 2, so it needs his own yes. C and D go in together.

## C. THE JUDGES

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

## D. THE DEBATERS' PAGE AND THE SIGNED COMMITMENT 2, the same for both sides (23, 24, 25: each side's own profile lines)
Each OUT text was found the stated number of times in prompts/intake_prompts.ts of 18f161d08 by make_words_d3.py. Where it also stands in another file, that copy changes with it (panel_prompts.ts 261, the older judge page, too).
CODE that goes in with this page: core/panel_artifacts.ts marks a press PROVEN on [L2] OR [L3]; it must ask for both, and for PROVEN IN a block of the named round that holds all three.
NOT BEFORE the original words are served to both debaters in their first round, or the first [L2] of the outside debater comes from training.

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
IN: A press without its MEANS sentence, its [L2] and its [L3] is UNPROVEN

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
