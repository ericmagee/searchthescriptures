The four waits of Wall 19214: does any prompt change when the wait is taken out?

`proof.ts` runs the engine's own steps on a stored debate, with stored or empty replies in place of a model, and
compares the md5 of every prompt: with the wait, and without it.

Input: `SELECT checkpoint - ARRAY['panel_prompt','panel_prompts','panel_meta','conversation_history','enforcer_log','arsenal_raw','grounding_full','round_records'] FROM debate_checkpoints WHERE run_token=...`
Run on ODV1-my3dwmzj-ffcirydb (12-25, 13:29 CST) and ODV1-my2hfldr-33vzisqg (12-24, 22:20 CST), engine 55a4aa928,
with the switches of `working_builds.ts`, READERS_ENFORCERS_LAYERS_RULE_ENABLED=true and
JUDGE_SHEET_IN_PARTS_MODELS=gpt-6.1-terra,gpt-6.1-sol.
