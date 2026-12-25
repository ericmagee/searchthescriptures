# The sentence of Chapter 2 where our own wording still stands, W1 draft 2 (part C repaired after W3, Wall 17912)

Base f86cd43b6. NOT TESTED on a model. Shown to the operator before it goes live.
His words, 21:38 CST 12-23: "chapter 2 and 3 should explain clearly... why do you need to rewrite it".
RULE below = CHAPTER2_LAYER4_RULE_VERBATIM (244 characters): "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding."

## A. The line that defines `l4`, four places
OLD: `l4`, your decision. It stands on at least two of the lower layers. L4 field length MAX is <130 or 240> char.
NEW: `l4`, your decision. RULE L4 field length MAX is <130 or 240> char.
1. core/readers_layers_rule.ts 14 (readers P1, P2, P3, P5, P6, Final Oversight, grants list), 130
2. core/readers_layers_rule.ts 29 (Central Enforcer), 130
3. prompts/panel_prompts.ts 1178 (judges, JUDGES_LAYERS_RULE_240), 240
4. orchestrator/stages_panel.ts 2972 (judge asked for a statement on a line graded without layers), 240

## B. The two Order 7 prompts, only when ORDER7_LAYERS_ENFORCEMENT_ENABLED is on
core/bad_testimony_dashboard.ts, getEffectiveOrder7SortSystemPrompt and getEffectiveOrder7KeystoneSystemPrompt: RULE stands just before "L4 field length MAX is 130 char."
With the switch off nothing changes, because the live sort form lets `l4` rest on the words of a fact with no row laid, which the sentence does not allow. With it on, that case reads NOT LAID.

## C. The send-back, buildLayersSendBackPrompt (readers_layers_rule.ts 54)
OLD: These decisions came without their layers, or with an [L4] that stands on fewer than two lower layers: <ids>.
NEW: These decisions came without their layers, or their layers do not meet this rule: "RULE" The decisions are: <ids>.
Why: the check also sends a decision back when only a link is missing, and today the text does not say so.

## Left as they are
- "resting on at least two of the lower layers shown" inside reply forms and rules (S1, S4, A1, B3, V5): the judge and enforcer cores print RULE whole in the same prompt.
- The class 2 lines of the readers' prompts (fault tests, not a definition), and the messages that report a failed check.
- PANEL_JUDGE_SYS_BASE: its builder has no caller at f86cd43b6, so no judge is given it.
- prompts/intake_prompts.ts: locked.
- The one test file that holds the old sentence of part A changes with it (W3, Wall 17912).
