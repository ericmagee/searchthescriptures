-- Dashboard Queue + Any vs Any Outcome Fix (v0.65.1)
-- Add 'outcome' and 'panel_split' to public.dash_queue() completed rows (keeping 'verdict' intact).
-- Expected prior prosrc_md5: b4316e348c693680ab94e7ad450b6b54
-- Expected new   prosrc_md5: 89517119ea214969c97fe7fa221574f1
-- Preserved ACL: {postgres,service_role,anon,lab_seat} (SECURITY DEFINER, SET search_path TO 'public')

BEGIN;
SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Prior-state guard (operational_doc s30): refuse if live function moved.
DO $guard$
DECLARE
  v_cur_md5 text;
BEGIN
  SELECT md5(prosrc) INTO v_cur_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_queue'
     AND oid::regprocedure::text = 'dash_queue()';
  IF v_cur_md5 IS DISTINCT FROM 'b4316e348c693680ab94e7ad450b6b54' THEN
    RAISE EXCEPTION 'dash_queue_outcome pre-check failed: expected prosrc_md5 b4316e348c693680ab94e7ad450b6b54, got %', COALESCE(v_cur_md5, '<null>');
  END IF;
END;
$guard$;

-- 2. Apply updated function definition (adds ONLY 'outcome' and 'panel_split' alongside 'verdict').
CREATE OR REPLACE FUNCTION public.dash_queue()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH cp_raw AS (
    SELECT
      c.run_token,
      c.status AS cp_status,
      c.stage_cursor,
      c.debate_id,
      c.checkpoint,
      c.error AS cp_error,
      c.updated_at,
      coalesce(
        CASE WHEN (c.checkpoint->>'created_at') ~ '^\d{4}-\d{2}-\d{2}T'
             THEN (c.checkpoint->>'created_at')::timestamptz
             ELSE NULL END,
        c.updated_at
      ) AS started_at,
      coalesce(c.checkpoint->'request'->>'topic', '(untitled)') AS topic,
      lower(trim(coalesce(c.checkpoint->'seats'->'defender'->>'seat', c.checkpoint->'request'->'defender'->>'engine', ''))) AS def_eng,
      lower(trim(coalesce(c.checkpoint->'request'->'defender'->>'profile', 'plain'))) AS def_prof,
      coalesce(
        nullif(c.checkpoint->'seats'->'defender'->>'api_model', ''),
        (SELECT d.api_model FROM dash_debaters() d WHERE d.key = lower(trim(coalesce(c.checkpoint->'request'->'defender'->>'engine', ''))) LIMIT 1)
      ) AS def_mod,
      lower(trim(coalesce(c.checkpoint->'seats'->'challenger'->>'seat', c.checkpoint->'request'->'challenger'->>'engine', ''))) AS ch_eng,
      lower(trim(coalesce(c.checkpoint->'request'->'challenger'->>'profile', 'plain'))) AS ch_prof,
      coalesce(
        nullif(c.checkpoint->'seats'->'challenger'->>'api_model', ''),
        (SELECT d.api_model FROM dash_debaters() d WHERE d.key = lower(trim(coalesce(c.checkpoint->'request'->'challenger'->>'engine', ''))) LIMIT 1)
      ) AS ch_mod,
      CASE WHEN jsonb_typeof(c.checkpoint->'call_costs') = 'array'
           THEN jsonb_array_length(c.checkpoint->'call_costs')
           ELSE 0 END AS calls_done
    FROM debate_checkpoints c
    WHERE c.status = 'running'
       OR (
         c.status = 'failed'
         AND c.updated_at > now() - interval '24 hours'
         AND NOT EXISTS (
           SELECT 1 FROM debate_results r
           WHERE r.variant = 'ORACLE_DEBATE_V1' AND r.run_token = c.run_token
         )
       )
  ),
  cp_rows AS (
    SELECT
      c.started_at AS sort_key,
      c.topic,
      odv1_side_label(c.def_eng, c.def_mod) || CASE WHEN c.def_prof = 'oracle' THEN ' as The Oracle' ELSE '' END || ' defends · ' ||
      odv1_side_label(c.ch_eng, c.ch_mod) || CASE WHEN c.ch_prof = 'oracle' THEN ' as The Oracle' ELSE '' END || ' challenges' AS sides,
      c.cp_status AS status,
      NULL::uuid AS result_id,
      c.run_token,
      CASE c.stage_cursor
        WHEN 'INIT_SEATS' THEN 'Phase 1: Starting'
        WHEN 'PRE_CHECKS' THEN 'Phase 1: Startup Checks'
        WHEN 'ACCEPT_POSTURE' THEN 'Phase 1: Judge Seating'
        WHEN 'RESOLVE_SEATS' THEN 'Phase 1: Judge Seating'
        WHEN 'GUARD_OR_REGRADE_LOAD' THEN 'Phase 1: Loading Corpus'
        WHEN 'ROUNDS_D1_C4' THEN 'Phase 1: Debating'
        WHEN 'ROUND_D1' THEN 'Phase 1: Debating (Round 1 Defender)'
        WHEN 'ROUND_D1B' THEN 'Phase 1: Debating (Round 1B Defender)'
        WHEN 'ROUND_C1' THEN 'Phase 1: Debating (Round 1 Challenger)'
        WHEN 'ROUND_C1B' THEN 'Phase 1: Debating (Round 1B Challenger)'
        WHEN 'ROUND_D2' THEN 'Phase 1: Debating (Round 2 Defender)'
        WHEN 'ROUND_D2B' THEN 'Phase 1: Debating (Round 2B Defender)'
        WHEN 'ROUND_C2' THEN 'Phase 1: Debating (Round 2 Challenger)'
        WHEN 'ROUND_C2B' THEN 'Phase 1: Debating (Round 2B Challenger)'
        WHEN 'ROUND_D3' THEN 'Phase 1: Debating (Round 3 Defender)'
        WHEN 'ROUND_D3B' THEN 'Phase 1: Debating (Round 3B Defender)'
        WHEN 'ROUND_C3' THEN 'Phase 1: Debating (Round 3 Challenger)'
        WHEN 'ROUND_C3B' THEN 'Phase 1: Debating (Round 3B Challenger)'
        WHEN 'ROUND_D4' THEN 'Phase 1: Debating (Round 4 Defender)'
        WHEN 'ROUND_D4B' THEN 'Phase 1: Debating (Round 4B Defender)'
        WHEN 'ROUND_C4' THEN 'Phase 1: Debating (Round 4 Challenger)'
        WHEN 'ROUND_C4B' THEN 'Phase 1: Debating (Round 4B Challenger)'
        WHEN 'SYNTHESIS' THEN 'Phase 2: Transcript Audits (Debate Done)'
        WHEN 'GROUNDING' THEN 'Phase 2: Transcript Audits (Debate Done)'
        WHEN 'PRE_PANEL_ENFORCERS' THEN 'Phase 2: Transcript Audits (Debate Done)'
        WHEN 'PRE_PANEL_ASSUME_AND_SYN' THEN 'Phase 2: Transcript Audits (Debate Done)'
        WHEN 'PRE_PANEL_CLOSE_DEF' THEN 'Phase 2: Transcript Audits (Debate Done)'
        WHEN 'PRE_PANEL_CLOSE_CHAL' THEN 'Phase 2: Transcript Audits (Debate Done)'
        WHEN 'EARLY_SAVE' THEN 'Phase 2: Preparing Primary Judges'
        WHEN 'PANEL_BUILD' THEN 'Phase 2: Preparing Primary Judges'
        WHEN 'QR_ROUND' THEN 'Phase 2: Primary Judges (Question Round)'
        WHEN 'EARLY_ALTERNATE' THEN 'Phase 2: Preparing Primary Judges'
        WHEN 'PANEL_JUDGING' THEN 'Phase 2: Primary Judges'
        WHEN 'PANEL_RESERVE_SUB' THEN 'Phase 2: Primary Judges (Reserve)'
        WHEN 'JUDGE_CONTRADICTION' THEN 'Phase 2: Primary Judges (Audit)'
        WHEN 'PANEL_CURING' THEN 'Phase 2: Primary Judges (Citation Check)'
        WHEN 'ENFORCERS' THEN 'Phase 2: Primary Judges (Enforcer Review)'
        WHEN 'SENDBACK_REREAD_GATE' THEN 'Phase 2: Primary Judges (Revision & Gate)'
        WHEN 'SENDBACK_ONLY' THEN 'Phase 2: Primary Judges (Revision & Gate)'
        WHEN 'REREAD_AND_GATE' THEN 'Phase 2: Primary Judges (Revision & Gate)'
        WHEN 'LATE_GATE' THEN 'Phase 2: Primary Judges (Final Gate)'
        WHEN 'ALTERNATE_PASS_1' THEN 'Phase 3: Replacement Judges (Seating)'
        WHEN 'ALTERNATE_PASS_2' THEN 'Phase 3: Replacement Judges (Seating)'
        WHEN 'ALTERNATE_PASS_3' THEN 'Phase 3: Replacement Judges (Seating)'
        WHEN 'ALT_ACCEPT' THEN 'Phase 3: Replacement Judges (Seating)'
        WHEN 'ALT_JUDGE' THEN 'Phase 3: Replacement Judges (Grading)'
        WHEN 'ALT_CURE' THEN 'Phase 3: Replacement Judges (Citation Check)'
        WHEN 'ALT_FUM' THEN 'Phase 3: Replacement Judges (Follow-Up)'
        WHEN 'ALT_ENFORCE' THEN 'Phase 3: Replacement Judges (Enforcer Review)'
        WHEN 'ALT_SENDBACK' THEN 'Phase 3: Replacement Judges (Revision & Gate)'
        WHEN 'ALT_REREAD_GATE' THEN 'Phase 3: Replacement Judges (Revision & Gate)'
        WHEN 'ALT_LATE_GATE' THEN 'Phase 3: Replacement Judges (Final Gate)'
        WHEN 'ALT_FINALIZE' THEN 'Phase 3: Replacement Judges (Finalizing)'
        WHEN 'FACTUAL_APPEAL' THEN 'Phase 4: Final Review'
        WHEN 'SCORE_PANEL' THEN 'Phase 4: Final Verdict'
        WHEN 'PERSIST_AND_DRIVE' THEN 'Phase 4: Saving Results'
        WHEN 'DONE' THEN 'Complete'
        WHEN 'FAILED' THEN 'Failed'
        ELSE coalesce(c.stage_cursor, 'Running')
      END AS stage,
      c.calls_done,
      greatest(0, floor(extract(epoch from (now() - c.started_at)) / 60.0)::int) AS elapsed_min,
      CASE WHEN c.cp_status = 'running'
           THEN to_char(c.updated_at AT TIME ZONE 'America/Chicago', 'HH24:MI:SS')
           ELSE NULL END AS stage_updated_at,
      CASE WHEN c.cp_status = 'running'
           THEN greatest(0, floor(extract(epoch from (now() - c.updated_at)) / 60.0)::int)
           ELSE NULL END AS stage_elapsed_min,
      CASE WHEN c.cp_status = 'failed'
           THEN left(coalesce(nullif(trim(c.cp_error), ''), nullif(trim(c.checkpoint->>'error'), ''), 'Stage failed'), 240)
           ELSE NULL END AS error
    FROM cp_raw c
  ),
  l AS (SELECT * FROM odv1_launches ORDER BY launched_at DESC LIMIT 40),
  lh AS (
    SELECT
      l.*,
      h.status_code AS http,
      (h.id IS NOT NULL) AS answered,
      CASE WHEN h.content IS NOT NULL AND left(ltrim(h.content), 1) = '{'
           THEN substring(h.content FROM '"run_token"\s*:\s*"([^"]+)"')
           ELSE NULL END AS resp_run_token
    FROM l
    LEFT JOIN net._http_response h ON h.id = l.request_id
  ),
  lm AS (
    SELECT
      lh.*,
      (lh.resp_run_token IS NOT NULL AND EXISTS (SELECT 1 FROM debate_checkpoints c WHERE c.run_token = lh.resp_run_token)) AS has_cp,
      coalesce(
        (SELECT r.id FROM debate_results r WHERE lh.resp_run_token IS NOT NULL AND r.run_token = lh.resp_run_token ORDER BY r.created_at DESC LIMIT 1),
        (SELECT r.id FROM debate_results r
          WHERE r.variant = 'ORACLE_DEBATE_V1'
            AND lower(trim(r.topic)) = lower(trim(lh.topic))
            AND r.defender_engine = lh.def_engine
            AND r.challenger_engine = lh.ch_engine
            AND r.created_at >= lh.launched_at
          ORDER BY r.created_at LIMIT 1)
      ) AS rid
    FROM lh
  ),
  launch_rows AS (
    SELECT
      lm.launched_at AS sort_key,
      lm.topic,
      odv1_side_label(lm.def_engine, coalesce((SELECT r.defender_model FROM debate_results r WHERE r.id = lm.rid), (SELECT d.api_model FROM dash_debaters() d WHERE d.key = lm.def_engine))) || CASE WHEN lm.def_profile = 'oracle' THEN ' as The Oracle' ELSE '' END || ' defends · ' ||
      odv1_side_label(lm.ch_engine, coalesce((SELECT r.challenger_model FROM debate_results r WHERE r.id = lm.rid), (SELECT d.api_model FROM dash_debaters() d WHERE d.key = lm.ch_engine))) || CASE WHEN lm.ch_profile = 'oracle' THEN ' as The Oracle' ELSE '' END || ' challenges' AS sides,
      CASE WHEN lm.rid IS NOT NULL THEN 'complete'
           WHEN lm.answered AND (lm.http IS NULL OR lm.http NOT BETWEEN 200 AND 299) THEN 'refused'
           WHEN now() - lm.launched_at > interval '120 minutes' THEN 'failed'
           ELSE 'running' END AS status,
      lm.rid AS result_id,
      lm.resp_run_token AS run_token,
      NULL::text AS stage,
      NULL::int AS calls_done,
      CASE WHEN lm.rid IS NULL AND NOT (lm.answered AND (lm.http IS NULL OR lm.http NOT BETWEEN 200 AND 299)) AND now() - lm.launched_at <= interval '120 minutes'
           THEN greatest(0, floor(extract(epoch from (now() - lm.launched_at)) / 60.0)::int)
           ELSE NULL END AS elapsed_min,
      NULL::text AS stage_updated_at,
      NULL::int AS stage_elapsed_min,
      NULL::text AS error
    FROM lm
    WHERE NOT lm.has_cp
  ),
  result_rows AS (
    SELECT
      r.created_at AS sort_key,
      r.topic,
      odv1_side_label(r.defender_engine, r.defender_model) || CASE WHEN r.defender_profile = 'oracle' THEN ' as The Oracle' ELSE '' END || ' defends · ' ||
      odv1_side_label(r.challenger_engine, r.challenger_model) || CASE WHEN r.challenger_profile = 'oracle' THEN ' as The Oracle' ELSE '' END || ' challenges' AS sides,
      'complete'::text AS status,
      r.id AS result_id,
      r.run_token,
      NULL::text AS stage,
      NULL::int AS calls_done,
      NULL::int AS elapsed_min,
      NULL::text AS stage_updated_at,
      NULL::int AS stage_elapsed_min,
      NULL::text AS error
    FROM debate_results r
    WHERE r.variant = 'ORACLE_DEBATE_V1'
      AND r.id NOT IN (SELECT rid FROM lm WHERE NOT lm.has_cp AND rid IS NOT NULL)
      AND (r.run_token IS NULL OR r.run_token NOT IN (SELECT run_token FROM cp_rows WHERE status = 'running'))
    ORDER BY r.created_at DESC
    LIMIT 40
  ),
  all_rows AS (
    SELECT * FROM cp_rows
    UNION ALL
    SELECT * FROM launch_rows
    UNION ALL
    SELECT * FROM result_rows
  ),
  top AS (
    SELECT * FROM all_rows
    ORDER BY (status = 'running') DESC, sort_key DESC
    LIMIT 40
  )
  SELECT jsonb_build_object(
    'running', (SELECT count(*) FROM top WHERE status = 'running'),
    'finished_24h', (SELECT count(*) FROM debate_results WHERE variant = 'ORACLE_DEBATE_V1' AND created_at > now() - interval '24 hours'),
    'depth', (SELECT count(*) FROM top WHERE status = 'running'),
    'rows', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'topic', t.topic,
          'sides', t.sides,
          'engine', t.sides,
          'status', t.status,
          'result_id', t.result_id,
          'verdict', (SELECT r.panel_verdict FROM debate_results r WHERE r.id = t.result_id),
          'outcome', (SELECT r.outcome FROM debate_results r WHERE r.id = t.result_id),
          'panel_split', (SELECT r.panel_split FROM debate_results r WHERE r.id = t.result_id),
          'submitted_at', to_char(t.sort_key AT TIME ZONE 'America/Chicago', 'YYYY-MM-DD HH24:MI'),
          'rounds', 4,
          'run_token', t.run_token,
          'stage', t.stage,
          'calls_done', t.calls_done,
          'elapsed_min', t.elapsed_min,
          'stage_updated_at', t.stage_updated_at,
          'stage_elapsed_min', t.stage_elapsed_min,
          'error', t.error
        )
        ORDER BY (t.status = 'running') DESC, t.sort_key DESC
      )
      FROM top t
    ), '[]'::jsonb)
  );
