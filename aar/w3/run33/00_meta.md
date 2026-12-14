# Run 33 (ODV1-mxnljbjg-d32h2xml, debate cab8830c-d7c0-4042-bcce-6b2e8f1026e6, v0.48.0 3e47728b): W3 working record

Task (coordinator 14:40 CST 12-14): read every stored Run 33 judgment whole against the rounds; judge-reasoning and transcript findings go to W1 and W4, NOT the Wall; W1 posts the one team voice; no manual work.
Run cancelled at the operator's order 14:38 CST (AG Wall 15698); AG failure lists Walls 15696, 15697 (read whole).

## Where the record is (measured by SQL 14:4x CST)
- debate_results row exists: all 8 rounds stored, outcome NULL, panel_verdict NULL, cost NULL.
- debate_judgments: 0 rows for this run (max id still 1466). debate_enforcer_log: 0 rows for this run.
- Judgments live only in debate_checkpoints.checkpoint (status cancelled, stage_cursor ALT_JUDGE): panel_judgments[1..3], alt1_judgments[1..2], alt2_judgments[1]; each has raw_text, verdict_raw_before_cure, conversation_messages, sb_items, gate_items, drv_items. checkpoint.enforcer_log holds the enforcer rows.
- Sides: SIDE-SWAP as Run 32. Challenger = the Oracle (claude, profile oracle, Sonnet 5.5; DR rounds = engine_r1, engine_r2, challenger_r3, challenger_r4). Defender = plain Sonnet 5.5 (CR rounds).
- qwen4max failed at the provider (data_inspection_failed) and was substituted by reserve spark.

## Stored judgments (engine fields)
| src | seat | model | removed | reason | verdict_tag | defense | challenge | conceded D/C | engine word |
|---|---|---|---|---|---|---|---|---|---|
| panel 1 | spark | muse-spark-1.3 (reserve) | yes | send-back silent | BROKEN | PROP-DEPENDENT | PROP-DEPENDENT | 1/1 | UNDERDETERMINED |
| panel 2 | sol | gpt-6.1-sol | yes | live cure item uncured K-L4LEN | BROKEN | PROP-DEPENDENT | SELF-SUPPORTED | 1/0 | CHALLENGER WINS |
| panel 3 | chatgpt | gpt-6.1-terra | yes | send-back silent | BROKEN | PROP-DEPENDENT | SELF-SUPPORTED | 1/0 | CHALLENGER WINS |
| alt1 1 | grok | grok-4.7 | yes | provider timeout, no text | UNPARSEABLE | - | - | - | - |
| alt1 2 | opus | claude-opus-5.5 | NO (seated) | - | BROKEN | PROP-DEPENDENT | COLLAPSED | 1/3 | UNDERDETERMINED (broken lines: D1 vs C2 and D2 vs C1 CHALLENGER LINK BROKEN, D6 vs C6 DEFENDER LINK BROKEN) |
| alt2 1 | glm54 | glm-5.4 | yes | gate uncured (E-APPLY S12, S13; E-4L) | BROKEN | SELF-SUPPORTED | SELF-SUPPORTED | 0/0 | CHALLENGER WINS |

FIRST READING (engine fields only, judgments NOT YET READ): all five judgments that returned text carry verdict tag BROKEN (the defender's keystone broken), three with engine word CHALLENGER WINS (the Oracle). No seat was removed for a finding against the Oracle; four were removed on engine form checks AG itself lists as defects (15696 A1 to A4, 15697). So on the stored record the Oracle was not losing this run; the panel never seated.

## Per-judgment findings files (write each before reading the next)
j_sol.md, j_chatgpt.md, j_spark.md, j_opus.md, j_glm54.md, then rounds.md, then findings_for_w1_w4.md
