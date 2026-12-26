# Trials of the speed build, branch speed-waits-3-w2 at 245013cb7, on two stored debates. No model is called.

Input: `SELECT checkpoint - ARRAY['panel_prompt','panel_prompts','panel_meta','conversation_history','enforcer_log','arsenal_raw','grounding_full','round_records'] FROM debate_checkpoints WHERE run_token=...`
for ODV1-my3dwmzj-ffcirydb (12-25, 13:29 CST, file a1329.json) and ODV1-my2hfldr-33vzisqg (12-24, 22:20 CST, file b2220.json), the newest row of each.
Use: `. env.sh; node --experimental-strip-types proof7.ts <file>` (env.sh names the engine folder and turns on the switches of working_builds.ts).

- proof5.ts, results5.txt: item 3, grants beside the readings of Rounds 2 and 3, with the stored replies, the assumption check of Round 3 too.
- proof6.ts, results6.txt: items 1, 2, 4 and 6 through the runner, from the sheets to the enforcers; `LOST=sol` loses the audit of one judge.
- proof7.ts, results7.txt: item 5 through the runner, from the last close to the building of the panel, on a made clock; the times are made, only the order and the record are the result.

Compared in each: the md5 of every prompt, model and length limit; the cost rows against the calls; the whole record with the switch off against the switch on.
Left out of the comparison: times, completed_stages and stage_times (fewer steps), the order of cost rows and of the log rows of the enforcers.
