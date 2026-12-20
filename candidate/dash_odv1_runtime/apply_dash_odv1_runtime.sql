-- Any vs Any first-screen debate runtime (operator order 2026-12-20 16:36 & 16:41 CST)
-- Adds ONE column `runtime_sec` to `public.dash_odv1_debates()` from `debate_checkpoints`.
-- Expected prior prosrc_md5: f61f60ddeb2e98f511e8c24ba621465b
-- Expected new   prosrc_md5: 7df580f0153747710adcdffed758915f

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Prior-state guard (operational_doc s30): refuse if live function moved.
DO $guard$
DECLARE
  v_cur_md5 text;
BEGIN
  SELECT md5(prosrc) INTO v_cur_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_debates'
     AND oid::regprocedure::text = 'dash_odv1_debates()';
  IF v_cur_md5 IS DISTINCT FROM 'f61f60ddeb2e98f511e8c24ba621465b' THEN
    RAISE EXCEPTION 'dash_odv1_runtime pre-check failed: expected f61f60ddeb2e98f511e8c24ba621465b, got %', COALESCE(v_cur_md5, '<null>');
  END IF;
END;
$guard$;

-- 2. Apply updated function definition (adds runtime_sec column ONLY).
CREATE OR REPLACE FUNCTION public.dash_odv1_debates()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select r.id, r.topic, r.created_at, r.run_token,
           r.defender_engine, r.defender_profile, r.defender_model,
           r.challenger_engine, r.challenger_profile, r.challenger_model,
           r.outcome, r.panel_verdict, r.panel_split, r.framework_verdict,
           r.defense_standing, r.challenge_standing, r.conceded_links, r.challenger_conceded_links,
           r.review_notes,
           (select extract(epoch from (dc.updated_at - dc.created_at))::int from debate_checkpoints dc where dc.run_token = r.run_token limit 1) as runtime_sec,
           case when (r.defender_engine='mimo' and r.defender_model like '%/%')
                  or (r.challenger_engine='mimo' and r.challenger_model like '%/%')
                then 'MiMo ran through OpenRouter (mis-routed)' end as note,
           (select coalesce(jsonb_agg(jsonb_build_object('seat', j.judge_seat, 'model', j.judge_api_model, 'verdict', j.verdict_tag,
                      'defense_standing', j.defense_standing, 'conceded_links', j.conceded_links,
                      'challenge_standing', j.challenge_standing, 'challenger_conceded_links', j.challenger_conceded_links)
                    order by array_position(array['chatgpt','sol','sol62','haiku','gemini','hydrogen','neon'/* ASK 623 */,'spark','qwen4max','argon','sonnet'], j.judge_seat)), '[]'::jsonb)
              from debate_judgments j where j.debate_id = r.id) as judges
    from debate_results r where r.variant='ORACLE_DEBATE_V1'
    order by r.created_at desc limit 40) x;
$function$;

-- 3. Preserve exact live grants (postgres, service_role, lab_seat only; zero PUBLIC/anon/authenticated).
REVOKE ALL ON FUNCTION public.dash_odv1_debates() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_odv1_debates() TO postgres, service_role, lab_seat;

-- 4. Post-apply prosrc_md5 verification & audit log.
DO $verify$
DECLARE
  v_new_md5 text;
BEGIN
  SELECT md5(prosrc) INTO v_new_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_debates'
     AND oid::regprocedure::text = 'dash_odv1_debates()';
  IF v_new_md5 IS DISTINCT FROM '7df580f0153747710adcdffed758915f' THEN
    RAISE EXCEPTION 'dash_odv1_runtime post-check failed: expected 7df580f0153747710adcdffed758915f, got %', COALESCE(v_new_md5, '<null>');
  END IF;
  PERFORM log_audit_event(
    'DASHBOARD ODV1 RUNTIME SQL APPLY -- dash_odv1_debates()',
    'Added runtime_sec column to public.dash_odv1_debates() (f61f60ddeb2e98f511e8c24ba621465b -> ' || v_new_md5 || '); exact proacl grants preserved.',
    'Anti_Neon_C1',
    truth_today()
  );
END;
$verify$;
