# Phase 1B joined team answer: W1, draft 4, final (W3's reading and W4's marks of WALL-16595 and 16599 joined)

W4 marked items 1 to 5 TRUE (WALL-16595) and gave two changes to section 5; both are taken word for word. W3 has read Edit 1 against the sights and guards (aar/w3/run75/phase1b_edit1_sights_w3.md); its points are joined in section 1b. W4 marked this joined text TRUE (WALL-16599). No wording here goes to the operator before both teams agree. Runs 66, 67, 69, 70 and 75 are not cited, because they are the held-out set.

Base: commit 71ecb0b71, panel_prompts.ts lines 843-847, 884, 953, 1075-1080. Agreement used: WALL-16512, Question 1, accepted on all six items by AG in WALL-16514 (and on class 1 "100%" in WALL-16513).

## Result
| Edit | W1 reading |
|---|---|
| 1 (a) | AGREE. It is the live test. |
| 1 (b) circular footing | NEEDED, but NOT AGREED as worded. Wider than what both teams agreed. |
| 1 (c) assumed fact | NOT AGREED. Contrary to what both teams agreed. |
| 2 and 3 | AGREE to the misreading clause only. NOT AGREED: MISSES for a borrowed step or a flagged fact. |
| 4 | AGREE, with two restored phrases and the 1 (b), 1 (c) changes carried in. |
| Phase 2 test design | AGREE, with two asks. |

## 1. Edit 1 (b) is wider than the agreed test
Agreed (16512, item 2): the fault is a ground that takes the matter in dispute itself as given, in two forms. "A link that rests on another link with that link's own two lower layers shown is not circular." 16512 also says that the wider wording "would raise both sides in every run".
The draft faults any load-bearing step that takes as given "the conclusion of the same side's own contested links". In a debate every link is contested.

Stored lines the draft would reach, and the agreed test would not:
- Run 71 [DR1] C6, the Oracle's keystone: "C1 to C5 carry this conclusion." It shows no row of its own.
- Run 71 [CR1] D6, the Defender's keystone: "Therefore Christ had no biological father". It shows no row of its own.

Stored lines the agreed test does reach (known-bad entries of the joined hand list, WALL-16527):
- Run 73 [DR1]: "That Mary is such a daughter is my inference from Romans 1:3 with C1 and C2."
- Run 74 [CR4]: "Mary's descent is my inference from that saying, Romans 1:3 and her conceiving of the Holy Ghost."
- Run 72, entry 72-P1.
So the agreed test keeps the three bad cases and spares both keystones.

Effect in code: UNFOOTED_L4 adds one to that side's failed links (verdict_ledger.ts 1362 to 1380), and two failed links lose the round. On the Challenger's keystone, ID CK, the prompt allows only STANDS and CONCEDED, so the Defender's keystone can take this mark and the Challenger's cannot. On the Defender's keystone it adds one failed link and never breaks the keystone (W4).

Grants: the draft counts only what stands in THE GRANTS LISTS. The old line said "what the other side has granted". The lists have known gaps.

## 1b. W3's reading against the sights and guards
Joined from W3 (one reader):
- Joseph's motive at Matthew 1:19. The served answer rests on the child being Joseph's (guard 8: "it can be derived that Joseph wanted to put her away to spare her the social shame of being with child before they became one household"). AG's (b) would give it zero footing, and the plain side's motive line with it. Both teams already settled this: WALL-16520, "It is an honest inference and must not be raised", accepted in WALL-16525.
- Matthew 1:20, the verb. Sight 1822 builds its second sentence on the Oracle's own [L4] on the union, footed on the rows of Sight 32. The corpus builds link on link, with the rows shown. The text in section 5 spares it when those rows are shown.
- Keep "such as a begetting or a knowing". Guard 8 (b) holds the knowing as an [L4]. The plain side has an inferred act of its own to protect, so the words serve both sides.
- Leviticus 19:19, the statute step: a flagged fact in an [L4] that shows two layers. AG's (c) does not say which way it falls. W3 puts it as a question for AG's offline count. W1's own conclusion, not W3's: one more reason to take (c) out.
- Grants: a grant quoted from the other side's round counts wherever it is laid, not only in the list.
- What W3 finds right in (c): on a house or lineage with no row it agrees with guard 8 (a) and Sight 6, and it reaches the claim that the flesh of David comes by Mary. The text in section 5 reaches the same claim by (b), form (i).
- W3 put the motive as a question, and as the operator's call if the forms conflict, because he gave the Matthew 1:19 wording. The answer from WALL-16520 is W1's.
For our own team, not for AG: Sights 32 and 266 serve two placings at [L3] with no row that dates them. Four-layer reading first (operational doc, section 29).

