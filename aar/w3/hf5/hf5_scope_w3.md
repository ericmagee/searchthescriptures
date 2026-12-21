# W3 scope check: Wave BJ Hotfix 5 (v0.73.5), WALL-16148

Deliverable (operator, 19:59 CST 12-20): "tell team to check wall". Second pass after the operator's 20:09 CST word "why did you half investigate".
Base 5da3c341 (live v0.73.4) against d00d8d27. Read whole by me: the diffs of stages_panel.ts, panel_prompts.ts, stages_intake.ts, stages_persist.ts, transports.ts, stages_rounds.ts, intake_prompts.ts, the three older test files; applyReconsiderationAndOversight (core/verdict_ledger.ts, unchanged); selectBackupEnforcer. NOT READ: tests/phase71 (578 new lines), the offline SQL patch for dash_judge_lineup.
UNVERIFIED until W4 gives TRUE. Proposes no removal of any prompt measure.

## ITEM 1. 0/3-blind break guard
1a. What it does (code read): a break grade from the Central Enforcer on a collision is not sent to the judges when no seated judge broke that collision blind. A break that one judge made blind is still sent to the other two.
1b. Against Run 66: it stops D5 (0 of 3 blind). It does NOT stop D4 (spark broke it blind), and D4 is the break the operator ruled a misdirection (WALL-16144, 16146). AG's replay line says the same ("passes P2 (1/3 blind)"). D4 then rests on Item 2 alone.
1c. Replay outcome NOT STATED by AG: with D5 blocked, sol and spark carry one break each. W4 (run66 asks, item 2): one break reads DEFENDER WINS. If so Run 66 replays 3-0 for the defender while the D4 misreading still stands in two ledgers. W4 to confirm by the derive rule.
1d. Gap: applyReconsiderationAndOversight is unchanged and applies any ACCEPT reply whose item is in the reference table; it does not test that the item was sent. A judge that answers an item the guard held back would still have it applied. The reconsideration prompt lists only the sent items, so this needs a judge to volunteer it. NO RULE COVERS IT.
1e. Trade to name: the guard makes the blind panel final on breaks in both directions. In Run 66 two of the three blind ledgers were byte-identical with no layers (WALL-16132 A). A real textual break that all three such ledgers pass over can no longer be restored by the enforcer, for either side.

## ITEM 2. Ignored-laid-verses check at final oversight
2a. The rule was already served in Run 66. panel_prompts.ts line 884 (judges) and line 952 (Central Enforcer), unchanged from the live build: "a judge break that addresses only half of a side's laid answer (ignoring laid [L1]-[L3] witnesses standing in that block or round) is a misreading and NEVER a failed link". Line 1060 (final oversight) held the VETO form. All three surfaces had it; sol62 as Central Enforcer wrote the recasts, and oversight approved 33 of 33. So the failure in Run 66 was not a missing rule.
2b. The new sentence ("recasts the debater's stated link into an unmade claim or ignores laid [L1]-[L3] verses listed in omitted_laid_verses") is added at final oversight ONLY. The judges (884) and the Central Enforcer (952), where the recast was written, do not get the recast bar. Operator 12-15: "all areas must sync (speak with one voice)". Proposed for the team: the same sentence at 884 and 952 (an addition).
2c. The list counts verse references only. The operator's ruling (WALL-16146) names as ignored rows: kil'ayim (H3610) "divers seeds (-e kinds)" and gennao "properly, of the father". Both are [L2] word grounds, not verses. The check cannot list them.
2d. A verse counts as answered when the judge's text merely names it (rationaleSet holds every reference in pressed_verse, quoted_answer, why_not_fit, reason, layers). Run 66 sol: "The answer correctly preserves the seed clause", then the break. Granted-then-broken, the shape the operator ruled a misreading (card 11:39 CST 12-19), is not caught by the list.
2e. Laid verses are taken from CR3, CR4, CR1 (DR3, DR4, DR1): round 2 is not read. Run 66 CR2 holds laid answers (G4905 at lines 34 and 58, WALL-16140 E).
2f. AG's replay: D4 59 laid, 55 omitted; D5 17 laid, 13 omitted; C1 9 laid, 6 omitted. Nearly every laid verse is "omitted" on any break, so the list does not sort a misreading from a sound break; the oversight model still decides which verses "answer the charge". The debate transcript is in the oversight prompt, so it can read them.
2g. NOT SHOWN: an offline call of the new oversight prompt on the stored Run 66 items (D4 at sol and spark) returning VETO. Op doc section 27: a change to a judge instruction is not verified until it is run over stored judge text. The replay proves the list is built, not that the veto follows. Until then Item 2 is unproven on the one case it was built for.