$function$;

-- 3. Preserve exact ACL {postgres,service_role,anon,lab_seat} (no PUBLIC/authenticated).
REVOKE ALL ON FUNCTION public.dash_queue() FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_queue() TO postgres, service_role, anon, lab_seat;

-- 4. Post-apply prosrc_md5, SECURITY DEFINER, ACL verification & audit log.
DO $verify$
DECLARE
  v_new_md5 text;
  v_secdef boolean;
  v_proacl aclitem[];
  v_roles text[];
  v_public_exec boolean;
BEGIN
  SELECT md5(prosrc), prosecdef, proacl
    INTO v_new_md5, v_secdef, v_proacl
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_queue'
     AND oid::regprocedure::text = 'dash_queue()';
  IF NOT COALESCE(v_secdef, false) THEN
    RAISE EXCEPTION 'dash_queue_outcome post-check failed: SECURITY DEFINER missing';
  END IF;
  IF v_new_md5 IS DISTINCT FROM '89517119ea214969c97fe7fa221574f1' THEN
    RAISE EXCEPTION 'dash_queue_outcome post-check failed: expected prosrc_md5 89517119ea214969c97fe7fa221574f1, got %', COALESCE(v_new_md5, '<null>');
  END IF;
  SELECT COALESCE(array_agg(r.rolname ORDER BY r.rolname), ARRAY[]::text[])
    INTO v_roles
    FROM aclexplode(v_proacl) a
    JOIN pg_roles r ON r.oid = a.grantee
   WHERE a.privilege_type = 'EXECUTE';
  v_public_exec := EXISTS (
    SELECT 1 FROM aclexplode(v_proacl) a
     WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE'
  );
  IF v_public_exec OR v_roles IS DISTINCT FROM ARRAY['anon', 'lab_seat', 'postgres', 'service_role']::text[] THEN
    RAISE EXCEPTION 'dash_queue post-check failed: unexpected ACL roles=%, public_exec=%', v_roles, v_public_exec;
  END IF;
  PERFORM log_audit_event(
    'DASHBOARD SQL APPLY -- dash_queue() outcome and panel_split',
    'Added outcome and panel_split to public.dash_queue() rows JSON (keeping verdict intact); prosrc_md5 b4316e348c693680ab94e7ad450b6b54 -> ' || v_new_md5 || '; ACL {postgres,service_role,anon,lab_seat} preserved.',
    'Anti_Neon_C1',
    truth_today()
  );
END;
$verify$;

COMMIT;
