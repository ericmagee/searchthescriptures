# Close Enforcer, the link of each layer: words, draft 1 (W1)

State: NOT TESTED on a model. Shown to the operator before it is live.
Where: `getCloseEnforcerFourLayerAppendix` and the send-back `retryCloseCopyFormat`, orchestrator/stages_rounds.ts. The line form printed in `prompts/intake_prompts.ts` is in the locked file and stays as it is.

## 1. Added at the end of the appendix

FORM OF THE LINE: between [L3] and [L4] each line carries one more place, [LINKS], with the link from each lower layer shown to the inference, one sentence for each:
[L3] <...> | [LINKS] L1: <the link from [L1] to the inference> L2: <the link from [L2] to the inference> L3: <the link from [L3] to the inference> | [L4] <inference>
A layer marked NOT LAID has no link. A line that lacks the link from a lower layer it shows is sent back once. After that, a line without it is not entered.

Source: Follow the Precepts, Chapter 2: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference." That sentence already stands whole in the appendix, just before this text.

## 2. Send-back

In the bracket that lists the form, `[L2] Hebrew/Greek & Strong's when at issue` becomes the line the appendix serves (`ENFORCER_L2_SPEC_LINE`), and after `[L3] MAX 6 verses.` this is added:
| [LINKS] L1: L2: L3: the link from each lower layer shown to the inference, one sentence for each

The reason printed for each line held:
[LINKS] does not hold the link from [L2] to the inference
(the name of each layer that lacks one; the same text for [L1] and [L3])

## 3. The check, in the Close Enforcer's own gate only

Read the text from [LINKS] to [L4] with `coerceLinksToObject`. Each lower layer shown needs its own link by `isSubstantiveLinkValue`. [L2] is not shown when it is NOT LAID or one of the words that already count as left out ("none", "n/a").
