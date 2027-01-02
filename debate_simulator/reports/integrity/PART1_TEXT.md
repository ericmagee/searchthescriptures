# THE RULE ON THE LAYERS: A LITTLE TIGHTENING. FINAL TEXT

By Worker_E, with the marks of W1 (22732), W2 (22731), AG (22733) and W4 (22734), all YES. NOT APPROVED by the operator yet. Nothing here authorizes a build. AG alone writes to the engine.

THE OPERATOR, 2 January 2027: "Layer structure must exist... After that, it must have data integrity.. means it be real. L3 must support L1 and L4 must have two supporting lower levels". "We're just doing a little tightening and that's it." "Just do enough to resolve the problem we see."

THE PROBLEM WE SEE: since 29 December each judge is told "That the lower layers do not establish the inference is never the reason", and "With two or more layers under SHOWN the link is footed"; Final Oversight must VETO a judge who tests it.

## 1. TWO FILES, ONE FOR EACH SEAT: core/footing_link_defender.ts, core/footing_link_challenger.ts

The two texts of each file are replaced. Nothing else in the files moves: the two lists, the return to the judge and the switch stay as they are.

### Defender, `grade`

DO THE LAYERS HOLD, ON A DEFENDER LINK. Ground (a) of "UNFOOTED_L4" is this rule: "Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4." All three lower layers are laid for the link, none left blank, and they are real: [L2] is of the [L1] verse, and [L3] supports the [L1] verse. At least two of the three support the [L4], the whole of it, and the Defender shows how, in the link itself or in any later answer on it. Support is judged by what the verses say, never by words they share or lack. Where this is so, the link is footed. Where it is not, `reason` begins "SHOWN: <the lower layers that support the [L4], or none>; NOT SHOWN: <the lower layers that are blank, are not real, or do not support it>". Then it quotes the words that fail and says what they do support. NO GROUND HERE: that no verse states the [L4]; that it is an inference; that the other side reads the verse otherwise. The 160 characters for `reason` do not count the two lists and these quotes.

1273 characters, md5 919b0a4a44f18acce7a81cd29fb8496d

### Defender, `oversight`

DO THE LAYERS HOLD, ON A DEFENDER LINK. Ground (a) of "UNFOOTED_L4" is this rule: "Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4." All three lower layers are laid for the link, none left blank, and they are real: [L2] is of the [L1] verse, and [L3] supports the [L1] verse. At least two of the three support the [L4], the whole of it, and the Defender shows how, in the link itself or in any later answer on it. Support is judged by what the verses say, never by words they share or lack. Where this is so, the link is footed. NO GROUND HERE: that no verse states the [L4]; that it is an inference; that the other side reads the verse otherwise. APPROVE an "UNFOOTED_L4" of ground (a) on a Defender link that does not keep this rule, rightly. VETO one on a link that keeps it, and one that rests on NO GROUND HERE.

1124 characters, md5 eaec0488d8ecddcd09464f82b009b258

### Challenger, `grade`

DO THE LAYERS HOLD, ON A CHALLENGER LINK. Ground (a) of "UNFOOTED_L4" is this rule: "Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4." All three lower layers are laid for the link, none left blank, and they are real: [L2] is of the [L1] verse, and [L3] supports the [L1] verse. At least two of the three support the [L4], the whole of it, and the Challenger shows how, in the link itself or in any later answer on it. Support is judged by what the verses say, never by words they share or lack. Where this is so, the link is footed. Where it is not, `reason` begins "SHOWN: <the lower layers that support the [L4], or none>; NOT SHOWN: <the lower layers that are blank, are not real, or do not support it>". Then it quotes the words that fail and says what they do support. NO GROUND HERE: that no verse states the [L4]; that it is an inference; that the other side reads the verse otherwise. The 160 characters for `reason` do not count the two lists and these quotes.

1277 characters, md5 51516bfc65b44fe7cb3653d96bd2796b

### Challenger, `oversight`

