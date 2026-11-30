
## 2. Firing a run and reading it
- POST `https://<n8n host>/webhook/oracle-debate-v1`, JSON body `{topic, defender:{engine, profile}, challenger:{engine, profile}}`; optional `queue_id`, `fence_override_id` (§3), and the regrade inputs (§14). Engine and profile are trimmed and lower-cased.
- Respond Accepted answers after Init Seats, the topic fence, Fetch Models, Fetch Drift Guards, Fetch Tensions and Resolve Seats, and before every model call. The body carries `status:'accepted'`, `variant`, `run_token`, both seats and `panel_expected`. Everything after runs without the caller.
- Run token: `ODV1-<execution id>-<8 characters>`. Every refusal ends ` run_token=<token>`. Read the result from `debate_results` by `run_token`; a failed production run also leaves a `debate_errors` row whose message carries the token.
- Dashboard launcher: `dash_launch_odv1(topic, def_engine, def_profile, ch_engine, ch_profile, fence_reason)` posts to the webhook; `dash_odv1_launch_status(request_id)` reads the reply. A passing call to `dash_launch_odv1` IS a launch: verify a change to it by reading its source or by its refusal paths only. Its engine list must equal Init Seats' engine list. It reads that list from `dash_debaters()` (`v_eng := array(select key from dash_debaters())`), so qwen and haiku are refused and opus, qwen4max, spark and sol62 are accepted.
- Manual Start -> Dry Run Config feeds Init Seats a configuration it refuses (two Oracle seats). There is no dry-run flag on the webhook.
- Do not read a debate execution with includeData (operational_doc §7, Editing gotchas). Read rows.
- A full run can exceed an hour once cures and alternates run (ODV1-32255: 71 minutes, without close rounds). Do not read a run as failed by elapsed time alone; read §10, Panel latency.
