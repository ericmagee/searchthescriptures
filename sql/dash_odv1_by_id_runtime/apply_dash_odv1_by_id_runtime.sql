-- Any vs Any Dashboard Transcript Page-1 Runtime (operator order 2026-12-21 08:59 CST)
-- Adds ONE column `runtime_sec` to `public.dash_odv1_by_id(uuid)` from `debate_checkpoints`,
-- matching `public.dash_odv1_debates()` identically.
-- Expected prior prosrc_md5: 6e2edd0c48d80a110996ef412db75489
-- Expected new   prosrc_md5: 88835b9bd811ed29ee2a6a247e40446f

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Prior-state guard (operational_doc s30): refuse if live function moved.
DO $guard$
DECLARE
  v_cur_md5 text;
BEGIN
  SELECT md5(prosrc) INTO v_cur_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_by_id'
     AND oid::regprocedure::text = 'dash_odv1_by_id(uuid)';
  IF v_cur_md5 IS DISTINCT FROM '6e2edd0c48d80a110996ef412db75489' THEN
    RAISE EXCEPTION 'dash_odv1_by_id_runtime pre-check failed: expected 6e2edd0c48d80a110996ef412db75489, got %', COALESCE(v_cur_md5, '<null>');
  END IF;
END;
$guard$;

-- 2. Apply updated function definition (adds runtime_sec column ONLY).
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
           (select extract(epoch from (dc.updated_at - dc.created_at))::int from debate_checkpoints dc where dc.run_token = debate_results.run_token limit 1) as runtime_sec,
           case when (defender_engine='mimo' and defender_model like '%/%')
                  or (challenger_engine='mimo' and challenger_model like '%/%')
                then 'MiMo ran through OpenRouter (mis-routed)' end as note,
           dash_odv1_judges(id) as judges
    from debate_results where id=p_id and variant='ORACLE_DEBATE_V1') x;
$function$;

-- 3. Preserve exact live grants (postgres, service_role, lab_seat only; zero PUBLIC/anon/authenticated).
REVOKE ALL ON FUNCTION public.dash_odv1_by_id(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_odv1_by_id(uuid) TO postgres, service_role, lab_seat;

-- 4. Post-apply prosrc_md5 verification & audit log.
DO $verify$
DECLARE
  v_new_md5 text;
BEGIN
  SELECT md5(prosrc) INTO v_new_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_by_id'
     AND oid::regprocedure::text = 'dash_odv1_by_id(uuid)';
  IF v_new_md5 IS DISTINCT FROM '88835b9bd811ed29ee2a6a247e40446f' THEN
    RAISE EXCEPTION 'dash_odv1_by_id_runtime post-check failed: expected 88835b9bd811ed29ee2a6a247e40446f, got %', COALESCE(v_new_md5, '<null>');
  END IF;
  PERFORM log_audit_event(
    'DASHBOARD ODV1 BY ID RUNTIME SQL APPLY -- dash_odv1_by_id(uuid)',
    'Added runtime_sec column to public.dash_odv1_by_id(uuid) (6e2edd0c48d80a110996ef412db75489 -> ' || v_new_md5 || '); exact proacl grants preserved.',
    'Anti_Neon_C1',
    truth_today()
  );
END;
$verify$;
