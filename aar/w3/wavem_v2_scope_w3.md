W3 SCOPE CHECK, WAVE M v2 (AG Wall 15096, commit a2b8fe58, stacked on aa08fbfd, offline). For W1's grade and W4's read. Not a grade and not the team reply.

READ: Wall 15096 whole; the word diff aa08fbfd to a2b8fe58 of prompts/panel_prompts.ts whole (five changed lines); the manifest diff; core/cure.ts checkKTally, mergeRevisedTallyForCureCheck and the K-TALLY cure evaluator whole; the non-moved lines of the core/panel_pipeline.ts diff; rd386's tied-seat block. NOT READ: core/panel_cure_audit.ts step 4, the tests, the fixtures' contents (W4, W1).

SCOPE: 17 files changed. No change to prompts/intake_prompts.ts, core/prompt_rules.ts or the two SQL drafts, so Part A stands as read at aa08fbfd. Outside G1 to G6 and N1 I found one move only: parseRoundTally, checkKTally and extractWhichHoldsSide moved from panel_pipeline.ts to cure.ts and re-exported.

G1 BUILT. Both "reconcile your keystone/collision grades or tally before closing" clauses are gone from the served text (0 occurrences). The c > d sentence now ends "leaves the seat unresolved under Commitment 17".
G2 BUILT. Served text reads "Pure tally of your own collision grades (no second award on open collisions): tally every DEFENDER LINK BROKEN collision as CHALLENGER, every CHALLENGER LINK BROKEN collision as DEFENDER, and every UNDERDETERMINED or STANDS collision as SPLIT". "stronger four-layer" and "carried more points": 0 occurrences. Commitment 7 and Commitment 8 sentences changed to match in the judge copy and the enforcer copy. Code: new GRADE_ALIGNMENT violation.
G3 BUILT. RULE E-TALLY holds items (1) and (2) only and adds "Never evaluate, contest, or send back the judge's underlying collision grade, WHICH HOLDS vote, or BASIS prose." E-TALLY is out of ENFORCER_FOUR_LAYER_RULES and out of the RULE FOUR-LAYER PROOF list. The vote-preservation hold stays (panel_pipeline.ts, "ENFORCER HELD (E-TALLY vote-preservation").
G4 BUILT. checkKTally returns MISSING_ROUND_TALLY unless allowMissingForLegacy is true; the one runtime call passes auditOpts.allowMissingRoundTally, and no runtime caller sets it (git grep at a2b8fe58: the type line and that call only).
G5 BUILT. tallyOption: 0 occurrences outside one test assertion. rd386 tied-seat block otherwise as at aa08fbfd.
G6 BUILT. SOFT_CURE_QUESTION_RULES = K-G6, K-TALLY. The cure evaluator re-runs checkKTally on the original judgment with the reply's tally lines merged in.
N1 BUILT. Six fixture files under candidate/wave_m_v0220/fixtures/.
MANIFEST: each new served sentence I searched is in the manifest and in the prompt file.

MY PROBE (node, the commit's own cure.ts, my own lines; scratch wm/probe_v2.mjs):
good | ok= true | -
open awarded DEFENDER | ok= false | GRADE_ALIGNMENT
open awarded CHALLENGER | ok= false | GRADE_ALIGNMENT
missing tally (live) | ok= false | MISSING_ROUND_TALLY
missing tally (legacy) | ok= true | -
final mismatch | ok= false | FINAL_MISMATCH
bad sum | ok= false | SUM_MISMATCH,COUNT_MISMATCH
cure proper | ok= true | -
cure bare FINAL only (old regex cured this) | ok= false | GRADE_ALIGNMENT
cure prose refusal | ok= false | GRADE_ALIGNMENT
cure reply tries to regrade collision | ok= false | GRADE_ALIGNMENT
enfUncured of one UNCURED K-TALLY item = 0

POINTS FOR THE GRADE (none a scope blocker)
S1. With E-TALLY out of the four-layer set, an enforcer DOES NOT FOLLOW on a tally line now reaches the judge (before, it was held record-only). It is SOFT and one-time, and items (1) and (2) are already checked in code by K-TALLY, so a wrong enforcer DOES NOT FOLLOW is the new risk. First-run measure (d).
S2. A judge that never cures a missing tally keeps its seat, and rd386 then decides the tied seat on WHICH HOLDS alone (tally == null path). That follows from G4 plus G6 as we asked; stated so it is known.
S3. Still unexercised: no model has written a ROUND TALLY. The first live run is the first exercise of the tally text, K-TALLY and E-TALLY.

MISTAKES THIS TURN: none
