The four waits of Wall 19214: does any prompt change when the wait is taken out?

`proof.ts` runs the engine's own steps on a stored debate, with stored or empty replies in place of a model, and
compares the md5 of every prompt: with the wait, and without it.

Input: `SELECT checkpoint - ARRAY['panel_prompt','panel_prompts','panel_meta','conversation_history','enforcer_log','arsenal_raw','grounding_full','round_records'] FROM debate_checkpoints WHERE run_token=...`
Run on ODV1-my3dwmzj-ffcirydb (12-25, 13:29 CST) and ODV1-my2hfldr-33vzisqg (12-24, 22:20 CST), engine 55a4aa928,
with the switches of `working_builds.ts`, READERS_ENFORCERS_LAYERS_RULE_ENABLED=true and
JUDGE_SHEET_IN_PARTS_MODELS=gpt-6.1-terra,gpt-6.1-sol.

`proof2.ts` (results2.txt): the two further waits of Wall 19237 A 1 and A 2, engine 2f4534b5f. "late" is the stored debate, "early" the same
without what the steps in between wrote. "answers on concedes the same: false" with the empty reply is of the trial: the stored debate still holds the old answers.

proof3.ts, results3.txt: 19239 item 3, each judge alone against all three together, from the sheet to the enforcers (Wall 19239, 19244).

proof4.ts, results4.txt: grants beside the readings of Rounds 2 and 3 with the stored replies in (Wall 19249 B 3).
