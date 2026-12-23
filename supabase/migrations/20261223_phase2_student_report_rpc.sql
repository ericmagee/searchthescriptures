-- Draft 11 Slice (d) G1: expose gated student Bad Testimony Report during and after a debate
-- via dash_odv1_by_id (completed view) and dash_odv1_live_report / dash_api (running view).
-- ZERO DROP statements (Entry 36); returns NULL when studentViewEnabled is OFF.

CREATE OR REPLACE FUNCTION public.dash_odv1_by_id(p_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select to_jsonb(x) from (
    select id, topic, created_at, run_token,
           defender_engine, defender_profile, defender_model,
           challenger_engine, challenger_profile, challenger_model,
           claude_r1 as def_r1, engine_r1 as cha_r1, claude_r2 as def_r2, engine_r2 as cha_r2,
           engine_r3 as def_r3, challenger_r3 as cha_r3, defender_r4 as def_r4, challenger_r4 as cha_r4,
           synthesis, independent_verdict_raw, judge_model, framework_verdict, outcome, panel_verdict, panel_split,
           judged_by, defense_standing, challenge_standing, conceded_links, challenger_conceded_links,
           review_notes,
           (select coalesce(dc.runtime_sec, greatest(0, floor(extract(epoch from (dc.updated_at - dc.created_at))))::int) from debate_checkpoints dc where dc.run_token = debate_results.run_token limit 1) as runtime_sec,
           case when (defender_engine='mimo' and defender_model like '%/%')
                  or (challenger_engine='mimo' and challenger_model like '%/%')
                then 'MiMo ran through OpenRouter (mis-routed)' end as note,
           dash_odv1_judges(id) as judges,
           (select dc.checkpoint->'bad_testimony_dashboard'->'student_report' from debate_checkpoints dc where dc.run_token = debate_results.run_token limit 1) as bad_testimony_student_report
    from debate_results where id=p_id and variant='ORACLE_DEBATE_V1') x;
$function$;

CREATE OR REPLACE FUNCTION public.dash_odv1_live_report(p_run_token text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(
    (select dc.checkpoint->'bad_testimony_dashboard'->'student_report'
     from debate_checkpoints dc
     where dc.run_token = p_run_token
     limit 1),
    'null'::jsonb
  );
$function$;

REVOKE ALL ON FUNCTION public.dash_odv1_live_report(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_odv1_live_report(text) TO service_role, postgres;

CREATE OR REPLACE FUNCTION public.dash_api(p_pass text, p_action text, p_arg jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE v_salt text; v_hash text;
BEGIN
  SELECT value INTO v_salt FROM dashboard_secrets WHERE key='dashboard_pass_salt';
  SELECT value INTO v_hash FROM dashboard_secrets WHERE key='dashboard_pass_sha';
  IF v_hash IS NULL THEN RETURN jsonb_build_object('error','gate not configured'); END IF;
  IF encode(digest(coalesce(p_pass,'')||coalesce(v_salt,''),'sha256'),'hex') <> v_hash THEN
    RETURN jsonb_build_object('error','unauthorized');
  END IF;
  RETURN CASE p_action
    WHEN 'dashboard'     THEN dashboard_json()
    WHEN 'sights'        THEN dash_sights(coalesce(p_arg->>'q',''), coalesce((p_arg->>'lim')::int,80))
    WHEN 'sight'         THEN dash_sight((p_arg->>'n')::int)
    WHEN 'conclusions'   THEN dash_conclusions(coalesce(p_arg->>'q',''), coalesce((p_arg->>'lim')::int,80))
    WHEN 'conclusion'    THEN dash_conclusion((p_arg->>'id')::int)
    WHEN 'tensions'      THEN dash_tensions()
    WHEN 'todos'         THEN dash_todos()
    WHEN 'guards'        THEN dash_guards()
    WHEN 'journal'       THEN dash_journal(coalesce(p_arg->>'q',''), coalesce((p_arg->>'lim')::int,60))
    WHEN 'journal_entry' THEN dash_journal_entry((p_arg->>'n')::int)
    WHEN 'audit'         THEN dash_audit(coalesce(p_arg->>'q',''), coalesce((p_arg->>'lim')::int,60))
    WHEN 'blackboard'    THEN dash_blackboard(coalesce(p_arg->>'scope','unfinished'))
    WHEN 'bb_entry'      THEN dash_bb_entry((p_arg->>'id')::bigint)
    WHEN 'search'        THEN dash_search(coalesce(p_arg->>'q',''))
    WHEN 'books'         THEN dash_books()
    WHEN 'chapter'       THEN dash_chapter(p_arg->>'p_book', (p_arg->>'p_chap')::int)
    WHEN 'verse_words'   THEN dash_verse_words(p_arg->>'p_book', (p_arg->>'p_chap')::int, (p_arg->>'p_verse')::int)
    WHEN 'strongs'       THEN dash_strongs(p_arg->>'p_code')
    WHEN 'verse_search'  THEN dash_verse_search(coalesce(p_arg->>'q',''), coalesce((p_arg->>'lim')::int,80))
    WHEN 'ms_books'      THEN dash_ms_books()
    WHEN 'ms_chapters'   THEN dash_ms_chapters((p_arg->>'p_book_id')::int)
    WHEN 'ms_chapter'    THEN dash_ms_chapter((p_arg->>'p_id')::int)
    WHEN 'launch_debate' THEN dash_launch_debate(p_arg->>'p_topic', p_arg->>'p_engine', coalesce((p_arg->>'p_rounds')::int,3))::jsonb
    WHEN 'debate_status' THEN get_debate_status((p_arg->>'p_token')::uuid)::jsonb
    WHEN 'debate_result' THEN dash_debate_result(p_arg->>'p_topic')
    WHEN 'debates'       THEN dash_debates()
    WHEN 'queue'         THEN dash_queue()
    WHEN 'cc_debates'    THEN dash_cc_debates()
    WHEN 'debate_by_id'  THEN dash_debate_by_id((p_arg->>'p_id')::uuid)
    WHEN 'launch_cc'     THEN dash_launch_cc(p_arg->>'p_topic', coalesce(p_arg->>'p_engine','gemini'))
    WHEN 'remote_seats'  THEN dash_remote_seats()
    WHEN 'odv1_debates'  THEN dash_odv1_debates()
    WHEN 'odv1_by_id'    THEN dash_odv1_by_id((p_arg->>'p_id')::uuid)
    WHEN 'odv1_live_report' THEN dash_odv1_live_report(p_arg->>'p_run_token')
    WHEN 'launch_odv1'   THEN dash_launch_odv1(p_arg->>'p_topic', p_arg->>'p_def_engine', p_arg->>'p_def_profile', p_arg->>'p_ch_engine', p_arg->>'p_ch_profile', p_arg->>'p_fence_reason')
    WHEN 'odv1_status'   THEN dash_odv1_launch_status((p_arg->>'p_req')::bigint)
    WHEN 'odv1_engines'  THEN (SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.ord), '[]'::jsonb) FROM dash_debaters() d)  -- ASK 482
    WHEN 'judge_order'      THEN dash_judge_order()  -- ASK 591
    WHEN 'judge_order_save' THEN odv1_judge_order_save(p_arg->'p_panel', p_arg->'p_alt', 'dashboard')  -- ASK 591
    WHEN 'judge_lineup'     THEN dash_judge_lineup(p_arg->>'p_def', p_arg->>'p_ch')  -- ASK 591
    ELSE jsonb_build_object('error','unknown action')
  END;
END;
$function$;
