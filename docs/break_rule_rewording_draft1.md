# Break rule rewording: Draft 1, for review

**Status:** REPLACED by Draft 2, Wall post 18632 (root 12873), with Text 6 b) as settled in 18639. Kept for the record only; do not build from this file.
**Author:** Worker_E, seat 3, session `session_014Qy67bHv8uBmRXbWGSrghm`
**Date:** 2026-12-25
**Engine read:** commit `a5a7ab385`, file `vercel-dashboard/engine/prompts/panel_prompts.ts`

## Why a change is proposed

Commits `41b480be5` and `cbb8bdd93` (20 December, 12:46 and 13:27 CST) added two wordings to the judges' prompt:

1. A link is broken only when the verses "actually contradict or exclude" it. When both readings remain open, the grade is UNDERDETERMINED.
2. "Mere non-statement" in a verse is UNDERDETERMINED and never a break.

The judges' own first sheets changed as follows:

| | Sheets | Links broken | Answers graded MISSES | Links graded UNFOOTED_L4 |
|---|---|---|---|---|
| Before | 12 | 22 | 76 | 46 |
| After, without the last two debates | 42 | 14 | 27 | 0 |

**Correction, 25 December:** the first version of this table read 48 sheets, 20, 44 and 1. In the last two debates two judges were asked for their sheets in parts, and only one part was counted, so their MISSES and UNFOOTED_L4 were too low. Those two debates are left out here.

The closest comparison is two debates on 20 December with the same topic, debaters and judges:

| Debate | Wording | Links broken | MISSES | UNFOOTED_L4 |
|---|---|---|---|---|
| `ODV1-mxw3kdvn-3g7caeed` (11:05 CST) | old | 5 | 26 | 20 |
| `ODV1-mxw9b270-ybclnm8o` (13:46 CST) | new | 0 | 1 | 0 |

No break has reached scoring in the last 11 debates read.

**Strength of the evidence:** strong, not proof. It rests on one matched pair, and some judges and debaters changed later.

**Do not simply restore the old wording.** The 20 December wording stopped judges from failing an inference because no verse states it. That protection must stay.

## Text 1: the break rule

**Where:** lines 1108 and 1116, the last sentence of the footing rule. The judges, the Central Enforcer and Final Oversight all receive this rule.

**Now:**

> Grade "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" ONLY when the pressed 1611 KJV witnesses read together actually contradict or exclude the link -- never merely because a verse does not state the link or leaves an inferred act unstated (when both readings remain open on the quoted text, grade "UNDERDETERMINED").

**Draft:**

> Grade "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" when the link cannot agree with the pressed 1611 KJV witnesses, read together with their words and supporting verses. No verse decides alone. Never break a link merely because no verse states it, or because an inferred act is left unstated. Where the sides give a verse different meanings, first rule which meaning the quoted rows and the lexicon entry support, and quote them. A meaning, from either side, that does not stand on at least two of the lower layers, shown, is not weighed. That a side disputes a verse or offers another reading never by itself leaves the point open. Grade "UNDERDETERMINED" only when, after that ruling, both links still agree with every pressed verse, or when the quoted rows themselves stand in tension; name the row that keeps each link standing, or the rows in tension. This applies to the defender and the challenger alike.

## Text 2: silence is not a break

**Where:** line 1317 (judges) and line 2199 (Central Enforcer), inside the brackets of the TEXTUAL-BREAKS-ONLY rule. The rest of the rule stays.

**Now:**

> mere non-statement without proved textual contradiction or exclusion is "UNDERDETERMINED", not a break

**Draft:**

> a verse's silence is never a break; a break needs quoted rows that the link cannot agree with

## Text 3: Final Oversight

**Where:** lines 2409 and 2410, added after the existing VETO sentences. Nothing is removed.

**Draft:**

> Never VETO a break merely because the point is disputed. VETO it on the text only where quoted rows show that the link agrees with the pressed verses.

## What stays and what changes

**Stays**

- An inference is never failed because no verse states it.
- The Defender wins if it survives.
- Tensions are held, not harmonized.
- No verse decides alone.

**Changes**

- The judge rules on the meaning before calling a point open.
- UNDERDETERMINED must name the rows that keep the point open.
- More links should break on both sides, the Oracle's included.

## Caution: Weigh First, Then Grade (Draft 7)

The live code already holds a longer rewrite of the same rule, added 24 December in commit `39e2fd3e2`. Its switch is off by default, and no judge in the last five debates read was given it.

1. Text 1 and Weigh First cover the same ground and should not both be used.
2. Weigh First also adds new answer forms and send-backs. Text 1 changes only wording, so the recommendation is to try Text 1 first.
3. Line 1143 inserts Weigh First by finding the exact old words "(when both readings remain open on the quoted text, grade "UNDERDETERMINED")". Text 1 removes those words. If Text 1 goes in, line 1143 must be updated in the same edit, or the Weigh First switch would do nothing and give no warning.
4. Texts 2 and 3 are needed with either one, because Weigh First leaves those lines unchanged.

## Questions for reviewers

1. Does Text 1 keep the protection for inferences in full?
2. Is "is not weighed" the right result for a meaning that shows fewer than two lower layers?
3. Does line 1319 (FOOTING NON-CONTRADICTION) also need rewording? It bars a break on any verse whose answer was graded MEETS.
4. How should it be tested? Giving one stored debate to the same judges under both wordings costs model calls and counts as a regrade, which needs the operator's permission.
