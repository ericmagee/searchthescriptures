import hashlib
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_02.0_live_v283.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='27333415279f688690a2ef36b9ca9c6f' and len(B)==1788
b=B.split('\n'); assert len(b)==10 and b[0]=='' and b[9]==''
changed=set()
def add(k,s): b[k]+=s; changed.add(k)
# W4 Wall 13536 H1..H5, 13546 L2, 13548; W1 Wall 13535 J1..J5, 13547
add(2,' Today a profile must be `oracle` or `plain`; the regrade inputs are `regrade_run_token` and `regrade_dry`; and Init Seats also reads these from the body: `accept_probe`, `cure_trial_resend`, `e_one_enabled`, `engine_service_url`, `lazy_accept`, `ply_resend`, `qr_enabled`, `qr_follow`, `qualify_alternate`, `question_trial`, `reread_enabled`, `rulebook` (default "current"), `shadow_dual_run`, `shadow_log_ok`, `test_fail_reserve`, `test_fail_seat` and `test_no_fallback`.')
add(3,' Today it is not before every model call: Library Check, Judge Order Read and the judges\' acceptance calls (Accept Models, Accept Build, Accept Call openrouter, Accept Check, Accept Return and Accept Final) run before Init Seats, and the acceptance calls are model calls to the panel and alternate seats. The body also carries a note on reading the result by `run_token`.')
add(4,' Today a regrade reuses the token it is given. These refusals do not end so: the refusal of a bad `regrade_run_token`, thrown before a token exists; the refusal that the judge order table could not be read; the refusals of Accept Build, which end ` execution=<id>`; and the pkgLIB2 stop of Library Check, which comes before any token. `debate_errors` keeps 30 days; 31 of its 49 rows hold a run token; whether every failed production run leaves a row is not checked.')
add(5,' Today each argument name begins `p_`, `p_fence_reason` defaults to NULL, the declaration reads `v_eng text[] := array(select key from dash_debaters());`, and `dash_debaters()` lists 12 keys: claude, chatgpt, gemini, grok, mimo, opus, glm, qwen4max, spark, sol62, hydrogen and neon. Init Seats\' engine map holds one more key, deepseek, which Init Seats refuses as a debater; the model_config row that key names, deepseek_debate, serves Synthesis.')
add(6,' Today Dry Run Config gives the defender deepseek with profile oracle and the challenger chatgpt with profile oracle; Init Seats refuses it first because DeepSeek does not debate, a test it makes before the test for two Oracle seats; and the judge order read and the judges\' acceptance calls run before that refusal, so the manual path is not free of model calls. The webhook holds one dry flag, `regrade_dry`, for a regrade only; it is refused without `regrade_run_token`.')
add(8,' Today the longest finished execution on the list is 105.6 minutes (37325), and the long successful runs take about 75 to 105 minutes.')
T='\n'.join(b)
open(A+'part_02.0_draft3.md','w',newline='').write(T)
print('changed',sorted(changed)); print(hashlib.md5(T.encode()).hexdigest(),len(T),hashlib.md5(T[1:-1].encode()).hexdigest(),len(T)-2,'dash',T.count('—'))
