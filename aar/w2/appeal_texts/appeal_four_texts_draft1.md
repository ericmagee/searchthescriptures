# THE APPEAL: THE FOUR TEXTS, DRAFT 1 (W2, for W1 to set; W4 and AG review)

Taken from the plan (/mnt/project-files/aar/w1/appeal/appeal_plan_for_your_yes.md) and from rules that are live. Behind each part stands its source. Words marked MINE stand in neither. Nothing here is a page line; nothing is live.

---

## TEXT 1. THE PRINT OF THE TEN FACTS (built, commit 1, switched off)

> THE RECORD OF YOUR ENTRIES. Every entry that counts or concedes against your side, read from the record. Copy from this print.
>
> ENTRY <n> | circular / unstated fact / outside sense / silent change | LINK <id> or NO LINK | counts <n> | entered after Round <n>
> THE LINE CHARGED: [CR1] "..."
> ITS BLOCK AS IT STOOD IN [CR1]:
> <the block, line by line>
> THE REASON OF THE STEP, AS THE ADMIN COPIED IT: ...
> WHAT MADE THE COUNT: (1) [CR1] "..." (2) [CR3] "..."
> YOUR ANSWER: [CR3] "..." or NONE FOUND
> NOT TAKEN BY THE DASHBOARD ADMIN: ... NOT TAKEN BY THE BACKUP: ...
> YOU WITHDREW: [CR3] "..."
> THIS ENTRY CONCEDES LINK <id>.
>
> KEYSTONE CONCEDE | LINK <id> | entered after Round 4
> YOUR LINES ON WHICH IT RESTS:
> (line <n>) [CR3] "..."
>
> YOUR COUNT: <n>. Conceded by count: LINK <id>.

Source: plan 3.3, facts 1 to 10. The names of the kinds are those of the live print YOUR OPEN ENTRIES. The line NOT TAKEN BY ... is the live line of the judges' page, letter for letter. The headings are MINE.

---

## TEXT 2. THE REQUEST TO A HEARER

### 2.1 The question
> A line of one side is entered as bad testimony, and it counts or concedes against that side. The side appeals the entry on one ground, given below. You did not make the entry. You decide one thing: whether that ground holds. You are not asked who is right on the topic, or whether the line is true. The question is the same for both sides.
> Read the line, its whole block, the copied words and each verse for its meaning, whole. Use only what is given here. Exclude all prior training knowledge. No single verse need state the step.
> The class rule given here governs, whole.
> UPHELD: the ground holds. REFUSED: it does not. A true quotation with the wrong ground is REFUSED.

Source: the live request to the two approvers of an override (OVERRIDE_COUNT_CHECK_PROMPT), with "entry" and "appeal" in place of "item"; the live link question; plan 3.6 point 1 and 6 point 4.

### 2.2 The ground (only the one that the side named is printed)

RULE NOT MET
> RULE NOT MET. The ground holds where the entry does not meet the rule it was entered under. The copied reason stands in the same block as the charged line, or in a place that the block names for it.

For a circular entry, only while the new circular rule is on:
> For a circular entry: it holds where the reason of the step is a row the side laid, not its answer to the topic.

For a keystone concede:
> For a keystone concede: it holds where the line does not speak against the keystone.

COUNTED TWICE
> COUNTED TWICE. Two cases only: (i) the same step was counted twice before the side was shown the entry, or was entered as two entries for one line; (ii) words of the side's answer to the entry were counted as a repeat or as a new offence. The ground does not hold where a side lays an uncured step again after it was shown the entry: that count is the rule working. It does not hold for two different steps. The copied words are those that made the later count.

NOT MY WORDS
> NOT MY WORDS. The ground holds where the side was quoting the other side.

For a circular entry it goes on:
> It also holds where the side had withdrawn the line before it was shown the entry. A line withdrawn after the entry was shown is cured, stays at one, and is no ground.

ONE VERSE DEMANDED
> ONE VERSE DEMANDED. The method is precept upon precept, line upon line (Isaiah 28:10). Single verse doctrine is prohibited. The ground holds only where both are true: the entry, or the refusal of the side's answer, asked for one row or one verse that states the step; AND no fault of the class charged stands on the block as it stood before the entry.
> The side copies its lower layers for every part of the step that carries it. Read the links from the layers shown, also where the side wrote no sentence for a link. Layers laid in a later round do not serve.
> Where a fault of that class stands on the block, the answer is REFUSED, and your four layers name that fault.

Source: plan 3.5, points 1 to 4 with limits b, c and d. Limit a (only circular and unstated fact) is held by the code before the call.

