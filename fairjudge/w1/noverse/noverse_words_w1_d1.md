# NO VERSE words, W1 draft 1 (Wall 17884 item 4, 17892 item 3, 17894 item 2)

Not tested on a model. Shown to the operator before they go live. Base: live commit 985e2dbfb.

Rule they serve, Follow the Precepts Chapter 2, already printed or to be printed whole beside them:
"A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference."

## 1. core/readers_layers_rule.ts line 15 (readers P1, P2, P3, P5, P6, Final Oversight, grants list)
OLD: Where the decision turns on the words of the record and on no verse, write `l1`: NO VERSE, and quote the words of the record with their round tag; `l4` then stands on those quoted words.
NEW: Where the decision turns on the words of the record and on no verse, write `l1`: NO VERSE, and quote those words with their round tag. `l3` holds other words of the record, quoted with their round tag, or a supporting verse, whole. `links` holds one sentence for each. `l4` stands on both.

## 2. core/readers_layers_rule.ts line 193 (form line of the grants list)
OLD: LAYERS: [L1] <verse whole, or NO VERSE> | [L2] <word, or NOT LAID> | [L3] <verses whole, or the words of the record with their round tag> | [LINKS] <one sentence for each layer shown> | [L4] <your decision>
NEW: LAYERS: [L1] <verse whole, or NO VERSE and the quoted words of the record with their round tag> | [L2] <word, or NOT LAID> | [L3] <verses whole, or other quoted words of the record with their round tag> | [LINKS] L1: <the link from [L1] to your decision> L2: <the link from [L2] to your decision> L3: <the link from [L3] to your decision> | [L4] <your decision>

## 3. orchestrator/stages_rounds.ts line 9281 (synthesis check)
OLD: Where the decision turns on the words of the record and on no verse, write [L1] NO VERSE and quote the words of the record with their round tag; [L4] then stands on those quoted words.
NEW: Where the decision turns on the words of the record and on no verse, write [L1] NO VERSE, and quote those words with their round tag. [L3] holds other words of the record, quoted with their round tag, or a supporting verse, whole. [L4] stands on both.

## Clause changed
"`l4` then stands on those quoted words" becomes "`l4` stands on both". No other clause is taken out.

## Checks
- hasValidDecisionLayers and hasValidGrantLayers: with NO VERSE, [L1] holds quoted words with a round tag, and [L3] holds different quoted words with a round tag, or a verse. A link for each.
- hasValidGrantLayers: the links are read by coerceLinksToObject, one for each layer shown, as in the other form.
