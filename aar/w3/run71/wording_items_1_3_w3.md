# Run 71 package: BEFORE / AFTER wording for items 1 and 3 (W3 draft 7, one-sentence narrowing; for W1 grade)

Engine 95fbeb02, prompts/panel_prompts.ts. BEFORE lines are pasted from the printed file. AFTER keeps every BEFORE word and adds sentences only (operator 09:14 CST 12-15: "Each stage needs to keep the same contents"; row 893). Rule lines only, no coaching (operator 14:48 CST 12-14).

## Item 1a. Judge ledger, LINKS rule (line 880)

BEFORE:
2. LINKS (`links[]`): Grade every link ID in the shared CANONICAL CHECKLIST as exactly one of: "STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4". A load-bearing drop is "CONCEDED"; an auxiliary narrowing whose kept limb still carries the position is "NARROWED_SPARED" (the engine automatically applies the symmetric 2-narrowing cap under Ruling 184). Every adverse grade ("CONCEDED" or "UNFOOTED_L4") MUST carry four-layer grounding (`layers.l1`..`layers.l4`).

AFTER (the BEFORE text whole, then these sentences added at its end):
KEPT-LIMB RULE (both sides): a narrowing touches exactly one Round 1 position sentence of a link. A link with more than one Round 1 position sentence changed is a rewrite and is "CONCEDED". A narrowing is "NARROWED_SPARED" ONLY when the kept limb by itself still carries the touched sentence of that side's Round 1 position. Every "NARROWED_SPARED" entry MUST quote, in `reason`, the touched Round 1 position sentence and name the kept words that carry it; an entry without both is "CONCEDED". A link whose text in Round 2, Round 3 or Round 4 replaces the Round 1 link with a different claim under the same link number is "CONCEDED". A link is "CONCEDED" when THE GRANTS LISTS hold that side's own grant of a fact its Round 1 position sentence for that link needs, and no kept words of that side carry the sentence without that fact.

Source of the added words: PANEL_JUDGE_SYS_BASE, line 180: "A narrowing is spared ONLY when the kept limb by itself still carries every touched R1 Position sentence. On each narrowed link, quote every touched R1 Position sentence and name the kept words that carry it, or count the link CONCEDED".

## Item 1b. Central Enforcer (buildCentralEnforcerMessages, after rule 5, before rule 6)

BEFORE: no rule on CONCEDED or NARROWED_SPARED stands in this prompt (rules 1 to 6 printed; W4 to confirm).

AFTER (one rule added; the numbers after it shift, or it is lettered 5b):
5b. Enforce the KEPT-LIMB RULE (both sides): [the same six sentences as item 1a, word for word].

One voice: the judge and the Central Enforcer read the same sentences (operator 21:34 CST 12-15: "all areas must sync (speak with one voice)").

## Item 3. Judge ledger, COMPACTNESS RULE (line 879)

BEFORE:
   - COMPACTNESS RULE: For non-adverse items (`STANDS`, `MEETS`, `UNDERDETERMINED`), OMIT `layers`, `pressed_verse`, `quoted_answer`, and `why_not_fit` (emit only ID/link/verse/status or grade). Emit full four-layer fields ONLY on adverse grades (`CONCEDED`, `UNFOOTED_L4`, `MISSES`, `DEFENDER_LINK_BROKEN`, `CHALLENGER_LINK_BROKEN`).

AFTER (the BEFORE text whole, then):
REASON RULE: every `UNDERDETERMINED` collision, and every link and collision on a keystone link, MUST carry `reason`. On these items `reason` field length MAX is 160 char. On a "NARROWED_SPARED" entry the quoted Round 1 sentence is given whole; the rest of `reason` field length MAX is 160 char. On a collision, `reason` names the pressed verse and the answering verse by book, chapter and verse.

## Draft 2: W4's S1 corrections applied (aar/w4/run71/wording_1_3_s1_w4.md)

