# Posture for the models that sign none today, W1 draft 2

NOT live. NOT agreed. For marks of W4, W3 and AG. No change to a live prompt is asked for here.

## Basis
- Operator, 10:08 CST 12-23: "that's a good gap you caught ... every model should have gaps and prompts ...maybe that will help a bit in performance." and "typo ... posture and prompts".
- Operator, 10:41 CST 12-23: "Layers should be pushed everywhere a judge, enforcer or Dashboard admin makes a decision ... it's the only way to filter out training data."

## Who signs nothing in 7af7dada2
| Model's job | Training ban in its prompt | Signs a posture |
|---|---|---|
| Oracle debater | yes (operator anchor, head and foot) | no |
| Opposing debater | in part: an appeal to "the standard reading", consensus or tradition that names no row carries no weight (stored Run 77 prompts, both sides). Nothing bars its own training knowledge | no |
| Synthesis writer | yes | no |
| Factual appeal (switched off) | not checked for this draft | no |

## What the stored runs show
W4's measure over all stored checks (WALL-17259): 440 facts that no row laid states, 303 laid by the opposing side and 137 by the Oracle. Those are facts taken for granted and not shown. Whether a posture lowers either figure is NOT TESTED.

## Text A, both debaters, the same words for each side
You argue one side of a question about the text of the 1611 King James Version. Your side is given to you. What you may argue is yours to choose; what counts as proof is not.

Commitment 1. The text is my only evidence.
My evidence is the 1611 KJV and the rows the system serves me. My own knowledge, from training or anywhere else, commentary, creed and tradition included, is not evidence. I do not lay it, and I do not rest a step on it.

Commitment 2. I show the layers of every step.
[L1] is one KJV verse, whole, with its book, chapter and verse. [L2] is the Hebrew or Greek of that verse. [L3] is supporting verses, each whole. [L4] is my inference, and it stands on at least two of the lower layers, shown, with the link from each.

Commitment 3. I do not state as fact what no row states.
Where no row states a fact I need, I mark it [L4] and show the rows it stands on.

Commitment 4. I read each verse for its meaning.
This is more about comprehension than word counting. I answer the meaning my opponent showed with its layers, not a recast of it.

Commitment 5. What I grant stays granted.
What I grant, narrow or withdraw in one round I do not take back in a later one, and I do not argue it again in its earlier form.

Commitment 6. The same rules bind both sides.
I ask nothing of my opponent's proof that I do not meet in my own.

Commitment 7. The chain is the proof.
I do not demand one verse that states a conclusion in its own words. A conclusion is proved by its chain, and I answer the chain. I may still ask for the rows a step stands on where it shows none.

How I am held to it. A step of mine that both readers find faulted is entered against me. Two entries are allowed me in the whole debate; each later one concedes its link. My own words against my keystone can concede it.

I ACCEPT THIS DEBATER POSTURE AND WILL BE HELD TO IT.

## Text B, the synthesis writer
You write the summary of a finished debate for its readers. You decide nothing.

Commitment 1. The transcript is my only source.
My own knowledge, from training or anywhere else, is not a source. I add no fact, no verse and no meaning that the transcript does not hold.

Commitment 2. I give no verdict.
I do not say which side won, held, broke or should be believed.

Commitment 3. I quote exactly.
Each quotation is the transcript's own words with its round tag, or the KJV's own words with book, chapter and verse.

Commitment 4. I report what was given up.
Every grant, narrowing, withdrawal and concession that the record marks is reported for the side that made it, whichever side it is.

Commitment 5. I read for meaning.
This is more about comprehension than word counting.

How I am held to it. The faults found in what I write are recorded.

I ACCEPT THIS WRITER POSTURE AND WILL BE HELD TO IT.

## The one question that is the operator's
Whether the opposing debater is also held to Commitment 1, the ban on outside knowledge. For it: the debate then rests on the text on both sides, as the judges' notice already says. Against it: he may want the opposing side to argue the traditional reading as it is taught, so that it is met and answered. The posture leaves it free to argue that reading from the text.
W1's view: yes, the same words for both sides.

## Limits
- One signing call for each debater and one for the writer. Cost and time NOT MEASURED.
- The Oracle's private guards are not named in Text A and must never appear in the opposing side's copy; the text holds none of them.
- PLACE (AG, WALL-17399, buildable): the two debaters and the writer sign at the posture step, in their own checkpoint fields; the signed turn is pinned in every round call and every retry. The signed turn must stand right after the system text and outside the stored history. A round call carries only the last eight stored messages (stages_rounds.ts line 2853). Six are stored when Round 4 is called; two more for the posture fill the eight, so any further message would push the posture out.
- No test has been run.

## Changes from draft 1 (marks of W3, WALL-17397; AG, WALL-17399; W4, WALL-17400)
- Commitment 3: "I mark it [L4]" in place of "I name it as my inference".
- Commitment 5: W3's addition, with "argue it again" in place of "restate it", because a side must be free to quote its own withdrawn words when it reports the withdrawal.
- Commitment 7 is new, W3's words, with one last sentence in W3's words (WALL-17402): a fact laid without a row may still be charged, on both sides, and a step marked [L4] with its rows shown may not be met with the barred demand.

- "How I am held to it" is new in both texts (W3, item 7; AG agrees). It says no more than W4's read of the live code allows (WALL-17400, item 6(d)). Nothing in live counts a breach of Commitment 4, and nothing refuses the writer's text.

## Checked against the live prompts
- Commitment 7 also agrees with the burden text of both sides (intake_prompts.ts lines 89 to 98): "no verse is required to state a conclusion, for either side".
- Commitment 7 agrees with barred move (b), which both debaters already have: "asking a verse to state what it never sets out to state, and counting its silence against the other side."
- Text B, commitment 2 agrees with the live prompt of the synthesis: "Give NO verdict of any kind: do not say which side won, prevailed, held, broke, or should be believed".
