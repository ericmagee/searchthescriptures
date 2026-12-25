# THE LINK FROM EACH LAYER, AT EVERY ENFORCER PLACE. Words, draft 1 (W1)

Status: NOT AGREED, NOT BUILT, NOT TESTED. Read on live d6f654a5a.
Order: operator, 10:41 CST 12-23, "Layers should be pushed everywhere a judge, enforcer or Dashboard admin makes a decision"; 22:19 CST 12-23, on "the lack of effort to install the layers"; 18:29 CST 12-24, "layers at all decision moments".
Rule: Follow the Precepts, Chapter 2: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference."
Each of these requests already holds that sentence whole. None gives the enforcer a place to write the link, and no code looks for it.

## 1. THE WORDS: none are new
The paragraph approved for the Close Enforcer by the operator's card (07:29 CST 12-24), character for character, from `CLOSE_ENFORCER_LINKS_APPENDIX_ADD`:

    FORM OF THE LINE: between [L3] and [L4] each line carries one more place, [LINKS], with the link from each lower layer shown to the inference, one sentence for each:
    [L3] <...> | [LINKS] L1: <the link from [L1] to the inference> L2: <the link from [L2] to the inference> L3: <the link from [L3] to the inference> | [L4] <inference>
    A layer marked NOT LAID has no link. A line that lacks the link from a lower layer it shows is sent back once. After that, a line without it is not entered.

Send-back: the approved clause `CLOSE_ENFORCER_LINKS_RETRY_CLAUSE`, and the reason "[LINKS] does not hold the link from [L1] to the inference" (the same for [L2] and [L3]).
One switch for all the places, default OFF. OFF: every request is the live one, character for character.

## 2. WHERE

| # | Place | The line it writes | Send-back today | Ran in Run 78 |
|---|---|---|---|---|
| 1 | Assumption check, both enforcers | STATED, NOT STATED, INFERRED ACT | yes, one | yes |
| 2 | Press check, same request | FOOTED, NOT FOOTED | yes, one | yes |
| 3 | Synthesis enforcer | AGREE, DISAGREE | yes, one | yes |
| 4 | Conceded ground check | CONFIRMED, NOT CONFIRMED | NONE | yes |
| 5 | Second enforcer on a confirmed forfeit | APPROVE, VETO | yes, one | not seen in the stored calls |
| 6 | Closing contradiction check of the judges | CONFIRMED, NOT A CONTRADICTION | to be read by W2 | not seen in the stored calls |
| 7 | Factual appeal (the judge's own answer) | CHANGE | to be read by W2 | not seen in the stored calls |

The other callers on Wall 17877 (its numbers 1, 2, 3, 5 and 6) belong to the older panel path. W4 found that a ledger panel does not reach them (Wall 17943 item 7). W2 confirms this. If one is reached, it is added here.

Place 4: a line that fails its layers is held at once, with no send-back. The approved words promise one. So place 4 gets the one send-back, for the lines that lack a layer or a link, on both sides alike.

## 3. WHAT THE CODE DOES
1. The check is `checkCloseEnforcerLinks`, the one the Close Enforcer uses. It is called beside the four-layer check at each place, never inside it.
2. The send-back asks for the links only. "Keep your verdict unchanged" stands in the send-back of places 1 and 2 today and stays.
3. After the one send-back, a line without its links is not entered: it is HELD, as a line that fails its layers is today. No grade of a judge is changed.
4. The KJV words are passed to the check at every place (the fault of Wall 17956 item 5).

## 4. WHICH SIDE A HELD LINE HELPS. To be counted before the switch goes ON
- NOT STATED or NOT FOOTED that is held helps the side it was written against. STATED or FOOTED that is held helps the other side.
- A CONFIRMED forfeit that is held helps the side charged.
The rule is the same for both sides. Whether it falls evenly is a count: in the test, held lines are listed by side and by verdict.

## 5. WRONG ANSWERS TO TRY FREE, each on a line about the Defender and on one about the Challenger
1. No [LINKS] place. Goes back.
2. [LINKS] with only L1 where [L1] and [L3] are shown. Goes back.
3. L2: written as a link while [L2] is NOT LAID. The layer has no link; the line passes on L1 and L3.
4. A link that only repeats the verdict ("this shows it is NOT STATED"). NOT caught by code unless `isSubstantiveLinkValue` refuses it: W2 states which.
5. A link that quotes words found in no cited verse and in no round. Goes back.
6. [L1] NO VERSE in the synthesis enforcer, with quoted words of the record. Passes when each shown layer has its link.
7. A blank reply. As today.

## 6. TEST, one paid run on the stored rounds of Run 78, after W4's grade
Places 1 to 4 by the live enforcers, with the Close Enforcer's own link test joined, so that one yes covers all the enforcer links. The four calls cost about $0.35 in Run 78, without the added text and send-backs. W2 gives the cost and the stop.
PASS: every line entered carries a link for each lower layer it shows; no verdict changed by a send-back; W3 and W4, apart, find no link that says something its layer does not say on more than one line in ten.

## 7. LIMIT
The check finds a missing link. It does not find a link that is written and wrong. That is the separate question of whether each layer carries the claim.
