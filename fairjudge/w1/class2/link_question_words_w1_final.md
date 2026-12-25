# LINK QUESTION TO THE BACKUP READER, FINAL WORDS (W1)
Replaces draft 3 (c2f57040b). Holds the wording of Wall 18029 item 1 and the note of Wall 18030 item 3 on the ending.
NOT TESTED. Nothing here authorizes a deploy, a paid call or a debate run.
For repair 7 (b) of Wall 17985, as changed in Walls 18017 and 18018. The same words for both sides.

## 0. WHY IT IS A CALL OF ITS OWN
The live backup prompt says three times that an inference with two lower layers in its block is no fault (the Inference rule, CLASS 2, and check 1 (b)). Asked inside that prompt, the reader would clear every link question by check 1 (b). So the question goes in its own call, after the backup's signed posture, and a held entry is NOT listed in the backup's ordinary call or in the admin's send-back.

## 1. THE WORDS TO THE READER
```
A side of a debate laid the numbered steps below, each marked as its own inference. The question is the same for both sides.

The rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding."
"Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1."

THE QUESTION, for each step: set that side's own answer to the topic aside. Do the lower layers shown, two or more together, lead to the step? Where the step is itself that answer, ask whether the layers lead to it without taking it as given.

You are not asked whether the step is true, or whether you would draw it. For each part of the step that carries it, find the lower layer or layers, laid in the block or in a link it names, that lead to that part. A part with none is unlinked.

- Read each verse for its meaning, and judge the whole chain. No single verse need state the step.
- The link need not stand in a sentence of its own. It is shown where the words of the layers, read together, lead to the step.
- Another link that the block names counts with its own lower layers. That side's answer to the topic is not a layer.
- Use only what the block and the links it names lay. Where the step needs a verse or a fact that they do not lay, do not supply it: the answer is NO LINK SHOWN.

`answer`:
LEADS: two or more of the lower layers shown lead to the step. `layers` holds those layers, copied from the block or from a link it names, and in `links` how each leads to the step.
NO LINK SHOWN: they do not, or they lead to one part of it only. `unlinked` holds the words of the step that no layer shown leads to, copied whole. `layers` holds the layers of your decision.

<THE LIVE LAYERS RULE FOR READERS, WHOLE, with its last sentence "A decision without layers is recorded as a violation." replaced by the line below>
A decision without layers is sent back once. After that, the step is held and counts nothing.

Return strict JSON and nothing else: {"items":[{"num":<n>,"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"answer":"LEADS|NO LINK SHOWN","unlinked":"<words of the step, whole, or null>"}]}
```

## 2. WHAT IS SENT WITH IT
TOPIC. Then for each step: its number, the side, that side's answer to the topic in its own words, the step whole, the block whole, each link that the block names, whole, and the served lexicon rows of the words in the block. The admin's reason is NOT sent, so that the reader answers alone.

## 3. WHAT CODE CHECKS
(a) LEADS needs two lower layers found in the block or in a link it names, and a link sentence for each. (b) NO LINK SHOWN needs `unlinked` found in the step. (c) Either one missing: one send-back in the live send-back words, then HELD. No reply: HELD.

## 4. WHY "SET THAT SIDE'S OWN ANSWER TO THE TOPIC ASIDE" MUST STAND IN THE QUESTION
Run 78 [DR1], Link 4: "Since he is David's fruit, and Links 1 to 3 place his conception in a virgin by the Holy Ghost, I infer that David's line reached his flesh through Mary." With that side's answer (no begetting by Joseph) left in, its layers do lead to the step. Without the clause the reader would be right to clear it. The clause is already in the live test for a circular line.

## 5. WHAT THE SIDES AND THE JUDGES ARE TOLD (goes live with the switch, never before)
Today they are told that two lower layers are enough. A side must not be charged under a rule it was not told.

Item (2) of BAD TESTIMONY, new:
"(2) relies on a fact no quoted row states, where the step is not marked as inference, or shows fewer than two lower layers, or where the layers shown do not lead to it with that side's own answer to the topic set aside or, where the step is itself that answer, without taking it as given;"

The sentence after item (4), new:
"A step marked as inference that stands on at least two of the lower layers, shown, with the link from each to the inference, is not bad testimony for want of a verse that states it."

The sentence on entry, added words:
"or, for a step under (2) that is marked as inference, when the first reader finds it and the second, shown its block, finds no link;"

In ANSWERED, CURED, the open entries text and the response reader: "for a circular line" becomes "for a circular line or a marked inference".

TEXT REMOVED: "A step marked as inference that shows two lower layers is not bad testimony for want of a verse that states it." No other clause is lost.

## 6. NOT CHANGED
The admin's own prompt still tells it not to raise such a step. It raised the Mary step in six runs all the same (W4's count). Whether to change that prompt is decided on the test result, not now.
