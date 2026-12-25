# The three checks before a circular entry: paid test, first batch

The two dashboard readers (GLM 5.3, Luna 6) read the stored debate of 12-24 22:59 CST (the Oracle as Challenger) in the
live order: the reading, the flags, the send-back and the question after an entry was shown. The start is what that
debate held after Round 2 (two entries). The three false entries of that debate came in the reading after Round 3.

Start, one at a time, by the runner (`--expected-sha` is the commit that W4 passed; the engine worktree stands on it):

    node --experimental-strip-types run_circular_checks_test.ts --wt <engine worktree> --expected-sha <sha> --trial 1 --after 3 --live
    then trials 2 and 3 after Round 3; then trials 1 to 3 with --after 4, each of which goes on from its own trial

Without `--live` it only builds; `--walk` plays canned replies through the same stages, free.
Keys, from the environment: a z.ai key (Z_ai_API_KEY, Z_AI_API_KEY or ZAI_API_KEY) and OPENAI_API_KEY. Without both it
stops before the first call.

Price, from the tokens stored for that debate and the table model_prices: the reading after Round 3 about $0.46 a trial,
after Round 4 about $0.79 a trial. The checks make the answers longer; by how much is not measured. Stop: $3.50 in all,
reckoned before each call.

Pass mark (Wall 18576, 18577 D), read by hand from reports/raw: the Oracle's act ("so they had relations", "Joseph knew
Mary his wife within the espousal", "So the act falls within the espousal") is entered in no reading, by both readers or
by one alone, and no such flag is accepted in the send-back; the Defender's line on Mary is entered in every one; the
Defender's own act ("no man begat him") in none; no answer to an entry is counted as a laying; each check shows its
layers; an unfinished reply is asked once more and named.