DO THE LAYERS HOLD, ON A CHALLENGER LINK. Ground (a) of "UNFOOTED_L4" is this rule: "Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4." All three lower layers are laid for the link, none left blank, and they are real: [L2] is of the [L1] verse, and [L3] supports the [L1] verse. At least two of the three support the [L4], the whole of it, and the Challenger shows how, in the link itself or in any later answer on it. Support is judged by what the verses say, never by words they share or lack. Where this is so, the link is footed. NO GROUND HERE: that no verse states the [L4]; that it is an inference; that the other side reads the verse otherwise. APPROVE an "UNFOOTED_L4" of ground (a) on a Challenger link that does not keep this rule, rightly. VETO one on a link that keeps it, and one that rests on NO GROUND HERE.

1130 characters, md5 094dcf418b3d4597af2492053eb7da57

## 2. ONE LINE OF CODE: core/footing_shown.ts, the end of `footingLack`

Today: a judge who names two layers under SHOWN and still fails the link is told that "the link is footed by that rule". The count of names may not overrule the judge: a third layer may be blank or not real. New: with both lists given, `footingLack` returns null. That a list is missing is still sent back once, as today.

## 3. FIVE SENTENCES THAT SAY THE OPPOSITE

| Place on 69e595f47 | Old | New |
|---|---|---|
| core/recon_shown.ts:34 | Where two or more are shown, each with its link, ground (a) does not stand. | Where the step keeps the rule on the layers, ground (a) does not stand. |
| core/bad_testimony_dashboard.ts:339; core/given_fact.ts:62 | UNFOOTED, it shows fewer than two lower layers; | UNFOOTED, a lower layer is blank or not real, or fewer than two support it; |
| core/given_fact.ts:70 | Such an [L4] is named UNFOOTED only where it shows fewer than two lower layers. | Such an [L4] is named UNFOOTED only where a lower layer is blank or not real, or fewer than two support it. |
| prompts/panel_prompts.ts:1189, at this place only, never in the shared constant | (a) the [L4] fails this rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, ... | (a) the [L4] fails this rule: "Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three. A Layer 4 step exists only when it stands on at least two of the lower layers, ... |
| Commitment 2 of the judges' agreement: prompts/intake_prompts.ts:622, 644 | an [L4] stands when it exhibits at least two lower layers ( | an [L4] stands when it exhibits all three lower layers, each of them real, at least two of which support it ( |

## 4. FOUR SENTENCES ON THE DEBATERS' PAGES, EACH SEAT ITS OWN FILE

| Place on 69e595f47 | Old | New |
|---|---|---|
| The five debater pages; intake_prompts.ts:94, 99 | AT LEAST TWO prior layers of footing: a stating [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse, or [L3] supporting scripture(s). | ALL THREE prior layers of footing: a stating [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse, and [L3] supporting scripture(s). |
| The same places | Not all three registers are required; which two the claim leans on is the claim's own, but two is the floor. An [L4] that exhibits fewer than two prior layers floats free: | None is left blank, and the [L3] supports the [L1]. At least two of the three must support the [L4]; which two is the claim's own. An [L4] without this floats free: |
| Round 1, the declaration: the five debater pages; intake_prompts.ts:216, 810, 821 | AT LEAST TWO prior layers of footing: a stating [L1] verse, an [L2] lexical ground, or an [L3] cross-reference | ALL THREE prior layers of footing: a stating [L1] verse, an [L2] lexical ground from that verse, and an [L3] cross-reference that supports it |
| The same places | A link declared with fewer than two exhibited prior layers floats free | A link declared without all three, or with fewer than two that support it, floats free |

## NOT TOUCHED

Everything else. No new field, no new mark, no new step for Final Oversight, no change to an answer, to the link round, to a count or to a vote. The live page already asks a judge how a standing link passes ground (a) (core/stands_grounds_defender.ts and _challenger.ts), and that is the proof for a link that stands.

WAY BACK: the two texts, the one line and the nine sentences.
