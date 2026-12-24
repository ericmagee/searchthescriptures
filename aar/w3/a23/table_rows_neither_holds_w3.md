# W3, A23: rows of my table of layers at every decision that neither AG's table (Wall 17637) nor W4's check (Wall 17686 A) holds
Code printed at the LIVE commit d22cc7e2e unless a row says otherwise. Form and code only; no doctrinal finding. NOT TESTED on a stored reply unless said.

## Row 1. The form test under most judge and oversight gates passes placeholders (RUN)
Where: core/verdict_ledger.ts, hasFourValidLayers with countLowerLayers; called at 16 places in that file (count by grep of "hasFourValidLayers(").
What it tests: two of l1, l2, l3 are non-empty text, and l4 is non-empty text. Nothing else.
Run (copy of the two functions, file four_layers_form_test_d22cc7e2e_w3.ts):
  true   two real lower + l4
  true   NONE, NONE, l4
  true   NOT LAID x2, l4
  true   dash, dash, l4
  false  one lower + l4
  false  two lower, l4 empty
  true   two lower, l4 NONE
  false  undefined
  false  null fields
Effect: a judge override of an entered concede, a reply to a reconsideration, an answer to an Oversight finding, an Oversight VETO or APPROVE all pass with "NONE" written in two lower layers. AG row 6 and W4 say "form only"; neither says a placeholder passes.
SOLUTION: these gates call the one shared function that the links form repair already uses (placeholders refused, links required), the same on both sides. Tested first on the stored replies of Runs 73 to 78 so that no true layered answer is refused.

## Row 2. Final Oversight ENFORCE_CONCEDED on a link that is not the keystone needs no layers
Where: core/verdict_ledger.ts, the Final Oversight sweep; the code's own comment: "Non-keystone `NARROWED_SPARED` link (`A3`): requires >=1 quoted span in `reason` (does NOT require `hasFourValidLayers(ov.layers)`)".
Asked: yes (the Oversight form has layers). When missing: the decision still acts on one quoted span. It turns a NARROWED_SPARED link to CONCEDED, or sends the finding to the judge where findings go to the judge only. Which of the two is live: NOT CHECKED.
Carrying check: none.
SOLUTION: the same test as the keystone branch (layers by the shared function), refused with its own reason when missing. Same for both sides (the branch is by link, not by side).

## Row 3. The judge's answer to a Final Oversight finding (CORRECTED or KEPT)
Where: prompt PHASE2_V5_FINDING_PROMPT (asks l1 to l4, "on at least two of the lower layers shown"); check in core/verdict_ledger.ts.
Asked: yes. `links` field: NOT asked (this prompt is not among the places of core/readers_layers_rule.ts: P1, P2, P3, P5, P6, OVERSIGHT, CENTRAL_ENFORCER, GRANTS, READER_POSTURE).
When missing: the answer is listed as form invalid with the reason "must include valid four-layer grounding"; what the engine then does with a form invalid answer: NOT READ.
Carrying check: none (Row 1 test).
SOLUTION: add the `links` sentence here when the judges' layers commit is joined, through the shared function.

## Row 4. Reader posture acceptance (READER_POSTURE)
In the places list of core/readers_layers_rule.ts; AG's table has no row for it. Missing layers: record only (read at ca2b23df5, not printed again at the live commit).

## CORRECTION to my own scratch table (never posted)
It said the P4 keystone prompt and the V5 finding prompt do NOT ask layers. Printed at d22cc7e2e, both ask l1 to l4 in their own form; what they lack is the `links` field. The P4 prompt is no longer called in the orchestrator (the Order 7 keystone prompt is called in its place), so it is W4's Order 7 row, not a new one.

## Not carried further
Collision four parts, the E-LAY scan of judge prose lines, the summary writer and the debaters' round audit are inside AG rows 1, 2, 4, 5 as far as I read. Bad testimony entry lower layers (computeLowerLayersShown), the Close Enforcer VETO, QR round and factual appeal: NOT READ.
