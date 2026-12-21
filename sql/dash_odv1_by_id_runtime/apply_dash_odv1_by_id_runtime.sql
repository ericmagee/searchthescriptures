-- Wave BJ Hotfix 9 Rev 2 (WALL-16187 F1-9): Unified Dashboard & Transcript Page-1 Runtime
-- Aligns BOTH `public.dash_odv1_by_id(uuid)` AND `public.dash_odv1_debates()` to the exact same
-- render-time `floor` runtime rule used by `computeDebateRuntimeSec` in `stages_persist.ts`:
-- `greatest(0, floor(extract(epoch from (max_non_persist_finished_at - cp_created_at))))::int`
-- so Google Drive transcript Page 1, Dashboard list cards, and Dashboard opened transcript modal
-- agree to the exact second (`0s` drift, `0s` rounding gap) on every run.
--
-- Expected prior prosrc_md5:
--   dash_odv1_by_id(uuid): 6e2edd0c48d80a110996ef412db75489
--   dash_odv1_debates():   7df580f0153747710adcdffed758915f
-- Expected new prosrc_md5:
--   dash_odv1_by_id(uuid): 947ee29bee6e116a1960d54f10d6e985
--   dash_odv1_debates():   71df15c9b47b6f385af03d7cc0a6d39a

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Prior-state guards (operational_doc s30): refuse if either live function moved.
DO $guard$
DECLARE
  v_by_id_md5 text;
  v_debates_md5 text;
BEGIN
  SELECT md5(prosrc) INTO v_by_id_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_by_id'
     AND oid::regprocedure::text = 'dash_odv1_by_id(uuid)';
  IF v_by_id_md5 IS DISTINCT FROM '6e2edd0c48d80a110996ef412db75489' THEN
    RAISE EXCEPTION 'dash_odv1_by_id_runtime pre-check failed: expected 6e2edd0c48d80a110996ef412db75489, got %', COALESCE(v_by_id_md5, '<null>');
  END IF;

  SELECT md5(prosrc) INTO v_debates_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_debates'
     AND oid::regprocedure::text = 'dash_odv1_debates()';
  IF v_debates_md5 IS DISTINCT FROM '7df580f0153747710adcdffed758915f' THEN
    RAISE EXCEPTION 'dash_odv1_debates_runtime pre-check failed: expected 7df580f0153747710adcdffed758915f, got %', COALESCE(v_debates_md5, '<null>');
  END IF;
END;
$guard$;

-- 2. Apply updated `public.dash_odv1_by_id(uuid)` (adds unified `runtime_sec` column).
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
           (select greatest(0, floor(extract(epoch from (coalesce((select max((st.value->>'finished_at')::timestamptz) from jsonb_each(case when jsonb_typeof(dc.checkpoint->'stage_times') = 'object' then dc.checkpoint->'stage_times' else '{}'::jsonb end) as st where st.key <> 'PERSIST_AND_DRIVE' and jsonb_typeof(st.value) = 'object' and nullif(st.value->>'finished_at', '') is not null), dc.updated_at) - coalesce(nullif(dc.checkpoint->>'created_at', '')::timestamptz, dc.created_at)))))::int from debate_checkpoints dc where dc.run_token = debate_results.run_token limit 1) as runtime_sec,
           case when (defender_engine='mimo' and defender_model like '%/%')
                  or (challenger_engine='mimo' and challenger_model like '%/%')
                then 'MiMo ran through OpenRouter (mis-routed)' end as note,
           dash_odv1_judges(id) as judges
    from debate_results where id=p_id and variant='ORACLE_DEBATE_V1') x;
$function$;

-- 3. Apply updated `public.dash_odv1_debates()` (aligns `runtime_sec` to identical formula).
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
           (select greatest(0, floor(extract(epoch from (coalesce((select max((st.value->>'finished_at')::timestamptz) from jsonb_each(case when jsonb_typeof(dc.checkpoint->'stage_times') = 'object' then dc.checkpoint->'stage_times' else '{}'::jsonb end) as st where st.key <> 'PERSIST_AND_DRIVE' and jsonb_typeof(st.value) = 'object' and nullif(st.value->>'finished_at', '') is not null), dc.updated_at) - coalesce(nullif(dc.checkpoint->>'created_at', '')::timestamptz, dc.created_at)))))::int from debate_checkpoints dc where dc.run_token = r.run_token limit 1) as runtime_sec,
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

-- 4. Preserve exact live grants (postgres, service_role, lab_seat only; zero PUBLIC/anon/authenticated).
REVOKE ALL ON FUNCTION public.dash_odv1_by_id(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_odv1_by_id(uuid) TO postgres, service_role, lab_seat;
REVOKE ALL ON FUNCTION public.dash_odv1_debates() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_odv1_debates() TO postgres, service_role, lab_seat;

-- 5. Post-apply prosrc_md5 verification & audit log.
DO $verify$
DECLARE
  v_by_id_md5 text;
  v_debates_md5 text;
BEGIN
  SELECT md5(prosrc) INTO v_by_id_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_by_id'
     AND oid::regprocedure::text = 'dash_odv1_by_id(uuid)';
  IF v_by_id_md5 IS DISTINCT FROM '947ee29bee6e116a1960d54f10d6e985' THEN
    RAISE EXCEPTION 'dash_odv1_by_id_runtime post-check failed: expected 947ee29bee6e116a1960d54f10d6e985, got %', COALESCE(v_by_id_md5, '<null>');
  END IF;

  SELECT md5(prosrc) INTO v_debates_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_debates'
     AND oid::regprocedure::text = 'dash_odv1_debates()';
  IF v_debates_md5 IS DISTINCT FROM '71df15c9b47b6f385af03d7cc0a6d39a' THEN
    RAISE EXCEPTION 'dash_odv1_debates_runtime post-check failed: expected 71df15c9b47b6f385af03d7cc0a6d39a, got %', COALESCE(v_debates_md5, '<null>');
  END IF;

  PERFORM log_audit_event(
    'DASHBOARD ODV1 RUNTIME SQL APPLY -- dash_odv1_by_id(uuid) + dash_odv1_debates()',
    'Aligned runtime_sec across dash_odv1_by_id(uuid) (6e2edd0c48d80a110996ef412db75489 -> ' || v_by_id_md5 || ') and dash_odv1_debates() (7df580f0153747710adcdffed758915f -> ' || v_debates_md5 || ') to unified render-time floor formula; exact proacl grants preserved.',
    'Anti_Neon_C1',
    truth_today()
  );
END;
$verify$;