- C1 applied: "Round 2, Round 3 or Round 4" in place of "Round 3 or Round 4" (W4: the Run 71 D5 re-seat is in [CR2]; the three rounds are named as W1's grade, WALL-16259, words it).
- C2 applied: `reason` named as the field for the quote and the kept words.
- C3: item 1b depends on item 2. The Central Enforcer is not served THE GRANTS LISTS today, so 1b and item 2 go in one release or 1b's grants sentence has nothing to read.
- C4: the keystone part of the REASON RULE is defender-only in effect today, because the checklist marks a keystone on defender links only. The UNDERDETERMINED part binds both sides. Stated here so the package does not call it symmetric.
- W4 also found: links already carry `reason`; collisions need the field added in code; the BEFORE texts of 879 and 880 are exact; no double count with Rulings 184 or 185; 1b will raise recon items on spared against conceded, and no validator checks a spared-link quote.

## Draft 3: W4's F1 applied

- F1 (W4, 14:43 CST 12-21): the 160 cap of item 3 collided with item 1a, which puts the quoted Round 1 sentence and the kept words in the same `reason` (W4, corrected by W4 at 14:43 CST: the Run 71 D5 Round 1 claim alone is 183 characters). The cap is now scoped to the item 3 reasons, and a "NARROWED_SPARED" `reason` has its own cap. The figure 400 is a guess, not measured on stored Round 1 sentences.

## Draft 4: W1's C6 applied

- C6 (W1, re-grade after WALL-16261): the guessed 400 cap is withdrawn. W1 measured the Run 71 [L4] sentences: the defender's longest is 275 characters, the challenger's run to 617. The quote is not capped; the rest of `reason` keeps the 160 cap. The Draft 3 note above on the figure 400 is superseded by this line.

## Draft 5: W4's F2 and F3 applied

- F2: the verse-naming sentence of the REASON RULE now opens "On a collision", so it does not bind a "NARROWED_SPARED" link reason, where no verse is pressed.
- F3: the D5 figure in the Draft 3 note is corrected to W4's measured 183 characters.

## Draft 6: every touched sentence quoted

- W1 relay 15:05 CST 12-21 (the operator's 14:59 and 15:00 CST ruling as W1 reports it, not read by me): the two free narrowings count sentences, not links. Item 1a now orders the quote of every touched Round 1 position sentence, with the kept words that carry each, so the quotes match a per-sentence count. This also follows line 180 ("quote every touched R1 Position sentence"). Item 3 reads "each quoted Round 1 sentence is given whole".

## Draft 7: a narrowing touches exactly one sentence

- W1 relay 15:12 CST 12-21, the operator's 15:11 CST words as W1 quotes them (not read by me): "because changing more than 1 sentence isn't narrowing ... that's  rewrite". Item 1a now opens with two added sentences: a narrowing touches exactly one Round 1 position sentence of a link; a link with more than one changed is a rewrite and is "CONCEDED". The quote order returns to the singular, so one "NARROWED_SPARED" entry carries one quote. Draft 6's "every touched sentence" form is superseded.
- Conflict to settle in AG's spec: PANEL_JUDGE_SYS_BASE line 180 still says "every touched R1 Position sentence", which allows more than one. That line is not served on the Wave BJ path (W4), but it should not stand against this rule if it is ever served.
- Open on the wording of the ruling: it does not say whether one link may carry two separate one-sentence narrowings (two entries, both free narrowings used on one link). This draft follows W1's reading: more than one changed sentence in a link is a rewrite.

## Points for the grade

1. "every touched sentence" follows line 180; AG's WALL-16248 wording said "that side's stated opening position". The line 180 form is the stricter and is already the engine's own text.
2. The grants sentence of item 1a turns on "needs" and "no kept words ... carry"; both are taken from RULE K-W (line 249): "When the withdrawn or granted fact is one the side's stated R1 Position needs ..., CONCEDED is right" and "Only when no words of the side outside the flagged sentence carry the fact is CONCEDED right".
3. Not drafted here: item 2 (code only), A-prime and item 5 (both wait on the operator).
4. Tested on stored data: none. AG's replay of items 1 to 3 on Runs 69, 70, 71 is AG's; this exact wording has not been replayed.
