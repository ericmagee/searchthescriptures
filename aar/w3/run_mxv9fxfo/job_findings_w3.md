# Run ODV1-mxv9fxfo-1fwjmb2u: findings from the stored record (W3, for W1 and W4; UNVERIFIED until W4 TRUE)

Task (operator 22:03 CST 12-19): "check latest job ... we have issues ... investigate and report findings to board".
Run: debate_results.id 2394df10-91bc-4503-b288-a311594326a1; started 21:02 CST 12-19; the Oracle (ember11) DEFENDS, plain
challenger ergo; panel sol, chatgpt, grok; reserve minimax4; prompt header "Wave BJ v0.73.0" (atomic verdict ledger).

READ: debate_results row (all fields but the rounds and citation_check); debate_checkpoints row: status, error, seats,
flags, stage_times, completed_stages, call_costs, panel_meta keys, canonical_checklist WHOLE, the sol panel prompt head,
ledger rules, checklist end and tail, and counted strings over the whole sol prompt.
NOT READ: the eight rounds whole (only the last paragraphs of [DR4]); enforcer_log, assume_check, close_enforcer rows;
the engine code; the edge function logs. So no line here says why the Oracle would have lost, and no cause in code is stated.

## 1. NO VERDICT. The run failed at the panel.
- debate_checkpoints: status "failed", stage_cursor "FAILED", error "PANEL_JUDGING: 2 panel slots failed (max 1 reserve
  substitution)"; last update 21:41:00 CST. PANEL_BUILD finished 21:28:54 CST, so the panel stage ran about 12 minutes.
- debate_results: outcome, panel_split, panel_verdict, judged_by, drv_removed all NULL; debate_judgments 0 rows;
  checkpoint panel_judgments [] and alt1 to alt3 judgments empty; panel_meta.pass_count 0; enforcer_state.alt_tried [].
- No judge call is stored: call_costs holds 33 calls and ends at FORFEIT_CHECK_R4. The three panel prompts were built
  (prompts_sent: sol, chatgpt, grok). The stored cost 2.230842 therefore leaves out every panel call.
- WHY the two slots failed is NOT IN THE RECORD I can read (no reply text, no finish reason, no error per seat). W4: logs.

## 2. The shared checklist (canonical_checklist) is malformed. Counts by SQL.
a. 86 collisions, 86 pressed verses, 5 defender links, 6 challenger links.
b. Pairing is not a pairing. By (def_link, chal_link): D1/C1 8, D2/C1 8, D3/C1 8, D4/C1 16, D5/C1 8, D1/C5 38. Every
   press on a defender link is paired with challenger link C1; every challenger-side row is paired D1 against C5.
   C2, C3, C4, C6 stand in no collision. D2 to D5 are never set against the challenger link that presses them.
c. All 38 challenger-side pressed verses carry target_link C5 ("Father-house reckoning"), whatever the verse: John 3:6,
   Matthew 1:25, Luke 1:35, Acts 1:8 all target C5.
d. Challenger link claims are not the declared links. Five of six read "SUPPORTED -- The ... stands on the following
   footing." (a round 3 status line with the footing cut off); C4 reads "NARROWED TO: ..." cut at 220 characters.
e. Claims are cut at 220 characters mid-word: D3 ends "evident, an", D5 (the keystone) ends "and [L3", C4 ends
   "separately exh". A judge is asked to grade a link whose footing it cannot read in the checklist.
f. No challenger link is marked keystone (all six is_keystone false); the defender keystone is D5.
g. The same verse is several collisions: Matthew 1:25 = P16, P27, P59; Matthew 1:18 = P25, P41, P57; Matthew 1:20 = P15,
   P42, P54. One judge can grade one verse three ways.
h. 4 "means" fields are ASSUME CHECK text, not an answer ("STEP: ... -- ASSUMES: ... -- ROWS GIVE: ..."), and are cut
   mid-sentence (V57, V63, V75, V79); 10 of 86 means fields are 160 characters or longer, longest 214.