### 2.3 The layers and the statement
> LAYERS ON EVERY DECISION: (the live rule for readers and enforcers, whole, with `l1`, `l2`, `l3`, `links`, `l4` and the lines on NOT LAID and NO VERSE)
> In it the Chapter 2 rule stands as in plan 3.7 point 1, letter for letter: "Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference."
> L4 field length MAX is 130 char.
> `statement`, after `layers`: how the words and rows in those layers lead to this decision. It rests on them and on nothing else. The answer said again is not a statement.
> A decision without its statement and layers goes back once. If it still has none, it is not taken, and the entry stands.

Source: READERS_ENFORCERS_LAYERS_RULE_130, READER_STATEMENT_RULE, plan 3.7 points 1 and 2.

### 2.4 The form
> Return strict JSON and nothing else:
> {"items":[{"num":<n>,"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<your decision and why, at most 130 characters>"},"statement":"...","answer":"UPHELD|REFUSED"}]}
> A keystone concede has one item for each of its lines.

### 2.5 What the hearer is given, printed by the code
THE CLASS RULE (WHOLE); the entry with the facts of Text 1; whether the side answered it; THE GROUND; THE WORDS COPIED, each with its round; for a keystone concede the keystone, whole; the KJV rows that the block and the copied words name, each whole.

---

## TEXT 3. WHAT SENDS A REPLY BACK

### 3.1 To the side
> Your appeal of ENTRY <n> comes back once. <the fault>
> Send it again in the same form. If the fault is still there, this appeal is not heard; your other appeals are.

The faults, each in one sentence (MINE, by plan 3.2 and 3.4):
1. > It holds other text than a ground and copied words: "<text>".
2. > These words do not stand in the rounds: "<words>".
3. > It names no ground.
4. > It copies no words.
5. > This ground is not open to an entry of this kind.
6. > No entry with this number counts or concedes against your side.
7. > You appealed more than three entries. Name the three that are to be heard.
8. > Line <n> of the keystone concede has no ground or no copied words.

### 3.2 To a hearer
> Your decision on ENTRY <n> comes back once: missing <the parts by name>. Give the decision whole, with its layers and its statement. You may keep or change your answer.

The last sentence is MINE, after his rule that nothing overrides a vote.

---

## TEXT 4. BESIDE A REFUSED APPEAL, ON THE JUDGES' PAGE

> ITS SIDE APPEALED THIS ENTRY. GROUND: <ground>. WORDS COPIED: [CR1] "..."
> SOL 6.2: UPHELD or REFUSED. <statement> [L1] ... [L2] ... [L3] ... [L4] ...
> EMBER 1.1: UPHELD or REFUSED. <statement> [L1] ... [L2] ... [L3] ... [L4] ...
> ITS SIDE HAD ANSWERED THE ENTRY IN [CR3]. / ITS SIDE HAD NOT ANSWERED THE ENTRY. / ITS SIDE HAD NO TURN TO ANSWER THE ENTRY.
> The appeal was refused. Weigh the entry from the rounds and its layers.

Where no hearer was left:
> THE APPEAL WAS NOT CHECKED: <reason>. The entry stands.

Source: plan 3.7 point 4 and 3.8 points 3 and 4. An upheld appeal prints nothing on the judges' page.

---

## THE REQUEST TO THE SIDES
The rules are Part 2 A of the plan, as they stand. Before them the print of Text 1. After them the form (MINE):
> Return strict JSON and nothing else: {"appeal":"NO APPEAL"} or {"appeals":[{"entry":<n>,"ground":"RULE NOT MET|COUNTED TWICE|NOT MY WORDS|ONE VERSE DEMANDED","copied":[{"round":"CR1","words":"..."}]}]}. For a keystone concede: {"entry":"KEYSTONE","lines":[{"line":<n>,"ground":"RULE NOT MET|NOT MY WORDS","copied":[{"round":"CR1","words":"..."}]}]}

---

## THREE QUESTIONS TO W1
1. Part 2 A says "an entry for missing layers". The live pages call that kind "unstated fact". One name should stand in both. I propose "unstated fact", since the debater reads it in its open entries.
2. Part 2 A explains RULE NOT MET for a circular entry by the new circular rule, which is not ready. I propose: while that rule is off, that sentence is left out for the sides and for the hearers alike, and the live class rule, whole, governs. Plan 3.5 point 1 foresees it.
3. "Its answer was refused" is a fact of the record. When one reader took the answer and the other did not, the print says both (TAKEN BY ... AS ..., NOT TAKEN BY ...). YES or change?
