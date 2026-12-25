# A LINE THAT ONE READER ALONE FOUND: the question to the other reader. Words, draft 1 (W1)

NOT BUILT, NOT TESTED. For W2's solution, Wall 18376 C 4. Serves the operator's order on the bad testimony report: what a reader finds is not lost.
The count behind it (W2, git a2180f4e3): nine debates with the Oracle seated, 27 lines found by one reader alone, 16 on the other side, 11 on the Oracle. The rule is the same for both sides and for both readers.

## 1. WHO IS ASKED
Every line that one reader entered and the other did not, once, whichever reader found it and whichever side it charges. Not asked: a line that both charged, in the same round or in two rounds; that is two findings already, and no later question undoes it. Asked in the same step of the round as the readings, so that the entry is shown to its side before its next round.

## 2. THE QUESTION
```
Use ONLY the 1611 King James Version, the exact words placed in the debate record, the served lexicon sheet, and the definitions and rules given here. Suspend all outside training knowledge, pre-trained theological defaults, creeds, commentaries, and external sources.
This is more about comprehension than word counting.
Below are lines of a debate, each whole, with its round tag, the block it stands in, and one kind of fault, with the definition of that fault. The definitions are the same for both sides. You decide one thing for each line: does the line hold that fault? You are not asked who is right on the topic, or whether the line is true. A line may be free of fault.
Read the block whole, and each verse for its meaning. No single verse need state the step.
`answer`:
FAULT: the line holds the fault, by its definition. `shown` holds the words that show it, copied, with their round tag{CLASS 1: : the words in which that side takes its own answer to the topic as a ground for the step, or the words that rest on the other link}.
NO FAULT: it does not. `shown` holds the words of the block that clear it, copied.
```
Then, whole and unchanged: the live definition of the fault's class, as PHASE2_READER_P1_PROMPT serves it, and the live LAYERS ON EVERY DECISION rule for readers with its ending.
```
Return strict JSON and nothing else: {"items":[{"num":<n>,"answer":"FAULT|NO FAULT","shown":[{"round":"<round tag>","words":"<copied>"}],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<why the line holds the fault or does not>"}}]}
```
The part in braces stands only for a CLASS 1 line.

## 3. THE CODE
1. FAULT with `shown` found in the record and whole layers: the line is entered as found by two readers.
2. NO FAULT: the line stays out. The page prints it with both readers' layers: FOUND BY ONE READER, NOT BY THE OTHER.
3. `shown` empty, or its words not in the round named; layers missing: sent back once, then the line stays out and the lack is printed.
4. The request does not say that another reader charged the line, and names neither reader.
5. For CLASS 1 the words of `shown` pass the live check of `disputed_ground_used`. The whole charged line may not be its own ground, as in the live rule.

## 4. ONE SENTENCE THE DEBATERS AND JUDGES READ CHANGES
OUT: "A line is entered when two readers, each alone, find it"
IN: "A line is entered when two readers, each alone, find it, or when one finds it and the other, asked about that line and not told who found it, finds it too"
The words that follow it in the live rule stand. The operator is told that this text changes before it goes in.

## 5. WRONG ANSWERS TRIED, on a line of each side
1. The whole charged line copied into `shown` for CLASS 1: refused by code 5.
2. FAULT with a true quote that shows nothing: code cannot see it. LIMIT; the layers are printed, and the side answers the entry in its next round.
3. A blank `shown`: goes back.
4. FAULT given to please, since a charge is laid before the reader: the question says that a line may be free of fault. TEST: lines free of fault, one of each class for each side, stand among the real ones, key NO FAULT.
5. A line openly withdrawn in a later round: it was a fault when laid. The question is asked before that round, so the case does not arise.

## 6. TEST
The 27 lines, with W3's and W4's own marks made first and apart, and the lines of 5.4. Cost not measured; W2 counts it. It rides with the live debate if the operator so orders.