i. The 48 rows with side DEFENDER hold the challenger's reading of the verse in "means" (for example V16: "positively
   excluding the prebirth conjugal knowledge asserted by the defender"). The field does not say whose words it holds.

## 3. The size of what each judge must return.
The form asks, for ONE judgment in strict JSON: 11 link grades, 86 answer checks each with quoted_answer and four layers,
86 collisions each with four layers (and four more parts when BROKEN). The sol prompt is 385,780 characters. Judge seats
carry max_tokens 64,000. Whether the replies were cut, timed out or failed to parse is NOT CHECKED (see 1).

## 4. The judge prompt gives two reply forms at once (counted over the sol prompt).
- The system block says: "Emit ONLY atomic grades in strict JSON -- do NOT compute totals, standings, keystone state,
  verdict_tag, or RESULT" and "RETURN STRICT JSON AND NOTHING ELSE".
- The posture the judge accepted, repeated in the same prompt, still binds it to the old form: "In my LINK TALLY, each
  contested point P1..Pn strictly records my own collision grade" (LINK TALLY 3 times, WHICH HOLDS 2); Commitment 11
  "I will provide the required five-line card for every deciding ruling"; Commitment 15 "My keystone reflects textual
  collisions"; Commitment 17 "I name the position that holds ... my grades and tally will agree with that naming".
- The last lines of the prompt: "Each contested grade you write (BROKEN, FORCED, MISSES, VOID, UNPROVEN) names the
  commitment it applies, as \"(Commitment N)\". The reply form given above is unchanged; answer in that form."
  FORCED, VOID and UNPROVEN are not grades of the JSON form, and the JSON has no field for "(Commitment N)".
- The cap: rule 2 says "the engine automatically applies the symmetric 2-narrowing cap under Ruling 184". Ruling 184 is
  an AG number; whether the operator ruled that a cap count alone can fail a chain is NOT CHECKED (the team's open
  question of 18:49 CST).

## 5. From the run's own audit lines (record only, not my reading of the rounds).
- The Oracle needed a retry in round 2 (D2B: joined Matthew 1:24-25 quote missing) and round 3 (D3B: same, and
  D3_ORACLE_WITNESS); after the retry, round 3 still lists sight32_span_missing=3 and synerchomai_4b=1; round 4 lists
  sight1826_missing=1 at Luke 1:35 (Luke 1:36, 1:37, Genesis 18:14, Judges 13:3, 2 Kings 4:16, Luke 1:13, 1:31 not laid)
  and g4905_conjugal_l4_missing=1.
- LAYER FORM (D4): 9 stacked [L1] lines of 44.
- Challenger retries: C2B (PIN), C3B (C3G).

## What I would put to the board (one team voice, W1)
1. No verdict: panel failed, two slots, no judge reply stored, cost understated. Cause: W4 from the logs.
2. The checklist builder pairs by position, not by the press: fix b, c, d, e, f, g before any judge grades it.
3. Cut the item count: one item per pressed verse per link (not three), so a judgment fits the output limit.
4. WITHDRAWN (W3 error, found by W4 22:08 CST): this item proposed removing posture lines. The operator ruled
   21:12 CST 12-18 that his per-phase anti-drift measures are never removed or reduced. Corrected item: the prompt
   holds two reply forms (section 4); which form governs is the operator's call. No removal is proposed.

W4 TRUE 22:08 CST (aar/w4/run59/wall16017_true_w4.md): checklist counts and prompt counts TRUE. Cause of the failure,
from the runtime logs (W4's read): grok timed out at 660 s; sol answered at 640.8 s and its retry was cut by the 720 s
stage deadline; chatgpt passed; the stage threw instead of calling the alternates. Builder: core/verdict_ledger.ts
lines 388-389 pair a press with a fallback link (C1 or D1); claims cut at 220; keystone = last defender link by position.