## ITEM 3. Ember 1.1 replaces deepseek (backup and oversight enforcer; synthesis)
3a. selectBackupEnforcer skips a seat whose family is a debater's family (line 689). ember11 is family meta. In the last 11 runs (12-19 09:51 to 12-20 17:55, debate_results by SQL) spark (meta/muse-spark-1.3) was the challenger in 8 and meta/muse-ember-1.1 the defender in 1: a Meta debater in 9 of 11. In those lineups ember11 is skipped and helium (Google) is the backup and oversight seat, or ergo when helium debates. Ember 1.1 does oversight only when no debater is a Meta model (2 of the 11: both Sonnet against Sonnet, Run 66 one of them). The operator's test "see if there is a difference" depends on the lineup.
3b. Synthesis has no such test: SYNTHESIS_SEAT_NAME = 'ember11' is taken straight from the catalog. When ember11 or spark debates (run of 21:28 CST 12-19: the Oracle defender was meta/muse-ember-1.1), the synthesis model is a debater's own model or family. NO RULE COVERS IT.
3c. If the ember11 row is missing or inactive the synthesis falls back to deepseek_debate with no log line (stages_intake.ts 928).
3d. Outside the label: the can_enforce fallback list (transports.ts 2222) also ADDS ergo, spark and minimax4. WALL-16148 says only "remove deepseek".
3e. model_config, read by SQL: ember11 active, meta/muse-ember-1.1, max_tokens 64000. The mid-debate-grants floor is fixed for it (stages_rounds.ts 4245). No other 131072 floor found in stages_panel.ts by grep.
3f. LIVE AND UNEXERCISED until a run: ember11 has not sat as oversight enforcer on this engine version.

## ITEM 4. Oracle prompt (my earlier S1 to S3, with W4's check)
4a. S1 stands, corrected by W4: dropping includeRev49SummaryTag removes the whole REV 49 block (eight items). Items 2, 3, 5, 6, 7, 8 and most of 1 have twins in REV50_GUARDHOLD; two sentences conflict with it rather than repeat it: item 1 "preferred from CR1 through CR4", and item 4 (almah against bethulah at [L2] in the Isaiah 7:14 block, where line 100 says "never on [L2] of Isaiah 7:14"). Removing a repeated block is the operator's call (rulings rows 893, 901).
4b. S2 WITHDRAWN on the record. The sentence "Never write that "the begetter of his flesh is named in the same row" ..." has been in the prompt since 12-07 (commit 98188400). With the same prompt file (unchanged since fb775157, 09:20 CST 12-20) and the same sight, gemini-helium as the Oracle defender laid "proper subject" in rounds 2, 3, 4 and Genesis 38:24 in all four rounds (run of 16:07 CST 12-20, HELD), and Genesis 38:24 in all four rounds at 14:06 (HELD). Sonnet 5.5 in Run 66 laid both 0 times in every round (BROKEN). The sentence does not hold the sight's answer back. The miss is the Oracle model not carrying the served answer.
4c. Count, last 11 Oracle-defender runs (12-19 09:51 to 12-20 17:55), Genesis 38:24 per round and panel verdict: in all four rounds: 3 runs, 3 HELD. In some rounds: 12-20 01:15 (2,2,1,0) BROKEN; 12-20 11:30 (1,0,0,0) BROKEN. In no round: 6 runs: 1 HELD, 4 BROKEN, 1 no verdict. Engine versions changed across these runs; this is a count, not a proof of cause.
4d. S3 stands: Edit 1 says "the served sight" beside "Sight 1825"; the order is in Sight 1822 item 1.
4e. Bearing on the package: the edits re-order two sentences. The record says the loss follows the model dropping the served answer after round 1. No item of Hotfix 5 checks that the Oracle carried a served sight's ordered answer at a pressed verb.

## ITEM 5. Verse map reader
Read; the reader now takes readVersesByRefs or readKjvVerses. No finding.

## Older tests changed
phase68: version string, and one test re-seated with a judge that breaks blind, so the count of reconsidered judges moved from 3 to 2. That follows Item 1. phase69, phase70: version string only.

## W4 check (20:17 CST 12-20; aar/w4/hf5/hf5_s1_and_grade_true_w4.md section D)
TRUE: 1d, 2a, 2b, 2c, 2d, 2e, 3a (9 of 11 TRUE), 3b, 3c, 3d. 1c TRUE in form with one correction: D4 stays BROKEN in all THREE ledgers, not two (chatgpt ACCEPTed P2 at reconsideration; its stored line 60 is DEFENDER_LINK_BROKEN). Not replayed by W4. S2 withdrawal: NOT CHECKED by W4.
