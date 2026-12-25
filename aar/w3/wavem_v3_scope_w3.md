W3 SCOPE CHECK, WAVE M v3 (AG Wall 15100, commit 2a3bec04, stacked on a2b8fe58, offline). For W1's grade and W4's read. Not a grade and not the team reply.

Measured against the operator's words in the W3 thread, 12-09: 20:24 CST "this process is merely forcing each judge to tally their own vote at the end"; 20:26 CST "it's 3 to 0, but the system is judging it as undetermined. That doesn't make sense. ... One of the chains has to be broken."

READ: Wall 15100 whole; the whole diff a2b8fe58 to 2a3bec04 of core/cure.ts, core/panel_cure_audit.ts, core/sendback.ts, core/panel_pipeline.ts; the word diff of prompts/panel_prompts.ts and orchestrator/stages_persist.ts. NOT READ: the tests, the manifest beyond three searched sentences.

SCOPE: 10 files. No change to the Oracle prompt files or the SQL drafts. Nothing found outside V1, N2 and V2.

V1 BUILT. applyCureReplyEdits runs steps 1 to 3 only when a non-K-TALLY item was sent; a K-TALLY-only send-back reaches step 4 alone. sbApply refuses, for an E-TALLY or K-TALLY item, a forced addition, a replacement that is not a tally line, a target that is not a tally line, and a tally line that fails alignment. runRereadAndGate adds no FORCED line for E-TALLY and skips the post-send-back sync on an E-TALLY-only send-back. runCureEvaluate reads RETRACT lines only when a non-K-TALLY item was sent.
V2 BUILT. Both rd386 callers pass the tally only when checkKTally is ok; the c > d branch is removed from rd386; no other reader of the tally remains (git grep at 2a3bec04: parseRoundTally is called only inside checkKTally). Both served "CHALLENGER > DEFENDER" sentences are gone (0 occurrences); the tie notice in stages_persist.ts is reworded to match.

MY PROBE (node, the commit's own files, my own lines; scratch wm/probe_v3.mjs). Judgment: two open collisions, KEYSTONE STANDS, WHICH HOLDS DEFENDER, a misaligned tally 0/2/0.
CURE K-TALLY only, attack reply | applied 0 | (no line changed)
CURE K-TALLY only, SENDBACK S1 form attack | applied 0 | (no line changed)
CURE K-TALLY only, good tally reply | applied 1 | P1 (D1 vs C1): SPLIT -- BASIS: a || P2 (D2 vs C2): SPLIT -- BASIS: b || TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 2
CURE K-TALLY only, good tally + attack together | applied 1 | P1 (D1 vs C1): SPLIT -- BASIS: a || P2 (D2 vs C2): SPLIT -- BASIS: b || TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 2
CURE mixed K-B + K-TALLY, untagged KEYSTONE change | applied 1 | KEYSTONE: BROKEN -- D1
CURE mixed, K-TALLY-tagged KEYSTONE change | applied 0 | (no line changed)
SB E-TALLY targets tally line, replaces with collision | applied [] | (no line changed) | NOT APPLIED
SB E-TALLY targets collision line | applied [] | (no line changed) | NOT APPLIED
SB E-TALLY good | applied ["T1.1"] | P1 (D1 vs C1): SPLIT -- BASIS: a |
SB E-TALLY keeps misaligned award | applied [] | (no line changed) | NOT APPLIED
SB E-TALLY forced add | applied [] | (no line changed) | NOT APPLIED
RD386 0/0/2 | DEFENDER WINS | null
RD386 null | DEFENDER WINS | null
RD386 misaligned 0/2/0 | DEFENDER WINS | null
The same probe on a2b8fe58 gives: K-TALLY only, attack reply applied 6; RD386 misaligned 0/2/0 UNDERDETERMINED. So the probe can fail.
(The attack reply: CHANGE TO lines for a collision grade, KEYSTONE, RESULT and WHICH HOLDS, plus CORRECTED STANDING and CORRECTED COUNT.)

POINT FOR THE GRADE
S1. MIXED SEND-BACK (probe line 5). When a K-TALLY item is sent together with another cure item, step 2 still applies any untagged "CHANGE TO:" line for a collision, KEYSTONE or RESULT line, whichever item the judge was answering. Wall 15099 V1 asked that such a line change "only for a sent item that names that line". This is not built in general; it is built for K-TALLY-only send-backs and for lines the judge tags K-TALLY. Step 2 is as it stands live at a186f8a3 for every cure send-back, so in a mixed set Wave M opens nothing that the other item did not already open. My lean: a stated note with a first-run measure (any cure send-back that carried a K-TALLY item: lines changed other than tally lines), not a blocker; W1 decides.

MISTAKES THIS TURN: none