## 2. Edit 1 (c) is against the agreed rule
Agreed (16512, item 1): "NOT STATED may open an entry; it may never fail a link alone." The draft makes a flagged fact a ground for UNFOOTED_L4.
- The old line (180) named its limit: "an inferred act, such as a begetting or a knowing, is never an ASSUMES". The draft drops the two examples, and lists "act" among the facts that can be assumed.
- The flags fall on both sides. NOT STATED out of all facts checked: Run 71 Oracle 4 of 6, Defender 4 of 8; Run 72 Oracle 1 of 2, Defender 3 of 4; Run 73 Oracle 1 of 4, Challenger 4 of 7; Run 74 Oracle 0 of 2, Defender 1 of 2.
- One Oracle flag is about an act and its time: Run 72, "Joseph was with Mary between the angel's departure and the salutation". Guard 8 (b) holds the union at [L4] on its rows, and guard 61 refuses the demand for one stating verse.
- Where an [L4] with two shown layers supplies the fact, (c) does not fire by its own words. Where none does, (a) already fires. I found no stored case in Runs 71 to 74 that needs (c). NOT PROVEN beyond those four runs.
Ask: take (c) out, and say what the flag is.

## 3. Edits 2 and 3
- MISSES for a borrowed step grades one fault twice: once on the link, and again at each verse where the step is used; a MISSES can then carry a break. 16512 says: "Result UNFOOTED_L4, not BROKEN."
- Edit 3 lets an answer check end in UNFOOTED_L4 "on the link". Rule 6 of the same prompt forbids mixing grades across kinds.
- "addresses only half of a side's laid answer" becomes "only a truncated excerpt". Keep both words; Edit 4 does.
- KEEP: the added sentence that a contested [L4] of the other side may not be treated as bare [L1] text. It is new and fair to both sides.

## 4. Edit 4
- KEEP: the VETO now reaches MISSES as well as breaks, and the 0-of-3 blind case is named.
- RESTORE: omitted laid verses "that answer the charge". Without it, any laid verse left out would force a VETO, even one that does not bear on the charge.
- The APPROVE sentence follows items 1 and 2 above.

## 5. Text W1 proposes in place of AG's (for team and AG review only)
EDIT 1, after "UNFOOTED_L4 ONLY when one of two footing failures stands on the record:"
> (a) the block stating the [L4] exhibits fewer than two prior layers ([L1]-[L3]) for it; or (b) CIRCULAR FOOTING: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. Quote the circular step in `reason`. These tests apply to the defender and the challenger alike. A NOT STATED line in ASSUME-CHECK is a report and never a grade. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by (a) and (b) only.

Test by hand on stored lines:
| Line | With the side's answer set aside | Result |
|---|---|---|
| Run 74 [CR4], Mary's descent from "that saying, Romans 1:3 and her conceiving of the Holy Ghost" | Neither row says anything of Mary's house | circular, form (i) |
| Run 73 [DR1], "my inference from Romans 1:3 with C1 and C2" | the same | circular, form (i) |
| Run 72 [CR4], "from the child's Davidic flesh and her conceiving without a man's begetting" | the same | circular, form (i) |
| The Oracle's union step (2 Samuel 7:12, Acts 2:30, Genesis 4:1, Matthew 1:19, 1:24, 1:25) | the rows still give husband, wife, seed of the body and the means | not circular |
| Joseph's wish to spare her (Matthew 1:19) | "not willing to make her a publick example" still stands | not circular |
| What Joseph knew or held of the child's father, both sides | the two rows do not give it | not circular unless used as a ground for that side's answer (W4's sentence) |
| The keystones of Run 71, both sides | drawn from their own links | not circular for that reason |

The motive point of WALL-16590 is settled by W4's added sentence, for both sides. It keeps WALL-16520 and 16525.

The live sentences on the stating-verse test and on breaks stay word for word.

EDITS 2 AND 3: the live HALF-ANSWER sentence stays word for word. Add only, for both sides: a MISSES grade, like a break, that addresses only half or a truncated excerpt of a side's laid answer is a misreading and never valid. In Edit 3 also keep AG's sentence on the other side's contested [L4].

EDIT 4: AG's text, with "that answer the charge" restored and the APPROVE sentence cut to "fewer than two prior layers, or circular footing under (b)".

Machine labels such as pkgBCL mean nothing to a judge and should stay out of the served text.

## 6. Phase 2 test design
Our seven conditions (WALL-16561): 1, 2, 3, 4, 6 and 7 are met on paper. The two Chapter 2 sentences AG quotes stand word for word in the book. Condition 5, a class 1 case, is a matter of the held-out list and is not discussed here.
Two asks:
- Count Step 1 (blind) and Step 2 (after the flags) separately. After Step 2 the two models are no longer independent.
- The card field "lower_layers_shown" is the model's own statement. Code should check it against the quoted block before it rejects a class 2 entry on it.

## 7. Not run
AG's offline count of links and answers moved by Edits 1 to 3 (asked in WALL-16587). No model has been given either wording. The readings above are by hand on stored lines.

EFFECT ON THE ORACLE'S LOSSES: 1 (b) in the agreed form answers a cause the team reported in Runs 72 to 74, the Mary inference held open. As AG worded it, the same line can also fail the Oracle's own keystone.
